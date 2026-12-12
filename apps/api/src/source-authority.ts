import {BadRequestException,ConflictException} from '@nestjs/common';
import {createHash} from 'node:crypto';

/**
 * E09/E20: one record of whether a provider or finance source is a verified source of record.
 *
 * The record is a reviewed request held by the one approval engine (`SourceAuthority`), so the
 * "by whom" and "on what evidence" are the engine's own decidedBy/decidedAt plus the pinned scope
 * digest. This module is the single owner of the shape, the digest, the state and the refusing read;
 * nothing else may decide that a provider or finance figure is authoritative.
 *
 * Not covered here (vendor side, another lane): private-app scopes, OAuth refresh and
 * real-account verification. A verified source here means a person asserted, on pinned evidence,
 * that this provider or finance source is the one our figures must come from.
 */
export const SOURCE_AUTHORITY_REVIEW='SourceAuthority';
export const SOURCE_AUTHORITY_POLICY='SOURCE_AUTHORITY_V1';
export const SOURCE_FAMILIES=['PROVIDER','FINANCE'] as const;
export type SourceFamily=typeof SOURCE_FAMILIES[number];
export const SOURCE_EVIDENCE_TYPES=['PROVIDER_DOCUMENTATION','PROVIDER_CONTRACT','FINANCE_STATEMENT','AUDITED_REPORT','SIGNED_ATTESTATION'] as const;
export type SourceEvidenceType=typeof SOURCE_EVIDENCE_TYPES[number];
/** `provider:<key>` or `finance:<key>`: the family is part of the identity, never a separate claim. */
export const SOURCE_ID=/^(provider|finance):[a-z0-9][a-z0-9-]{0,39}$/;
const DIGEST=/^sha256:[0-9a-f]{64}$/;
const COVER=/^[A-Za-z0-9_.:-]{1,64}$/;
const MAX_EVIDENCE=5,MAX_COVERS=20,MAX_VALIDITY_DAYS=366;

// Type aliases, not interfaces: these shapes are stored as JSON, and an alias carries the implicit
// index signature Prisma's InputJsonValue needs, so no cast is needed at the write site.
export type SourceEvidence={type:SourceEvidenceType;reference:string;digest:string};
export type SourceAuthorityScope={
 policy:typeof SOURCE_AUTHORITY_POLICY;sourceId:string;family:SourceFamily;label:string;statement:string;
 evidence:SourceEvidence[];covers:string[];validUntil:string|null;revoked:boolean;requestedBy:string;
};
export type SourceAuthorityReason='VERIFIED'|'NOT_RECORDED'|'AWAITING_REVIEW'|'REJECTED'|'WITHDRAWN'|'EXPIRED'|'RECORD_MISMATCH';
export type SourceAuthorityState={
 sourceId:string;family:SourceFamily|null;verified:boolean;reason:SourceAuthorityReason;
 reviewId:string|null;requestedBy:string|null;verifiedBy:string|null;verifiedAt:string|null;
 evidence:SourceEvidence[];covers:string[];validUntil:string|null;statement:string|null;
};

/** Stable across JSONB key ordering: the digest is what pins the evidence a verifier saw. */
export function canonicalSourceJson(value:unknown):string{
 if(value===null||typeof value!=='object')return JSON.stringify(value)??'null';
 if(Array.isArray(value))return '['+value.map(canonicalSourceJson).join(',')+']';
 const r=value as Record<string,unknown>;
 return '{'+Object.keys(r).sort().map(k=>JSON.stringify(k)+':'+canonicalSourceJson(r[k])).join(',')+'}';
}
export const sourceAuthorityDigest=(scope:SourceAuthorityScope):string=>
 'sha256:'+createHash('sha256').update(canonicalSourceJson(scope)).digest('hex');

