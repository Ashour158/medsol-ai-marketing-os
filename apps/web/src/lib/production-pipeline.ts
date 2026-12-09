// Blueprint: E24/WF96/WF97
/** Blueprint v2.8 Part XIV brain pipeline: pure view helpers for the per-campaign production pipeline panel. */
export type PipelineStage="strategy"|"brief"|"copy"|"creative"|"approval"|"publication";
export type StageState="NOT_STARTED"|"BLOCKED"|"DRAFT"|"IN_REVIEW"|"REJECTED"|"APPROVED"|"PREPARED";
export interface PipelineStageView{stage:PipelineStage;owner:string;workspace:string;state:StageState;blocker:string|null;nextAction:string;approvedRef:string|null;handoffRecorded:boolean}
export interface PipelineWorkItem{id:string;title:string;status:string;stage:string|null;fromStage:string|null;createdAt:string}
/** Part XV (E24): coordinator finding per stage and the shared campaign memory. */
export type StageHealth="OK"|"STUCK"|"HANDOFF_DELAYED"|"HANDOFF_FAILED";
export interface StageCoordination{stage:PipelineStage;health:StageHealth;waitingHours:number|null;reason:string|null;action:string|null;opsLink:string|null}
export interface MemoryEntry{stage:PipelineStage;approvedRef:string;summary:string;since:string|null}
export interface CoordinationPortfolio{campaigns:{campaignId:string;name:string;status:string;issues:StageCoordination[]}[];checked:number;autoAction:false}
export const HEALTH_LABELS:Record<StageHealth,string>={OK:"On track",STUCK:"Stuck",HANDOFF_DELAYED:"Hand-off delayed",HANDOFF_FAILED:"Hand-off failed"};
export const healthTone=(h:StageHealth):Tone=>h==="OK"?"ok":h==="HANDOFF_FAILED"?"danger":"warn";
/** The finding for one stage, or null when it is on track (older API responses have no coordination). */
export function issueFor(view:{coordination?:StageCoordination[]},stage:PipelineStage):StageCoordination|null{
 const c=view.coordination?.find(x=>x.stage===stage);return c&&c.health!=="OK"?c:null;
}
export const COORDINATION_PATH="production/coordination";
export interface PipelineView{campaign:{id:string;name:string};stages:PipelineStageView[];coordination?:StageCoordination[];memory?:MemoryEntry[];missingApprovals:string[];strategyApproved:boolean;
 workItems:PipelineWorkItem[];journey?:{scheduleStatus:string|null;reportStatus?:string|null};canHandoff:boolean;modelMode:"GOVERNED_MODEL"|"SIMULATED_TEMPLATE";autoApproval:false;externalEffectsAuthorized:false}

export const STAGE_LABELS:Record<PipelineStage,string>={strategy:"Strategy",brief:"Brief",copy:"Copy",creative:"Creative & storyboard",approval:"Approval",publication:"Publication preparation"};
export const STATE_LABELS:Record<StageState,string>={NOT_STARTED:"Not started",BLOCKED:"Blocked",DRAFT:"Draft",IN_REVIEW:"In review",REJECTED:"Changes requested",APPROVED:"Approved",PREPARED:"Prepared (not published)"};
export type Tone="ok"|"warn"|"danger"|"neutral"|"sim";
export function stateTone(s:StageState):Tone{
 return s==="APPROVED"||s==="PREPARED"?"ok":s==="IN_REVIEW"||s==="DRAFT"?"warn":s==="REJECTED"||s==="BLOCKED"?"danger":"neutral";
}
/** Only in-app workspace links are followed; anything else falls back to the campaigns workspace. */
export function safeWorkspaceLink(path:string):string{return /^\/app\/[a-z-]{2,40}$/.test(path)?path:"/app/campaigns";}
/** A stage can be handed off by a person when its output is approved, it is not the last stage and no handoff exists yet. */
export function canHandOff(v:PipelineStageView,canEdit:boolean):boolean{
 return canEdit&&v.state==="APPROVED"&&v.stage!=="publication"&&!v.handoffRecorded;
}
export function pipelineProgress(stages:PipelineStageView[]):{done:number;total:number;current:PipelineStage|null}{
 const done=stages.filter(s=>s.state==="APPROVED"||s.state==="PREPARED").length;
 return{done,total:stages.length,current:stages.find(s=>s.state!=="APPROVED"&&s.state!=="PREPARED")?.stage??null};
}
export const pipelinePath=(campaignId:string)=>"campaigns/"+encodeURIComponent(campaignId)+"/production-pipeline";
