import {BadRequestException,ConflictException} from '@nestjs/common';
import {createHash,randomUUID} from 'node:crypto';
import {
 DeleteObjectCommand,GetObjectCommand,ListObjectVersionsCommand,PutObjectCommand,S3Client,type GetObjectCommandOutput
} from '@aws-sdk/client-s3';
import {identify,type VersionedMediaReader} from './verified-media-evidence.service.js';
import type {VerifiedMediaEvidenceService} from './verified-media-evidence.service.js';
import type {CreativeAssetService} from './creative-asset.service.js';

const MAX_MEDIA_BYTES=24*1024*1024;
const SOURCE_PREFIX='internal:creative-source/';
const sha=(bytes:Uint8Array)=>'sha256:'+createHash('sha256').update(bytes).digest('hex');

/** The scanner result is accepted only from a deployment-wired scanner, not
 * an API/agent payload. The S3 adapter always rescans on GET and PUT.
 */
export interface MediaMalwareScanner {
 scan(bytes:Uint8Array):Promise<{status:'CLEAN';scannerId:string}>;
}
export type S3MediaConfig={bucket:string;region:string;kmsKeyArn:string;retentionDays:number};
export function validateS3MediaConfig(c:S3MediaConfig):S3MediaConfig {
 if(!c||!c.bucket||!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(c.bucket)||
  c.bucket.includes('..')||c.bucket.includes('.-')||c.bucket.includes('-.')||
  !/^[a-z]{2}(?:-gov)?-[a-z]+-[0-9]+$/.test(c.region)||
  !/^arn:aws(?:-us-gov|-cn)?:kms:[a-z0-9-]+:[0-9]{12}:key\/[A-Za-z0-9-]{6,64}$/.test(c.kmsKeyArn)||
  c.kmsKeyArn.split(':')[3]!==c.region||
  !Number.isInteger(c.retentionDays)||c.retentionDays<30||c.retentionDays>3650)
  throw new BadRequestException('Approved dedicated, versioned S3/KMS Object Lock configuration required');
 return {...c};
}
function tenantKey(organizationId:string,sourceRef:string):string{
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(organizationId)||
  !/^internal:creative-source\/[A-Za-z0-9_-]{8,128}$/.test(sourceRef))
  throw new BadRequestException('Tenant-bound opaque creative source reference required');
 const opaque=sourceRef.slice(SOURCE_PREFIX.length);
 return 'tenants/'+organizationId+'/creative-source/'+opaque;
}
function scanProvenance(scan:unknown):{status:'CLEAN';scannerId:string}{
 if(!scan||typeof scan!=='object')throw new ConflictException('Media scanner unavailable');
 const candidate=scan as {status?:unknown;scannerId?:unknown};
 if(candidate.status!=='CLEAN'||typeof candidate.scannerId!=='string'||
  !/^[A-Za-z0-9_.-]{3,80}$/.test(candidate.scannerId))
  throw new ConflictException('Media malware scan did not prove CLEAN');
 return{status:'CLEAN',scannerId:candidate.scannerId};
}
function checkedBytes(bytes:unknown):Uint8Array{
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<16||bytes.byteLength>MAX_MEDIA_BYTES)
  throw new BadRequestException('Media exceeds verified upload bounds');
 if(!identify(bytes))throw new BadRequestException('Media signature not supported');
 return bytes;
}

/** S3 SDK implementation of the EXISTING VersionedMediaReader port.
 * Not a second DAM, evidence ledger, upload API or publication engine.
 * Only deployment IAM supplies credentials; arbitrary endpoint injection is
 * deliberately unsupported.
 */
