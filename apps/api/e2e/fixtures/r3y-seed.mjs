/**
 * Idempotent, CI-only seed for the real R3-Y API database.
 * Privileged migration connection only here; Nest uses a different,
 * strictly unprivileged NON-BYPASSRLS runtime role.
 */
import {PrismaClient} from '@prisma/client';
import {createHash,randomUUID} from 'node:crypto';

// Same canonical form as apps/api/src/source-authority.ts, so the stored digest matches what the service recomputes.
const canon=v=>v===null||typeof v!=='object'?(JSON.stringify(v)??'null'):Array.isArray(v)?'['+v.map(canon).join(',')+']'
 :'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';
if(process.env.CI!=='true'||process.env.GITHUB_ACTIONS!=='true'||
 process.env.MARKETING_R3Y_STAGING_CI_ONLY!=='1'||
 process.env.MARKETING_DB_INTEGRATION!=='1')
 throw Error('R3Y seed requires authorized disposable CI');
const url=new URL(process.env.DATABASE_URL??'http://invalid');
if(url.hostname!=='localhost'||url.pathname!=='/marketing_test'||
   url.username!=='marketing_test')
 throw Error('R3Y seed refuses a non-disposable PostgreSQL database');
const t='11111111-1111-4111-8111-111111111111';
const actors=[
 ['r3y-stage-admin','22222222-2222-4222-8222-222222222222','ADMIN','r3y-tenant-a'],
 ['r3y-stage-reviewer','33333333-3333-4333-8333-333333333333','ADMIN','r3y-tenant-a'],
 ['r3y-stage-viewer','44444444-4444-4444-8444-444444444444','VIEWER','r3y-tenant-a'],
 ['r3y-stage-foreign','55555555-5555-4555-8555-555555555555','ADMIN','r3y-tenant-b']
];
const db=new PrismaClient();
try{
 await db.$connect();
 for(const id of ['r3y-tenant-a','r3y-tenant-b'])
  await db.organization.upsert({where:{id},create:{id,name:'Disposable R3Y '+id},update:{}});
 for(const [id,oid,role,organizationId] of actors)
  await db.user.upsert({
   where:{id},update:{},
   create:{id,organizationId,role,name:id,email:id+'@example.invalid',
    oidcSubject:'entra:'+t+':'+oid}
  });
 const id='r3y-stage-brand';
 await db.brand.upsert({where:{id},update:{},create:{
  id,organizationId:'r3y-tenant-a',slug:'offline-r3y-lifesciences',
  name:'R3Y Real PostgreSQL Scientific Brand',createdBy:'r3y-stage-admin'
 }});
 await db.marketingProduct.upsert({where:{id:'r3y-alpha-product'},update:{},create:{id:'r3y-alpha-product',organizationId:'r3y-tenant-a',code:'ALPHA-FIXTURE',name:'Synthetic research catalogue product',vendor:'Fixture only',lifecycle:'ACTIVE'}});
 // E20: metric ingest names a verified provider or finance source. The fixture ledger is independently decided
 // (admin requested, reviewer decided) so the real-stack KPI journey runs against an honest authority record.
 const sourceId='finance:r3y-ledger';
 if(!await db.approval.findFirst({where:{organizationId:'r3y-tenant-a',objectType:'SOURCE_AUTHORITY_REVIEW',objectId:sourceId}})){
  const scope={policy:'SOURCE_AUTHORITY_V1',sourceId,family:'FINANCE',label:'R3Y fixture ledger',
   statement:'Disposable fixture figures for the real-stack acceptance run; not a real ledger',
   evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'internal:r3y-fixture-ledger',digest:'sha256:'+'b'.repeat(64)}],
   covers:['impressions','clicks','leads','qualified_leads','spend'],
   validUntil:new Date(Date.now()+90*86400000).toISOString(),revoked:false,requestedBy:'r3y-stage-admin'};
  await db.approval.create({data:{id:randomUUID(),organizationId:'r3y-tenant-a',objectType:'SOURCE_AUTHORITY_REVIEW',
   objectId:sourceId,requestedBy:'r3y-stage-admin',requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R3',
   decision:'APPROVED',decidedBy:'r3y-stage-reviewer',decidedAt:new Date(),scope,
   scopeDigest:'sha256:'+createHash('sha256').update(canon(scope)).digest('hex')}});
 }
 const policy=await db.brandMasterRevision.findFirst({
  where:{organizationId:'r3y-tenant-a',version:1}
 });
 if(!policy)await db.brandMasterRevision.create({data:{
  id:randomUUID(),organizationId:'r3y-tenant-a',version:1,
  status:'APPROVED',sourceReference:'internal:r3y-offline-approved-brand',
  rules:{voice:'Evidence-led science',primaryColor:'#124d83',
   prohibitedClaims:['guaranteed cure','guaranteed clinical outcome'],
   requiredDisclaimers:[]},
  proposedBy:'r3y-stage-admin',approvedBy:'r3y-stage-reviewer',approvedAt:new Date()
 }});
 const a=await db.user.count({where:{organizationId:'r3y-tenant-a'}});
 const credentials=await db.providerCredential.count({where:{
  organizationId:{in:['r3y-tenant-a','r3y-tenant-b']}
 }});
 if(a!==3||credentials!==0)throw Error('Disposable identity census or no-provider fence failed');
 process.stdout.write(JSON.stringify({
  schema:'medsol-r3y-ci-only-identity-seed-v1',tenant:'r3y-tenant-a',
  provisionedHumans:a,realProviderCredentials:credentials,
  simulatedOidcSubjectsOnly:true,productionCertified:false
 })+'\n');
}finally{await db.$disconnect()}
