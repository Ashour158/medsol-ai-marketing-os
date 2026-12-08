import {ROLE_TEMPLATES} from "@medsol/contracts";

/**
 * First-run guidance for the objective → campaign → strategy → content path.
 * Pure helpers: the server stays the authority (an objective must be ACTIVE to anchor a campaign, the requester never
 * approves their own objective); these only explain that order to the person in front of the screen.
 */
type Tr=(english:string)=>string;
export type ObjectiveRef={id:string;name:string;status?:string|undefined};
export const PLANNING_LINK="/app/goals#quarterly-objectives";
export const CAMPAIGNS_LINK="/app/campaigns";
export const STRATEGY_LINK="/app/strategy";
export const CONTENT_LINK="/app/content";

const PENDING=new Set(["DRAFT","IN_REVIEW"]);
/** Only an ACTIVE objective can anchor a new campaign (the API answers 409 for any other status). */
export const activeObjectives=<T extends ObjectiveRef>(list:readonly T[])=>list.filter(o=>o.status==="ACTIVE");
/** Objectives that still need submitting or an independent approval. */
export const pendingObjectives=<T extends ObjectiveRef>(list:readonly T[])=>list.filter(o=>!!o.status&&PENDING.has(o.status));

/** Why the campaign form has no objective to choose, or null when an active objective exists or nothing is pending. */
export function campaignObjectiveHint(list:readonly ObjectiveRef[],tr:Tr):string|null{
 if(activeObjectives(list).length)return null;
 const pending=pendingObjectives(list);
 if(!pending.length)return null;
 if(pending.length===1)return tr("Your objective “{name}” must be submitted and approved by a second person before you can create campaigns for it.").replace("{name}",pending[0]!.name);
 return tr("Your {count} objectives must be submitted and approved by a second person before you can create campaigns for them.").replace("{count}",String(pending.length));
}

/** Goals & KPIs empty state that counts objectives still waiting for approval instead of claiming none exist. */
export function goalsEmptyState(list:readonly ObjectiveRef[],tr:Tr):string|null{
 if(activeObjectives(list).length)return null;
 const pending=pendingObjectives(list).length;
 if(!pending)return tr("No objectives yet.");
 return pending===1?tr("1 objective is waiting for approval."):tr("{count} objectives are waiting for approval.").replace("{count}",String(pending));
}

/** Role names that can approve an objective by default (the catalogue roles holding campaign:approve). */
export function objectiveApproverRoles():string[]{
 return ROLE_TEMPLATES.filter(r=>r.permissions.includes("campaign:approve")).map(r=>r.name);
}

/** The next step on a quarterly objective card, written for the person looking at it. */
export function objectiveNextStep(o:{status:string;createdBy:string|null},viewerId:string,requesterName:string,tr:Tr):string[]{
 if(o.status==="DRAFT")return [tr("Next: Submit objective → a second person approves it → then create campaigns.")];
 if(o.status==="IN_REVIEW"){
  const roles=objectiveApproverRoles().map(tr).join(", ");
  const who=tr("Waiting for approval by a second person with campaign approval permission (by default: {roles}).").replace("{roles}",roles);
  const requester=o.createdBy===viewerId
   ?tr("You submitted this objective, so you can't approve it. Ask another approver.")
   :tr("{name} submitted this objective and can't approve it.").replace("{name}",requesterName);
  return [who,requester];
 }
 if(o.status==="ACTIVE")return [tr("Approved. You can now create campaigns for this objective.")];
 return [];
}

/** Where to go after a campaign is approved: strategy and content, in that order. Empty for other statuses. */
export function campaignFollowUps(status:string,tr:Tr):{label:string;href:string}[]{
 if(!["APPROVED","PLANNING","IN_PRODUCTION"].includes(status))return [];
 return [{label:tr("Strategy & briefs"),href:STRATEGY_LINK},{label:tr("Content studio"),href:CONTENT_LINK}];
}

/** Plain-language explanation of why a campaign move is not available yet, or null when it can be made. */
export function moveBlocker(move:{ready:boolean;gates:{label:string;ok:boolean;blocking:boolean}[]},canMove:boolean,tr:Tr):string|null{
 if(!canMove)return tr("You need campaign edit permission to move this campaign. Ask your administrator.");
 if(move.ready)return null;
 const left=move.gates.filter(g=>!g.ok&&g.blocking).map(g=>tr(g.label));
 return left.length?tr("Blocked until:")+" "+left.join("; "):tr("The server has not cleared this step yet. Refresh and try again.");
}

/** Copy-variant draft validation: a draft always belongs to a campaign. */
export function copyDraftError(campaignId:string,tr:Tr):string|null{
 return campaignId.trim()?null:tr("Choose a campaign first");
}
