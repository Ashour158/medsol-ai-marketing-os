/**
 * Read-only export of the canonical Blueprint v2.9 target inventory.
 * The registry is planning evidence, NOT live feature detection or certification.
 * No new engine, workflow, approval or tenant data authority is created.
 */
import {TARGET_BLUEPRINT_VERSION,TARGET_COUNTS} from '@medsol/contracts';
export type GapEntry={id:string;name:string;owner:string;release:string;state:string;
 blocker?:string;goal?:string};
export type GapInventory={version:string;targetStateOnly:boolean;
 counts:Record<string,number>;engines:GapEntry[];workflows:GapEntry[]};
export const GAP_STATES=['NOT_IMPLEMENTED','DRAFT_ONLY','PARTIAL','BUILT_AWAITING_ACCEPTANCE','VERIFIED_IMPLEMENTED','DEFERRED','BLOCKED_EXTERNAL'] as const;
export function validateGapInventory(input:GapInventory){
 if(input?.version!==TARGET_BLUEPRINT_VERSION||input.targetStateOnly!==true||
  input.counts?.engines!==TARGET_COUNTS.engines||input.counts?.workflows!==TARGET_COUNTS.workflows||
  input.engines?.length!==TARGET_COUNTS.engines||input.workflows?.length!==TARGET_COUNTS.workflows)
  throw Error('Blueprint inventory must contain the canonical '+TARGET_COUNTS.engines+' engines and '+TARGET_COUNTS.workflows+' workflows');
 const seen=new Set<string>();
 for(const [prefix,items] of [['E',input.engines],['WF',input.workflows]] as const){
  for(let i=0;i<items.length;i++){
   const x=items[i],id=prefix+String(i+1).padStart(2,'0');
   if(!x||x.id!==id||seen.has(x.id)||
    !x.name||!x.owner||!/^R[0-5]$/.test(x.release)||
    !GAP_STATES.includes(x.state as typeof GAP_STATES[number])||
    (x.blocker!==undefined&&typeof x.blocker!=='string'))
    throw Error('Invalid or reordered blueprint capability '+id);
   seen.add(x.id);
  }
 }
 return input;
}
const safe=(value:unknown)=>{
 const s=String(value??'').replace(/\r?\n/g,' ');
 const neutral=/^[\s]*[=+@\-\t\r]/.test(s)?"'"+s:s;
 return '"'+neutral.replaceAll('"','""')+'"';
};
export function gapInventoryCsv(input:GapInventory){
 const inventory=validateGapInventory(input);
 const rows:(string|number)[][]=[
  ['kind','id','name','owner','release','registry_state','target_goal','recorded_blocker','acceptance','evidence_limit'],
  ...inventory.engines.map(x=>['ENGINE',x.id,x.name,x.owner,x.release,x.state,x.goal??'',
   x.blocker??'','INDEPENDENT_VALIDATION_PENDING','TARGET_REGISTER_NOT_RUNTIME_PROOF']),
  ...inventory.workflows.map(x=>['WORKFLOW',x.id,x.name,x.owner,x.release,x.state,x.goal??'',
   x.blocker??'','INDEPENDENT_VALIDATION_PENDING','TARGET_REGISTER_NOT_RUNTIME_PROOF'])
 ];
 rows.push(['RELEASE','ALL','','','','NOT_CERTIFIED','','','NOT_CERTIFIED','UNSIGNED_OFFLINE_ONLY']);
 return rows.map(r=>r.map(safe).join(',')).join('\r\n')+'\r\n';
}
export function gapCounts(input:GapInventory){
 const {engines,workflows}=validateGapInventory(input);
 return {total:TARGET_COUNTS.engines+TARGET_COUNTS.workflows,engines:TARGET_COUNTS.engines,workflows:TARGET_COUNTS.workflows,
  byState:Object.fromEntries(GAP_STATES.map(s=>[s,[...engines,...workflows]
   .filter(x=>x.state===s).length])) as Record<string,number>};
}

/** Planning gate only. A complete registry cannot substitute for independent
 * operator acceptance, security validation or actual provider readiness. */
export function gapClosureStatus(input:GapInventory){
 const {engines,workflows}=validateGapInventory(input);
 const unresolvedEngines=engines.filter(x=>x.state!=='VERIFIED_IMPLEMENTED').map(x=>x.id);
 const unresolvedWorkflows=workflows.filter(x=>x.state!=='VERIFIED_IMPLEMENTED').map(x=>x.id);
 return{registryGate:unresolvedEngines.length||unresolvedWorkflows.length?'REGISTRY_GAPS_REMAIN':'INDEPENDENT_ACCEPTANCE_REQUIRED',
  unresolvedEngines,unresolvedWorkflows,independentAcceptanceRequired:true as const,
  closed:false as const,productionCertified:false as const};
}
