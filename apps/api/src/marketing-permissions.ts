import type {PermissionId} from '@medsol/contracts';
import { ForbiddenException } from '@nestjs/common';
import type { VerifiedIdentity } from './oidc-identity.js';

const managers = new Set(['SUPER_ADMIN', 'ADMIN', 'MARKETING_DIRECTOR', 'CMO']);
const operators = new Set([...managers, 'MARKETING_MANAGER', 'MARKETING_SPECIALIST']);
// R6b: marketing managers plan and run campaigns, objectives and events (their template grants these); they never approve.
const planners = new Set([...managers, 'MARKETING_MANAGER']);
const viewers = new Set([...operators, 'USER', 'VIEWER', 'ANALYST']);
export type MarketingPermission = 'READ_TENANCY' | 'MANAGE_TENANT' | 'READ_PORTFOLIO' | 'READ_APPROVALS' | 'READ_AUDIT' | 'ASSESS' | 'SUBMIT_EVIDENCE' | 'EXECUTE_WORKFLOW' | 'RESUME_WORKFLOW' | 'MANAGE_CAMPAIGN' | 'MANAGE_OBJECTIVE' | 'DECIDE_APPROVAL';

export const MARKETING_PERMISSION_KEYS:readonly MarketingPermission[] = [
 'READ_TENANCY','MANAGE_TENANT','READ_PORTFOLIO','READ_APPROVALS','READ_AUDIT',
 'ASSESS','SUBMIT_EVIDENCE','EXECUTE_WORKFLOW','RESUME_WORKFLOW',
 'MANAGE_CAMPAIGN','MANAGE_OBJECTIVE','DECIDE_APPROVAL'
] as const;
export function isMarketingPermission(value:unknown):value is MarketingPermission{
 return typeof value==='string'&&MARKETING_PERMISSION_KEYS.includes(value as MarketingPermission);
}

export function hasMarketingPermission(identity: VerifiedIdentity | undefined, permission: MarketingPermission): boolean {
  if (!identity) return false;
  const role = identity.role.toUpperCase();
  switch (permission) {
    case 'READ_TENANCY': case 'MANAGE_TENANT': return role==='ADMIN'||role==='SUPER_ADMIN';
    case 'READ_PORTFOLIO': return viewers.has(role);
    case 'READ_APPROVALS': case 'READ_AUDIT': return managers.has(role);
    case 'ASSESS': case 'SUBMIT_EVIDENCE': return operators.has(role);
    case 'EXECUTE_WORKFLOW': case 'RESUME_WORKFLOW': return operators.has(role);
    case 'MANAGE_CAMPAIGN': case 'MANAGE_OBJECTIVE': return planners.has(role);
    case 'DECIDE_APPROVAL': return managers.has(role);
    default: return false;
  }
}

export function assertMarketingPermission(identity: VerifiedIdentity | undefined, permission: MarketingPermission): void {
  if (!hasMarketingPermission(identity, permission)) throw new ForbiddenException('Marketing permission denied: ' + permission);
}

