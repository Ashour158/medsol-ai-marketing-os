import {ROLE_TEMPLATES,permissionDefinition,type ApprovalRule} from '@medsol/contracts';
import {formatMoney} from './ui-format';
import type {RoleRecord,UserRecord} from './admin-access';
type Tr=(english:string)=>string;
const fill=(text:string,values:Record<string,string|number>)=>Object.entries(values).reduce((t,[k,v])=>t.split('{'+k+'}').join(String(v)),text);

/** Named roles a teammate can be given, each with a one-line description. */
export function roleChoices(custom:readonly RoleRecord[]){
 return [...ROLE_TEMPLATES.map(t=>({key:t.key,name:t.name,description:t.description})),
  ...custom.filter(r=>r.status==='ACTIVE').map(r=>({key:r.key,name:r.name,description:'Custom role with '+r.permissions.length+' permissions.'}))];
}

export type InvitationState={label:string;tone:'ok'|'warn'|'muted';next:string};
/** Plain status of a member or invitation, plus the next action an admin should take. */
export function memberState(u:Pick<UserRecord,'disabled'|'pending'|'invitationExpired'>):InvitationState{
 if(u.disabled)return u.pending?{label:'Invitation withdrawn',tone:'muted',next:'Invite again if they still need access.'}:{label:'Disabled',tone:'muted',next:'Enable to restore access.'};
 if(u.pending)return u.invitationExpired?{label:'Invitation expired',tone:'warn',next:'Renew the invitation, then ask them to sign in.'}:{label:'Pending invitation',tone:'warn',next:'Waiting for their first sign-in with this email.'};
 return{label:'Active',tone:'ok',next:'No action needed.'};
}

/** Warning shown before a change that signs the affected person out. */
export const SIGN_OUT_WARNING='Saving signs this person out of every device. They sign in again to get the new access.';
export const ROLE_EDIT_SIGN_OUT_WARNING='Saving signs out everyone who has this role. They sign in again to get the new access.';

const OBJECT_NOUNS:Record<ApprovalRule['objectType'],string>={CAMPAIGN:'Campaigns',CREATIVE:'Creatives',PUBLICATION:'Publications',EMAIL_SEND:'Email sends',BUDGET:'Budgets',PRICE_OFFER:'Price offers',CUSTOM_MOMENT:'Custom moments',GENERATION:'Generated assets'};
export const objectNoun=(t:ApprovalRule['objectType'])=>OBJECT_NOUNS[t]??t;
const RISK:Record<string,string>={R0:'any risk',R1:'low risk or higher',R2:'medium risk or higher',R3:'high risk or higher',R4:'critical risk'};

/** Readable rule sentence, e.g. "Campaigns over SAR 10,000.00 need 2 approvals: Marketing director, then line manager." */
export function ruleSentence(rule:Omit<ApprovalRule,'id'>,opts:{tr:Tr;currency:string;locale?:string;roleName?:(key:string)=>string}){
 const {tr}=opts,w=rule.when,r=rule.require,conditions:string[]=[];
 if(w.budgetAboveMinor!==undefined)conditions.push(fill(tr('over {amount}'),{amount:formatMoney(w.budgetAboveMinor,w.budgetCurrency??opts.currency,opts.locale==='ar'?'ar':'en')}));
 if(w.minRisk&&w.minRisk!=='R0')conditions.push(fill(tr('at {risk}'),{risk:tr(RISK[w.minRisk]??w.minRisk)}));
 if(w.channels?.length)conditions.push(fill(tr('on {channels}'),{channels:w.channels.join(', ')}));
 if(w.countries?.length)conditions.push(fill(tr('in {countries}'),{countries:w.countries.join(', ')}));
 if(w.regulatedClaims!==undefined)conditions.push(tr(w.regulatedClaims?'with regulated claims':'without regulated claims'));
 const who=r.roleKeys?.length?r.roleKeys.map(k=>tr(opts.roleName?.(k)??k)).join(tr(' or ')):fill(tr('anyone who can {permission}'),{permission:tr(permissionDefinition(r.permission).label).toLowerCase()});
 const approvers=r.approver==='LINE_MANAGER'?tr("the requester's line manager"):who;
 const level=(r.level??1)>1?' '+fill(tr('(step {level})'),{level:r.level??1}):'';
 return fill(tr(r.approvals===1?'{object}{conditions} need 1 approval: {approvers}{level}.':'{object}{conditions} need {n} approvals: {approvers}{level}.'),
  {object:tr(objectNoun(rule.objectType)),conditions:conditions.length?' '+conditions.join(', '):'',n:r.approvals,approvers,level});
}