export class S3VersionedMediaStore implements VersionedMediaReader {
 readonly config:S3MediaConfig;
 constructor(private readonly s3:S3Client,config:S3MediaConfig,
  private readonly malwareScanner:MediaMalwareScanner){
  this.config=validateS3MediaConfig(config);
  if(!malwareScanner||typeof malwareScanner.scan!=='function')
   throw new BadRequestException('Configured malware scanner required');
 }
 static fromEnvironment(scanner:MediaMalwareScanner):S3VersionedMediaStore{
  const region=process.env.MARKETING_MEDIA_S3_REGION??'';
  const config=validateS3MediaConfig({
   bucket:process.env.MARKETING_MEDIA_S3_BUCKET??'',
   region,kmsKeyArn:process.env.MARKETING_MEDIA_S3_KMS_KEY_ARN??'',
   retentionDays:Number(process.env.MARKETING_MEDIA_S3_OBJECT_LOCK_DAYS??30)
  });
  // Credential chain is AWS SDK managed (IAM role/IRSA); never accept caller
  // credentials, session tokens, local mock endpoint or tenant bucket name.
  return new S3VersionedMediaStore(new S3Client({region,maxAttempts:1}),config,scanner);
 }
 private async clean(bytes:Uint8Array){
  try{return scanProvenance(await this.malwareScanner.scan(bytes))}
  catch{throw new ConflictException('Media malware scan unavailable or not CLEAN');}
 }
 /** Backend-only ingestion, before a canonical DAM revision is registered.
  * Conditional write and S3 Object Lock make source versions non-overwritable.
  */
 async storeCleanVersion(input:{organizationId:string;bytes:Uint8Array;contentType:string}){
  const bytes=checkedBytes(input?.bytes);
  const mime=identify(bytes)!;
  if(input.contentType!==mime)
   throw new BadRequestException('Claimed MIME conflicts with media signature');
  const scan=await this.clean(bytes);
  const sourceRef=SOURCE_PREFIX+randomUUID();
  const Key=tenantKey(input.organizationId,sourceRef);
  const expires=new Date(Date.now()+this.config.retentionDays*86400000);
  const result=await this.s3.send(new PutObjectCommand({
   Bucket:this.config.bucket,Key,Body:Buffer.from(bytes),
   ContentType:mime,ContentLength:bytes.length,IfNoneMatch:'*',
   ChecksumSHA256:createHash('sha256').update(bytes).digest('base64'),
   ServerSideEncryption:'aws:kms',SSEKMSKeyId:this.config.kmsKeyArn,
   BucketKeyEnabled:true,ObjectLockMode:'COMPLIANCE',
   ObjectLockRetainUntilDate:expires
  }));
  if(!result.VersionId||result.VersionId==='null')
   throw new ConflictException('S3 versioning is absent; cannot register creative source');
  // Verify the immutable bytes, independent storage attributes, malware scan
  // and version ID BEFORE permitting DAM registration.
  const reread=await this.readVersion({organizationId:input.organizationId,sourceRef});
  if(reread.objectVersion!==result.VersionId||sha(reread.bytes)!==sha(bytes)||
   reread.malwareScan?.status!=='CLEAN'||
   reread.malwareScan.scannerId!==scan.scannerId)
   throw new ConflictException('Versioned S3 readback differs from uploaded media');
  return{
   sourceRef,objectVersion:result.VersionId,
   renditionDigest:sha(bytes),sizeBytes:bytes.length,detectedMime:mime,
   malwareScanStatus:'CLEAN' as const,scannerId:scan.scannerId,
   readyForCanonicalDamRegistration:true,externalEffectsAuthorized:false
  };
 }
 async readVersion(input:{organizationId:string;sourceRef:string}){
  const Key=tenantKey(input.organizationId,input.sourceRef);
  const ac=new AbortController();
  let response:GetObjectCommandOutput;
  try{
   response=await this.s3.send(new GetObjectCommand({Bucket:this.config.bucket,Key}),{
    abortSignal:ac.signal
   });
  }catch{
   throw new ConflictException('Immutable S3 media readback unavailable');
  }
  // Explicit properties are checked without trusting an ETag or caller hash.
  const obj=response as unknown as {
   VersionId?:string;ContentLength?:number;ServerSideEncryption?:string;
   SSEKMSKeyId?:string;ObjectLockMode?:string;ObjectLockRetainUntilDate?:Date;
   Body?:AsyncIterable<Uint8Array>;
  };
  if(!obj.VersionId||obj.VersionId==='null'||
   !Number.isSafeInteger(obj.ContentLength)||obj.ContentLength!<16||
   obj.ContentLength!>MAX_MEDIA_BYTES||
   obj.ServerSideEncryption!=='aws:kms'||
   obj.SSEKMSKeyId!==this.config.kmsKeyArn||
   obj.ObjectLockMode!=='COMPLIANCE'||
   !(obj.ObjectLockRetainUntilDate instanceof Date)||
   !Number.isFinite(obj.ObjectLockRetainUntilDate.getTime())||
   obj.ObjectLockRetainUntilDate.getTime()<=Date.now()||
   !obj.Body||typeof obj.Body[Symbol.asyncIterator]!=='function'){
   ac.abort();
   throw new ConflictException('S3 version, KMS, Object Lock or size attestation missing');
  }
  let total=0;
  const chunks:Buffer[]=[];
  try{
   for await(const chunk of obj.Body){
    if(!(chunk instanceof Uint8Array))throw new Error('Invalid object byte chunk');
    total+=chunk.byteLength;
    if(total>MAX_MEDIA_BYTES||total>obj.ContentLength!)throw new Error('Oversized response');
    chunks.push(Buffer.from(chunk));
   }
  }catch{
   ac.abort();
   throw new ConflictException('Media stream failed integrity and bounded-read rules');
  }
  if(total!==obj.ContentLength)
   throw new ConflictException('Media stream truncated or inconsistent');
  const bytes=checkedBytes(Buffer.concat(chunks,total));
  const malwareScan=await this.clean(bytes);
  return{sourceRef:input.sourceRef,objectVersion:obj.VersionId,bytes,malwareScan};
 }
}

