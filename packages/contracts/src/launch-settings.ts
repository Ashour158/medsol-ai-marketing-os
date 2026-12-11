import { isIndustryId } from './industry-packs.js';
import type { PermissionId } from './access-catalog.js';

/**
 * Launch contract L3 — organization/brand/user settings schema, notification
 * catalog and approval rules. Values are validated here; persistence belongs
 * to the API settings owner (one versioned, audited settings document per scope).
 * Secrets (API keys, tokens) are NEVER settings: they live in the credential vault.
 */
export type SettingScope='ORGANIZATION'|'BRAND'|'USER';
type SettingType='string'|'boolean'|'integer'|'enum'|'string[]'|'industry[]'|'country[]';
export interface SettingDefinition{key:string;label:string;scope:SettingScope;type:SettingType;
 default:unknown;editPermission:PermissionId;options?:readonly string[];min?:number;max?:number;section:string;help?:string}
const s=(d:SettingDefinition)=>d;
const TIMEZONES_HINT='IANA time zone, e.g. Africa/Cairo';
export const SETTINGS_SCHEMA:readonly SettingDefinition[]=[
 s({key:'org.displayName',label:'Organization display name',scope:'ORGANIZATION',type:'string',default:'',editPermission:'settings:manage',section:'Organization',max:120}),
 s({key:'org.industryPacks',label:'Industries',scope:'ORGANIZATION',type:'industry[]',default:[],editPermission:'settings:manage',section:'Organization',help:'Drives claims review, KPIs and calendar relevance'}),
 s({key:'org.countries',label:'Operating countries',scope:'ORGANIZATION',type:'country[]',default:[],editPermission:'settings:manage',section:'Organization'}),
 s({key:'org.timezone',label:'Default time zone',scope:'ORGANIZATION',type:'string',default:'UTC',editPermission:'settings:manage',section:'Organization',help:TIMEZONES_HINT}),
 s({key:'org.locale',label:'Default language',scope:'ORGANIZATION',type:'enum',default:'en',options:['en','ar','fr','de','es','pt','tr'],editPermission:'settings:manage',section:'Organization'}),
 s({key:'org.weekStart',label:'Week starts on',scope:'ORGANIZATION',type:'enum',default:'MONDAY',options:['SATURDAY','SUNDAY','MONDAY'],editPermission:'settings:manage',section:'Organization'}),
 s({key:'org.currency',label:'Reporting currency',scope:'ORGANIZATION',type:'string',default:'USD',editPermission:'settings:manage',section:'Organization',max:3}),
 // Generation cap. Held in MINOR units of org.currency; the model ledger is in MICROS, so every comparison
 // multiplies by MICROS_PER_MINOR_UNIT (10,000) in packages/contracts/src/generation.ts. Default 5,000 minor
 // units is 50.00 of the tenant currency and 50,000,000 micros: a placeholder chosen to be safe, not a
 // measured figure. Raising it is an operator action through the audited settings patch, never a release.
 s({key:'org.generationCapMinor',label:'Monthly generation cap (minor units of the reporting currency)',scope:'ORGANIZATION',type:'integer',default:5000,min:0,max:100000000,editPermission:'operations:manage',section:'AI',help:'Minor units: 5000 is 50.00. Held against generation reservations for the calendar month, before dispatch, and refused with the level that was exhausted.'}),
 s({key:'brand.defaultChannels',label:'Default channels',scope:'BRAND',type:'string[]',default:[],editPermission:'settings:manage',section:'Brand'}),
 s({key:'brand.toneOfVoice',label:'Tone of voice summary',scope:'BRAND',type:'string',default:'',editPermission:'settings:manage',section:'Brand',max:500}),
 s({key:'ai.draftingEnabled',label:'AI drafting enabled',scope:'ORGANIZATION',type:'boolean',default:false,editPermission:'settings:manage',section:'AI',help:'Real model calls; budget and approvals still apply'}),
 s({key:'ai.provider',label:'AI provider',scope:'ORGANIZATION',type:'enum',default:'disabled',options:['disabled','anthropic','openai','gemini'],editPermission:'settings:manage',section:'AI'}),
 s({key:'ai.monthlyBudgetUsd',label:'Monthly AI budget (USD)',scope:'ORGANIZATION',type:'integer',default:0,min:0,max:100000,editPermission:'settings:manage',section:'AI'}),
 s({key:'approvals.requireApprovedStrategy',label:'Require an approved strategy plan before a campaign goes to approval',scope:'ORGANIZATION',type:'boolean',default:false,editPermission:'rules:manage',section:'Approvals',help:'Recommended for regulated industries. When off, approvers still see a warning.'}),
 s({key:'approvals.expiryHours',label:'Approval validity (hours)',scope:'ORGANIZATION',type:'integer',default:72,min:1,max:720,editPermission:'rules:manage',section:'Approvals'}),
 s({key:'security.requireMfa',label:'Require multi-factor sign-in',scope:'ORGANIZATION',type:'boolean',default:false,editPermission:'settings:manage',section:'Security',help:'Sessions start only when the identity provider reports a multi-factor sign-in (amr claim).'}),
 s({key:'security.stepUpMinutes',label:'Re-confirm sign-in for administrative changes after (minutes)',scope:'ORGANIZATION',type:'integer',default:30,min:5,max:60,editPermission:'settings:manage',section:'Security',help:'User, role, rule, agency and security changes need a sign-in this recent; older sessions are asked to sign in again.'}),
 s({key:'security.invitationExpiryDays',label:'Invitation validity (days)',scope:'ORGANIZATION',type:'integer',default:14,min:1,max:90,editPermission:'users:manage',section:'Security'}),
 s({key:'agents.runTargetMinutes',label:'Agent run target (minutes)',scope:'ORGANIZATION',type:'integer',default:15,min:1,max:1440,editPermission:'settings:manage',section:'AI',help:'Agent runs slower than this count as missed on the agent usage view.'}),
 s({key:'notifications.digestHour',label:'Daily brief hour (local)',scope:'ORGANIZATION',type:'integer',default:8,min:0,max:23,editPermission:'notifications:manage',section:'Notifications'}),
 s({key:'notifications.emailEnabled',label:'Email notifications',scope:'ORGANIZATION',type:'boolean',default:false,editPermission:'notifications:manage',section:'Notifications'}),
 s({key:'notifications.webhookChannels',label:'Slack/Teams webhook channel names',scope:'ORGANIZATION',type:'string[]',default:[],editPermission:'notifications:manage',section:'Notifications',help:'Webhook URLs are stored in the credential vault, not here'}),
 s({key:'features.usageAnalyticsEnabled',label:'Internal workspace usage counts',scope:'ORGANIZATION',type:'boolean',default:false,
  editPermission:'settings:manage',section:'Workspace'}),
 s({key:'features.contextualHelpEnabled',label:'Workspace help links',scope:'ORGANIZATION',type:'boolean',default:true,
  editPermission:'settings:manage',section:'Workspace'}),
 s({key:'features.killSwitchExternalEffects',label:'Global stop for all external effects',scope:'ORGANIZATION',type:'boolean',default:true,editPermission:'operations:manage',section:'Safety'}),
 s({key:'integrations.liveConnectors',label:'Live connectors this company allows',scope:'ORGANIZATION',type:'string[]',default:[],editPermission:'operations:manage',section:'Safety',help:'Connector ids from the live connector catalog. A connector only calls its provider when the server operator has also enabled it, its credential is configured on the server, and the global stop is off.'}),
 s({key:'community.listeningRetentionDays',label:'Listening reference retention (days)',scope:'ORGANIZATION',
  type:'integer',default:30,min:1,max:365,editPermission:'settings:manage',section:'Data'}),
 // Part XIII growth loop (v2.7)
 s({key:'growth.allowedLinkDomains',label:'Approved destination domains for tracking links',scope:'ORGANIZATION',type:'string[]',default:[],editPermission:'settings:manage',section:'Growth',help:'Tracking links may only send visitors to these domains (and their subdomains), over HTTPS.'}),
 s({key:'growth.leadConsentText',label:'Consent text on the lead form',scope:'ORGANIZATION',type:'string',default:'',editPermission:'settings:manage',section:'Growth',max:1000,help:'Shown next to the unticked consent box. The lead form stays closed until this is set.'}),
 // Part XV (E21): attribution rule shown on every revenue figure
 s({key:'growth.attributionModel',label:'Attribution rule',scope:'ORGANIZATION',type:'enum',default:'LAST_TOUCH',options:['LAST_TOUCH','FIRST_TOUCH','LINEAR'],editPermission:'settings:manage',section:'Growth',help:'How a lead that came through several links is credited: to the last link, the first link, or split equally.'}),
 s({key:'growth.attributionWindowDays',label:'Attribution window (days)',scope:'ORGANIZATION',type:'integer',default:30,min:1,max:365,editPermission:'settings:manage',section:'Growth',help:'Links a lead used more than this many days before their latest visit get no credit.'}),
 s({key:'inbox.autoReplyTemplates',label:'Allow automatic replies from approved templates',scope:'ORGANIZATION',type:'boolean',default:false,editPermission:'settings:manage',section:'Growth',help:'Off by default. When on, only independently approved templates marked for auto-send may reply on their own, at most once per thread.'}),
 s({key:'production.stuckAfterHours',label:'Flag a production stage as stuck after (hours)',scope:'ORGANIZATION',type:'integer',default:48,min:1,max:720,editPermission:'settings:manage',section:'Approvals',help:'A stage approved but not handed off, or a draft, review or rejection left untouched this long, is flagged to the campaign team.'}),
 s({key:'approvals.reminderHours',label:'Remind approvers after (hours)',scope:'ORGANIZATION',type:'integer',default:24,min:1,max:720,editPermission:'settings:manage',section:'Approvals',help:'A pending approval reminds its approvers once after this many hours.'}),
 s({key:'approvals.escalationHours',label:'Escalate a waiting approval after (hours)',scope:'ORGANIZATION',type:'integer',default:72,min:2,max:720,editPermission:'settings:manage',section:'Approvals',help:'Still pending after this many hours: managers with operations access are told once. Nobody can approve their own submission.'}),
 s({key:'inbox.retentionDays',label:'Social inbox retention (days)',scope:'ORGANIZATION',type:'integer',default:90,min:1,max:3650,editPermission:'settings:manage',section:'Growth'}),
 s({key:'integrations.measurementAccounts',label:'Provider accounts this company may read for measurement',scope:'ORGANIZATION',type:'string[]',default:[],editPermission:'operations:manage',section:'Safety',help:'One entry per account, written as connector id, a colon, then the account: analytics.ga4:<property id>, ads.google:<customer id>, ads.meta:<ad account id>, crm.hubspot:<campaign property>. Measurement sync refuses any account not listed here.'}),
 s({key:'data.auditRetentionDays',label:'Audit retention (days)',scope:'ORGANIZATION',type:'integer',default:2555,min:365,max:3650,editPermission:'settings:manage',section:'Data'}),
 s({key:'user.locale',label:'My language',scope:'USER',type:'enum',default:'en',options:['en','ar','fr','de','es','pt','tr'],editPermission:'notifications:view',section:'Profile'}),
 s({key:'user.timezone',label:'My time zone',scope:'USER',type:'string',default:'',editPermission:'notifications:view',section:'Profile',help:TIMEZONES_HINT}),
 s({key:'user.emailDigest',label:'Email me the daily brief',scope:'USER',type:'boolean',default:false,editPermission:'notifications:view',section:'Profile'})
];
const isTimeZone=(v:string)=>{if(!v)return true;try{new Intl.DateTimeFormat('en',{timeZone:v});return true;}catch{return false;}};
/** '<measurement connector id>:<account>' entries of integrations.measurementAccounts. */
export const MEASUREMENT_ACCOUNT_ENTRY=/^(analytics\.ga4|crm\.hubspot|ads\.google|ads\.meta):[A-Za-z0-9_-]{1,100}$/;
export function validateSetting(key:string,value:unknown):{ok:true;value:unknown}|{ok:false;error:string}{
 const d=SETTINGS_SCHEMA.find(x=>x.key===key);
 if(!d)return{ok:false,error:'Unknown setting '+key};
 const fail=(e:string)=>({ok:false as const,error:key+': '+e});
 switch(d.type){
  case 'string':
   if(typeof value!=='string'||value.length>(d.max??200))return fail('text too long or invalid');
   if(/timezone$/i.test(key)&&!isTimeZone(value))return fail('unknown time zone');
   if(key==='org.currency'&&!/^[A-Z]{3}$/.test(value))return fail('ISO 4217 code required');
   return{ok:true,value:value.trim()};
  case 'boolean':return typeof value==='boolean'?{ok:true,value}:fail('true/false required');
  case 'integer':return Number.isInteger(value)&&(value as number)>=(d.min??0)&&(value as number)<=(d.max??Number.MAX_SAFE_INTEGER)?{ok:true,value}:fail('integer out of range');
  case 'enum':return typeof value==='string'&&d.options!.includes(value)?{ok:true,value}:fail('unsupported option');
  case 'string[]':
   if(key==='integrations.measurementAccounts')return Array.isArray(value)&&value.length<=30&&value.every(v=>typeof v==='string'&&MEASUREMENT_ACCOUNT_ENTRY.test(v.trim()))?{ok:true,value:[...new Set(value.map(v=>(v as string).trim()))]}:fail('entries must look like analytics.ga4:123456');
   return Array.isArray(value)&&value.length<=30&&value.every(v=>typeof v==='string'&&v.length>0&&v.length<=60)?{ok:true,value:[...new Set(value)]}:fail('list invalid');
  case 'industry[]':return Array.isArray(value)&&value.length<=22&&value.every(isIndustryId)?{ok:true,value:[...new Set(value)]}:fail('unknown industry');
  case 'country[]':return Array.isArray(value)&&value.length<=60&&value.every(v=>typeof v==='string'&&/^[A-Z]{2}$/.test(v))?{ok:true,value:[...new Set(value)]}:fail('ISO country codes required');
 }
}
export function defaultSettings(scope:SettingScope):Record<string,unknown>{
 return Object.fromEntries(SETTINGS_SCHEMA.filter(x=>x.scope===scope).map(x=>[x.key,x.default]));
}