const record=(raw:unknown,allowed:readonly string[],message:string)=>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException(message);
 const r=raw as Record<string,unknown>;
 if(Object.keys(r).some(k=>!allowed.includes(k)))throw new BadRequestException(message);
 return r;
};
function text(value:unknown,min:number,max:number,message:string){
 if(typeof value!=='string'||value.trim().length<min||value.length>max)throw new BadRequestException(message);
 return value.trim();
}
const instant=(value:unknown,message:string)=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)||
    new Date(value).toISOString()!==value)throw new BadRequestException(message);
 return value;
};
export function sourceIdOf(raw:unknown){
 const id=text(raw,7,64,'A provider or finance source id is required');
 if(!SOURCE_ID.test(id))throw new BadRequestException('Source id must be provider:<key> or finance:<key>, lowercase and bounded');
 return id;
}
export const sourceFamilyOf=(sourceId:string):SourceFamily=>sourceId.startsWith('finance:')?'FINANCE':'PROVIDER';

function evidenceOf(raw:unknown){
 if(!Array.isArray(raw)||raw.length<1||raw.length>MAX_EVIDENCE)
  throw new BadRequestException('Between one and five evidence items are required');
 const seen=new Set<string>();
 return raw.map(item=>{
  const e=record(item,['type','reference','digest'],'Evidence items are type, reference and digest only');
  if(!SOURCE_EVIDENCE_TYPES.includes(e.type as SourceEvidenceType))
   throw new BadRequestException('Evidence type must be one of '+SOURCE_EVIDENCE_TYPES.join(', '));
  const reference=text(e.reference,3,200,'Evidence reference is required');
  // A reference names the artifact; it never carries credentials.
  if(/\/\/[^/]*@/.test(reference)||/\b(?:bearer|basic)\s+\S+/i.test(reference))
   throw new BadRequestException('Evidence reference must not carry credentials');
  if(typeof e.digest!=='string'||!DIGEST.test(e.digest))
   throw new BadRequestException('Evidence digest must be sha256 of the exact artifact that was read');
  const key=e.type+'|'+reference+'|'+e.digest;
  if(seen.has(key))throw new BadRequestException('Duplicate evidence item');
  seen.add(key);
  return {type:e.type as SourceEvidenceType,reference,digest:e.digest};
 });
}
function coversOf(raw:unknown){
 if(!Array.isArray(raw)||raw.length<1||raw.length>MAX_COVERS)
  throw new BadRequestException('Between one and '+MAX_COVERS+' covered figures are required');
 const covers=raw.map(item=>typeof item==='string'&&COVER.test(item)?item:null);
 if(covers.some(c=>c===null))throw new BadRequestException('Covered figures are bounded identifiers, for example spend or qualified_leads');
 const unique=[...new Set(covers as string[])];
 if(unique.length!==covers.length)throw new BadRequestException('Duplicate covered figure');
 return unique;
}

/** A verification request: the evidence the requester read, and how long the authority holds. */
export function validateSourceAuthorityRequest(sourceIdRaw:unknown,raw:unknown,requestedBy:string,now=new Date()):SourceAuthorityScope{
 const sourceId=sourceIdOf(sourceIdRaw);
 const body=record(raw,['label','statement','evidence','covers','validUntil'],'A source authority request carries label, statement, evidence, covers and validUntil');
 const validUntil=instant(body.validUntil,'A canonical UTC validUntil instant is required');
 const until=Date.parse(validUntil);
 if(until<=now.getTime())throw new BadRequestException('validUntil must be in the future');
 if(until>now.getTime()+MAX_VALIDITY_DAYS*86400000)
  throw new BadRequestException('A source authority is verified for at most '+MAX_VALIDITY_DAYS+' days at a time');
 return{policy:SOURCE_AUTHORITY_POLICY,sourceId,family:sourceFamilyOf(sourceId),
  label:text(body.label,3,120,'A source label is required'),
  statement:text(body.statement,3,500,'A statement of what is being verified is required'),
  evidence:evidenceOf(body.evidence),covers:coversOf(body.covers),validUntil,revoked:false,requestedBy};
}

/** Withdrawing an authority early is its own reviewed decision, not an edit of the old record. */
export function validateSourceAuthorityWithdrawal(sourceIdRaw:unknown,raw:unknown,requestedBy:string):SourceAuthorityScope{
 const sourceId=sourceIdOf(sourceIdRaw);
 const body=record(raw,['label','statement'],'A withdrawal carries the source label and the reason');
 return{policy:SOURCE_AUTHORITY_POLICY,sourceId,family:sourceFamilyOf(sourceId),
  label:text(body.label,3,120,'A source label is required'),
  statement:text(body.statement,3,500,'A reason for withdrawing the authority is required'),
  evidence:[],covers:[],validUntil:null,revoked:true,requestedBy};
}

