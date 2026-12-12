import {randomUUID} from 'node:crypto';
import type {PrismaClient} from '@prisma/client';
import {SOURCE_AUTHORITY_REVIEW,sourceAuthorityDigest,validateSourceAuthorityRequest} from './source-authority.js';

/** The source id integration fixtures record manual evidence against. */
export const FIXTURE_SOURCE_ID='finance:integration-fixture';
type Db=Pick<PrismaClient,'approval'>;

/** Seeds one independently decided, currently valid source authority for a fixture tenant (owner connection). */
export async function seedVerifiedSource(db:Db,organizationId:string,sourceId=FIXTURE_SOURCE_ID){
 const now=new Date();
 const scope=validateSourceAuthorityRequest(sourceId,{label:'Integration fixture source',
  statement:'Fixture figures for an integration test; not a real provider or ledger',
  evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'internal:integration-fixture',digest:'sha256:'+'a'.repeat(64)}],
  covers:['spend','impressions','clicks','leads','qualified_leads'],
  validUntil:new Date(now.getTime()+30*86400000).toISOString()},'fixture-maker',now);
 await db.approval.create({data:{id:randomUUID(),organizationId,objectType:SOURCE_AUTHORITY_REVIEW,objectId:sourceId,
  requestedBy:'fixture-maker',requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R3',decision:'APPROVED',
  decidedBy:'fixture-verifier',decidedAt:now,scope,scopeDigest:sourceAuthorityDigest(scope)}});
 return sourceId;
}

/** Makes a service's `ingest` name the fixture source unless the caller names one. */
export function withFixtureSource<T extends {ingest:(org:string,actor:string,raw:any)=>Promise<any>}>(svc:T,sourceId=FIXTURE_SOURCE_ID):T{
 const original=svc.ingest.bind(svc);
 svc.ingest=((org:string,actor:string,raw:any)=>original(org,actor,{sourceId,...raw})) as T['ingest'];
 return svc;
}