/** Trusted server-only coordinator; it invokes the canonical DAM revision and
 * verified proof owners rather than creating another asset or evidence ledger.
 * If DB registration fails after S3 PUT, the locked object is an orphan; do not
 * silently retry under a new revision. An operator retention/GC runbook handles
 * orphan reconciliation after the legal Object Lock retention window.
 */
export async function registerScannedMediaInDam(
 input:{
  organizationId:string;actorId:string;verifierId:string;assetId:string;
  bytes:Uint8Array;contentType:string;sourceKind:'EDITABLE_SOURCE'|'FLATTENED_EXPORT';
  rightsExpiresAt:string;expectedVersion:number;
 },
 deps:{
  store:S3VersionedMediaStore;creativeAssets:CreativeAssetService;
  verifiedMedia:VerifiedMediaEvidenceService;
 }
){
 if(!deps?.store||!deps.creativeAssets||!deps.verifiedMedia)
  throw new BadRequestException('Canonical DAM and verifier owners required');
 const source=await deps.store.storeCleanVersion({
  organizationId:input.organizationId,bytes:input.bytes,contentType:input.contentType
 });
 const revision=await deps.creativeAssets.addRevision(
  input.organizationId,input.actorId,input.assetId,{
   sourceKind:input.sourceKind,sourceRef:source.sourceRef,
   renditionDigest:source.renditionDigest,
   rightsExpiresAt:input.rightsExpiresAt,
   expectedVersion:input.expectedVersion
  }
 );
 const proof=await deps.verifiedMedia.verifyReadback(
  input.organizationId,input.verifierId,revision.revisionId,deps.store
 );
 if(proof.status!=='VERIFIED_READBACK'||proof.malwareScanStatus!=='CLEAN')
  throw new ConflictException('Canonical DAM revision requires clean readback evidence');
 return{revisionId:revision.revisionId,evidenceId:proof.evidenceId,
  renditionDigest:source.renditionDigest,sourceRef:source.sourceRef,
  objectVersion:source.objectVersion,malwareScanStatus:'CLEAN' as const,
  rightsVerified:false,externalEffectsAuthorized:false};
}

/**
 * R5c (WF12): offboarding purge of every stored version under the tenant's prefix. Versions still under COMPLIANCE
 * object lock cannot be deleted early by anyone; they are reported (key, version) so the operator re-runs the purge
 * after the retention date, and a bucket lifecycle rule should expire them as a backstop.
 */
export async function purgeTenantMedia(s3:Pick<S3Client,'send'>,bucket:string,organizationId:string){
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(organizationId)||!bucket)throw new BadRequestException('Tenant and bucket required');
 const Prefix='tenants/'+organizationId+'/';
 let deleted=0;const retained:{key:string;versionId:string}[]=[],failed:{key:string;versionId:string;error:string}[]=[];
 let KeyMarker:string|undefined,VersionIdMarker:string|undefined;
 for(let page=0;page<10_000;page++){
  const res=await s3.send(new ListObjectVersionsCommand({Bucket:bucket,Prefix,...(KeyMarker?{KeyMarker}:{}),...(VersionIdMarker?{VersionIdMarker}:{})})) as {
   Versions?:{Key?:string;VersionId?:string}[];DeleteMarkers?:{Key?:string;VersionId?:string}[];IsTruncated?:boolean;NextKeyMarker?:string;NextVersionIdMarker?:string};
  for(const v of [...(res.Versions??[]),...(res.DeleteMarkers??[])]){
   if(!v.Key?.startsWith(Prefix)||!v.VersionId)continue;
   try{await s3.send(new DeleteObjectCommand({Bucket:bucket,Key:v.Key,VersionId:v.VersionId}));deleted++;}
   catch(e){
    // Only an object-lock refusal means "retained until the lock ends"; anything else is a real failure to report.
    const msg=String((e as {name?:unknown;message?:unknown})?.name??'')+' '+String((e as {message?:unknown})?.message??'');
    if(/object ?lock|retention|legal ?hold|AccessDenied/i.test(msg)&&/lock|retention|hold/i.test(msg))retained.push({key:v.Key,versionId:v.VersionId});
    else failed.push({key:v.Key,versionId:v.VersionId,error:msg.trim().slice(0,200)});
   }
  }
  if(!res.IsTruncated)break;
  KeyMarker=res.NextKeyMarker;VersionIdMarker=res.NextVersionIdMarker;
 }
 return{prefix:Prefix,deleted,retained,failed,complete:retained.length===0&&failed.length===0};
}
