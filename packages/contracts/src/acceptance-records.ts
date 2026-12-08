import {TARGET_ENGINES,TARGET_WORKFLOWS,TARGET_STUDIOS} from './blueprint-v2.js';
import {CLOSEOUT_REMAINING,EXTERNAL_DECISIONS,type ExternalDecision} from './closeout-remaining.js';
/**
 * R4e independent acceptance. A registry item may be VERIFIED_IMPLEMENTED only with a PASS record here, signed by
 * a named reviewer who did not build it (never an AI builder), against the evidence listed in
 * docs/closeout/acceptance/*.md. Records are append-only: correct a record with a newer one, never by editing.
 */
export const BUILDERS=['claude','codex','claude code','openai codex'] as const;
export type AcceptanceRecord={id:string;verdict:'PASS'|'FAIL';reviewer:string;reviewerRole:string;date:string;
 environment:'staging'|'pilot'|'production';evidence:readonly string[];notes?:string};
export const ACCEPTANCE_RECORDS:readonly AcceptanceRecord[]=[
 // Add signed records here, newest last.
];
/** The pilot-critical path that must be VERIFIED_IMPLEMENTED before the paid pilot (docs/release/RELEASE_PLAN.md). */
/** Owner record for each external dependency in closeout-remaining.ts (bucket B). DEFERRED keeps the feature simulated. */
export const EXTERNAL_DECISION_STATES:Readonly<Record<ExternalDecision,{state:OwnerDecisionState;date:string}>>=Object.freeze(
 Object.fromEntries(Object.keys(EXTERNAL_DECISIONS).map(k=>[k,{state:'DEFERRED' as const,date:'2026-11-30'}])) as Record<ExternalDecision,{state:OwnerDecisionState;date:string}>);
// E25 (approvals: levels, cover, inbox) is on the release plan's pilot-critical path, so it is verified with the rest.
export const PILOT_CRITICAL=['WF86','WF44','E06','WF65','E25','E07','E08','WF59'] as const;

/** Owner decisions for the launch, with their recorded state. Update when the owner decides or defers. */
export type OwnerDecisionState='PENDING'|'DECIDED'|'DEFERRED';
export const LAUNCH_DECISIONS:readonly {id:string;decision:string;state:OwnerDecisionState;note?:string}[]=[
 {id:'PART_XII',decision:'Ratify blueprint Part XII (E47–E50, WF86–WF91) and bump the version',state:'DECIDED',note:'Approved by the owner on 30 Nov 2026; blueprint is v2.6.'},
 {id:'PART_XIV',decision:'Ratify blueprint Part XIV co-pilot and CMO dashboard (WF96–WF97) and bump the version',state:'DECIDED',note:'Approved by the owner on 7 Dec 2026; blueprint is v2.8.'},
 {id:'PART_XV',decision:'Ratify blueprint Part XV R8 hardening and brain depth (scope added to existing IDs) and bump the version',state:'DECIDED',note:'Approved by the owner on 7 Dec 2026; blueprint is v2.9.'},
 {id:'PART_XIII',decision:'Ratify blueprint Part XIII growth loop (WF92–WF95) and bump the version',state:'DECIDED',note:'Approved by the owner on 6 Dec 2026 (all of the growth loop except AI voice call-back); blueprint is v2.7.'},
 // Owner, 30 Nov 2026: all external decisions deferred for the pilot. Each note says what stays simulated or limited.
 {id:'BILLING',decision:EXTERNAL_DECISIONS.COMMERCIAL_BILLING,state:'DEFERRED',note:'Pilot without a payment provider: plans, seats and quotas enforced in-app, manual invoice records only (WF91).'},
 {id:'SSO_SCIM',decision:'Choose the SSO/SCIM provider and rollout',state:'DEFERRED',note:'Customers sign in with their existing OIDC identity provider; no SCIM, administrators invite users in-app.'},
 {id:'INFRA',decision:'Production hosting, managed Postgres with HA/PITR, secrets manager, telemetry backend, code scanning',state:'DEFERRED',note:'Pilot runs on the self-hosted package (infra/pilot) with its backup and restore-verify scripts; production hosting is decided before general availability.'},
 {id:'EXTERNAL_EFFECTS',decision:'Name approved external channels, AI provider and sources of record (or defer all for the pilot)',state:'DEFERRED',note:'No real posting, sending, ad spend, model calls, CRM or licensed data: every such feature stays simulated and labelled (externalEffectsAuthorized:false).'},
 {id:'CHROMIUM',decision:'Chromium in the server image for Motion Studio rendering (OWNER-DECISIONS.md decision 12)',state:'DEFERRED',note:'Storyboards, templates and approvals work without it; rendering video frames needs a Chromium binary (MARKETING_CHROMIUM_PATH). The pilot image ships without one, so rendering is off for the pilot.'},
 {id:'LEGAL',decision:'DPA, privacy notice, terms, medical-marketing review and data residency',state:'DEFERRED',note:'Pilot uses synthetic or non-personal data only and the docs/legal drafts stay unpublished; counsel review is required before any real personal data, real channel or public launch.'},
];

const norm=(s:string)=>s.trim().toLowerCase();
export function isIndependent(r:AcceptanceRecord){return r.reviewer.trim().length>=3&&!BUILDERS.some(b=>norm(r.reviewer).includes(b));}
/** Latest record per item decides; FAIL after PASS means not verified. */
export function latestRecord(id:string,records:readonly AcceptanceRecord[]=ACCEPTANCE_RECORDS){
 return [...records].filter(r=>r.id===id).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
}
export function verifiedByRecord(id:string,records:readonly AcceptanceRecord[]=ACCEPTANCE_RECORDS){
 const r=latestRecord(id,records);return !!r&&r.verdict==='PASS'&&isIndependent(r)&&r.evidence.length>0;
}
export type GoNoGo={ready:boolean;checks:{id:string;ok:boolean;detail:string}[]};
/** The automated part of the go/no-go checklist; CI health, restore drill and review findings are checked by people. */
export function goNoGo(records:readonly AcceptanceRecord[]=ACCEPTANCE_RECORDS,decisions=LAUNCH_DECISIONS):GoNoGo{
 const items=[...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS] as readonly {id:string;state:string}[];
 const unverifiedCritical=PILOT_CRITICAL.filter(id=>!verifiedByRecord(id,records));
 const mismatched=items.filter(i=>(i.state==='VERIFIED_IMPLEMENTED')!==verifiedByRecord(i.id,records)).map(i=>i.id);
 const internal=CLOSEOUT_REMAINING.filter(r=>r.internal!==null).map(r=>r.id);
 const pending=decisions.filter(d=>d.state==='PENDING').map(d=>d.id);
 const checks=[
  {id:'pilot-critical-verified',ok:!unverifiedCritical.length,detail:unverifiedCritical.length?'Not yet independently verified: '+unverifiedCritical.join(', '):'All pilot-critical items verified'},
  {id:'registry-matches-records',ok:!mismatched.length,detail:mismatched.length?'Registry state disagrees with acceptance records: '+mismatched.join(', '):'Registry and records agree'},
  {id:'in-house-work-done',ok:!internal.length,detail:internal.length?'In-house work still open: '+internal.join(', '):'No in-house work open'},
  {id:'owner-decisions-recorded',ok:!pending.length,detail:pending.length?'Owner decisions pending: '+pending.join(', '):'Every launch decision decided or deferred'},
 ];
 return{ready:checks.every(c=>c.ok),checks};
}
export type {ExternalDecision};
