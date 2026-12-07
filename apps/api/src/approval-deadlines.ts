// Blueprint: WF69 (Part XV) — approval reminders and escalation, delivered through the existing notification sweep.
export const APPROVAL_REMINDER_DEFAULT_HOURS=24,APPROVAL_ESCALATION_DEFAULT_HOURS=72;
const HOUR=3_600_000;
type Settings=Readonly<Record<string,unknown>>;
const hours=(v:unknown,fallback:number)=>Number.isInteger(v)&&(v as number)>=1&&(v as number)<=720?v as number:fallback;
export function approvalDeadlineHours(s:Settings){
 const reminder=hours(s['approvals.reminderHours'],APPROVAL_REMINDER_DEFAULT_HOURS);
 const escalation=Math.max(reminder+1,hours(s['approvals.escalationHours'],APPROVAL_ESCALATION_DEFAULT_HOURS));
 return{reminder,escalation};
}
/** Which deadline notices a pending approval has reached. Pure; dedupe keys make each notice fire once. */
export function approvalDeadlineStage(createdAt:Date,now:Date,s:Settings):'NONE'|'REMIND'|'ESCALATE'{
 const {reminder,escalation}=approvalDeadlineHours(s),age=now.getTime()-createdAt.getTime();
 return age>=escalation*HOUR?'ESCALATE':age>=reminder*HOUR?'REMIND':'NONE';
}