/** Strict shape of a stored record; expiry is judged by the read, never here. */
export function parseSourceAuthorityScope(raw:unknown):SourceAuthorityScope|null{
 try{
  const r=record(raw,['policy','sourceId','family','label','statement','evidence','covers','validUntil','revoked','requestedBy'],'Invalid source authority scope');
  if(r.policy!==SOURCE_AUTHORITY_POLICY)return null;
  const sourceId=sourceIdOf(r.sourceId);
  if(r.family!==sourceFamilyOf(sourceId))return null;
  const revoked=r.revoked===true;
  const validUntil=r.validUntil===null?null:instant(r.validUntil,'Invalid source authority expiry');
  if(!revoked&&!validUntil)return null;
  const evidence=revoked?[]:evidenceOf(r.evidence);
  const covers=revoked?[]:coversOf(r.covers);
  return{policy:SOURCE_AUTHORITY_POLICY,sourceId,family:sourceFamilyOf(sourceId),
   label:text(r.label,3,120,'Invalid source authority label'),
   statement:text(r.statement,3,500,'Invalid source authority statement'),
   evidence,covers,validUntil,revoked,requestedBy:text(r.requestedBy,1,128,'Invalid source authority requester')};
 }catch{return null;}
}

export interface SourceAuthorityRecord{
 id:string;objectType:string;objectId:string;requestedBy:string|null;scope:unknown;scopeDigest:string|null;
 decision?:string|null;decidedBy?:string|null;decidedAt?:Date|null;
}
/** The exact scope a verifier saw, or null when the stored record no longer matches its digest. */
export function readSourceAuthorityScope(row:SourceAuthorityRecord):SourceAuthorityScope|null{
 if(row.objectType!==SOURCE_AUTHORITY_REVIEW||!row.requestedBy||!row.scopeDigest)return null;
 const scope=parseSourceAuthorityScope(row.scope);
 if(!scope||scope.sourceId!==row.objectId||scope.requestedBy!==row.requestedBy)return null;
 return sourceAuthorityDigest(scope)===row.scopeDigest?scope:null;
}

const empty=(sourceId:string):SourceAuthorityState=>({sourceId,family:null,verified:false,reason:'NOT_RECORDED',
 reviewId:null,requestedBy:null,verifiedBy:null,verifiedAt:null,evidence:[],covers:[],validUntil:null,statement:null});

/**
 * Reads newest first and fails closed: a source awaiting re-review or rejected is not verified even
 * while an older approval stands. One exception is deliberate: a refused *withdrawal* leaves the
 * standing verification in place, because the reviewer declined to withdraw it.
 */
export function sourceAuthorityState(records:readonly SourceAuthorityRecord[],sourceId:string,now=new Date()):SourceAuthorityState{
 const rows=records.filter(r=>r.objectType===SOURCE_AUTHORITY_REVIEW&&r.objectId===sourceId);
 for(const [index,row] of rows.entries()){
  const scope=readSourceAuthorityScope(row);
  const state=(reason:SourceAuthorityReason,verified:boolean):SourceAuthorityState=>({
   sourceId,family:scope?scope.family:sourceFamilyOf(sourceId),verified,reason,reviewId:row.id,
   requestedBy:scope?scope.requestedBy:null,verifiedBy:row.decidedBy??null,
   verifiedAt:row.decidedAt?row.decidedAt.toISOString():null,evidence:scope?scope.evidence:[],
   covers:scope?scope.covers:[],validUntil:scope?scope.validUntil:null,statement:scope?scope.statement:null,
  });
  if(!scope)return state('RECORD_MISMATCH',false);
  if(row.decision==='PENDING')return state('AWAITING_REVIEW',false);
  if(row.decision==='APPROVED'){
   if(scope.revoked)return state('WITHDRAWN',false);
   if(!row.decidedBy||!row.decidedAt)return state('RECORD_MISMATCH',false);
   if(scope.validUntil&&Date.parse(scope.validUntil)<=now.getTime())return state('EXPIRED',false);
   return state('VERIFIED',true);
  }
  if(row.decision==='REJECTED'){
   if(scope.revoked&&index+1<rows.length)continue;
   return state('REJECTED',false);
  }
  return state('RECORD_MISMATCH',false);
 }
 return empty(sourceId);
}

