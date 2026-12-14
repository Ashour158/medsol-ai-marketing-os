import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {Prisma} from '@prisma/client';
import {PERMISSION_CATALOG,WORKSPACE_TABS} from '@medsol/contracts';
import {describe,expect,it} from 'vitest';
import {APPROVAL_INBOX_RULES,GOVERNED_PREFIX,inboxRule,legacyRouteFor,workspacePath} from './approval-inbox-types.js';
import {ownerGatesAllow} from './approval-inbox.js';
import {GOVERNED_PREFIX as SERVICE_PREFIX} from './approval.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';

const dir=join(process.cwd(),'src');
const sources=readdirSync(dir).filter(f=>f.endsWith('.ts')&&!f.endsWith('.test.ts')).map(f=>readFileSync(join(dir,f),'utf8'));
const all=sources.join('\n');
const constant=(name:string)=>all.match(new RegExp('export const '+name+"='([A-Za-z:]+)'"))?.[1];

/** Every governed approval object type any service creates. */
function governedTypes(){
 const found=new Set<string>();
 for(const m of all.matchAll(/createGovernedApproval\(tx,\{[\s\S]{0,160}?objectType:'([A-Za-z]+)'/g))found.add(m[1]!);
 for(const m of all.matchAll(/\b(?:requestReview|submitReview|review)\(tx,\w+,'([A-Za-z]+)'/g))found.add(m[1]!);
 const kinds=all.match(/export type ProfileKind=([^;]+);/)![1]!.match(/'([A-Z_]+)'/g)!.map(k=>k.slice(1,-1));
 for(const kind of kinds)found.add('Profile'+kind.split('_').map(w=>w[0]+w.slice(1).toLowerCase()).join(''));
 found.add(constant('TREND_REVIEW_KIND')!);
 return [...found].map(t=>GOVERNED_PREFIX+t);
}
/** Every non-governed approval object type written with tx.approval.create. */
function directTypes(){
 const found=new Set<string>();
 for(const m of all.matchAll(/approval\.create\(\{data:\{[\s\S]{0,160}?objectType:(?:'([A-Za-z]+)'|([A-Z_]+)|p\.objectType)/g)){
  if(m[1])found.add(m[1]);else if(m[2]&&m[2]!=='GOVERNED_PREFIX')found.add(constant(m[2])!);
 }
 for(const t of all.match(/CONFIGURED_GATE_TYPES=\[([^\]]+)\]/)![1]!.match(/'([A-Za-z]+)'/g)!)found.add(t.slice(1,-1));
 return [...found];
}

describe('universal approvals inbox type registry',()=>{
 it('shares the governed prefix with the approval owner',()=>expect(GOVERNED_PREFIX).toBe(SERVICE_PREFIX));
 it('registers every governed and direct approval type the API creates',()=>{
  const governed=governedTypes(),direct=directTypes();
  expect(governed.length).toBeGreaterThan(45);
  expect(direct).toEqual(expect.arrayContaining(['Campaign','CreativeAssetRevision','BlueprintWorkflowStep','SocialCommunityCaseSpecialist']));
  expect([...governed,...direct].filter(t=>!inboxRule(t))).toEqual([]);
 });
 it('decides governed types only in their owning workspace',()=>{
  for(const [type,rule] of Object.entries(APPROVAL_INBOX_RULES))
   if(type.startsWith(GOVERNED_PREFIX))expect(rule.decideIn,type).toBe('WORKSPACE');
  expect(inboxRule('Campaign')?.decideIn).toBe('INBOX');
  expect(inboxRule('BlueprintWorkflowStep')?.decideIn).toBe('WORKSPACE');
  expect(workspacePath('Governed:QuarterObjective')).toBe('/app/goals#quarterly-objectives');
  expect(workspacePath('Governed:CopyVariant')).toBe('/app/content?section=variants');
 });
 it('points every rule at a registered route, catalog permissions, a real tab and real Prisma fields',()=>{
  const tabs=new Set(WORKSPACE_TABS.map(t=>t.id)),catalog=new Set(PERMISSION_CATALOG.map(p=>p.id));
  const models=new Map(Prisma.dmmf.datamodel.models.map(m=>[m.name[0]!.toLowerCase()+m.name.slice(1),new Set(m.fields.map(f=>f.name))]));
  for(const [type,rule] of Object.entries(APPROVAL_INBOX_RULES)){
   expect(legacyRouteFor(rule),type).not.toBeNull();
   expect(rule.permissions.filter(p=>!catalog.has(p)),type).toEqual([]);
   expect(tabs.has(rule.tab.split('#')[0]!),type).toBe(true);
   const s=rule.source;if(!s)continue;
   const fields=models.get(s.model);
   expect(fields,type+' model '+s.model).toBeDefined();
   const used=[...(s.title??[]),...(s.makers??[]),...(s.ref?[s.ref[0]]:[]),...(s.jsonTitle?[s.jsonTitle[0]]:[]),...(s.jsonMakers?[s.jsonMakers[0]]:[]),'organizationId'];
   expect(used.filter(f=>!fields!.has(f)),type).toEqual([]);
   if(s.ref)expect(models.has(s.ref[1]),type).toBe(true);
  }
 });
 it('applies the owning route role gate, fine permissions, brand scope and assigned reviewer',()=>{
  const as=(role:string)=>({role} as unknown as VerifiedIdentity);
  const objective=inboxRule('Governed:QuarterObjective'),deletion=inboxRule('Governed:TenantDeletionRequest');
  expect(ownerGatesAllow(objective,as('CMO'),'ALL',{})).toBe(true);
  expect(ownerGatesAllow(objective,as('MARKETING_MANAGER'),'ALL',{})).toBe(false);
  expect(ownerGatesAllow(objective,as('CMO'),['brand-a'],{})).toBe(false);
  expect(ownerGatesAllow(deletion,as('CMO'),'ALL',{})).toBe(false);
  // Identities carrying a user id resolve fine permissions from the database; isolate the assignment gate here.
  const trend={...inboxRule('Governed:TrendDraftReview')!,permissions:[]};
  expect(ownerGatesAllow(trend,{...as('CMO'),userId:'other'},'ALL',{reviewerId:'assigned'})).toBe(false);
  expect(ownerGatesAllow(trend,{...as('CMO'),userId:'assigned'},'ALL',{reviewerId:'assigned'})).toBe(true);
  expect(ownerGatesAllow({...inboxRule('BlueprintWorkflowStep')!,permissions:[]},{...as('CMO'),userId:'other'},'ALL',{assignmentPin:{reviewerUserId:'assigned'}})).toBe(false);
  expect(ownerGatesAllow(null,as('ADMIN'),'ALL',{})).toBe(false);
 });
});

import {approvalObjectLabel} from './approval-inbox-types.js';
describe('G1-006 approval object labels',()=>{
 it('turns internal object types into plain words',()=>{
  expect(approvalObjectLabel('Governed:CopyVariant')).toBe('copy variant');
  expect(approvalObjectLabel('Governed:ProfileCampaignStrategy')).toBe('campaign strategy');
  expect(approvalObjectLabel('Governed:MarketingPlanLine')).toBe('marketing plan line');
  expect(approvalObjectLabel('Campaign')).toBe('campaign');
 });
});
