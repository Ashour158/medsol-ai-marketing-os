// Blueprint: E24/WF96/WF97
import {BadRequestException} from '@nestjs/common';

/**
 * Blueprint v2.8 Part XIV "Brain pipeline": pure rules. An APPROVED output of one stage becomes the declared input of
 * the next (strategy → brief → copy → creative/storyboard → approval → publication preparation). Each stage's state is
 * derived from its existing owner; nothing here approves, publishes or spends.
 */
export const PIPELINE_STAGES=['strategy','brief','copy','creative','approval','publication'] as const;
export type PipelineStage=typeof PIPELINE_STAGES[number];
export type StageState='NOT_STARTED'|'BLOCKED'|'DRAFT'|'IN_REVIEW'|'REJECTED'|'APPROVED'|'PREPARED';
/** Facts read from the owning record of a stage. `approvedRef` is the id of its approved output, if any. */
export interface StageFacts{approvedRef:string|null;approvedOutput:Record<string,unknown>|null;inReview:boolean;draft:boolean;rejected:boolean;
 /** Part XV (E24): when the record deciding this stage's state last changed; drives stuck-stage detection. */
 since?:Date|null}
export interface StageView{stage:PipelineStage;owner:string;workspace:string;state:StageState;blocker:string|null;nextAction:string;
 approvedRef:string|null;handoffRecorded:boolean}

export const STAGE_OWNERS:Record<PipelineStage,{owner:string;workspace:string;label:string}>={
 strategy:{owner:'Campaign strategy (governed profile)',workspace:'/app/strategy',label:'strategy'},
 brief:{owner:'Tasks & requests (pipeline brief request)',workspace:'/app/tasks',label:'brief'},
 copy:{owner:'Copy variants (content studio)',workspace:'/app/content',label:'copy'},
 creative:{owner:'Creative assets and motion storyboards',workspace:'/app/creative',label:'creative or storyboard'},
 approval:{owner:'Approvals (creative revision approval)',workspace:'/app/approvals',label:'publication approval'},
 publication:{owner:'Campaign publications (prepared, not published)',workspace:'/app/social',label:'publication preparation'},
};
export const PIPELINE_SERVICE_ID='PRODUCTION_PIPELINE';
export const PRODUCTION_STAGE_APPROVED='PRODUCTION_STAGE_APPROVED';

export function isPipelineStage(x:unknown):x is PipelineStage{return typeof x==='string'&&(PIPELINE_STAGES as readonly string[]).includes(x);}
export function pipelineStage(x:unknown,field='stage'):PipelineStage{
 if(!isPipelineStage(x))throw new BadRequestException(field+' must be one of '+PIPELINE_STAGES.join(', '));
 return x;
}
export const previousStage=(s:PipelineStage):PipelineStage|null=>PIPELINE_STAGES[PIPELINE_STAGES.indexOf(s)-1]??null;
export const nextStage=(s:PipelineStage):PipelineStage|null=>PIPELINE_STAGES[PIPELINE_STAGES.indexOf(s)+1]??null;

/** Derives every stage card. A stage with no work whose upstream is not approved is BLOCKED by that upstream. */
export function deriveStages(facts:Record<PipelineStage,StageFacts>,handoffs:ReadonlySet<string>=new Set()):StageView[]{
 return PIPELINE_STAGES.map(stage=>{
  const f=facts[stage],prev=previousStage(stage),prevOk=prev===null||facts[prev].approvedRef!==null,o=STAGE_OWNERS[stage];
  const state:StageState=f.approvedRef?(stage==='publication'?'PREPARED':'APPROVED'):f.inReview?'IN_REVIEW':f.draft?'DRAFT':f.rejected?'REJECTED':prevOk?'NOT_STARTED':'BLOCKED';
  const blocker=state==='APPROVED'||state==='PREPARED'?null:!prevOk&&prev?'Waiting for an approved '+STAGE_OWNERS[prev].label:
   state==='IN_REVIEW'?'Waiting for an independent reviewer (the author cannot approve)':null;
  const handoffRecorded=f.approvedRef!==null&&handoffs.has(stage+':'+f.approvedRef);
  const next=nextStage(stage);
  const nextAction=state==='BLOCKED'?'Finish the '+(prev?STAGE_OWNERS[prev].label:'previous stage')+' first':
   state==='NOT_STARTED'?'Start the '+o.label:state==='DRAFT'?'Submit the '+o.label+' for review':state==='IN_REVIEW'?'Review the '+o.label:
   state==='REJECTED'?'Revise the '+o.label+' and resubmit':state==='PREPARED'?'Publication prepared; dispatch stays a separate governed step':
   next&&!handoffRecorded?'Hand off the approved '+o.label+' to the '+STAGE_OWNERS[next].label:'Continue in the '+(next?STAGE_OWNERS[next].label:o.label);
  return{stage,owner:o.owner,workspace:o.workspace,state,blocker,nextAction,approvedRef:f.approvedRef,handoffRecorded};
 });
}

/** Payload of a PRODUCTION_STAGE_APPROVED outbox event; validated again by the consumer. */
export interface StageApprovedPayload{campaignId:string;stage:PipelineStage;approvedRef:string;approvedOutput:Record<string,unknown>;requestedBy:string}
const ID=/^[A-Za-z0-9_:.-]{1,160}$/;
export function parseStageApprovedPayload(raw:unknown):StageApprovedPayload{
 const p=(raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{}) as Record<string,unknown>;
 if(typeof p.campaignId!=='string'||!ID.test(p.campaignId)||typeof p.approvedRef!=='string'||!ID.test(p.approvedRef)||
  typeof p.requestedBy!=='string'||!ID.test(p.requestedBy)||!isPipelineStage(p.stage)||!p.approvedOutput||typeof p.approvedOutput!=='object'||Array.isArray(p.approvedOutput))
  throw new Error('Invalid production stage handoff payload');
 return{campaignId:p.campaignId,stage:p.stage,approvedRef:p.approvedRef,approvedOutput:p.approvedOutput as Record<string,unknown>,requestedBy:p.requestedBy};
}
/** Deterministic id so that the same approved output is handed off at most once. */
export const handoffEventId=(campaignId:string,stage:PipelineStage,approvedRef:string)=>'pipeline:'+campaignId+':'+stage+':'+approvedRef;

/** The declared input a brain run of `stage` needs: the approved output of the stage before it. */
export function declaredInputStage(stage:PipelineStage):PipelineStage|null{return previousStage(stage);}
export const modelMode=()=>process.env.MARKETING_AI_REASONING_ENABLED==='true'?'GOVERNED_MODEL' as const:'SIMULATED_TEMPLATE' as const;
