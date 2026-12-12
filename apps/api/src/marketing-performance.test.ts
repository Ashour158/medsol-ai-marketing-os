import {describe,expect,it,vi} from 'vitest';
import {MarketingPerformanceService} from './marketing-performance.service.js';
import {permissionForMarketingRoute} from './marketing-permissions.js';
import {SOURCE_AUTHORITY_REVIEW,sourceAuthorityDigest,validateSourceAuthorityRequest} from './source-authority.js';
const now=new Date(Date.now()-60000).toISOString();
const input={campaignId:'campaign-1',sourceSystem:'MANUAL_EXPORT',sourceRecordId:'audit-123',
 metricKey:'clicks',value:50,observedAt:now,sourceReference:'internal:monthly-approved-dashboard-export',
 sourceId:'finance:manual-export'};
/** A standing verification of the finance source the fixture figures come from. */
const authority=(over:{decision?:string;validUntil?:string;sourceId?:string}={})=>{
 const sourceId=over.sourceId??'finance:manual-export';
 const validUntil=over.validUntil??new Date(Date.now()+86400000).toISOString();
 // Verified a day before its own expiry, so an expired fixture is still a record that was once valid.
 const scope=validateSourceAuthorityRequest(sourceId,{label:'Approved monthly finance export',
  statement:'Spend and lead counts for the pilot are reported from this export',
  evidence:[{type:'FINANCE_STATEMENT',reference:'monthly-export-2026-11',digest:'sha256:'+'d'.repeat(64)}],
  covers:['clicks','spend_micros'],validUntil},'maker',new Date(Date.parse(validUntil)-86400000));
 return{id:'authority-1',objectType:SOURCE_AUTHORITY_REVIEW,objectId:sourceId,requestedBy:'maker',scope,
  scopeDigest:sourceAuthorityDigest(scope),decision:over.decision??'APPROVED',decidedBy:'verifier',decidedAt:new Date()};
};
function setup(){
 const db:any={
  campaign:{findFirst:vi.fn().mockResolvedValue({id:'campaign-1',code:'CMP',name:'Market awareness'})},
  marketingMetricObservation:{
   findUnique:vi.fn().mockResolvedValue(null),
   findFirst:vi.fn().mockResolvedValue({id:'obs',status:'QUARANTINED',submittedBy:'submitter',sourceReference:input.sourceReference}),
   create:vi.fn().mockImplementation(async({data}:any)=>data),
   updateMany:vi.fn().mockResolvedValue({count:1}),
   findMany:vi.fn().mockResolvedValue([]),
   groupBy:vi.fn().mockResolvedValue([
    {metricKey:'impressions',_sum:{value:1000n},_count:{_all:1}},
    {metricKey:'clicks',_sum:{value:50n},_count:{_all:1}},
    {metricKey:'leads',_sum:{value:5n},_count:{_all:1}},
    {metricKey:'spend_micros',_sum:{value:60000000n},_count:{_all:1}}
   ]),count:vi.fn().mockResolvedValue(2)
  },
  auditEvent:{create:vi.fn().mockResolvedValue({})},
  approval:{findMany:vi.fn().mockResolvedValue([authority()])},
  $queryRaw:vi.fn().mockResolvedValue([])
 };
 db.$transaction=vi.fn(async(cb:any)=>cb(db));
 return{db,service:new MarketingPerformanceService(db)};
}
describe('governed marketing performance evidence',()=>{
 it('quarantines observations, deduplicates by tenant/source identity and cannot invent marketing metrics',async()=>{
  const{db,service}=setup();
  const created=await service.ingest('tenant','submitter',input);
  expect(created).toMatchObject({status:'QUARANTINED',replayed:false});
  expect(db.campaign.findFirst).toHaveBeenCalledWith({where:{id:'campaign-1',organizationId:'tenant'},select:{id:true}});
  expect(db.marketingMetricObservation.create).toHaveBeenCalledWith({data:expect.objectContaining({
   organizationId:'tenant',metricKey:'clicks',value:50n,status:'QUARANTINED'})});
  db.marketingMetricObservation.findUnique.mockResolvedValueOnce({...created,
   id:created.observationId,campaignId:'campaign-1',value:50n,sourceReference:input.sourceReference,observedAt:new Date(now),status:'QUARANTINED'});
  await expect(service.ingest('tenant','submitter',input)).resolves.toMatchObject({replayed:true});
  await expect(service.ingest('tenant','submitter',{...input,value:-1})).rejects.toThrow('nonnegative');
 });
 it('retries only serialization aborts before rechecking exact immutable scope',async()=>{
  const{db,service}=setup();
  db.$transaction.mockRejectedValueOnce(Object.assign(new Error('rolled back'),{code:'P2034'}));
  await expect(service.ingest('tenant','submitter',input)).resolves.toMatchObject({replayed:false,status:'QUARANTINED'});
  expect(db.marketingMetricObservation.create).toHaveBeenCalledTimes(1);
  db.$transaction.mockRejectedValueOnce(Object.assign(new Error('rolled back'),{code:'P2034'}));
  await expect(service.review('tenant','reviewer','obs','Reviewed original source evidence')).resolves.toMatchObject({status:'REVIEWED'});
  expect(db.auditEvent.create).toHaveBeenCalledTimes(1);
  db.$transaction.mockRejectedValueOnce(Object.assign(new Error('connection uncertain'),{code:'P1017'}));
  await expect(service.ingest('tenant','submitter',input)).rejects.toThrow('connection uncertain');
  expect(db.marketingMetricObservation.create).toHaveBeenCalledTimes(1);
 });
 it('requires independent human source review',async()=>{
  const{db,service}=setup();
  await expect(service.review('tenant','submitter','obs','Verified source numbers')).rejects.toThrow('Independent');
  const result=await service.review('tenant','reviewer','obs','Reviewed against source export');
  expect(result).toMatchObject({status:'REVIEWED',independentlyVerified:false});
  expect(db.marketingMetricObservation.updateMany).toHaveBeenCalledWith(expect.objectContaining({
   where:expect.objectContaining({organizationId:'tenant',status:'QUARANTINED'})}));
 });
 it('calculates ratios only from reviewed evidence with explicit numerator and denominator',async()=>{
  const{db,service}=setup();
  const result=await service.summary('tenant','campaign-1');
  expect(db.marketingMetricObservation.groupBy).toHaveBeenCalledWith(expect.objectContaining({
   where:{organizationId:'tenant',campaignId:'campaign-1',status:'REVIEWED'}}));
  expect(result.totals.clicks).toBe('50');
  expect(result.derived.ctrPercent).toBe(5);
  expect(result.derived.clickToLeadPercent).toBe(10);
  expect(result.derived.spendMicrosPerLead).toBe('12000000');
  expect(result.derived.leadQualificationPercent).toBeNull();
  expect(result.derived.spendMicrosPerQualifiedLead).toBeNull();
  expect(result.warnings).toContain('OBSERVATION_COHORTS_NOT_RECONCILED');
  expect(result.warnings).toContain('QUARANTINED_OBSERVATIONS_EXCLUDED');
  expect(result.warnings).toContain('SPEND_CURRENCY_NOT_RECONCILED');
  expect(result.cohortAligned).toBe(false);
  expect(result.roiValidated).toBe(false);
  expect(result.revenueVerified).toBe(false);
  expect(result.attributionValidated).toBe(false);
  expect(result.pendingReviewCount).toBe(2);
 });
 it('publishes lead totals as counts, never as attributed conversions',async()=>{
  const{db,service}=setup();
  db.marketingMetricObservation.findMany.mockResolvedValue([
   {sourceSystem:'MANUAL_EXPORT',sourceRecordId:'audit-1',sourceReference:'internal:export-1',observedAt:new Date(now),metricKey:'leads',value:5n,currency:null},
   {sourceSystem:'MANUAL_EXPORT',sourceRecordId:'audit-1',sourceReference:'internal:export-1',observedAt:new Date(now),metricKey:'reported_revenue_micros',value:120000000n,currency:'EGP'}
  ]);
  const result=await service.summary('tenant','campaign-1');
  expect(result.attributionReadout).toMatchObject({status:'COUNTS_ONLY',leadCount:'5',conversionCount:null,
   attributionValidated:false,revenueVerified:false,bounded:true});
  expect(result.attributionReadout.revenue).toEqual([{currency:'EGP',value:'120000000',claim:'REPORTED'}]);
  expect(result.attributionReadout.cannotClaim.join(' ')).toContain('association, not causation');
  expect(result.attributionValidated).toBe(false);
 });
 it('denies cross-tenant campaign evidence and requires approver privileges',async()=>{
  const{db,service}=setup();db.campaign.findFirst.mockResolvedValueOnce(null);
  await expect(service.ingest('other','submitter',input)).rejects.toThrow('not found in tenant');
  expect(permissionForMarketingRoute('POST','/marketing/performance/review')).toBe('DECIDE_APPROVAL');
  expect(permissionForMarketingRoute('POST','/marketing/performance/ingest')).toBe('SUBMIT_EVIDENCE');
  expect(permissionForMarketingRoute('GET','/marketing/performance/campaigns/campaign-1')).toBe('READ_AUDIT');
 });
});

