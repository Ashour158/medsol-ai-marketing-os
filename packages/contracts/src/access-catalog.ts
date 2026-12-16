/**
 * Launch contract L1 — fine-grained permission catalog and role templates.
 *
 * Shared by API (enforcement), web (tab visibility) and admin UI (role editor).
 * Every fine permission maps to the legacy coarse `MarketingPermission` that
 * the API already enforces, so enforcement can migrate route by route without
 * ever being looser than today. UI visibility is never authorization.
 */
export const LEGACY_PERMISSIONS=['READ_TENANCY','MANAGE_TENANT','READ_PORTFOLIO','READ_APPROVALS','READ_AUDIT','ASSESS',
 'SUBMIT_EVIDENCE','EXECUTE_WORKFLOW','RESUME_WORKFLOW','MANAGE_CAMPAIGN','MANAGE_OBJECTIVE','DECIDE_APPROVAL'] as const;
export type LegacyPermission=typeof LEGACY_PERMISSIONS[number];

export type PermissionRisk='LOW'|'MEDIUM'|'HIGH'|'CRITICAL';
export interface PermissionDefinition{
 id:string;module:string;label:string;risk:PermissionRisk;
 /** Coarse permission the API checks today; the fine permission can only narrow it. */
 legacy:LegacyPermission;
 /** HIGH/CRITICAL changes need admin re-authentication and are audited. */
 reauthToGrant:boolean;
}
const perm=(id:string,label:string,risk:PermissionRisk,legacy:LegacyPermission):PermissionDefinition=>
 ({id,module:id.split(':')[0]!,label,risk,legacy,reauthToGrant:risk==='HIGH'||risk==='CRITICAL'});

