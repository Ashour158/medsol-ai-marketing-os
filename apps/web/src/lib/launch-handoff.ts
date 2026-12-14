import {ApiError} from "./access-denied";

export type Handoff={
 campaignId:string;status:string;statusLabel:string;simulated:true;
 nextAction:{tab:string;text:string}|null;degraded:string|null;stuck:boolean;
 returnedForChanges:boolean;approval:{id:string;decision:string}|null;
};
type Move={route:"advance"|"production"|"review"|"schedule"|"report";label:string;to?:string};
export function handoffMove(state:Handoff,canEdit:boolean):Move|null{
 if(!canEdit||state.degraded||state.stuck||state.returnedForChanges||state.simulated!==true)return null;
 switch(state.status){
  case "IDEA":return {route:"advance",to:"ASSESSMENT",label:"Start assessment"};
  case "ASSESSMENT":return {route:"advance",to:"PROPOSED",label:"Move to proposal"};
  case "PROPOSED":return {route:"advance",to:"APPROVAL_PENDING",label:"Send for approval"};
  case "APPROVED":case "PLANNING":return {route:"production",label:"Start production"};
  case "IN_PRODUCTION":return {route:"review",label:"Send campaign to review"};
  case "REVIEW":return {route:"schedule",label:"Mark ready (simulated)"};
  case "READY":return {route:"report",label:"Start reporting (simulated)"};
  default:return null;
 }
}
export function handoffNotice(state:Handoff){
 if(state.degraded)return "Campaign status unavailable. Refresh before continuing.";
 if(state.stuck)return "The approval expired. Ask the campaign manager to resubmit.";
 if(state.returnedForChanges)return "Returned for changes. Review the feedback before resubmitting.";
 return null;
}
export function handoffFailure(error:unknown,id:string){
 if(error instanceof ApiError){
  if(error.status===403)return "You cannot move this campaign. Ask a campaign manager.";
  const data=error.details as {campaignId?:string;movedSteps?:number;currentStatus?:string;refusedStep?:string}|null;
  if(data?.campaignId===id&&data.currentStatus==="PLANNING"&&data.movedSteps===1&&data.refusedStep==="IN_PRODUCTION")
   return "Planning saved. Check the approved budget and KPI targets before retrying production.";
  if(error.status===400||error.status===409)return "Check the campaign requirements and approvals, then try again.";
 }
 return "Move unconfirmed. Check progress before retrying.";
}
