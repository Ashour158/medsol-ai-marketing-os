// Close-out Claude round 2 (E40): formal medical/legal/regulatory (MLR) review rounds and regulator submission tracking.
// Pure rules only; the regulated-material owner (ComplianceService) applies them inside tenant transactions.
import {BadRequestException} from '@nestjs/common';

export const REVIEW_ROLES=['MEDICAL','LEGAL','REGULATORY'] as const;
export const ANNOTATION_SEVERITIES=['MUST_FIX','SUGGESTION'] as const;
export const ANNOTATION_ACTIONS=['RESOLVE','WONT_FIX','REOPEN'] as const;
export type ReviewRole=typeof REVIEW_ROLES[number];
export type AnnotationSeverity=typeof ANNOTATION_SEVERITIES[number];
export type AnnotationAction=typeof ANNOTATION_ACTIONS[number];

const text=(v:unknown,label:string,min:number,max:number)=>{
 if(typeof v!=='string'||v.trim().length<min||v.length>max)throw new BadRequestException(`${label} required (${min}–${max} characters)`);return v.trim();};
const pick=<T extends string>(v:unknown,list:readonly T[],label:string):T=>{
 if(typeof v!=='string'||!(list as readonly string[]).includes(v))throw new BadRequestException(`${label} must be one of ${list.join(', ')}`);return v as T;};

/** A reviewer's comment pinned to a place in the material ("claims[2]", "headline", "page 3 footnote"). */
export function validateAnnotation(b:Record<string,unknown>){
 return{anchor:text(b.anchor,'anchor',1,200),comment:text(b.comment,'comment',3,2000),
  reviewRole:pick(b.reviewRole,REVIEW_ROLES,'reviewRole'),severity:pick(b.severity,ANNOTATION_SEVERITIES,'severity')};
}

/**
 * Who may do what to an annotation:
 * - RESOLVE: the author fixed it (OPEN → RESOLVED, with a note saying how). The reviewer then checks the next round.
 * - WONT_FIX: a reviewer accepts leaving a SUGGESTION as is. A MUST_FIX can never be waived; it must be resolved.
 * - REOPEN: a reviewer does not accept the fix (RESOLVED/WONT_FIX → OPEN).
 */
export function annotationTransition(a:{status:string,severity:string},action:AnnotationAction,isReviewer:boolean,isEditor:boolean){
 if(action==='RESOLVE'){if(a.status!=='OPEN')throw new BadRequestException('Only an open comment can be resolved');
  if(!isEditor&&!isReviewer)throw new BadRequestException('Resolving needs collateral:edit or claims:review');return 'RESOLVED' as const;}
 if(!isReviewer)throw new BadRequestException('Only a reviewer (claims:review) can '+(action==='REOPEN'?'reopen':'waive')+' a comment');
 if(action==='WONT_FIX'){if(a.status!=='OPEN')throw new BadRequestException('Only an open comment can be waived');
  if(a.severity==='MUST_FIX')throw new BadRequestException('A must-fix comment cannot be waived; the material has to change');return 'WONT_FIX' as const;}
 if(a.status==='OPEN')throw new BadRequestException('The comment is already open');return 'OPEN' as const;
}

/** Review readiness of a material: approval is blocked while any must-fix comment is open. */
export function roundSummary(annotations:readonly {status:string,severity:string,reviewRole:string,round:number}[]){
 const open=annotations.filter(a=>a.status==='OPEN');
 const mustFix=open.filter(a=>a.severity==='MUST_FIX');
 const rounds=annotations.length?Math.max(...annotations.map(a=>a.round)):0;
 const byRole=Object.fromEntries(REVIEW_ROLES.map(r=>[r,open.filter(a=>a.reviewRole===r).length]));
 return{rounds,open:open.length,openMustFix:mustFix.length,openByRole:byRole,approvable:mustFix.length===0};
}

// ── Regulator submissions ─────────────────────────────────────────────
export const SUBMISSION_STATUSES=['SUBMITTED','ACKNOWLEDGED','QUERIED','CLEARED','REJECTED','WITHDRAWN'] as const;
export type SubmissionStatus=typeof SUBMISSION_STATUSES[number];
export const SUBMISSION_FLOW:Record<SubmissionStatus,readonly SubmissionStatus[]>={
 SUBMITTED:['ACKNOWLEDGED','QUERIED','CLEARED','REJECTED','WITHDRAWN'],
 ACKNOWLEDGED:['QUERIED','CLEARED','REJECTED','WITHDRAWN'],
 QUERIED:['SUBMITTED','WITHDRAWN'], // a response to the query is a re-submission
 CLEARED:[],REJECTED:[],WITHDRAWN:[],
};
export const SUBMISSION_TERMINAL:readonly SubmissionStatus[]=['CLEARED','REJECTED','WITHDRAWN'];
export const SUBMISSION_TYPES=['PRE_VETTING','NOTIFICATION','APPROVAL_REQUEST','QUERY_RESPONSE','OTHER'] as const;

const date=(v:unknown,label:string)=>{if(v===undefined||v===null||v==='')return null;
 const d=new Date(String(v));if(Number.isNaN(d.getTime()))throw new BadRequestException(label+' must be a date');return d;};

export function validateSubmission(b:Record<string,unknown>,now:Date){
 const submittedAt=date(b.submittedAt,'submittedAt')??now;
 if(submittedAt.getTime()>now.getTime()+60_000)throw new BadRequestException('submittedAt cannot be in the future; record a filing after it is made');
 const dueAt=date(b.dueAt,'dueAt');
 if(dueAt&&dueAt.getTime()<=submittedAt.getTime())throw new BadRequestException('dueAt must be after submittedAt');
 return{authority:text(b.authority,'authority',2,120),submissionType:pick(b.submissionType??'NOTIFICATION',SUBMISSION_TYPES,'submissionType'),
  reference:b.reference===undefined||b.reference===null||b.reference===''?null:text(b.reference,'reference',1,120),submittedAt,dueAt};
}

export function submissionTransition(from:string,to:unknown,b:Record<string,unknown>){
 const target=pick(to,SUBMISSION_STATUSES,'status');
 if(!(SUBMISSION_FLOW[from as SubmissionStatus]??[]).includes(target))throw new BadRequestException(`A ${from} submission cannot become ${target}`);
 const note=text(b.note,'note',3,1000);
 const dueAt=date(b.dueAt,'dueAt');
 if(target==='QUERIED'&&!dueAt)throw new BadRequestException('A query needs the response deadline (dueAt)');
 return{status:target,note,dueAt:SUBMISSION_TERMINAL.includes(target)?null:dueAt,reference:b.reference===undefined?undefined:(b.reference===null||b.reference===''?null:text(b.reference,'reference',1,120))};
}

export const isSubmissionOverdue=(s:{status:string,dueAt:Date|null},now:Date)=>!!s.dueAt&&!SUBMISSION_TERMINAL.includes(s.status as SubmissionStatus)&&s.dueAt.getTime()<now.getTime();
