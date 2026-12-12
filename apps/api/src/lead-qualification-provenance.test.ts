import {describe,expect,it} from 'vitest';
import type {Approval} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {SourceAuthorityService} from './source-authority.service.js';
import {SOURCE_AUTHORITY_REVIEW,sourceAuthorityDigest,validateSourceAuthorityRequest} from './source-authority.js';
import {internalLeadProvenance,leadProvenanceVerified,leadQualificationProvenance,parseLeadProvenance} from './lead-qualification-provenance.js';
import {SYNTHETIC_LEAD_REVIEW,matchSyntheticQualification,syntheticQualificationScope} from './synthetic-lead-qualification.js';

const NOW=new Date('2026-12-12T00:00:00.000Z');
const VALID_UNTIL='2027-06-01T00:00:00.000Z';
const EVIDENCE_DIGEST='sha256:'+'c'.repeat(64);
const REQUEST={label:'HubSpot portal 4411223',statement:'CRM lead stage and owner are reported from this portal',
 evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'hubspot-portal-settings-export',digest:EVIDENCE_DIGEST}],
 covers:['lead_stage','lead_owner'],validUntil:VALID_UNTIL};
const identity={userId:'maker',organizationId:'org-1',email:'maker@example.test',role:'ADMIN',subject:'sub-1'} as VerifiedIdentity;

type Row={id:string;objectType:string;objectId:string;requestedBy:string|null;scope:unknown;scopeDigest:string|null;
 decision?:string;decidedBy?:string|null;decidedAt?:Date|null;createdAt?:Date};
function fakeDb(rows:Row[]=[]){
 const created:Record<string,unknown>[]=[],audits:Record<string,unknown>[]=[];
 const tx={
  $queryRaw:async()=>[],
  user:{findFirst:async()=>({id:'maker',organizationId:'org-1',role:'ADMIN',oidcSubject:'sub-1',disabledAt:null,
   tenantRole:null,tenantRoleDefinitionId:null,templateKey:null,brandIds:null})},
  approval:{
   findFirst:async({where}:{where:{objectId?:string;decision?:string}})=>rows.find(row=>
    (where.objectId===undefined||row.objectId===where.objectId)&&(where.decision===undefined||row.decision===where.decision))??null,
   findMany:async()=>rows,
   create:async({data}:{data:Record<string,unknown>})=>{created.push(data);return{...data,decision:'PENDING',decidedBy:null,decidedAt:null}},
  },
  auditEvent:{create:async({data}:{data:Record<string,unknown>})=>{audits.push(data);return data}},
 };
 return{db:{$transaction:async(fn:(t:unknown)=>unknown)=>fn(tx)} as never,tx:tx as never,created,audits};
}
function record(over:Partial<Row>={}):Row{
 const scope=validateSourceAuthorityRequest('provider:hubspot',REQUEST,'maker',NOW);
 return{id:'approval-1',objectType:SOURCE_AUTHORITY_REVIEW,objectId:'provider:hubspot',requestedBy:'maker',
  scope,scopeDigest:sourceAuthorityDigest(scope),decision:'APPROVED',decidedBy:'verifier',
  decidedAt:new Date('2026-12-12T00:00:00.000Z'),...over};
}
const target={id:'submission-1',organizationId:'org-1',formId:'form-1',payloadDigest:'sha256:'+'1'.repeat(64),
 consentEventId:'consent-1',createdBy:'submitter',outcome:'OUTCOME_UNKNOWN',
 form:{brandId:'brand-a',campaignId:'campaign-a',campaignVersion:4,contentDigest:'sha256:'+'2'.repeat(64)}};
const grades={bant:{budget:4,authority:4,need:5,timeline:4},icp:{industry:2,companySize:2,role:2,geography:2}};
const INTERNAL='internal:synthetic-submission/'+target.id;

