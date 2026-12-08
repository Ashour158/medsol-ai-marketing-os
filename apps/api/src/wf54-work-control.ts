/** E37/WF54 operational controls for the canonical signed DAG.
 * This module owns no queue, persistence, worker or authorization.
 * A start window is one manually authorized run, not a recurring grant.
 */
import {BadRequestException} from '@nestjs/common';
import type {PlannedDagStep} from './r3g-offline-dag.js';
const DAY=86400000;
const record=(raw:unknown):Record<string,unknown>=>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid work control');
 return raw as Record<string,unknown>;
};
const iso=(raw:unknown):string=>{
 if(typeof raw!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(raw)||
    !Number.isFinite(Date.parse(raw))||new Date(raw).toISOString()!==raw)throw Error('Canonical UTC ISO instant required');
 return raw;
};
export type StartWindow={notBefore:string;expiresAt:string};
export type TaskDeadline={stepKey:string;dueMinutes:number};
export type HumanAssignment={stepKey:string;reviewerUserId:string};
export type WorkControl={schema:'medsol.wf54-work-control.v1';startWindow:StartWindow|null;deadlines:TaskDeadline[];assignments?:HumanAssignment[]};
export function parseWorkControl(raw:unknown):WorkControl|null{
 if(raw===undefined)return null;
 const v=record(raw);
 if(Object.keys(v).some(k=>!['schema','startWindow','deadlines','assignments'].includes(k))||v.schema!=='medsol.wf54-work-control.v1'||
    !Array.isArray(v.deadlines)||v.deadlines.length>16)throw Error('Invalid work control schema');
 let startWindow:StartWindow|null=null;
 if(v.startWindow!==null){
  const w=record(v.startWindow);
  if(Object.keys(w).length!==2||Object.keys(w).some(k=>!['notBefore','expiresAt'].includes(k)))throw Error('Invalid start window');
  const notBefore=iso(w.notBefore),expiresAt=iso(w.expiresAt);
  if(Date.parse(expiresAt)<=Date.parse(notBefore)||Date.parse(expiresAt)-Date.parse(notBefore)>7*DAY)
   throw Error('Start window must be positive and at most seven days');
  startWindow={notBefore,expiresAt};
 }
 const deadlines=v.deadlines.map(raw=>{
  const d=record(raw);
  if(Object.keys(d).length!==2||typeof d.stepKey!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(d.stepKey)||
     typeof d.dueMinutes!=='number'||!Number.isSafeInteger(d.dueMinutes)||d.dueMinutes<1||d.dueMinutes>30*1440)
   throw Error('Invalid task deadline');
  return{stepKey:d.stepKey,dueMinutes:d.dueMinutes};
 }).sort((a,b)=>a.stepKey<b.stepKey?-1:a.stepKey>b.stepKey?1:0);
 if(new Set(deadlines.map(d=>d.stepKey)).size!==deadlines.length)throw Error('Duplicate task deadline');
 const assignmentsRaw=v.assignments===undefined?[]:v.assignments;
 if(!Array.isArray(assignmentsRaw)||assignmentsRaw.length>8)throw Error('Invalid human assignment inventory');
 const assignments=assignmentsRaw.map(raw=>{
  const a=record(raw);
  if(Object.keys(a).length!==2||typeof a.stepKey!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(a.stepKey)||
     typeof a.reviewerUserId!=='string'||!/^[a-zA-Z0-9_-]{1,160}$/.test(a.reviewerUserId))
   throw Error('Invalid human task assignment');
  return{stepKey:a.stepKey,reviewerUserId:a.reviewerUserId};
 }).sort((a,b)=>a.stepKey<b.stepKey?-1:a.stepKey>b.stepKey?1:0);
 if(new Set(assignments.map(a=>a.stepKey)).size!==assignments.length)throw Error('Duplicate human task assignment');
 return{schema:'medsol.wf54-work-control.v1',startWindow,deadlines,...(assignments.length?{assignments}:{})};
}
export function validateNewWorkControl(control:WorkControl|null,plan:readonly PlannedDagStep[],now:Date){
 if(!control)return;
 const w=control.startWindow;
 if(w&&(Date.parse(w.expiresAt)<=now.getTime()||Date.parse(w.notBefore)>now.getTime()+30*DAY))
  throw Error('Start window expired or exceeds 30-day scheduling horizon');
 for(const d of control.deadlines){
  const step=plan.find(s=>s.id===d.stepKey);
  if(!step||!['AGENT_TASK','HUMAN_TASK','APPROVAL'].includes(step.type))
   throw Error('Deadline must reference a task in the exact signed graph');
 }
 for(const a of control.assignments??[]){
  const step=plan.find(s=>s.id===a.stepKey);
  if(!step||!['HUMAN_TASK','APPROVAL'].includes(step.type))throw Error('Assignment must reference a human task in the exact signed graph');
 }
}
export function startWindowState(control:WorkControl|null,triggerCompleted:boolean,now:Date){
 if(triggerCompleted)return 'RELEASED' as const;
 const w=control?.startWindow;
 if(!w)return 'READY' as const;
 if(now.getTime()>=Date.parse(w.expiresAt))return 'EXPIRED' as const;
 if(now.getTime()<Date.parse(w.notBefore))return 'NOT_DUE' as const;
 return 'READY' as const;
}
type Step={stepKey:string;status:string;input:unknown;completedAt:Date|null};
const allowed=new Set(['PENDING','RUNNING','WAITING_APPROVAL','COMPLETED','FAILED','BLOCKED']);
/** Verify durable step metadata against the signed definition, not just node IDs.
 * A completed downstream node without completed prerequisites is never accepted.
 */