export const PERMISSION_CATALOG:readonly PermissionDefinition[]=[
 perm('dashboard:view','View dashboards','LOW','READ_PORTFOLIO'),
 perm('dashboard:manage','Create and share dashboards','MEDIUM','MANAGE_CAMPAIGN'),
 perm('calendar:view','View marketing moments and editorial calendars','LOW','READ_PORTFOLIO'),
 perm('calendar:manage','Manage custom calendar moments','MEDIUM','MANAGE_CAMPAIGN'),
 perm('campaign:view','View campaigns and objectives','LOW','READ_PORTFOLIO'),
 perm('campaign:edit','Create and edit campaigns, briefs and plans','MEDIUM','MANAGE_CAMPAIGN'),
 perm('campaign:approve','Approve campaigns','HIGH','DECIDE_APPROVAL'),
 perm('creative:view','View creative assets','LOW','READ_PORTFOLIO'),
 perm('creative:edit','Create and revise creative assets','MEDIUM','MANAGE_CAMPAIGN'),
 perm('creative:approve','Approve creative revisions','HIGH','DECIDE_APPROVAL'),
 perm('claims:review','Review regulated or sensitive claims','HIGH','DECIDE_APPROVAL'),
 perm('social:view','View social publishing and community','LOW','READ_PORTFOLIO'),
 perm('social:schedule','Prepare and schedule approved social posts','MEDIUM','MANAGE_CAMPAIGN'),
 perm('email:view','View email programs','LOW','READ_PORTFOLIO'),
 perm('email:manage','Prepare email programs and audiences','MEDIUM','MANAGE_CAMPAIGN'),
 perm('email:release','Release approved email sends','CRITICAL','DECIDE_APPROVAL'),
 perm('analytics:view','View performance and analytics','LOW','READ_PORTFOLIO'),
 perm('reports:view','View and download reports','LOW','READ_PORTFOLIO'),
 perm('reports:manage','Create report schedules and subscriptions','MEDIUM','MANAGE_CAMPAIGN'),
 perm('notifications:view','Use the personal notification inbox','LOW','READ_PORTFOLIO'),
 perm('notifications:manage','Manage organization notification rules and channels','HIGH','MANAGE_TENANT'),
 perm('agents:view','View agents, runs and outputs','LOW','READ_PORTFOLIO'),
 perm('agents:run','Run agents and brain plans','MEDIUM','EXECUTE_WORKFLOW'),
 perm('agents:manage','Configure and release agents','HIGH','MANAGE_TENANT'),
 perm('workflow:view','View workflows and tasks','LOW','READ_PORTFOLIO'),
 perm('workflow:manage','Design and operate workflows','HIGH','EXECUTE_WORKFLOW'),
 perm('tasks:view','View own and team work items','LOW','READ_PORTFOLIO'),
 perm('tasks:manage','Assign and manage team work items','MEDIUM','MANAGE_CAMPAIGN'),
 perm('knowledge:view','View knowledge and evidence','LOW','READ_PORTFOLIO'),
 perm('knowledge:manage','Ingest and review knowledge','MEDIUM','SUBMIT_EVIDENCE'),
 perm('budget:view','View marketing plans and budgets','MEDIUM','READ_AUDIT'),
 perm('budget:manage','Edit plans and budget allocations','HIGH','MANAGE_OBJECTIVE'),
 perm('approvals:view','View the approval queue','LOW','READ_APPROVALS'),
 perm('approvals:decide','Decide workflow and governed approvals assigned to you (never your own submissions)','HIGH','DECIDE_APPROVAL'),
 perm('integrations:view','View integrations','MEDIUM','READ_TENANCY'),
 perm('integrations:manage','Connect, suspend and revoke integrations','CRITICAL','MANAGE_TENANT'),
 perm('users:view','View users','MEDIUM','READ_TENANCY'),
 perm('users:manage','Invite, disable and assign users','CRITICAL','MANAGE_TENANT'),
 perm('roles:manage','Create and change roles','CRITICAL','MANAGE_TENANT'),
 perm('rules:manage','Manage approval and policy rules','CRITICAL','MANAGE_TENANT'),
 perm('settings:view','View organization settings','MEDIUM','READ_TENANCY'),
 perm('settings:manage','Change organization settings and feature switches','CRITICAL','MANAGE_TENANT'),
 perm('tabs:manage','Manage workspace tabs and layouts','HIGH','MANAGE_TENANT'),
 perm('audit:view','View audit trail','MEDIUM','READ_AUDIT'),
 perm('operations:view','View operations, incidents and health','MEDIUM','READ_AUDIT'),
 perm('operations:manage','Operate incidents and kill switches','CRITICAL','MANAGE_TENANT'),
 // Build-24 (blueprint v2.3–v2.5) modules. Each maps to an existing coarse permission and can only narrow it.
 perm('company:view','View the company profile and marketing context','LOW','READ_PORTFOLIO'),
 perm('company:manage','Run company setup and change the marketing context','HIGH','MANAGE_TENANT'),
 perm('brand:view','View brand kits and voice profiles','LOW','READ_PORTFOLIO'),
 perm('brand:manage','Edit brand kits, brand builder and voice profiles','HIGH','MANAGE_CAMPAIGN'),
 perm('compliance:view','View regulated rulebooks, claim references and material status','MEDIUM','READ_PORTFOLIO'),
 perm('compliance:manage','Manage rulebooks, claim references and material withdrawal','CRITICAL','MANAGE_TENANT'),
 perm('trends:view','View trend radar and competitor benchmarks','LOW','READ_PORTFOLIO'),
 perm('trends:manage','Record trend and competitor observations','MEDIUM','SUBMIT_EVIDENCE'),
 perm('events:view','View events, webinars and their budgets','LOW','READ_PORTFOLIO'),
 perm('events:manage','Plan events, checklists and vendor selection','MEDIUM','MANAGE_CAMPAIGN'),
 perm('field:view','View offline, trade and field marketing and materials stock','LOW','READ_PORTFOLIO'),
 perm('field:manage','Manage offline placements, field materials and samples','MEDIUM','MANAGE_CAMPAIGN'),
 perm('engagements:view','View professional and opinion-leader engagements','MEDIUM','READ_PORTFOLIO'),
 perm('engagements:manage','Plan and record professional engagements and disclosures','HIGH','MANAGE_CAMPAIGN'),
 perm('collateral:view','View flyers, brochures and presentations','LOW','READ_PORTFOLIO'),
 perm('collateral:edit','Create and export collateral and presentations','MEDIUM','MANAGE_CAMPAIGN'),
 perm('media:edit','Edit photos and videos (new versions only)','MEDIUM','MANAGE_CAMPAIGN'),
 perm('ugc:view','View user-generated content and rights','LOW','READ_PORTFOLIO'),
 perm('ugc:manage','Request, record and expire content rights','MEDIUM','MANAGE_CAMPAIGN'),
 perm('quality:view','View quality issues, safety escalations and data-quality checks','MEDIUM','READ_AUDIT'),
 perm('quality:manage','Open and close corrective actions and safety escalations','HIGH','MANAGE_TENANT'),
 perm('support:view','Raise and follow application support requests','LOW','READ_PORTFOLIO'),
 perm('support:manage','Triage and resolve application support requests','HIGH','MANAGE_TENANT'),
 perm('config:view','View management kits, custom fields, forms and configuration releases','MEDIUM','READ_TENANCY'),
 perm('config:manage','Install kits, define fields and forms, import data, release and roll back configuration','CRITICAL','MANAGE_TENANT'),
 perm('workforce:view','View AI workforce conversations, teaching and performance','LOW','READ_PORTFOLIO'),
 perm('workforce:manage','Teach, supervise, pause and redirect AI agents','HIGH','MANAGE_TENANT'),
 perm('leads:view','View leads and sales feedback','MEDIUM','READ_PORTFOLIO'),
 perm('leads:manage','Qualify leads and record sales handoffs','MEDIUM','MANAGE_CAMPAIGN'),
 perm('ads:view','View advertising accounts and paid-media performance (read-only)','LOW','READ_PORTFOLIO'),
 perm('ads:manage','Prepare paid-media recommendations (never spends)','HIGH','MANAGE_CAMPAIGN'),
 perm('ads:launch','Launch an approved ad (behind the live connector gate)','HIGH','MANAGE_CAMPAIGN'),
 perm('web:view','View website pages and optimization findings','LOW','READ_PORTFOLIO'),
 perm('web:manage','Prepare website maintenance and optimization changes','MEDIUM','MANAGE_CAMPAIGN')
];
export type PermissionId=string;
const PERMISSION_IDS=new Set(PERMISSION_CATALOG.map(p=>p.id));
export function isPermissionId(v:unknown):v is PermissionId{return typeof v==='string'&&PERMISSION_IDS.has(v);}
export function permissionDefinition(id:PermissionId):PermissionDefinition{
 const p=PERMISSION_CATALOG.find(x=>x.id===id);
 if(!p)throw Error('Unknown permission '+String(id));
 return p;
}