// ── Notifications ───────────────────────────────────────────────────────
export type NotificationChannel='IN_APP'|'EMAIL'|'WEBHOOK';
export type NotificationSeverity='INFO'|'ACTION'|'WARNING'|'CRITICAL';
export interface NotificationEventType{type:string;label:string;severity:NotificationSeverity;
 /** Recipients are resolved server-side from this permission (plus explicit assignee). */
 audiencePermission:PermissionId;defaultChannels:readonly NotificationChannel[];
 /** CRITICAL events cannot be muted below IN_APP. */
 mutable:boolean}
const n=(type:string,label:string,severity:NotificationSeverity,audiencePermission:PermissionId,defaultChannels:NotificationChannel[]):NotificationEventType=>
 ({type,label,severity,audiencePermission,defaultChannels,mutable:severity!=='CRITICAL'});
export const NOTIFICATION_EVENT_TYPES:readonly NotificationEventType[]=[
 n('approval.requested','Approval requested from you','ACTION','approvals:view',['IN_APP','EMAIL']),
 n('approval.decided','Your submission was approved or rejected','INFO','campaign:view',['IN_APP']),
 n('approval.expiring','Approval expires soon','WARNING','approvals:view',['IN_APP']),
 n('production.stage_stuck','A campaign production stage is stuck or its hand-off failed','WARNING','campaign:view',['IN_APP']),
 n('approval.overdue','Approval waiting longer than the reminder time','WARNING','approvals:view',['IN_APP','EMAIL']),
 n('support.ticket_updated','Support ticket updated','ACTION','support:view',['IN_APP']),
 n('task.assigned','Task assigned to you','ACTION','tasks:view',['IN_APP','EMAIL']),
 n('request.overdue','Marketing request overdue','WARNING','tasks:view',['IN_APP']),
 n('task.overdue','Task overdue','WARNING','tasks:view',['IN_APP']),
 // Close-out Z4b
 n('sla.escalated','SLA breach escalated to the responsible queue','WARNING','notifications:view',['IN_APP']),
 n('campaign.status_changed','Campaign status changed','INFO','campaign:view',['IN_APP']),
 n('publication.outcome_unknown','Publication outcome unknown — reconcile','CRITICAL','operations:view',['IN_APP','EMAIL','WEBHOOK']),
 n('incident.opened','Incident opened','CRITICAL','operations:view',['IN_APP','EMAIL','WEBHOOK']),
 n('agent.run_failed','Agent run failed or quarantined','WARNING','agents:view',['IN_APP']),
 n('budget.threshold','Budget threshold reached','WARNING','budget:view',['IN_APP','EMAIL']),
 n('moment.upcoming','Marketing moment prep window opens','INFO','calendar:view',['IN_APP']),
 n('report.ready','Scheduled report ready','INFO','reports:view',['IN_APP','EMAIL']),
 n('brief.daily','Daily operating brief','INFO','dashboard:view',['IN_APP']),
 n('security.role_changed','Your role or permissions changed','WARNING','notifications:view',['IN_APP','EMAIL']),
 n('mention','You were mentioned','ACTION','notifications:view',['IN_APP']),
 // Build-24 K6
 n('safety.signal','Possible safety signal reported — route within your procedure','CRITICAL','quality:view',['IN_APP','EMAIL','WEBHOOK']),
 n('material.review_due','Regulated material due for re-review or expiring','WARNING','compliance:view',['IN_APP','EMAIL']),
 n('material.recalled','Withdrawn or expired field material recall','CRITICAL','field:view',['IN_APP']),
 n('material.withdrawn','Regulated material withdrawn or re-opened','WARNING','compliance:view',['IN_APP','EMAIL']),
 // Close-out Z5b
 n('company.section_stale','Approved company section due for review','ACTION','company:manage',['IN_APP']),
 n('trend.window_open','Relevant rising trend — window to act','INFO','trends:view',['IN_APP']),
 n('quality.overdue','Corrective action or quality case overdue','WARNING','quality:view',['IN_APP']),
 // Close-out K8
 n('event.follow_up','Event ended — record outcome and follow-ups','ACTION','events:view',['IN_APP']),
 n('rights.expiring','Content rights or creator agreement expiring','WARNING','ugc:view',['IN_APP','EMAIL']),
 n('lead.sla_breached','Lead follow-up overdue','WARNING','leads:view',['IN_APP']),
 // Close-out Z2
 n('workflow.notice','Workflow notice for you','INFO','workflow:view',['IN_APP']),
 n('workflow.step_overdue','Workflow review step overdue','WARNING','workflow:view',['IN_APP','EMAIL']),
 // Close-out round 2 (WF80)
 n('workflow.step_uncertain','A reviewer is unsure about a workflow step','ACTION','workflow:view',['IN_APP']),
 // Part XVI (WF99)
 n('automation.rule_fired','An automation rule you are named in fired','INFO','notifications:view',['IN_APP'])
];
export function notificationEventType(type:string):NotificationEventType{
 const e=NOTIFICATION_EVENT_TYPES.find(x=>x.type===type);
 if(!e)throw Error('Unknown notification type '+type);
 return e;
}
/** Applies a user's preferences without allowing CRITICAL events to be silenced. */
export function effectiveChannels(type:string,prefs:Readonly<Record<string,readonly NotificationChannel[]>>={},orgEmailEnabled=false):NotificationChannel[]{
 const e=notificationEventType(type);
 let ch=[...(prefs[type]??e.defaultChannels)].filter(c=>e.defaultChannels.includes(c)||c==='IN_APP');
 if(!orgEmailEnabled)ch=ch.filter(c=>c!=='EMAIL');
 if(!e.mutable&&!ch.includes('IN_APP'))ch.unshift('IN_APP');
 return [...new Set(ch)];
}

