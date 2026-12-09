import type {PipelineStageView,PipelineView,StageState} from "./production-pipeline";

export const CAMPAIGN_JOURNEY_STEPS=[
 {id:"brief",label:"Brief",labelAr:"الموجز",tab:"tasks",view:"requests",owner:"Campaign manager",ownerAr:"مدير الحملة"},
 {id:"strategy",label:"Strategy",labelAr:"الاستراتيجية",tab:"strategy",owner:"Marketing lead",ownerAr:"مسؤول التسويق"},
 {id:"content",label:"Content",labelAr:"المحتوى",tab:"content",owner:"Content and creative team",ownerAr:"فريق المحتوى والإبداع"},
 {id:"review",label:"Review",labelAr:"المراجعة",tab:"approvals",owner:"Independent reviewer",ownerAr:"المراجع المستقل"},
 {id:"schedule",label:"Schedule",labelAr:"الجدولة",tab:"calendar",owner:"Publishing coordinator",ownerAr:"منسق النشر"},
 {id:"report",label:"Report",labelAr:"التقرير",tab:"budget",view:"closeout",owner:"Marketing analyst",ownerAr:"محلل التسويق"},
] as const;

type Step=typeof CAMPAIGN_JOURNEY_STEPS[number];
export type CampaignJourneyState="WAITING"|"DRAFT"|"REVIEW"|"BLOCKED"|"REJECTED"|"READY"|"PREPARED"|"SIMULATED"|"VERIFIED"|"UNAVAILABLE";
type StepState={state:CampaignJourneyState;reason?:string;reasonAr?:string};
type Facts=Pick<PipelineView,"stages"|"journey">;
export const CAMPAIGN_JOURNEY_STATUS:Record<CampaignJourneyState,readonly [string,string]>={
 WAITING:["To do","بانتظار البدء"],DRAFT:["In progress","قيد التنفيذ"],REVIEW:["In review","قيد المراجعة"],
 BLOCKED:["Blocked","متعطّل"],REJECTED:["Changes requested","تعديلات مطلوبة"],READY:["Complete","مكتمل"],
 PREPARED:["Slot prepared","الموعد مجهّز"],SIMULATED:["Simulated","محاكاة"],VERIFIED:["Verified delivery","تم التحقق من التسليم"],
 UNAVAILABLE:["Unavailable","غير متاح"],
};

const pipelineStates:Record<StageState,CampaignJourneyState>={
 NOT_STARTED:"WAITING",DRAFT:"DRAFT",IN_REVIEW:"REVIEW",BLOCKED:"BLOCKED",REJECTED:"REJECTED",APPROVED:"READY",PREPARED:"PREPARED",
};

function pipelineState(fact:PipelineStageView|undefined):StepState{
 return {state:fact?pipelineStates[fact.state]:"WAITING"};
}

function contentState(copy:PipelineStageView|undefined,creative:PipelineStageView|undefined):StepState{
 const states=[copy?.state,creative?.state];
 if(states.every(state=>state==="APPROVED"))return {state:"READY"};
 if(states.includes("REJECTED"))return {state:"REJECTED"};
 if(states.includes("IN_REVIEW"))return {state:"REVIEW"};
 if(states.some(state=>state==="DRAFT"||state==="APPROVED"))return {state:"DRAFT"};
 return {state:states.includes("BLOCKED")?"BLOCKED":"WAITING"};
}

function scheduleState(status:string|null|undefined,publication:PipelineStageView|undefined):StepState{
 if(status==="BLOCKED")return {state:"BLOCKED",reason:"The publication intent requires attention.",reasonAr:"يتطلب طلب النشر المتابعة."};
 if(status==="CANCELLED")return {state:"BLOCKED",reason:"The publication slot was cancelled.",reasonAr:"أُلغي موعد النشر."};
 if(status==="OUTCOME_UNKNOWN"||status==="PENDING_VERIFICATION")return {
  state:"BLOCKED",reason:"Delivery needs verification.",reasonAr:"يحتاج التسليم إلى التحقق.",
 };
 if(status==="SIMULATED")return {state:"SIMULATED"};
 if(status==="PUBLISHED_VERIFIED")return {state:"VERIFIED"};
 if(status==="RECONCILED")return {state:"READY"};
 if(status==="AWAITING_AUTHORIZATION"||status==="APPROVAL_PENDING")return {state:"REVIEW"};
 if(status==="PREPARED")return {state:"PREPARED"};
 return pipelineState(publication);
}

function reportState(status:string|null|undefined):StepState{
 if(status===undefined)return {state:"UNAVAILABLE"};
 if(status==="REVIEW_ACCEPTED"||status==="ARCHIVED")return {state:"READY"};
 if(status==="IN_REVIEW")return {state:"REVIEW"};
 if(status==="CHANGES_REQUESTED")return {state:"REJECTED"};
 return {state:status==="DRAFT"?"DRAFT":"WAITING"};
}

export function campaignJourney(facts:Facts):readonly (Step&StepState)[]{
 const byStage=new Map(facts.stages.map(stage=>[stage.stage,stage]));
 const states:Record<Step["id"],StepState>={
  brief:pipelineState(byStage.get("brief")),
  strategy:pipelineState(byStage.get("strategy")),
  content:contentState(byStage.get("copy"),byStage.get("creative")),
  review:pipelineState(byStage.get("approval")),
  schedule:scheduleState(facts.journey?.scheduleStatus,byStage.get("publication")),
  report:reportState(facts.journey?.reportStatus),
 };
 return CAMPAIGN_JOURNEY_STEPS.map(step=>{
  const state=states[step.id];
  if(state.state!=="BLOCKED"||state.reason)return {...step,...state};
  const prior=step.id==="brief"?"strategy":step.id==="content"?"brief":step.id==="review"?"content":"review";
  const dependency=CAMPAIGN_JOURNEY_STEPS.find(candidate=>candidate.id===prior)!;
  return {...step,...state,reason:"Finish "+dependency.label.toLowerCase()+" first.",reasonAr:"أكمل "+dependency.labelAr+" أولًا."};
 });
}

export const journeyStepComplete=(state:CampaignJourneyState)=>state==="READY"||state==="PREPARED"||state==="SIMULATED"||state==="VERIFIED";
