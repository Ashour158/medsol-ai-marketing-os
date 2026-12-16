// Blueprint: WF98 (Part XVI.3) first-run setup checklist, computed from existing owners' records; no parallel status store.
export type SetupStepId='company'|'registry'|'brand'|'people'|'approvals'|'objective'|'campaign';
export interface SetupFacts{
 company:{approved:unknown|null;working:unknown|null}|null;
 brand:{approved:unknown|null;working:unknown|null}|null;
 users:readonly unknown[]|null;
 rules:readonly unknown[]|null;
 objectives:readonly {status:string}[]|null;
 campaigns:readonly unknown[]|null;
 /** Registered brands (tenancy/brands). Optional so older callers still compile; absent means unknown. */
 brands?:readonly unknown[]|null;
}
export type SetupStatus='DONE'|'IN_REVIEW'|'TODO'|'UNKNOWN';
export interface SetupStep{id:SetupStepId;label:string;detail:string;tab:string;status:SetupStatus}
const profile=(p:SetupFacts['company']):SetupStatus=>p===null?'UNKNOWN':p.approved?'DONE':(p.working as {status?:string}|null)?.status==='IN_REVIEW'?'IN_REVIEW':'TODO';
const list=(v:readonly unknown[]|null,min:number):SetupStatus=>v===null?'UNKNOWN':v.length>=min?'DONE':'TODO';
/** Steps in order. UNKNOWN means the viewer cannot read that owner, so the step is shown but never claimed done. */
export function setupSteps(f:SetupFacts):SetupStep[]{
 return [
  {id:'company',label:'Company profile',detail:'Describe the company, markets and products, then send it for review.',tab:'company',status:profile(f.company)},
  {id:'registry',label:'Register your brand',detail:'Studios, the calendar and publishing all need a registered brand. Add the first one.',tab:'creative',status:list(f.brands??null,1)},
  {id:'brand',label:'Brand voice',detail:'Set values, tone and terms so drafts sound like you.',tab:'brand',status:profile(f.brand)},
  {id:'people',label:'Invite people',detail:'Invite at least one colleague so someone else can review your work.',tab:'users',status:list(f.users,2)},
  {id:'approvals',label:'Approval routing',detail:'Decide who reviews what, and when overdue work escalates.',tab:'rules',status:list(f.rules,1)},
  {id:'objective',label:'Approve an objective',detail:'Submit an objective for another person to approve before creating a campaign.',tab:'goals',
   status:!f.objectives?'UNKNOWN':f.objectives.some(o=>o.status==='ACTIVE')?'DONE':f.objectives.some(o=>o.status==='IN_REVIEW')?'IN_REVIEW':'TODO'},
  {id:'campaign',label:'First campaign',detail:'Create a campaign and follow it from brief to report.',tab:'campaigns',status:list(f.campaigns,1)},
 ];
}
export const setupProgress=(steps:readonly SetupStep[])=>({done:steps.filter(s=>s.status==='DONE').length,total:steps.length});
/** The next step to work on: the first one not done, or null when setup is complete. */
export const nextSetupStep=(steps:readonly SetupStep[])=>steps.find(s=>s.status!=='DONE')??null;
