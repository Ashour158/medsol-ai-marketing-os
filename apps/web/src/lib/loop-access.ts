import type {PermissionId} from "@medsol/contracts";
import type {stages} from "./daily-loop";

// Navigation wording only. The owning API still evaluates each record and action.
export function actionLabel(step:typeof stages[number],permissions:readonly PermissionId[]){
 const [tab,,label]=step;
 if(tab==="campaigns"&&!permissions.includes("campaign:edit"))return "View campaigns";
 if(tab==="content"&&!permissions.includes("creative:edit"))return "View campaign copy";
 if(tab==="social"&&!permissions.includes("campaign:edit"))return "View simulated schedules";
 return label;
}
export function reviewHint(permissions:readonly PermissionId[]){
 return permissions.some(p=>p==="approvals:decide"||p==="campaign:approve"||p==="creative:approve")
  ?"Check All pending or ask the submitter to send a request for review."
  :"You can follow pending requests under All pending. An eligible reviewer other than the submitter makes the decision.";
}