// ── Approval rules ──────────────────────────────────────────────────────
/**
 * The closed list of governed object types. Closed in code, not in the database: `Approval.objectType`
 * and `ApprovalRule.objectType` are String columns with no enum and no check constraint, so adding a
 * value rewrites no row and backfills nothing. The rules that make an addition safe are (a) every value
 * here must have an entry in the platform floor map below, enforced by launch-contracts.test.ts, and
 * (b) a reader that meets a value it does not know must treat it as no rule and fall to the floor,
 * never as an error, so a rolling deploy cannot fail on tenants who configured the newer object type.
 */
export const APPROVAL_OBJECT_TYPES=['CAMPAIGN','CREATIVE','PUBLICATION','EMAIL_SEND','BUDGET','PRICE_OFFER','CUSTOM_MOMENT','GENERATION'] as const;
export type ApprovalObjectType=typeof APPROVAL_OBJECT_TYPES[number];
export interface ApprovalRule{id:string;name:string;objectType:ApprovalObjectType;enabled:boolean;
 // budgetCurrency (ISO 4217): the threshold's currency. Amounts are never converted: a request in another or unknown currency
 // still matches the rule (fails toward more approval, never less).
 when:{minRisk?:'R0'|'R1'|'R2'|'R3'|'R4';budgetAboveMinor?:number;budgetCurrency?:string;channels?:readonly string[];countries?:readonly string[];regulatedClaims?:boolean};
 // R5b (E25): level orders steps (all of level 1 before level 2); LINE_MANAGER routes the step to the requester's manager
 // (or their active delegate), who must still hold the permission. Neither can lower a hard floor.
 require:{permission:PermissionId;approvals:number;roleKeys?:readonly string[];level?:number;approver?:ApprovalApprover}}
