import {can,type WorkspaceSession} from "./workspace-session";

type JourneyAction = "SUBMIT" | "APPROVE" | "REJECT" | "PAUSE" | "RETIRE";
export type EducationJourney = {
 id:string;
 name:string;
 segment:string;
 status:"DRAFT"|"IN_REVIEW"|"ACTIVE"|"PAUSED"|"RETIRED";
 version:number;
 submittedBy:string|null;
 reviewedBy:string|null;
 schedule:{step:number;contentRef:string;date:string;due:boolean}[];
 simulatedDelivery:{dueSteps:number;consentedSyntheticRecipients:number}|null;
};

export function journeyActions(journey:Pick<EducationJourney,"status"|"submittedBy">,session:WorkspaceSession):JourneyAction[]{
 if(!can(session,"email:manage")||journey.status==="RETIRED")return [];
 const actions:JourneyAction[]=[];
 if(journey.status==="DRAFT")actions.push("SUBMIT");
 if(journey.status==="ACTIVE")actions.push("PAUSE");
 if(journey.status==="IN_REVIEW"&&journey.submittedBy!==session.userId&&can(session,"email:release"))
  actions.push("APPROVE","REJECT");
 return [...actions,"RETIRE"];
}

export function educationJourneyPayload(form:FormData){
 const string=(key:string)=>String(form.get(key)??"").trim();
 const delays=form.getAll("delayDays");
 return {
  name:string("name"),segment:string("segment"),startsOn:string("startsOn"),
  steps:form.getAll("contentRef").map((ref,index)=>({contentRef:String(ref).trim(),delayDays:Number(delays[index])})),
 };
}