export interface RoleTemplate{key:string;name:string;description:string;permissions:readonly PermissionId[];
 /** Legacy base role used for the OIDC `role` claim until fine-grained enforcement is complete. */
 baseRole:'ADMIN'|'MARKETING_DIRECTOR'|'MARKETING_MANAGER'|'MARKETING_SPECIALIST'|'ANALYST'|'VIEWER'}
const VIEW=['dashboard:view','calendar:view','campaign:view','creative:view','social:view','email:view','analytics:view',
 'reports:view','notifications:view','agents:view','workflow:view','tasks:view','knowledge:view','approvals:view',
 'company:view','brand:view','trends:view','events:view','field:view','collateral:view','ugc:view','support:view','workforce:view','ads:view','web:view'];
const PLAN_MANAGE=['events:manage','field:manage','collateral:edit','media:edit','ugc:manage','trends:manage','leads:view','leads:manage','web:manage'];
export const ROLE_TEMPLATES:readonly RoleTemplate[]=[
 {key:'org-admin',name:'Organization administrator',description:'Manages users, roles, rules, settings and integrations. Cannot approve own work.',baseRole:'ADMIN',
  permissions:PERMISSION_CATALOG.map(p=>p.id)},
 {key:'marketing-director',name:'Marketing director',description:'Owns plans, budgets and final campaign approval.',baseRole:'MARKETING_DIRECTOR',
  permissions:[...VIEW,'dashboard:manage','calendar:manage','campaign:edit','campaign:approve','creative:edit','creative:approve','social:schedule',
   'email:manage','email:release','reports:manage','agents:run','tasks:manage','knowledge:manage','budget:view','budget:manage','audit:view','operations:view',
   ...PLAN_MANAGE,'brand:manage','compliance:view','engagements:view','engagements:manage','quality:view','workforce:manage','ads:manage','ads:launch','approvals:decide']},
 {key:'marketing-manager',name:'Marketing manager',description:'Plans and runs campaigns, assigns work, prepares releases.',baseRole:'MARKETING_MANAGER',
  permissions:[...VIEW,'calendar:manage','campaign:edit','creative:edit','social:schedule','email:manage','reports:manage','agents:run','tasks:manage','knowledge:manage','budget:view',
   ...PLAN_MANAGE,'compliance:view','engagements:view','quality:view','ads:manage']},
 {key:'content-creator',name:'Content creator / designer',description:'Drafts copy and creative; cannot approve or release.',baseRole:'MARKETING_SPECIALIST',
  permissions:[...VIEW,'campaign:edit','creative:edit','agents:run','knowledge:manage','collateral:edit','media:edit']},
 {key:'claims-reviewer',name:'Claims & compliance reviewer',description:'Reviews claims per industry pack; approves creative only.',baseRole:'MARKETING_DIRECTOR',
  permissions:[...VIEW,'claims:review','creative:approve','audit:view','compliance:view','compliance:manage','engagements:view','quality:view','quality:manage','approvals:decide']},
 {key:'analyst',name:'Analyst',description:'Analytics, reports and dashboards.',baseRole:'ANALYST',
  permissions:[...VIEW,'dashboard:manage','reports:manage','budget:view','leads:view','quality:view','trends:manage']},
 {key:'agency-collaborator',name:'Agency collaborator',description:'Drafts within granted brands; no approvals, settings or users.',baseRole:'MARKETING_SPECIALIST',
  permissions:[...VIEW,'campaign:edit','creative:edit','agents:run','collateral:edit','media:edit']},
 {key:'viewer',name:'Viewer',description:'Read-only access.',baseRole:'VIEWER',permissions:VIEW},
 // Part XVIII.7 specialist roles. Appended (indexes above stay stable). Makers only: none holds approve, release, launch or decide permissions.
 {key:'media-buyer',name:'Media buyer',description:'Prepares paid-media recommendations and budgets. Never spends or launches.',baseRole:'MARKETING_SPECIALIST',
  permissions:[...VIEW,'campaign:edit','agents:run','ads:manage','budget:view','leads:view','reports:manage']},
 {key:'social-manager',name:'Social media manager',description:'Plans and prepares social posts for approval. Cannot approve or publish unapproved work.',baseRole:'MARKETING_SPECIALIST',
  permissions:[...VIEW,'calendar:manage','campaign:edit','creative:edit','social:schedule','agents:run','collateral:edit','media:edit','trends:manage']},
 {key:'community-manager',name:'Community manager',description:'Handles community, user content rights and lead hand-offs. Cannot approve.',baseRole:'MARKETING_SPECIALIST',
  permissions:[...VIEW,'agents:run','ugc:manage','leads:view','leads:manage','trends:manage','quality:view']},
 {key:'event-planner',name:'Event planner',description:'Plans events, field activity and their materials. Cannot approve spend.',baseRole:'MARKETING_SPECIALIST',
  permissions:[...VIEW,'campaign:edit','agents:run','tasks:manage','events:manage','field:manage','collateral:edit','budget:view','engagements:view']}
];