export interface ApprovalContext{objectType:ApprovalObjectType;risk:'R0'|'R1'|'R2'|'R3'|'R4';budgetMinor?:number;budgetCurrency?:string;channel?:string;country?:string;regulatedClaims?:boolean}
export const APPROVAL_APPROVERS=['PERMISSION','LINE_MANAGER'] as const;
export type ApprovalApprover=typeof APPROVAL_APPROVERS[number];
/**
 * A step to vote, or a requirement on whoever votes.
 *
 * `requirement:'PERMISSION'` marks the platform floor: it carries no approval of its own and never appears
 * in the open steps. It says that an approver must hold this permission to vote at all. Modelling it as a
 * step was wrong twice over: it competed for the voter's single vote, and a voter entitled to two levels
 * could not satisfy both.
 */
export interface ApprovalStep{ruleId:string;name:string;permission:PermissionId;approvals:number;roleKeys:readonly string[];level?:number;approver?:ApprovalApprover;managerUserId?:string|null;requirement?:'PERMISSION'}
/** Steps a vote can be cast on. Requirements are not steps: they gate who may vote, not what is owed. */
export const votableSteps=<T extends ApprovalStep>(steps:readonly T[]):T[]=>steps.filter(s=>s.requirement!=='PERMISSION');
/** The floor requirement, if this approval has one. */
export const floorRequirementOf=<T extends ApprovalStep>(steps:readonly T[]):T|null=>steps.find(s=>s.requirement==='PERMISSION')??null;
/** Steps that may receive votes now: the lowest level that still needs approvals (sequential approval levels). */
export function openApprovalSteps<T extends ApprovalStep>(steps:readonly T[],votesFor:(ruleId:string)=>number):T[]{
 const pending=votableSteps(steps).filter(s=>votesFor(s.ruleId)<s.approvals);
 if(!pending.length)return[];
 const level=Math.min(...pending.map(s=>s.level??1));
 return pending.filter(s=>(s.level??1)===level);
}
const RISK=['R0','R1','R2','R3','R4'];
/**
 * Deterministic: returns every required approval step for an object. Hard floors
 * that rules can never remove: at least one approver for R2+ external effects,
 * claims review whenever regulated claims are present, and maker ≠ checker
 * (enforced by ApprovalService on decision, never by configuration).
 *
 * The R2+ floor is appended alongside configured rules, not instead of them: a tenant can require
 * more authority than the platform minimum, never less. Order is rule steps first, floor last.
 */