type ChainRule=Omit<ApprovalRule,'id'>&{id?:string;ruleId?:string};
function stepApprovers(rule:ChainRule,tr:Tr,roleName?:(key:string)=>string){
 const r=rule.require;
 if(r.approver==='LINE_MANAGER')return tr('the line manager');
 const base=r.roleKeys?.length?r.roleKeys.map(k=>tr(roleName?.(k)??k)).join(tr(' or ')):fill(tr('anyone who can {permission}'),{permission:tr(permissionDefinition(r.permission).label).toLowerCase()});
 if(r.approvals>1)return fill(tr('{n} approvers ({who})'),{n:r.approvals,who:base});
 return r.roleKeys?.length?fill(tr(/^[aeiou]/i.test(base)?'an {role}':'a {role}'),{role:base}):base;
}
function conditionText(w:ApprovalRule['when'],tr:Tr,currency:string,locale:string){
 const c:string[]=[];
 if(w.budgetAboveMinor!==undefined)c.push(fill(tr('over {amount}'),{amount:formatMoney(w.budgetAboveMinor,w.budgetCurrency??currency,locale==='ar'?'ar':'en')}));
 if(w.minRisk&&w.minRisk!=='R0')c.push(fill(tr('at {risk}'),{risk:tr(RISK[w.minRisk]??w.minRisk)}));
 if(w.channels?.length)c.push(fill(tr('on {channels}'),{channels:w.channels.join(', ')}));
 if(w.countries?.length)c.push(fill(tr('in {countries}'),{countries:w.countries.join(', ')}));
 if(w.regulatedClaims!==undefined)c.push(tr(w.regulatedClaims?'with regulated claims':'without regulated claims'));
 return c.length?' '+c.join(', '):'';
}
export type RuleChain<R>={key:string;sentence:string;rules:R[]};
/** Groups enabled rules for the same object type and conditions into one step-ordered sentence,
 * e.g. "Campaigns over SAR 10,000.00 need approval from a Marketing director, then the line manager." */
export function ruleChains<R extends ChainRule>(rules:readonly R[],opts:{tr:Tr;currency:string;locale?:string;roleName?:(key:string)=>string}):RuleChain<R>[]{
 const {tr}=opts,locale=opts.locale??'en-GB',groups=new Map<string,R[]>();
 for(const rule of rules){if(!rule.enabled)continue;const w=rule.when,key=rule.objectType+'|'+JSON.stringify([w.budgetAboveMinor??null,w.budgetCurrency??null,w.minRisk??null,[...(w.channels??[])].sort(),[...(w.countries??[])].sort(),w.regulatedClaims??null]);groups.set(key,[...(groups.get(key)??[]),rule]);}
 return [...groups.entries()].map(([key,list])=>{
  const ordered=[...list].sort((a,b)=>(a.require.level??1)-(b.require.level??1)),first=ordered[0]!;
  const steps=ordered.map(r=>stepApprovers(r,tr,opts.roleName)).join(tr(', then '));
  return{key,rules:ordered,sentence:fill(tr('{object}{conditions} need approval from {steps}.'),{object:tr(objectNoun(first.objectType)),conditions:conditionText(first.when,tr,opts.currency,locale),steps})};
 });
}

/** Plain-language explanation and safe default for security settings. */
export const SECURITY_EXPLANATIONS:Record<string,{plain:string;safe:string}>={
 'security.requireMfa':{plain:'When on, people must confirm sign-in with a second step (for example an authenticator app) before they can work.',safe:'Recommended: on.'},
 'security.stepUpMinutes':{plain:'Before changing users, roles, approval rules or security, an admin must have signed in within this many minutes. Fewer minutes is safer.',safe:'Safe default: 30 minutes.'},
 'security.invitationExpiryDays':{plain:'How many days an invitation stays usable. After that, renew it from Users & roles.',safe:'Safe default: 14 days.'},
};

/** Changes that weaken protection or stop safety controls; these need an explicit confirmation. */
export function riskyChanges(before:Record<string,unknown>,patch:Record<string,unknown>,sectionOf:(key:string)=>string|undefined){
 return Object.keys(patch).filter(k=>sectionOf(k)==='Safety'||k==='security.requireMfa'&&patch[k]===false&&before[k]===true
  ||k==='security.stepUpMinutes'&&Number(patch[k])>Number(before[k])||k==='security.invitationExpiryDays'&&Number(patch[k])>Number(before[k]));
}