describe('E09 lead qualification provenance',()=>{
 it('records an internal synthetic source as internal, never as a verified real lead',()=>{
  const provenance=internalLeadProvenance(INTERNAL);
  expect(provenance).toEqual({policy:'LEAD_QUALIFICATION_PROVENANCE_V1',sourceReference:INTERNAL,
   sourceFamily:'INTERNAL_SYNTHETIC',authority:null,realLeadVerified:false,checkedAt:null});
  expect(leadProvenanceVerified(provenance)).toBe(false);
  expect(parseLeadProvenance(provenance)).toEqual(provenance);
  expect(parseLeadProvenance({...provenance,realLeadVerified:true})).toBeNull();
  expect(parseLeadProvenance({...provenance,sourceFamily:'PROVIDER'})).toBeNull();
  expect(parseLeadProvenance({...provenance,email:'lead@example.test'})).toBeNull();
 });
 it('refuses a qualification that names an unverified provider or finance source',async()=>{
  const {tx}=fakeDb([]);
  await expect(leadQualificationProvenance(tx,identity.organizationId,{sourceReference:INTERNAL,sourceId:'provider:hubspot',now:NOW}))
   .rejects.toThrow(/provider:hubspot is not a verified source for lead qualification provenance: no verification record exists/);
  const pending=fakeDb([record({decision:'PENDING',decidedBy:null,decidedAt:null})]).tx;
  await expect(leadQualificationProvenance(pending,identity.organizationId,{sourceReference:INTERNAL,sourceId:'provider:hubspot',now:NOW}))
   .rejects.toThrow(/awaiting an independent decision/);
  const expired=fakeDb([record()]).tx;
  await expect(leadQualificationProvenance(expired,identity.organizationId,{sourceReference:INTERNAL,sourceId:'provider:hubspot',
   now:new Date('2027-07-01T00:00:00.000Z')})).rejects.toThrow(/the authority has expired/);
 });
 it('pins a verified source into the qualification scope and refuses a tampered pin',async()=>{
  const {tx}=fakeDb([record()]);
  const provenance=await leadQualificationProvenance(tx,identity.organizationId,{sourceReference:INTERNAL,sourceId:'provider:hubspot',now:NOW});
  expect(provenance).toMatchObject({sourceFamily:'PROVIDER',realLeadVerified:true,checkedAt:'2026-12-12T00:00:00.000Z',
   authority:{sourceId:'provider:hubspot',verified:true,reason:'VERIFIED',verifiedBy:'verifier',
    evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'hubspot-portal-settings-export',digest:EVIDENCE_DIGEST}]}});
  const exact=syntheticQualificationScope(target,'requester',grades,provenance);
  expect(exact.scope).toMatchObject({realLeadVerified:true,provenance:{sourceFamily:'PROVIDER'},
   assessment:{status:'REVIEW_REQUIRED',bantTotal:17,icpTotal:8,crmWriteAuthorized:false}});
  const approval={objectType:SYNTHETIC_LEAD_REVIEW,organizationId:target.organizationId,objectId:target.id,requestedBy:'requester',
   requiredAuthority:'HUMAN_MARKETING_AUTHORITY',scope:exact.scope,scopeDigest:exact.scopeDigest} as unknown as Approval;
  expect(matchSyntheticQualification(target,approval)).toEqual(exact);
  // Downgrading the pinned authority after the fact no longer matches the reviewed scope.
  const tampered={...approval,scope:{...exact.scope,provenance:{...(exact.scope.provenance as object),realLeadVerified:false}}} as unknown as Approval;
  expect(matchSyntheticQualification(target,tampered)).toBeNull();
  // A scope whose provenance was swapped for another source is refused too.
  const swapped={...approval,scope:{...exact.scope,provenance:{...internalLeadProvenance('internal:other/1')}}} as unknown as Approval;
  expect(matchSyntheticQualification(target,swapped)).toBeNull();
 });
 it('keeps the synthetic scope unchanged when no external source is named',()=>{
  const exact=syntheticQualificationScope(target,'requester',grades);
  expect(exact.scope).toMatchObject({realLeadVerified:false,provenance:{sourceFamily:'INTERNAL_SYNTHETIC',authority:null}});
  expect(exact.scope.assessment).toMatchObject({status:'REVIEW_REQUIRED',bantTotal:17});
 });
});

describe('E09/E20 source authority owner',()=>{
 it('opens one pending verification per source and pins the evidence it was read on',async()=>{
  const {db,created,audits}=fakeDb([]);
  const service=new SourceAuthorityService(db);
  const opened=await service.request(identity,'provider:hubspot',REQUEST,NOW);
  expect(opened).toMatchObject({sourceId:'provider:hubspot',family:'PROVIDER',decision:'PENDING',
   awaitingIndependentDecision:true,validUntil:VALID_UNTIL,externalEffectsAuthorized:false});
  const data=created[0]!;
  expect(data).toMatchObject({objectType:SOURCE_AUTHORITY_REVIEW,objectId:'provider:hubspot',requestedBy:'maker',
   requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R3'});
  expect(data.scopeDigest).toBe(sourceAuthorityDigest(data.scope as never));
  expect(audits[0]).toMatchObject({action:'SOURCE_AUTHORITY_REQUESTED',objectType:SOURCE_AUTHORITY_REVIEW,
   objectId:'provider:hubspot',after:{scopeDigest:data.scopeDigest,evidence:[{type:'PROVIDER_DOCUMENTATION',digest:EVIDENCE_DIGEST}]}});
 });
 it('refuses a second pending decision and a withdrawal that skips review',async()=>{
  const pending=validateSourceAuthorityRequest('provider:hubspot',REQUEST,'maker',NOW);
  const {db}=fakeDb([{...record({scope:pending,scopeDigest:sourceAuthorityDigest(pending),decision:'PENDING',decidedBy:null,decidedAt:null})}]);
  const service=new SourceAuthorityService(db);
  await expect(service.request(identity,'provider:hubspot',REQUEST,NOW)).rejects.toThrow(/already awaiting an independent reviewer/);
  await expect(service.withdraw(identity,'provider:hubspot',{label:'HubSpot portal 4411223',statement:'Portal no longer reports lead stage'}))
   .rejects.toThrow(/already awaiting an independent reviewer/);
 });
 it('reads verified sources and refuses the rest for consumers',async()=>{
  const rows=[record(),{...record({id:'approval-2',objectId:'finance:erp-ledger',requestedBy:'maker',
   scope:validateSourceAuthorityRequest('finance:erp-ledger',REQUEST,'maker',NOW)})}];
  const {tx}=fakeDb(rows);
  const verified=await SourceAuthorityService.verifiedIn(tx,identity.organizationId,'PROVIDER',NOW);
  expect(verified.map(s=>s.sourceId)).toEqual(['provider:hubspot']);
  await expect(SourceAuthorityService.requireVerifiedIn(tx,identity.organizationId,'provider:meta-ads','analytics',NOW))
   .rejects.toThrow(/provider:meta-ads is not a verified source for analytics/);
  await expect(SourceAuthorityService.requireVerifiedIn(tx,identity.organizationId,'not-a-source','analytics',NOW))
   .rejects.toThrow(/provider:/);
 });
});