export function permissionForMarketingRoute(method: string, path: string): MarketingPermission | null {
  if(method==='GET'&&path==='/health/ready')return null;
  if(method==='GET'&&(path==='/health/metrics'||path==='/marketing/operations/metrics'))return 'READ_AUDIT';
  if(method==='POST'&&path==='/marketing/tenancy/onboarding')return null;
  // Lane C: the launch loop hand-off read (where a campaign is and what comes next).
  if(method==='GET'&&/^\/marketing\/launch-spine\/[A-Za-z0-9_-]+\/next$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/launch-spine\/[A-Za-z0-9_-]+\/advance$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/launch-spine\/[A-Za-z0-9_-]+\/production$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/launch-spine\/[A-Za-z0-9_-]+\/review$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/launch-spine\/[A-Za-z0-9_-]+\/schedule$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/launch-spine\/[A-Za-z0-9_-]+\/report$/.test(path))return 'MANAGE_CAMPAIGN';
  // E31: session-less signed provider webhooks; BootstrapAuthGuard exempts them and the handler verifies the signature.
  if(method==='POST'&&/^\/webhooks\/email\/(sendgrid|mailgun)\/[^/]+$/.test(path))return null;
  if(method==='GET'&&path==='/marketing/workspace/preferences')return null;
  // Part XIV: CMO dashboard (WF97), production pipeline and co-pilot (WF96); fine permissions are re-checked in the services.
  if(method==='GET'&&path==='/marketing/dashboards/cmo')return 'READ_PORTFOLIO';
  if(method==='GET'&&path==='/marketing/production/coordination')return 'READ_PORTFOLIO';
  if(method==='GET'&&/^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/production-pipeline$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/production-pipeline\/handoffs$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&(path==='/marketing/copilot/status'||path==='/marketing/copilot/conversations'||/^\/marketing\/copilot\/conversations\/[A-Za-z0-9_-]+$/.test(path)))return 'READ_PORTFOLIO';
  if(method==='POST'&&(path==='/marketing/copilot/conversations'||path==='/marketing/copilot/review'||/^\/marketing\/copilot\/conversations\/[A-Za-z0-9_-]+\/(messages|save-draft)$/.test(path)))return 'READ_PORTFOLIO';
  // Part XIII growth loop (WF92-WF95); fine permissions (ads:*, budget:manage, social:*, leads:*, analytics:view) are checked in the services.
  if(/^\/public\/links\/[^/]+\/(visit|form|lead)$/.test(path)&&((method==='GET'&&path.endsWith('/form'))||(method==='POST'&&!path.endsWith('/form'))))return null;
  // WF32: the public hosted conversion page and its consent-gated intake hold no session, so no permission is granted.
  if((method==='GET'&&/^\/public\/links\/[^/]+\/form-page$/.test(path))||
   (method==='POST'&&/^\/public\/links\/[^/]+\/form-submissions$/.test(path)))return null;
  if(method==='GET'&&['/marketing/growth/ads','/marketing/growth/inbox/threads','/marketing/growth/links','/marketing/growth/leads','/marketing/growth/revenue-brief'].includes(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/growth\/(ads\/(launches|rules|moves)|inbox\/templates)\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'DECIDE_APPROVAL';
  if(method==='POST'&&/^\/marketing\/growth\/ads\/(rules|rules\/[A-Za-z0-9_-]+\/evaluate|moves\/[A-Za-z0-9_-]+\/reverse)$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&(['/marketing/growth/ads/launches','/marketing/growth/inbox/sync','/marketing/growth/inbox/templates','/marketing/growth/links'].includes(path)||
   /^\/marketing\/growth\/(ads\/launches\/[A-Za-z0-9_-]+\/launch|inbox\/threads\/[A-Za-z0-9_-]+\/(tag|reply)|inbox\/templates\/[A-Za-z0-9_-]+\/(submit|retire)|links\/[A-Za-z0-9_-]+\/disable|leads\/[A-Za-z0-9_-]+\/erase)$/.test(path)))return 'MANAGE_CAMPAIGN';
  if(path==='/marketing/workspace/usage'&&(method==='GET'||method==='POST'))return 'READ_PORTFOLIO';
 // Part XVII XVII.2 E51 customer and event plane (fine permission re-checked inside CustomerPlaneService)
 if(method==='POST'&&(path==='/marketing/customer/import'||path==='/marketing/customer/events'||path==='/marketing/customer/segments'||
  /^\/marketing\/customer\/segments\/[A-Za-z0-9_-]+\/snapshots$/.test(path)))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&(path==='/marketing/customer/merges'||path==='/marketing/customer/erasures'||
  /^\/marketing\/customer\/merges\/[A-Za-z0-9_-]+\/unmerge$/.test(path)))return 'MANAGE_TENANT';
 if(method==='GET'&&/^\/marketing\/customer\/segments\/[A-Za-z0-9_-]+\/(preview|audience-hash)$/.test(path))return 'READ_PORTFOLIO';
 // Part XVII XVII.7 E53 pack substrate (fine permission re-checked inside RulePackService)
 if(method==='GET'&&(path==='/marketing/rule-packs'||path==='/marketing/rule-packs/approvals/expired'||path==='/marketing/rule-packs/break-glass/pending'||
  /^\/marketing\/rule-packs\/stale\/[A-Za-z0-9_-]+$/.test(path)))return 'READ_PORTFOLIO';
 if(method==='POST'&&path==='/marketing/rule-packs/activate')return 'MANAGE_TENANT';
 if(method==='POST'&&path==='/marketing/rule-packs/approvals')return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/rule-packs\/approvals\/[A-Za-z0-9_-]+\/(reviewer|reaffirm)$/.test(path))return 'DECIDE_APPROVAL';
 // Break-glass lets one campaign past a pack blocker and forces a retrospective review: invoking is tenant
 // administration, recording the review is a decision.
 if(method==='POST'&&path==='/marketing/rule-packs/break-glass')return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/rule-packs\/break-glass\/[A-Za-z0-9_-]+\/review$/.test(path))return 'DECIDE_APPROVAL';
 // Close-out M1 Motion Studio (fine creative:view/edit/approve and claims:review checked in MotionStudioService)
  if(method==='GET'&&(path==='/marketing/motion'||/^\/marketing\/motion\/jobs\/[A-Za-z0-9_-]+$/.test(path)))return 'READ_PORTFOLIO';
  // Close-out Z1
  if(method==='GET'&&/^\/marketing\/motion\/projects\/[A-Za-z0-9_-]+\/captions\/[A-Za-z0-9_.-]{1,20}$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&(path==='/marketing/motion/projects'||path==='/marketing/motion/tracks'||/^\/marketing\/motion\/projects\/[A-Za-z0-9_-]+\/(compile|submit|render)$/.test(path)))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/motion\/projects\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'DECIDE_APPROVAL';
 // Close-out Y6 (fine collateral:*, media:edit, creative:view, ugc:* checked in Y6RenderingService)
  if(method==='POST'&&/^\/marketing\/collateral\/[A-Za-z0-9_-]+\/render$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&(path==='/marketing/renders'||/^\/marketing\/renders\/[A-Za-z0-9_-]+$/.test(path)))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/media\/edit-proposals\/[A-Za-z0-9_-]+\/render$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&(path==='/marketing/ugc/expiry-sweep'||/^\/marketing\/ugc\/[A-Za-z0-9_-]+\/attach$/.test(path)))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/ugc\/[A-Za-z0-9_-]+\/where-used$/.test(path))return 'READ_PORTFOLIO';
 // Close-out K10 (fine config:*, reports:*, per-object view/edit checked in ConfigReportingService)
  if(method==='GET'&&/^\/marketing\/admin\/releases\/[A-Za-z0-9_-]+$/.test(path))return 'READ_TENANCY';
  if(method==='POST'&&/^\/marketing\/admin\/releases\/[A-Za-z0-9_-]+\/(apply|rollback)$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/custom-fields\/[A-Za-z0-9_-]+$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/custom-fields\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&(path==='/marketing/kpis/custom'||path==='/marketing/dashboards/custom-kpis'))return 'READ_PORTFOLIO';
  if(method==='POST'&&(path==='/marketing/kpis/custom'||/^\/marketing\/kpis\/custom\/[A-Za-z0-9_-]+\/(submit|decide|retire)$/.test(path)))return 'MANAGE_CAMPAIGN';
 // Close-out Y3
 if(method==='POST'&&/^\/marketing\/plans\/closeouts\/[A-Za-z0-9_-]+\/lessons$/.test(path))return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/work\/gates\/[A-Za-z0-9_-]+\/reassign$/.test(path))return 'DECIDE_APPROVAL';
 if(method==='GET'&&/^\/marketing\/work\/recurrence$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/work\/recurrence$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/work\/recurrence\/[A-Za-z0-9_-]+\/action$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/work\/requests\/[A-Za-z0-9_-]+\/delivery$/.test(path))return 'READ_PORTFOLIO';
 // Close-out Z4b
 if((method==='GET'||method==='POST')&&path==='/marketing/work/reconciliation-schedules')return 'MANAGE_TENANT';
 if(method==='GET'&&path==='/marketing/work/trend-reviews')return 'READ_PORTFOLIO';
 if(method==='POST'&&path==='/marketing/work/trend-reviews')return 'EXECUTE_WORKFLOW';
 if(method==='POST'&&path==='/marketing/work/trend-reviews/decide')return 'DECIDE_APPROVAL';
 if(method==='GET'&&/^\/marketing\/plans\/finance-depth$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/plans\/amendments$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/plans\/amendments\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'DECIDE_APPROVAL';
 if(method==='POST'&&/^\/marketing\/plans\/scenarios$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/plans\/scenarios\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'DECIDE_APPROVAL';
 if(method==='POST'&&/^\/marketing\/plans\/fx-preview$/.test(path))return 'READ_PORTFOLIO';
 // Close-out Z6b
 if(method==='GET'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/order-amendments$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/order-amendments$/.test(path))return 'MANAGE_OBJECTIVE';
 if(method==='GET'&&/^\/marketing\/plans\/closeouts\/[A-Za-z0-9_-]+\/settlement-evidence$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/plans\/closeouts\/[A-Za-z0-9_-]+\/settlement-evidence$/.test(path))return 'MANAGE_OBJECTIVE';
 if(method==='GET'&&/^\/marketing\/field\/cofund\/[A-Za-z0-9_-]+\/invoices$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/field\/cofund\/[A-Za-z0-9_-]+\/invoices$/.test(path))return 'MANAGE_CAMPAIGN';
 // Close-out Z6b
 if(method==='GET'&&path==='/marketing/plans/portfolio')return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/plans\/portfolio\/[A-Za-z0-9_-]+\/revision$/.test(path))return 'MANAGE_OBJECTIVE';
 if(method==='POST'&&/^\/marketing\/plans\/portfolio\/[A-Za-z0-9_-]+\/review$/.test(path))return 'DECIDE_APPROVAL';
 if(method==='POST'&&/^\/marketing\/plans\/portfolio\/[A-Za-z0-9_-]+\/entitlements$/.test(path))return 'MANAGE_OBJECTIVE';
 if(method==='POST'&&/^\/marketing\/plans\/portfolio\/[A-Za-z0-9_-]+\/entitlement-review$/.test(path))return 'DECIDE_APPROVAL';
 if(method==='POST'&&/^\/marketing\/launches\/[A-Za-z0-9_-]+\/source-sync$/.test(path))return 'MANAGE_OBJECTIVE';
 // Close-out Z6b
 if(method==='GET'&&path==='/marketing/brand/policies')return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/brand\/policies\/[A-Za-z0-9_-]+$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/brand\/policies\/[A-Za-z0-9_-]+\/review$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/compliance\/branded-claims\/[A-Za-z0-9_-]+$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/compliance\/branded-claims\/[A-Za-z0-9_-]+\/review$/.test(path))return 'DECIDE_APPROVAL';
 // Close-out Z6b
 if(method==='GET'&&path==='/marketing/localization/memory')return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/localization\/memory\/[A-Za-z0-9_-]+$/.test(path))return 'DECIDE_APPROVAL';
 if(method==='GET'&&path==='/marketing/repurposing/series')return 'READ_PORTFOLIO';
 if(method==='POST'&&path==='/marketing/repurposing/series')return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/repurposing\/series\/[A-Za-z0-9_-]+$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='GET'&&path==='/marketing/ugc/advocacy')return 'READ_PORTFOLIO';
 if(method==='POST'&&path==='/marketing/ugc/advocacy')return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/ugc\/advocacy\/[A-Za-z0-9_-]+\/share$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='GET'&&path==='/marketing/ugc/acquisitions')return 'READ_PORTFOLIO';
 if(method==='POST'&&path==='/marketing/ugc/acquisitions')return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/ugc\/acquisitions\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'DECIDE_APPROVAL';
 // Close-out Z6
 if(method==='GET'&&path==='/marketing/plans/exchange-rates')return 'READ_PORTFOLIO';
 if(method==='POST'&&path==='/marketing/plans/exchange-rates')return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/plans\/exchange-rates\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'DECIDE_APPROVAL';
 if(method==='POST'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/reconcile$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='GET'&&/^\/marketing\/goals\/history$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/goals\/rollup$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/goals\/monthly-review$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='GET'&&/^\/marketing\/launches\/readiness$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/launches\/[A-Za-z0-9_-]+\/territory-action$/.test(path))return 'MANAGE_CAMPAIGN';
 if(method==='POST'&&/^\/marketing\/plans\/closeouts\/[A-Za-z0-9_-]+\/archive$/.test(path))return 'MANAGE_CAMPAIGN';
 // Close-out Y4
  if(method==='GET'&&path==='/marketing/events/handoffs')return 'READ_PORTFOLIO';
  if(method==='POST'&&path==='/marketing/events/handoffs')return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/handoffs\/[A-Za-z0-9_-]+\/accept$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/events\/handoffs\/[A-Za-z0-9_-]+\/budget$/.test(path))return 'READ_PORTFOLIO';
  if(method==='GET'&&path==='/marketing/field/handoffs')return 'READ_PORTFOLIO';
  if(method==='POST'&&path==='/marketing/field/handoffs')return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/handoffs\/[A-Za-z0-9_-]+\/accept$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/field\/handoffs\/[A-Za-z0-9_-]+\/budget$/.test(path))return 'READ_PORTFOLIO';
  if(method==='GET'&&path==='/marketing/engagements/handoffs')return 'READ_PORTFOLIO';
  if(method==='POST'&&path==='/marketing/engagements/handoffs')return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/engagements\/handoffs\/[A-Za-z0-9_-]+\/accept$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/engagements\/handoffs\/[A-Za-z0-9_-]+\/budget$/.test(path))return 'READ_PORTFOLIO';
  if(method==='GET'&&path==='/marketing/engagements/transparency-summary')return 'MANAGE_CAMPAIGN';
 // Close-out Y5
  if(method==='POST'&&/^\/marketing\/company\/context\/import\/preview$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/company\/context\/import\/save$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/company\/context\/review-dates$/.test(path))return 'READ_PORTFOLIO';
  if(method==='GET'&&/^\/marketing\/brand-voice\/guidelines$/.test(path))return 'READ_PORTFOLIO';
  if(method==='GET'&&/^\/marketing\/brand-voice\/guidelines\/[A-Za-z0-9_-]+$/.test(path))return 'READ_PORTFOLIO';
  if(method==='GET'&&/^\/marketing\/brand-voice\/examples$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/brand-voice\/examples\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/brand-voice\/examples\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/brand-voice\/term-proposal$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/trends\/baselines$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/quality\/reconciliation$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/knowledge\/conflicts$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/knowledge\/conflicts$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/knowledge\/conflicts\/[A-Za-z0-9_-]+\/review$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/knowledge\/conflicts\/[A-Za-z0-9_-]+\/(resolve|decide)$/.test(path))return 'MANAGE_TENANT'; // Close-out Z3
  if(method==='GET'&&/^\/marketing\/quality\/operations$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/quality\/cases\/[A-Za-z0-9_-]+\/root-cause$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/quality\/cases\/[A-Za-z0-9_-]+\/effectiveness$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/quality\/safety-procedure$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/quality\/safety-procedure\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/quality\/community\/[A-Za-z0-9_-]+\/safety$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/loyalty\/ledger$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/loyalty\/rewards$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/loyalty\/rewards\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
 // Close-out K9 (fine workflow:view / workflow:manage checked in WorkflowStudioService)
  if(method==='GET'&&(path==='/marketing/studio'||path==='/marketing/studio/runs'))return 'READ_PORTFOLIO';
  // Close-out Z2 (fine workflow:manage checked in WorkflowStudioService)
  if(method==='POST'&&/^\/marketing\/studio\/runs\/[A-Za-z0-9_-]+\/(steps|migrate)$/.test(path))return 'EXECUTE_WORKFLOW';
  if(method==='POST'&&(path==='/marketing/studio/compile'||path==='/marketing/studio/drafts'||path==='/marketing/studio/teams/from-conversation'))return 'EXECUTE_WORKFLOW';
  if(method==='POST'&&/^\/marketing\/studio\/drafts\/[A-Za-z0-9_-]+\/compile$/.test(path))return 'EXECUTE_WORKFLOW';
  if(method==='POST'&&/^\/marketing\/studio\/runs\/[A-Za-z0-9_-]+\/control$/.test(path))return 'EXECUTE_WORKFLOW';
 // Close-out Y2
 if(method==='GET'&&/^\/marketing\/admin\/kits\/installations$/.test(path))return 'READ_TENANCY';
 if(method==='POST'&&/^\/marketing\/admin\/kits\/installations$/.test(path))return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/admin\/kits\/installations\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
 if(method==='GET'&&/^\/marketing\/admin\/imports$/.test(path))return 'READ_TENANCY';
 if(method==='POST'&&/^\/marketing\/admin\/imports$/.test(path))return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/admin\/imports\/[A-Za-z0-9_-]+\/action$/.test(path))return 'MANAGE_TENANT';
 // Close-out Z5b
 if(method==='GET'&&/^\/marketing\/admin\/imports\/[A-Za-z0-9_-]+\/preview$/.test(path))return 'MANAGE_TENANT';
 if((method==='GET'||method==='POST')&&path==='/marketing/admin/subscription/invoices')return 'MANAGE_TENANT';
 if(method==='GET'&&/^\/marketing\/admin\/subscription$/.test(path))return 'READ_TENANCY';
 if(method==='POST'&&/^\/marketing\/admin\/subscription$/.test(path))return 'MANAGE_TENANT';
 if(method==='GET'&&/^\/marketing\/admin\/subscription\/deletion$/.test(path))return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/admin\/subscription\/deletion$/.test(path))return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/admin\/subscription\/deletion\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
 // Close-out Z6b
 if((method==='GET'||method==='POST')&&path==='/marketing/admin/subscription/portable-export')return 'MANAGE_TENANT';
 if(method==='GET'&&/^\/marketing\/admin\/subscription\/portable-export\/[A-Za-z0-9_-]+$/.test(path))return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/admin\/subscription\/export$/.test(path))return 'MANAGE_TENANT';
 if(method==='GET'&&/^\/marketing\/admin\/sla\/calendar$/.test(path))return 'READ_TENANCY';
 if(method==='POST'&&/^\/marketing\/admin\/sla\/calendar$/.test(path))return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/support\/[A-Za-z0-9_-]+\/sla-exception$/.test(path))return 'MANAGE_TENANT';
 if(method==='GET'&&/^\/marketing\/support\/[A-Za-z0-9_-]+\/diagnostics$/.test(path))return 'MANAGE_TENANT';
 // Close-out Z5b
 if(method==='GET'&&/^\/marketing\/kpis\/custom\/[A-Za-z0-9_-]+\/history$/.test(path))return 'READ_PORTFOLIO';
 if(method==='GET'&&path==='/marketing/knowledge/studio')return 'READ_PORTFOLIO';
 if(method==='GET'&&/^\/marketing\/knowledge\/documents\/vault$/.test(path))return 'READ_PORTFOLIO';
 if(method==='POST'&&/^\/marketing\/knowledge\/documents\/vault$/.test(path))return 'MANAGE_TENANT';
 if(method==='GET'&&/^\/marketing\/knowledge\/documents\/vault\/[A-Za-z0-9_-]+\/download$/.test(path))return 'MANAGE_TENANT';
 if(method==='POST'&&/^\/marketing\/knowledge\/documents\/vault\/[A-Za-z0-9_-]+\/ingest$/.test(path))return 'MANAGE_TENANT';
 // Close-out K8
  if(method==='GET'&&/^\/marketing\/collateral\/[A-Za-z0-9_-]+\/compliance$/.test(path))return 'READ_PORTFOLIO';
 // Close-out Y1
  if(method==='GET'&&/^\/marketing\/repurposing$/.test(path))
   return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/repurposing$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/repurposing\/[A-Za-z0-9_-]+\/action$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/repurposing\/source\/[A-Za-z0-9_-]+\/withdraw$/.test(path))
   return 'DECIDE_APPROVAL';
  if(method==='GET'&&/^\/marketing\/localization$/.test(path))
   return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/localization$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/localization\/[A-Za-z0-9_-]+\/action$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/templates$/.test(path))
   return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/templates$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/templates\/[A-Za-z0-9_-]+\/action$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/copy-variants$/.test(path))
   return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/copy-variants$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/copy-variants\/[A-Za-z0-9_-]+\/action$/.test(path))
   return 'MANAGE_CAMPAIGN';
 // Build-24 X3
  if(method==='GET'&&/^\/marketing\/collateral$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/collateral$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/collateral\/[A-Za-z0-9_-]+\/preview$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/collateral\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/collateral\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'DECIDE_APPROVAL';
  if(method==='GET'&&/^\/marketing\/ugc$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/ugc$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/ugc\/[A-Za-z0-9_-]+\/grant$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/ugc\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'DECIDE_APPROVAL';
  if(method==='POST'&&/^\/marketing\/ugc\/[A-Za-z0-9_-]+\/withdraw$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/media\/edit-proposals$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/media\/edit-proposals$/.test(path))return 'MANAGE_CAMPAIGN';
  // Close-out Y6
  if(method==='POST'&&/^\/marketing\/media\/edit-proposals\/[^/]+\/cancel$/.test(path))return 'MANAGE_CAMPAIGN';
 // Build-24 X4
  if(method==='GET'&&/^\/marketing\/admin\/kits$/.test(path))return 'READ_TENANCY';
  if(method==='POST'&&/^\/marketing\/admin\/kits\/preview$/.test(path))return 'READ_TENANCY';
  if(method==='POST'&&/^\/marketing\/admin\/fields$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/admin\/forms\/preview$/.test(path))return 'READ_TENANCY';
  if(method==='POST'&&/^\/marketing\/admin\/releases$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/admin\/releases\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/admin\/releases\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/admin\/imports\/preview$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/support$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/support$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/support\/[A-Za-z0-9_-]+\/action$/.test(path))return 'READ_PORTFOLIO';
 // Build-24 X5
  if(method==='GET'&&/^\/marketing\/workforce$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/workforce\/profiles$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/workforce\/profiles\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/workforce\/profiles\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/workforce\/profiles\/[A-Za-z0-9_-]+\/pause$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/workforce\/examples$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/workforce\/examples\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/workforce\/threads$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/workforce\/threads\/[A-Za-z0-9_-]+\/messages$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/workforce\/threads\/[A-Za-z0-9_-]+\/participants$/.test(path))return 'READ_PORTFOLIO'; // Close-out Z2
  if(method==='POST'&&/^\/marketing\/workforce\/messages\/[A-Za-z0-9_-]+\/confirm$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/workforce\/performance$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/workforce\/runs\/[A-Za-z0-9_-]+\/cancel$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/workforce\/runs\/[A-Za-z0-9_-]+\/control$/.test(path))return 'MANAGE_TENANT'; // Close-out round 2 WF83
  if(method==='GET'&&/^\/marketing\/knowledge\/documents$/.test(path))return 'READ_AUDIT';
  if(method==='POST'&&/^\/marketing\/knowledge\/documents$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/knowledge\/documents\/[A-Za-z0-9_-]+\/review$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/knowledge\/documents\/[A-Za-z0-9_-]+\/revoke$/.test(path))return 'MANAGE_TENANT';
 // Build-24 X6
  if(method==='GET'&&/^\/marketing\/connections$/.test(path))return 'READ_TENANCY';
  if(method==='POST'&&/^\/marketing\/connections\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/connections\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/connections\/[A-Za-z0-9_-]+\/revoke$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/ai-providers$/.test(path))return 'READ_TENANCY';
  if(method==='POST'&&/^\/marketing\/ai-providers\/benchmark$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/leads$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/leads$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/leads\/[A-Za-z0-9_-]+\/action$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/web$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/web\/snapshots$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/web\/snapshots\/[A-Za-z0-9_-]+\/task$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/ads$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/ads\/proposals$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/ads\/proposals\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/education\/preview$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/education\/journeys$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/education\/journeys$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/education\/journeys\/[A-Za-z0-9_-]+\/action$/.test(path))return 'MANAGE_CAMPAIGN';
 // Build-24 X1 — work and planning
  if(method==='GET'&&/^\/marketing\/work$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/work\/catalog$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/work\/requests$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&path==='/marketing/work/requests/intake')return 'READ_PORTFOLIO'; // Close-out round 2 E32 (tasks:view in the service)
  if(method==='POST'&&/^\/marketing\/work\/requests\/[A-Za-z0-9_-]+\/triage$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/work\/tasks$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/work\/tasks\/[A-Za-z0-9_-]+\/edit$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/work\/tasks\/[A-Za-z0-9_-]+\/transition$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/work\/tasks\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/work\/capacity$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/work\/weekly-plan$/.test(path))return 'READ_PORTFOLIO';
  if(method==='GET'&&/^\/marketing\/plans$/.test(path))return 'READ_AUDIT';
  if(method==='POST'&&/^\/marketing\/plans\/lines$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/lines\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/lines\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/purchases$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/quotes$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/po$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/delivery$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/purchases\/[A-Za-z0-9_-]+\/invoice$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='GET'&&/^\/marketing\/goals$/.test(path))return 'READ_AUDIT';
  if(method==='POST'&&/^\/marketing\/goals\/kpis$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/goals\/kpis\/[A-Za-z0-9_-]+\/observe$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/goals\/kpis\/[A-Za-z0-9_-]+\/corrective$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/launches$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/launches\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/launches\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/closeouts$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/closeouts\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_OBJECTIVE';
  if(method==='POST'&&/^\/marketing\/plans\/closeouts\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_OBJECTIVE';
 // Build-24 X2 — events, field and engagement
  if(method==='GET'&&/^\/marketing\/events$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/events$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/[A-Za-z0-9_-]+\/schedule$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/[A-Za-z0-9_-]+\/transition$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/[A-Za-z0-9_-]+\/vendors$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/[A-Za-z0-9_-]+\/registrations$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/[A-Za-z0-9_-]+\/outcomes$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/vendors\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/vendors\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/events\/registrations\/[A-Za-z0-9_-]+\/action$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/field$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/field\/placements$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/stock$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/trade$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/placements\/[A-Za-z0-9_-]+\/evidence$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/stock\/[A-Za-z0-9_-]+\/move$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/stock\/[A-Za-z0-9_-]+\/recall$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/recalls\/[A-Za-z0-9_-]+\/acknowledge$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/engagements$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/engagements$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/engagements\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/engagements\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/engagements\/[A-Za-z0-9_-]+\/contract$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/engagements\/[A-Za-z0-9_-]+\/delivery$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/engagements\/disclosure$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/creators$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/creators\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/creators\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/creators\/[A-Za-z0-9_-]+\/content$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/internal-comms$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/internal-comms\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/internal-comms\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/internal-comms\/[A-Za-z0-9_-]+\/feedback$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/earned-media$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/earned-media$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/earned-media\/[A-Za-z0-9_-]+\/review$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/cofund$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/cofund\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/cofund\/[A-Za-z0-9_-]+\/decide$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/cofund\/[A-Za-z0-9_-]+\/settlement$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/field\/cofund\/[A-Za-z0-9_-]+\/dispute$/.test(path))return 'MANAGE_CAMPAIGN';
 // ── Build-24 K6: company context, brand voice, regulated review, trends, quality ──
 // Coarse floor = the legacy permission behind each route's fine permission (services check the fine one).
 {
  const K6:[string,RegExp,MarketingPermission][]=[
   ['GET',/^\/marketing\/company\/context$/,'READ_PORTFOLIO'],
   ['POST',/^\/marketing\/company\/context(\/[A-Za-z0-9_-]+\/(submit|decide))?$/,'MANAGE_TENANT'],
   ['GET',/^\/marketing\/brand-voice$/,'READ_PORTFOLIO'],
   ['POST',/^\/marketing\/brand-voice\/score$/,'READ_PORTFOLIO'],
   ['POST',/^\/marketing\/brand-voice(\/foundation|\/[A-Za-z0-9_-]+\/(submit|decide))?$/,'MANAGE_CAMPAIGN'],
   ['GET',/^\/marketing\/compliance\/(rulebooks|rulebooks\/starters|rulebook|claims|materials|submissions|materials\/[A-Za-z0-9_-]+\/annotations)$/,'READ_PORTFOLIO'],
   ['POST',/^\/marketing\/compliance\/materials\/[A-Za-z0-9_-]+\/annotations$/,'DECIDE_APPROVAL'],
   ['POST',/^\/marketing\/compliance\/annotations\/[A-Za-z0-9_-]+\/action$/,'MANAGE_CAMPAIGN'],
   ['POST',/^\/marketing\/compliance\/(submissions|submissions\/[A-Za-z0-9_-]+\/status)$/,'MANAGE_TENANT'],
   ['POST',/^\/marketing\/compliance\/check$/,'READ_PORTFOLIO'],
   ['POST',/^\/marketing\/compliance\/rulebooks\/[A-Za-z0-9_-]+\/decide$/,'DECIDE_APPROVAL'],
   ['POST',/^\/marketing\/compliance\/materials\/[A-Za-z0-9_-]+\/decide$/,'DECIDE_APPROVAL'],
   ['POST',/^\/marketing\/compliance\/(rulebooks|rulebooks\/[A-Za-z0-9_-]+\/submit|claims|claims\/[A-Za-z0-9_-]+\/retire|materials\/[A-Za-z0-9_-]+\/withdraw|sweep)$/,'MANAGE_TENANT'],
   ['POST',/^\/marketing\/compliance\/materials(\/[A-Za-z0-9_-]+\/submit)?$/,'MANAGE_CAMPAIGN'],
   ['GET',/^\/marketing\/(trends|competitors)$/,'READ_PORTFOLIO'],
   ['POST',/^\/marketing\/trends\/observations$/,'SUBMIT_EVIDENCE'],
   ['POST',/^\/marketing\/trends\/fast-lane$/,'EXECUTE_WORKFLOW'],
   ['GET',/^\/marketing\/quality\/cases$/,'READ_AUDIT'],
   ['POST',/^\/marketing\/quality\/safety-intake$/,'READ_PORTFOLIO'],
   ['POST',/^\/marketing\/quality\/(cases|cases\/[A-Za-z0-9_-]+\/transition|data-checks)$/,'READ_AUDIT'],
  ];
  const hit=K6.find(([m,re])=>m===method&&re.test(path));
  if(hit)return hit[2];
 }
 if(method==='GET'&&path==='/marketing/dashboards/ai-usage')return 'READ_AUDIT';
 if(method==='GET'&&/^\/marketing\/dashboards\/(executive|campaigns|approvals|workload|layouts)$/.test(path)||method==='POST'&&path==='/marketing/dashboards/layouts')return 'READ_PORTFOLIO';
 if(method==='POST'&&path==='/marketing/dashboards/layouts/shared')return 'MANAGE_CAMPAIGN';
 if(method==='GET'&&['/marketing/admin/settings','/marketing/admin/settings/schema'].includes(path)||method==='POST'&&path==='/marketing/admin/settings/update')return 'READ_PORTFOLIO';
 if(method==='GET'&&['/marketing/admin/settings/claims-review','/marketing/admin/integrations-overview'].includes(path))return 'READ_TENANCY';
 if(method==='GET'&&['/marketing/admin/audit','/marketing/admin/audit/export'].includes(path))return 'READ_AUDIT';
  if(method==='GET'&&/^\/marketing\/journeys\/[A-Za-z0-9_-]+$/.test(path))
   return 'READ_AUDIT';
  if(method==='GET'&&/^\/marketing\/journeys\/[A-Za-z0-9_-]+\/dossier$/.test(path))
   return 'READ_AUDIT';
  if(/^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/channel-plans\/[A-Za-z0-9_-]+\/rehearse$/.test(path)&&method==='POST')return 'MANAGE_CAMPAIGN';
  if(/^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/channel-plans$/.test(path)&&method==='GET')return 'READ_AUDIT';
  if(/^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/channel-plans$/.test(path)&&method==='POST')return 'MANAGE_CAMPAIGN';
  if(path==='/marketing/products/synthetic-price-proposals'&&method==='POST')return 'MANAGE_CAMPAIGN';
  if(path==='/marketing/products/synthetic-price-proposals'&&method==='GET')return 'READ_AUDIT';
  if(method==='POST'&&path==='/marketing/performance/experiments')return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/performance\/experiments\/[A-Za-z0-9_-]+$/.test(path))return 'READ_AUDIT';
  if(method==='GET'&&path==='/marketing/performance/forms')return 'READ_AUDIT';
  if(method==='POST'&&path==='/marketing/performance/forms')return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/performance\/forms\/[A-Za-z0-9_-]+\/submit$/.test(path))return 'SUBMIT_EVIDENCE';
  if(method==='POST'&&/^\/marketing\/performance\/submissions\/[A-Za-z0-9_-]+\/qualification$/.test(path))return 'SUBMIT_EVIDENCE';
  if(method==='GET'&&path==='/marketing/learning/watches')return 'READ_AUDIT';
  if(method==='POST'&&(path==='/marketing/learning/watches'||/^\/marketing\/learning\/watches\/[A-Za-z0-9_-]+\/transition$/.test(path)))return 'DECIDE_APPROVAL';
  if((method==='GET'||method==='POST')&&path==='/marketing/social/cases')
   return 'ASSESS';
  if(method==='POST'&&/^\/marketing\/social\/cases\/[A-Za-z0-9_-]+\/transition$/.test(path))
   return 'ASSESS'; // manager-only actions are additionally checked in the case service
  if(method==='POST'&&path==='/marketing/social/discussions/triage-preview')
   return 'ASSESS';
  if(method==='POST'&&(/^\/marketing\/assets\/[A-Za-z0-9_-]+\/offline-motion-video$/.test(path)||/^\/marketing\/media\/evidence\/[A-Za-z0-9_-]+\/verify-motion-video$/.test(path)))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/assets\/revisions\/[A-Za-z0-9_-]+\/motion-video-preview$/.test(path))return 'READ_PORTFOLIO';
  // Close-out Z3 (fine creative:view checked in Y6RenderingService)
  if(method==='GET'&&/^\/marketing\/assets\/[A-Za-z0-9_-]+\/where-used$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/assets\/[A-Za-z0-9_-]+\/offline-layered-revisions$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/assets\/revisions\/[A-Za-z0-9_-]+\/layered-preview$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&(path==='/marketing/assets/offline-raster'||
    /^\/marketing\/assets\/[A-Za-z0-9_-]+\/offline-revisions$/.test(path)))
   return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/assets\/revisions\/[A-Za-z0-9_-]+\/offline-preview$/.test(path))
   return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/media\/evidence\/[A-Za-z0-9_-]+\/verify-offline$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/agents\/manifests\/baseline\/[A-Za-z0-9_-]+$/.test(path))
   return 'READ_TENANCY';
  if(method==='GET'&&path==='/marketing/agents/specialists')return 'READ_TENANCY';
  if(method==='POST'&&['/marketing/agents/specialists','/marketing/agents/specialists/rehearse','/marketing/agents/specialists/execute-rehearsal','/marketing/agents/specialists/execute-batch','/marketing/agents/specialists/allocation-preview','/marketing/agents/specialists/allocation-request','/marketing/agents/specialists/disclosure'].includes(path))return 'MANAGE_TENANT';
  if(method==='GET'&&path==='/marketing/agents/manifests')return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/agents/manifests'||
    path==='/marketing/agents/manifests/preview'||path==='/marketing/agents/team-preview'||
    /^\/marketing\/agents\/manifests\/[^/]+\/(approve|activate|revoke|rollback)$/.test(path)))
   return 'MANAGE_TENANT';
  if(method==='GET'&&path==='/marketing/tools/registrations')return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/tools/registrations'||
   (path.startsWith('/marketing/tools/registrations/') &&
    path.split('/').length===6 &&
    ['approve','revoke','inspect'].includes(path.split('/')[5]??'') &&
    !!path.split('/')[4])))
   return 'MANAGE_TENANT';
  if(method==='GET'&&['/marketing/integrations/trials/catalog','/marketing/integrations/trials/history'].includes(path))return 'READ_TENANCY';
  if(method==='GET'&&path==='/marketing/integrations/live-connectors')return 'READ_TENANCY';
  // E09/E20 source authority: the coarse floor; the service enforces integrations:view / integrations:manage.
  if(method==='GET'&&path==='/marketing/source-authority')return 'READ_TENANCY';
  if(method==='POST'&&/^\/marketing\/source-authority\/[^/]+\/(request|withdraw)$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&path==='/marketing/integrations/trials/run')return 'MANAGE_TENANT';
  if(method==='GET'&&(
    path==='/marketing/integrations/catalog'||
    path==='/marketing/integrations'||/^\/marketing\/integrations\/[^/]+$/.test(path)))
   return 'READ_TENANCY';
  if(method==='GET'&&/^\/marketing\/integrations\/[^/]+\/health$/.test(path))return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/integrations'||
    /^\/marketing\/integrations\/[^/]+\/(suspend|revoke)$/.test(path)))
   return 'MANAGE_TENANT';
  if(method==='GET'&&(path==='/marketing/media/evidence'||
    /^\/marketing\/media\/evidence\/[^/]+$/.test(path)))
   return 'READ_TENANCY';
  if(method==='POST'&&/^\/marketing\/media\/evidence\/[^/]+\/revoke$/.test(path))
   return 'MANAGE_TENANT';
  if(/^\/marketing\/audience\/loyalty\/[A-Za-z0-9_-]+$/.test(path)&&method==='GET')return 'READ_TENANCY';
  if(path==='/marketing/audience/loyalty'&&method==='POST')return 'MANAGE_TENANT';
  if(path==='/marketing/audience/message-rehearsals'&&method==='GET')return 'READ_TENANCY';
  if(path==='/marketing/audience/message-rehearsals'&&method==='POST')return 'MANAGE_TENANT';
  if(method==='GET'&&path==='/marketing/audience/synthetic-contacts')return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/audience/synthetic-contacts'||
    /^\/marketing\/audience\/synthetic-contacts\/[^/]+\/consent$/.test(path)))
   return 'MANAGE_TENANT';
  if(method==='GET'&&path==='/marketing/email/simulations')return 'READ_TENANCY';
  if(method==='POST'&&path==='/marketing/email/simulations')return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/calendar\/(observances|observances\/ics|industry-packs)$/.test(path))return 'READ_PORTFOLIO';
  if(path==='/marketing/workspace/layout'&&method==='GET')return 'READ_PORTFOLIO';
  if(path==='/marketing/workspace/layout'&&method==='POST')return 'MANAGE_TENANT';
  // K2: personal inbox and read-only reports; fine permissions are re-checked per report in ReportingService.
  if(/^\/marketing\/notifications(\/unread-count|\/preferences)?$/.test(path)&&method==='GET')return 'READ_PORTFOLIO';
  if(/^\/marketing\/notifications\/(read|preferences)$/.test(path)&&method==='POST')return 'READ_PORTFOLIO';
  // Part XV C9c (WF75): report templates; reports:view/manage and source permissions are re-checked in ReportingService.
  if(method==='GET'&&/^\/marketing\/reports\/templates\/[A-Za-z0-9_-]{1,128}\/run$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/reports\/templates(\/[A-Za-z0-9_-]{1,128}\/action)?$/.test(path))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&/^\/marketing\/reports(\/schedules|\/[a-z0-9-]{3,64}(\/csv)?)?$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/reports\/schedules(\/[A-Za-z0-9_-]{1,128}\/disable)?$/.test(path))return 'MANAGE_CAMPAIGN';
  // K3: drafting runs an agent (EXECUTE_WORKFLOW); reading drafts, AI status and the brief is portfolio-level. Fine checks in services.
  if(method==='GET'&&/^\/marketing\/(ai\/status|brief\/daily|drafts|drafts\/[A-Za-z0-9_-]{1,128})$/.test(path))return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/(drafts\/generate|drafts\/[A-Za-z0-9_-]{1,128}\/(revise|archive)|calendar\/plan-proposals)$/.test(path))return 'EXECUTE_WORKFLOW';
  // Close-out round 2 (E07/E08)
  if(method==='GET'&&path==='/marketing/publications/reschedules')return 'READ_PORTFOLIO';
  if(method==='POST'&&(path==='/marketing/publications/reschedules'||path==='/marketing/publications/reschedules/propose'))return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&path==='/marketing/publications/editorial-calendar/brands')return 'READ_AUDIT';
  if(method==='GET'&&path==='/marketing/publications/creative-choices')return 'MANAGE_CAMPAIGN';
  if(method==='GET'&&path==='/marketing/publications')return 'READ_PORTFOLIO';
  if(method==='GET'&&/^\/marketing\/publications\/[^/]+$/.test(path))return 'READ_AUDIT';
  if(method==='GET'&&/^\/marketing\/publications\/[^/]+\/(preflight|performance|reconciliation|release-readiness)$/.test(path))
   return 'READ_AUDIT';
  if(method==='POST'&&path==='/marketing/publications')return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/publications\/[^/]+\/simulate$/.test(path))
   return 'EXECUTE_WORKFLOW';
  // E16 live connectors (off by default; the service re-checks the five-condition gate)
  if(method==='POST'&&/^\/marketing\/publications\/[^/]+\/live-(dispatch|readback)$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/publications\/[^/]+\/cancel$/.test(path))
   return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/publications\/[^/]+\/dispatch-hold$/.test(path))
   return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/publications\/[^/]+\/dispatch-reservation(?:\/expire)?$/.test(path))
   return 'MANAGE_TENANT';
  if(method==='GET'&&/^\/marketing\/publications\/[^/]+\/dispatch-reservation$/.test(path))
   return 'READ_AUDIT';
  if(method==='GET'&&(
    path==='/marketing/assets'||/^\/marketing\/assets\/[^/]+$/.test(path)))
   return 'READ_PORTFOLIO';
  if(method==='GET'&&/^\/marketing\/assets\/approvals\/[^/]+$/.test(path))
   return 'READ_APPROVALS';
  if(method==='POST'&&(path==='/marketing/assets'||
    /^\/marketing\/assets\/[^/]+\/revisions$/.test(path)||
    /^\/marketing\/assets\/revisions\/[^/]+\/submit-approval$/.test(path)))
   return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&/^\/marketing\/assets\/revisions\/[^/]+\/rights-review$/.test(path))
   return 'DECIDE_APPROVAL';
  if(path==='/marketing/tenancy/offline-subscription'&&method==='GET')return 'READ_TENANCY';
  if(path==='/marketing/tenancy/offline-subscription'&&method==='POST')return 'MANAGE_TENANT';
  if(path==='/marketing/tenancy/activation-reviews'&&method==='GET')return 'READ_TENANCY';
  if(path==='/marketing/tenancy/activation-reviews'&&method==='POST')return 'MANAGE_TENANT';
  if(method==='GET'&&path==='/marketing/tenancy/roles')return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/tenancy/roles'||
   path==='/marketing/tenancy/roles/assign'||
   /^\/marketing\/tenancy\/roles\/[^/]+\/disable$/.test(path)))
   return 'MANAGE_TENANT';
  if(method==='GET'&&
   /^\/marketing\/tenancy\/clients\/[A-Za-z0-9_-]+\/brands\/[A-Za-z0-9_-]+\/campaigns(?:\/[A-Za-z0-9_-]+)?$/.test(path))
   return 'READ_PORTFOLIO';
  // G1-002: the brand list is read-level; the controller narrows it to the caller's authorized brands.
  if(method==='GET'&&path==='/marketing/tenancy/brands')return 'READ_PORTFOLIO';
  if(method==='GET'&&path==='/marketing/tenancy/agency-grants')return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/tenancy/brands'||
      path==='/marketing/tenancy/agency-grants'||
      /^\/marketing\/tenancy\/agency-grants\/[^/]+\/revoke$/.test(path)))
   return 'MANAGE_TENANT';
  if(method==='GET'&&(path==='/marketing/performance/observations'||/^\/marketing\/performance\/campaigns\/[^/]+$/.test(path)))return 'READ_AUDIT';
  if(method==='POST'&&path==='/marketing/performance/ingest')return 'SUBMIT_EVIDENCE';
  if(method==='POST'&&path==='/marketing/performance/connector-sync')return 'MANAGE_CAMPAIGN';
  if(method==='POST'&&path==='/marketing/performance/review')return 'DECIDE_APPROVAL';
  if(method==='GET'&&(path==='/marketing/command-center'||/^\/marketing\/command-center\/incidents\/(BRAIN_NEEDS_INTERVENTION|BRAIN_STALE|OUTBOX_DEAD_LETTER)$/.test(path)))return 'READ_AUDIT';
  if(method==='POST'&&/^\/marketing\/command-center\/incidents\/(BRAIN_STALE|BRAIN_NEEDS_INTERVENTION|OUTBOX_DEAD_LETTER)\/[^/]+\/acknowledge$/.test(path))return 'DECIDE_APPROVAL';
  if(method==='POST'&&/^\/marketing\/command-center\/incidents\/OUTBOX_DEAD_LETTER\/[A-Za-z0-9_-]+\/replay$/.test(path))return 'MANAGE_TENANT';
  if(method==='GET'&&(path==='/marketing/brand/active'||path==='/marketing/brand/revisions'))return 'READ_AUDIT';
  if(method==='POST'&&(path==='/marketing/brand/propose'||path==='/marketing/brand/decide'))return 'DECIDE_APPROVAL';
  if (method === 'GET' && ['/marketing/me','/marketing/me/permissions'].includes(path)) return null;
  if((method==='POST'&&path==='/marketing/sessions/email')||((method==='POST'||method==='GET')&&path==='/marketing/me/email-access'))return null;
  // R5b (WF22): your own sessions.
  if(method==='GET'&&path==='/marketing/me/sessions')return null;
  if(method==='POST'&&/^\/marketing\/me\/sessions\/[A-Za-z0-9_-]{1,128}\/revoke$/.test(path))return null;
  // R5b (WF01, E25, E47): organization structure, invitation lifecycle and approval cover.
  if(method==='GET'&&path==='/marketing/admin/org-structure')return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/admin/org-units'||/^\/marketing\/admin\/org-units\/[A-Za-z0-9_-]+\/archive$/.test(path)||
   /^\/marketing\/admin\/users\/[A-Za-z0-9_-]+\/(reporting|invitation\/resend|invitation\/revoke|sessions\/revoke)$/.test(path)))return 'MANAGE_TENANT';
  if(method==='GET'&&path==='/marketing/approvals/delegations')return 'READ_APPROVALS';
  // R5b (WF85, WF01): agent turnaround and spend; the agency's own client list.
  if(method==='GET'&&path==='/marketing/agents/sla')return 'READ_PORTFOLIO';
  if(method==='GET'&&path==='/marketing/tenancy/agency-clients')return 'READ_PORTFOLIO';
  if(method==='POST'&&/^\/marketing\/tenancy\/agency-clients\/[A-Za-z0-9_-]{1,128}\/accept$/.test(path))return 'MANAGE_TENANT';
  if(method==='POST'&&(path==='/marketing/approvals/delegations'||/^\/marketing\/approvals\/delegations\/[A-Za-z0-9_-]+\/revoke$/.test(path)))return 'DECIDE_APPROVAL';
  if(method==='GET'&&['/marketing/admin/users','/marketing/admin/roles'].includes(path))return 'READ_TENANCY';
  if(method==='GET'&&path==='/marketing/admin/rules')return 'READ_APPROVALS';
  // Part XVI C11b (WF99)
  if(method==='GET'&&(path==='/marketing/automation/rules'||/^\/marketing\/automation\/rules\/[A-Za-z0-9_-]{1,128}\/dry-run$/.test(path)))return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/automation/rules'||/^\/marketing\/automation\/rules\/[A-Za-z0-9_-]{1,128}\/(update|action)$/.test(path)))return 'MANAGE_TENANT';
  if(method==='POST'&&(['/marketing/admin/users/invite','/marketing/admin/roles','/marketing/admin/rules'].includes(path)||/^\/marketing\/admin\/users\/[A-Za-z0-9_-]+\/(role|disable|enable|brands)$/.test(path)||/^\/marketing\/admin\/roles\/[A-Za-z0-9_-]+\/(update|disable)$/.test(path)||/^\/marketing\/admin\/rules\/[A-Za-z0-9_-]+\/update$/.test(path)))return 'MANAGE_TENANT';
  if (method === 'POST' && (path === '/marketing/sessions' || path === '/marketing/sessions/revoke')) return null;
  if(method==='GET'&&(
   path==='/marketing/learning/memories'||
   path==='/marketing/learning/knowledge/feedback'||
   /^\/marketing\/learning\/graph\/[^/]+$/.test(path)
  ))return 'READ_AUDIT';
  if(method==='POST'&&(
   path==='/marketing/learning/graph'||
   path==='/marketing/learning/memories'||
   path==='/marketing/learning/knowledge/feedback'||
   path==='/marketing/learning/knowledge/evaluate'||
   /^\/marketing\/learning\/(graph|memories)\/[^/]+\/(review|revoke)$/.test(path)
  ))return 'MANAGE_TENANT';
  if(method==='GET'&&path==='/marketing/learning/knowledge')return 'READ_AUDIT';
  if(method==='POST'&&(path==='/marketing/learning/knowledge/search'||
    path==='/marketing/learning/knowledge/agent-context-preview'))return 'READ_AUDIT';
  if(method==='POST'&&(path==='/marketing/learning/knowledge'||
    /^\/marketing\/learning\/knowledge\/[^/]+\/(review|revoke|promote)$/.test(path)))
   return 'MANAGE_TENANT';
  if (method === 'GET' && (path === '/marketing/learning/signals' || path === '/marketing/learning/proposals' || path === '/marketing/learning/trends')) return 'READ_AUDIT';
  if (method === 'POST' && (path === '/marketing/learning/skills/evaluate' || path === '/marketing/learning/skills/decide')) return 'DECIDE_APPROVAL';
  if (method === 'POST' && path === '/marketing/learning/discover') return 'SUBMIT_EVIDENCE';
  if (method === 'POST' && path === '/marketing/learning/signals') return 'SUBMIT_EVIDENCE';
  if (method === 'POST' && (path === '/marketing/learning/verify' || path === '/marketing/learning/proposals')) return 'DECIDE_APPROVAL';
  if (method === 'GET' && (path === '/marketing/brain/runs' || /^\/marketing\/brain\/runs\/[^/]+$/.test(path) || /^\/marketing\/brain\/runs\/[^/]+\/recovery$/.test(path))) return 'READ_AUDIT';
  if (method === 'POST' && /^\/marketing\/brain\/runs\/[^/]+\/(quarantine|cancel)$/.test(path)) return 'DECIDE_APPROVAL';
  if (method === 'POST' && /^\/marketing\/brain\/runs\/[^/]+\/execute$/.test(path)) return 'EXECUTE_WORKFLOW';
  if (method === 'POST' && path === '/marketing/brain/runs') return 'EXECUTE_WORKFLOW';
  if(method==='GET'&&(path==='/marketing/architecture/readiness'||
    /^\/marketing\/architecture\/runs\/[^/]+\/recovery$/.test(path)))
    return 'READ_AUDIT';
  if(method==='GET'&&path==='/marketing/architecture/deployments')return 'READ_TENANCY';
  if(method==='POST'&&(path==='/marketing/architecture/deployments'||
    /^\/marketing\/architecture\/deployments\/[^/]+\/(approve|activate|revoke)$/.test(path)))
   return 'MANAGE_TENANT';
  if((method==='GET'&&/^\/marketing\/architecture\/series\/[^/]+$/.test(path))||(method==='POST'&&/^\/marketing\/architecture\/series\/[^/]+\/cancel$/.test(path)))return 'MANAGE_TENANT';
  if(method==='POST'&&(path==='/marketing/architecture/runs'||
    /^\/marketing\/architecture\/runs\/[^/]+\/tick$/.test(path)))
   return 'EXECUTE_WORKFLOW';
  if (method === 'GET' && path === '/marketing/architecture/blueprint') return 'READ_AUDIT';
  if (method === 'POST' && path === '/marketing/architecture/blueprint/simulate') return 'EXECUTE_WORKFLOW';
  if (method === 'GET' && path === '/marketing/brain/plan') return 'READ_AUDIT';
  if (method === 'GET' && path === '/marketing/brain/wiring') return 'READ_PORTFOLIO'; // Build-24 K7, fine agents:view
  if (method === 'POST' && path === '/marketing/brain/assess') return 'EXECUTE_WORKFLOW';
  if (method === 'GET' && path === '/marketing/approvals/my-workflow-requests') return 'READ_PORTFOLIO';
  if (method === 'GET' && path === '/marketing/approvals/pending') return 'READ_APPROVALS';
  if (method === 'POST' && path === '/marketing/approvals/decide') return 'DECIDE_APPROVAL';
  if (method === 'POST' && /^\/marketing\/approvals\/[A-Za-z0-9_-]+\/uncertain$/.test(path)) return 'DECIDE_APPROVAL'; // Close-out round 2 WF80
  if (method === 'GET' && path === '/marketing/objectives/quarterly') return 'READ_PORTFOLIO';
  if(method==='POST'&&(path==='/marketing/objectives/quarterly/rollover'||/^\/marketing\/objectives\/[A-Za-z0-9_-]{1,128}\/review$/.test(path)))return 'MANAGE_OBJECTIVE';
  // Part XVIII E54 annual plan: the service enforces budget:view, budget:manage and campaign:approve, and a different decider
  if (method === 'GET' && (path === '/marketing/annual-plan' || path === '/marketing/annual-plan/my-targets')) return 'READ_PORTFOLIO';
  // WF115: producing a draft for a target runs an agent; fine checks (agents:run, target role) are in the service.
  if (method === 'POST' && /^\/marketing\/annual-plan\/targets\/[A-Za-z0-9_-]{1,128}\/produce$/.test(path)) return 'EXECUTE_WORKFLOW';
  if (method === 'POST' && (path === '/marketing/annual-plan/draft' || /^\/marketing\/annual-plan\/[A-Za-z0-9_-]{1,128}\/review$/.test(path))) return 'MANAGE_OBJECTIVE';
  if (method === 'POST' && path === '/marketing/objectives') return 'MANAGE_OBJECTIVE';
  if (method === 'POST' && path === '/marketing/campaigns') return 'MANAGE_CAMPAIGN';
  if (method === 'POST' && path === '/marketing/campaigns/transition') return 'MANAGE_CAMPAIGN';
  // Close-out round 2 (E06): campaign strategy plans (fine permissions campaign:view / campaign:edit / campaign:approve in the service).
  if (method === 'GET' && /^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/strategy$/.test(path)) return 'READ_PORTFOLIO';
  // Part XV (E23/WF11): results → strategy proposal (preview; save as a governed DRAFT).
  if (method === 'GET' && /^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/strategy\/results-proposal$/.test(path)) return 'READ_PORTFOLIO';
  if (method === 'POST' && /^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/strategy\/results-proposal$/.test(path)) return 'MANAGE_CAMPAIGN';
  // Campaign lifecycle wiring: phase, next action and gate status.
  if (method === 'GET' && /^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/phase$/.test(path)) return 'READ_PORTFOLIO';
  if (method === 'GET' && path === '/marketing/campaigns/portfolio') return 'READ_PORTFOLIO';
  if (method === 'POST' && /^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/strategy(\/[A-Za-z0-9_-]+\/submit)?$/.test(path)) return 'MANAGE_CAMPAIGN';
  if (method === 'POST' && /^\/marketing\/campaigns\/[A-Za-z0-9_-]+\/strategy\/[A-Za-z0-9_-]+\/decide$/.test(path)) return 'DECIDE_APPROVAL';
  if (method === 'POST' && path === '/marketing/requests') return 'ASSESS';
  if (method === 'POST' && path === '/marketing/workflows') return 'EXECUTE_WORKFLOW';
  if (method === 'POST' && /^\/marketing\/workflows\/[^/]+\/resume$/.test(path)) return 'RESUME_WORKFLOW';
  if (method === 'GET' && (path === '/marketing/operations/delivery'||path === '/marketing/operations/workers'||path === '/marketing/operations/readiness')) return 'READ_AUDIT';
  // Close-out Z7b
  if(method==='GET'&&(path==='/marketing/agents/runtime-studio'||path==='/marketing/studio/kit-packages'))
   return 'READ_PORTFOLIO';
  if(method==='POST'&&(path==='/marketing/agents/runtime-studio/rollouts'||
    /^\/marketing\/agents\/runtime-studio\/([A-Za-z0-9_-]+\/policy|teaching\/[A-Za-z0-9_-]+)$/.test(path)))
   return 'MANAGE_TENANT';
  if(method==='POST'&&/^\/marketing\/agents\/runtime-studio\/rollouts\/[A-Za-z0-9_-]+$/.test(path))
   return 'DECIDE_APPROVAL';
  if(method==='POST'&&(path==='/marketing/studio/kit-packages'||
    /^\/marketing\/studio\/kit-packages\/(compile\/[A-Za-z0-9_-]+|[A-Za-z0-9_-]+\/(sandbox|draft))$/.test(path)))
   return 'EXECUTE_WORKFLOW';
  // Close-out Z7
  if (method==='GET'&&path==='/marketing/agents/workforce-runtime')return 'READ_PORTFOLIO';
  if (method === 'GET' && ((path === '/marketing/agents/operations' || path === '/marketing/agents/budget') || /^\/marketing\/agents\/executions\/[^/]+$/.test(path))) return 'READ_AUDIT';
  if (method === 'GET' && /^\/marketing\/campaigns\/[^/]+$/.test(path)) return 'READ_AUDIT';
  if (method === 'GET' && (
    ['/marketing/overview','/marketing/campaigns','/marketing/objectives','/marketing/products','/marketing/workflows','/marketing/agents','/marketing/agents/executions'].includes(path) ||
    /^\/marketing\/workflows\/[^/]+$/.test(path)
  )) return 'READ_PORTFOLIO';
  throw new ForbiddenException('Marketing route is not in the permission registry');
}

/** Narrow OIDC write permissions for creator-owned routes. Their owners still enforce record scope and review authority. */
export function creatorRoutePermission(method:string,path:string):PermissionId|null{
 if(method!=='POST')return null;
 if(/^\/marketing\/motion\/(projects|tracks|projects\/[A-Za-z0-9_-]+\/(compile|submit))$/.test(path)||
    /^\/marketing\/copy-variants(?:\/[A-Za-z0-9_-]+\/action)?$/.test(path)||
    /^\/marketing\/assets(?:\/offline-raster|\/[A-Za-z0-9_-]+\/(revisions|offline-revisions|offline-layered-revisions)|\/revisions\/[A-Za-z0-9_-]+\/submit-approval)?$/.test(path))return 'creative:edit';
 if(/^\/marketing\/collateral(?:\/[A-Za-z0-9_-]+\/submit)?$/.test(path))return 'collateral:edit';
 if(path==='/marketing/media/edit-proposals')return 'media:edit';
 if(/^\/marketing\/drafts\/(generate|[A-Za-z0-9_-]{1,128}\/(revise|archive))$/.test(path))return 'agents:run';
 return null;
}