const REASON_TEXT:Readonly<Record<SourceAuthorityReason,string>>={
 VERIFIED:'verified',
 NOT_RECORDED:'no verification record exists',
 AWAITING_REVIEW:'verification is awaiting an independent decision',
 REJECTED:'verification was rejected',
 WITHDRAWN:'the authority was withdrawn',
 EXPIRED:'the authority has expired',
 RECORD_MISMATCH:'the stored record does not match the evidence it was approved on',
};
export const sourceAuthorityReasonText=(reason:SourceAuthorityReason)=>REASON_TEXT[reason];

/** The one refusing read: every consumer of a provider or finance source goes through this. */
export function assertVerifiedSource(state:SourceAuthorityState,purpose:string):SourceAuthorityState{
 if(!state.verified)throw new ConflictException(
  'Source '+state.sourceId+' is not a verified source for '+purpose+': '+REASON_TEXT[state.reason]+'. '+
  'A provider or finance source becomes authoritative only through an independently approved source authority record.');
 return state;
}

/** The pinned block a downstream record carries, so its provenance names the exact authority it relied on. */
export type PinnedSourceAuthority={
 policy:typeof SOURCE_AUTHORITY_POLICY;sourceId:string;family:SourceFamily;verified:boolean;reason:SourceAuthorityReason;
 reviewId:string|null;verifiedBy:string|null;verifiedAt:string|null;evidence:SourceEvidence[];covers:string[];validUntil:string|null;
};
export const pinSourceAuthority=(state:SourceAuthorityState):PinnedSourceAuthority=>({
 policy:SOURCE_AUTHORITY_POLICY,sourceId:state.sourceId,family:state.family??sourceFamilyOf(state.sourceId),
 verified:state.verified,reason:state.reason,reviewId:state.reviewId,verifiedBy:state.verifiedBy,verifiedAt:state.verifiedAt,
 evidence:state.evidence,covers:state.covers,validUntil:state.validUntil,
});
export function parsePinnedSourceAuthority(raw:unknown):PinnedSourceAuthority|null{
 try{
  const r=record(raw,['policy','sourceId','family','verified','reason','reviewId','verifiedBy','verifiedAt','evidence','covers','validUntil'],'Invalid pinned source authority');
  if(r.policy!==SOURCE_AUTHORITY_POLICY)return null;
  const sourceId=sourceIdOf(r.sourceId);
  if(r.family!==sourceFamilyOf(sourceId))return null;
  if(typeof r.verified!=='boolean')return null;
  const reasons:readonly string[]=['VERIFIED','NOT_RECORDED','AWAITING_REVIEW','REJECTED','WITHDRAWN','EXPIRED','RECORD_MISMATCH'];
  if(typeof r.reason!=='string'||!reasons.includes(r.reason))return null;
  // A pinned block may only claim verification when its own reason says so.
  if(r.verified!==(r.reason==='VERIFIED'))return null;
  const id=(v:unknown)=>v===null?null:text(v,1,128,'Invalid reference');
  return{policy:SOURCE_AUTHORITY_POLICY,sourceId,family:sourceFamilyOf(sourceId),verified:r.verified,
   reason:r.reason as SourceAuthorityReason,reviewId:id(r.reviewId),verifiedBy:id(r.verifiedBy),
   verifiedAt:r.verifiedAt===null?null:instant(r.verifiedAt,'Invalid verifiedAt'),
   evidence:Array.isArray(r.evidence)&&r.evidence.length?evidenceOf(r.evidence):[],
   covers:Array.isArray(r.covers)&&r.covers.length?coversOf(r.covers):[],
   validUntil:r.validUntil===null?null:instant(r.validUntil,'Invalid authority expiry')};
 }catch{return null;}
}