/** Highest-impact permissions that must always remain held by at least one active user (lockout prevention). */
export const LOCKOUT_GUARD_PERMISSIONS:readonly PermissionId[]=['users:manage','roles:manage','settings:manage'];

export interface RoleValidationResult{ok:boolean;errors:string[];requiresReauth:boolean}
/** Validates a custom role definition. Custom roles may only use catalog permissions. */
export function validateRolePermissions(permissions:readonly unknown[]):RoleValidationResult{
 const errors:string[]=[];
 if(!Array.isArray(permissions)||permissions.length===0)errors.push('At least one permission is required');
 const seen=new Set<string>();
 for(const p of permissions??[]){
  if(!isPermissionId(p)){errors.push('Unknown permission '+String(p));continue;}
  if(seen.has(p))errors.push('Duplicate permission '+p);
  seen.add(p);
 }
 const ids=[...seen];
 for(const id of ids){
  const [module,action]=id.split(':');
  if(action&&['edit','manage','approve','release','schedule','run','review'].includes(action)&&!ids.some(x=>x.startsWith(module+':view'))&&
   PERMISSION_IDS.has(module+':view'))
   errors.push(id+' requires '+module+':view');
 }
 return{ok:errors.length===0,errors,requiresReauth:ids.some(id=>permissionDefinition(id).reauthToGrant)};
}
/** True when a set of fine permissions allows an action. Absent permission is denial. */
export function allows(granted:readonly PermissionId[],required:PermissionId):boolean{
 return isPermissionId(required)&&granted.includes(required);
}

/**
 * Fallback for users without an assigned tenant role: maps the verified legacy
 * OIDC role to a template. A custom TenantRoleDefinition always takes precedence.
 */
export function legacyRoleTemplate(role:string):RoleTemplate{
 const r=role.trim().toUpperCase();
 const key=r==='ADMIN'||r==='SUPER_ADMIN'?'org-admin':r==='CMO'||r==='MARKETING_DIRECTOR'?'marketing-director':
  r==='MARKETING_MANAGER'?'marketing-manager':r==='MARKETING_SPECIALIST'?'content-creator':r==='ANALYST'?'analyst':'viewer';
 return ROLE_TEMPLATES.find(t=>t.key===key)!;
}