describe('E20: a figure is recorded only from a verified source',()=>{
 it('refuses a source with no authority record, naming the state reason',async()=>{
  const{db,service}=setup();
  db.approval.findMany.mockResolvedValue([]);
  await expect(service.ingest('tenant','submitter',input))
   .rejects.toThrow(/finance:manual-export is not a verified source for recording MANUAL_EXPORT figures: no verification record exists/);
  expect(db.marketingMetricObservation.create).not.toHaveBeenCalled();
 });
 it('refuses an expired authority and a rejected request',async()=>{
  const{db,service}=setup();
  db.approval.findMany.mockResolvedValue([authority({validUntil:new Date(Date.now()-1000).toISOString()})]);
  await expect(service.ingest('tenant','submitter',input)).rejects.toThrow(/the authority has expired/);
  db.approval.findMany.mockResolvedValue([authority({decision:'REJECTED'})]);
  await expect(service.ingest('tenant','submitter',input)).rejects.toThrow(/verification was rejected/);
  db.approval.findMany.mockResolvedValue([authority({decision:'PENDING'})]);
  await expect(service.ingest('tenant','submitter',input)).rejects.toThrow(/awaiting an independent decision/);
  expect(db.marketingMetricObservation.create).not.toHaveBeenCalled();
 });
 it('refuses a source that was verified under a different id, and a caller that names no source',async()=>{
  const{db,service}=setup();
  db.approval.findMany.mockResolvedValue([authority({sourceId:'finance:other-ledger'})]);
  await expect(service.ingest('tenant','submitter',input)).rejects.toThrow(/no verification record exists/);
  await expect(service.ingest('tenant','submitter',{...input,sourceId:undefined})).rejects.toThrow(/provider or finance source id is required/);
 });
 it('records when the source has a standing verification and echoes it',async()=>{
  const{db,service}=setup();
  const created=await service.ingest('tenant','submitter',input);
  expect(created).toMatchObject({status:'QUARANTINED',replayed:false,sourceId:'finance:manual-export'});
  expect(db.marketingMetricObservation.create).toHaveBeenCalledTimes(1);
 });
});