export function assertWorkLedger(plan:readonly PlannedDagStep[],steps:readonly Step[]){
 if(plan.length!==steps.length||new Set(steps.map(s=>s.stepKey)).size!==steps.length)
  throw Error('Durable work ledger differs from signed graph');
 const byKey=new Map(steps.map(s=>[s.stepKey,s]));
 for(const p of plan){
  const s=byKey.get(p.id);
  if(!s||!allowed.has(s.status))throw Error('Missing or unknown durable work step');
  const v=record(s.input);
  if(v.type!==p.type||v.agentId!==p.agentId||v.order!==p.order||v.externalEffectsAuthorized!==false||
     !Array.isArray(v.predecessorKeys)||JSON.stringify(v.predecessorKeys)!==JSON.stringify(p.predecessors))
   throw Error('Durable work metadata differs from signed graph');
  if(s.status!=='PENDING'&&p.predecessors.some(id=>byKey.get(id)?.status!=='COMPLETED'))
   throw Error('Durable work step advanced before its prerequisites');
  if(s.status==='COMPLETED'&&(!s.completedAt||!Number.isFinite(s.completedAt.getTime())))
   throw Error('Completed task lacks a completion instant');
 }
 return byKey;
}
/** Read-only display, never grants permission. Deadlines start at the actual
 * trigger completion, and late completion is retained in the view.
 */
export function projectWorkControl(control:WorkControl|null,plan:readonly PlannedDagStep[],
 steps:readonly Step[],now:Date,workflowStatus='RUNNING'){
 const ledger=assertWorkLedger(plan,steps);
 const trigger=plan.find(p=>p.type==='TRIGGER');
 if(!trigger)throw Error('Signed trigger missing');
 const triggerRow=ledger.get(trigger.id)!;
 const triggered=triggerRow.status==='COMPLETED',startAt=triggered?triggerRow.completedAt:null;
 const state=startWindowState(control,triggered,now);
 const tasks=plan.filter(p=>['AGENT_TASK','HUMAN_TASK','APPROVAL'].includes(p.type)).map(p=>{
  const row=ledger.get(p.id)!;
  const deadline=control?.deadlines.find(d=>d.stepKey===p.id);
  const dueAt=startAt&&deadline?new Date(startAt.getTime()+deadline.dueMinutes*60000):null;
  const observedAt=row.status==='COMPLETED'?row.completedAt:now;
  const timing=dueAt&&observedAt?(observedAt>dueAt?'LATE':'WITHIN_TARGET'):'NOT_MEASURED';
  return{stepKey:p.id,kind:p.type,agentId:p.agentId,status:row.status,
   assignedReviewerUserId:control?.assignments?.find(a=>a.stepKey===p.id)?.reviewerUserId??null,
   dependencies:p.predecessors,ready:workflowStatus==='RUNNING'&&row.status==='PENDING'&&state==='RELEASED'&&
    p.predecessors.every(id=>ledger.get(id)?.status==='COMPLETED'),
   dueAt:dueAt?.toISOString()??null,timing};
 });
 return{scheduleState:state,workflowStatus,startWindow:control?.startWindow??null,triggeredAt:startAt?.toISOString()??null,
  tasks,readOnly:true as const,recurrenceAuthorized:false as const,externalEffectsAuthorized:false as const};
}

function requestDay(value:unknown){
 if(value===undefined||value===null)return null;
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))
  throw new BadRequestException('Request dates must use YYYY-MM-DD');
 const parsed=new Date(value+'T00:00:00.000Z');
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==value||value.startsWith('0000-'))
  throw new BadRequestException('Request window requires a valid calendar date');
 return parsed;
}

export function requestWindow(notBeforeInput:unknown,dueByInput:unknown){
 const notBefore=requestDay(notBeforeInput),dueBy=requestDay(dueByInput);
 if(notBefore&&dueBy&&notBefore>dueBy)throw new BadRequestException('Request start must be on or before the requested due date');
 return {notBefore,dueBy};
}