/**
 * The authority the platform requires for an object type, whatever a tenant configures. Every value in
 * APPROVAL_OBJECT_TYPES must have one: the map is a full Record, so adding a type without a floor is a
 * compile error rather than a silently ungoverned capability.
 */
export const APPROVAL_FLOOR_PERMISSION:Record<ApprovalObjectType,PermissionId>={CAMPAIGN:'campaign:approve',CREATIVE:'creative:approve',
 PUBLICATION:'campaign:approve',EMAIL_SEND:'email:release',BUDGET:'budget:manage',PRICE_OFFER:'budget:manage',CUSTOM_MOMENT:'calendar:manage',
 // GENERATION is the same risk as the creative approval it replaces, and can never be configured below it.
 GENERATION:'creative:approve'};
export const floorPermissionFor=(objectType:ApprovalObjectType):PermissionId=>APPROVAL_FLOOR_PERMISSION[objectType];
export function requiredApprovalSteps(rules:readonly ApprovalRule[],ctx:ApprovalContext):ApprovalStep[]{
 const steps:ApprovalStep[]=[];
 for(const r of rules){
  if(!r.enabled||r.objectType!==ctx.objectType)continue;
  const w=r.when;
  if(w.minRisk&&RISK.indexOf(ctx.risk)<RISK.indexOf(w.minRisk))continue;
  if(w.budgetAboveMinor!==undefined){
   const comparable=!w.budgetCurrency||ctx.budgetCurrency===w.budgetCurrency;
   if(comparable&&ctx.budgetMinor!==undefined&&ctx.budgetMinor<=w.budgetAboveMinor)continue;
  }
  if(w.channels?.length&&!(ctx.channel&&w.channels.includes(ctx.channel)))continue;
  if(w.countries?.length&&!(ctx.country&&w.countries.includes(ctx.country)))continue;
  if(w.regulatedClaims!==undefined&&w.regulatedClaims!==!!ctx.regulatedClaims)continue;
  steps.push({ruleId:r.id,name:r.name,permission:r.require.permission,approvals:Math.max(1,Math.min(5,r.require.approvals)),roleKeys:r.require.roleKeys??[],
   level:Math.max(1,Math.min(5,r.require.level??1)),approver:r.require.approver??'PERMISSION'});
 }

 // Always present at R2+, never only when no rule matched. It is a requirement on the voter, not a step:
 // a configured rule adds a step, and no rule can remove the minimum authority from whoever approves.
 if(RISK.indexOf(ctx.risk)>=2)
  steps.push({ruleId:'platform-floor',name:'Platform minimum authority',permission:floorPermissionFor(ctx.objectType),approvals:1,roleKeys:[],requirement:'PERMISSION'});
 if(ctx.regulatedClaims&&!steps.some(s=>s.permission==='claims:review'))
  steps.push({ruleId:'platform-claims-floor',name:'Regulated claims review',permission:'claims:review',approvals:1,roleKeys:[]});
 return steps;
}
