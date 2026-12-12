import {BadRequestException,ConflictException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {SourceAuthorityService} from './source-authority.service.js';
import {pinSourceAuthority,parsePinnedSourceAuthority,type PinnedSourceAuthority} from './source-authority.js';

/**
 * E09: the provenance record of a lead qualification.
 *
 * The qualification rubric itself is the agent-runtime's (BANT/ICP). What is ours is where the
 * evidence came from: which source the qualification rests on, and whether that source is a
 * verified provider or finance source. A qualification that names an external source can only be
 * built through `leadQualificationProvenance`, which reads the source authority record and refuses
 * an unverified source. A synthetic internal submission stays internal and is never presented as a
 * verified real lead (`realLeadVerified:false`).
 */
export const LEAD_PROVENANCE_POLICY='LEAD_QUALIFICATION_PROVENANCE_V1';
/** Same bounded internal reference the qualification rubric accepts: no free-text or PII. */
export const INTERNAL_SOURCE_REFERENCE=/^internal:[A-Za-z0-9_:/.-]{1,240}$/;
export const LEAD_SOURCE_FAMILIES=['INTERNAL_SYNTHETIC','PROVIDER','FINANCE'] as const;
export type LeadSourceFamily=typeof LEAD_SOURCE_FAMILIES[number];
export type LeadQualificationProvenance={
 policy:typeof LEAD_PROVENANCE_POLICY;sourceReference:string;sourceFamily:LeadSourceFamily;
 authority:PinnedSourceAuthority|null;realLeadVerified:boolean;
 /** When the source authority was read. Null for an internal source, which reads no external record. */
 checkedAt:string|null;
};
const instant=(value:unknown)=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)||new Date(value).toISOString()!==value)
  throw new BadRequestException('Canonical UTC provenance instant required');
 return value;
};
export function sourceReferenceOf(raw:unknown){
 if(typeof raw!=='string'||!INTERNAL_SOURCE_REFERENCE.test(raw))
  throw new BadRequestException('Bounded internal evidence reference required');
 return raw;
}

/** The provenance of an internal submission: reviewed internally, not a verified external lead. */
export function internalLeadProvenance(sourceReference:unknown):LeadQualificationProvenance{
 return{policy:LEAD_PROVENANCE_POLICY,sourceReference:sourceReferenceOf(sourceReference),
  sourceFamily:'INTERNAL_SYNTHETIC',authority:null,realLeadVerified:false,checkedAt:null};
}

/**
 * Provenance for a qualification that rests on a provider or finance source. This is the refusing
 * read: an unverified source throws instead of producing a qualification that looks authoritative.
 */
export async function leadQualificationProvenance(tx:Prisma.TransactionClient,organizationId:string,
 input:{sourceReference:unknown;sourceId?:unknown;now?:Date}):Promise<LeadQualificationProvenance>{
 const sourceReference=sourceReferenceOf(input.sourceReference);
 if(input.sourceId===undefined||input.sourceId===null||input.sourceId==='')return internalLeadProvenance(sourceReference);
 const now=input.now??new Date();
 const state=await SourceAuthorityService.requireVerifiedIn(tx,organizationId,input.sourceId,'lead qualification provenance',now);
 return{policy:LEAD_PROVENANCE_POLICY,sourceReference,sourceFamily:state.family==='FINANCE'?'FINANCE':'PROVIDER',
  authority:pinSourceAuthority(state),realLeadVerified:true,checkedAt:now.toISOString()};
}

/** Strict re-read of a provenance record pinned into a stored qualification scope. */
export function parseLeadProvenance(raw:unknown):LeadQualificationProvenance|null{
 try{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const r=raw as Record<string,unknown>;
  if(Object.keys(r).some(k=>!['policy','sourceReference','sourceFamily','authority','realLeadVerified','checkedAt'].includes(k)))return null;
  if(r.policy!==LEAD_PROVENANCE_POLICY)return null;
  const sourceReference=sourceReferenceOf(r.sourceReference);
  if(typeof r.sourceFamily!=='string'||!LEAD_SOURCE_FAMILIES.includes(r.sourceFamily as LeadSourceFamily))return null;
  if(typeof r.realLeadVerified!=='boolean')return null;
  if(r.authority===null){
   // An internal source carries no external authority and can never claim a verified real lead.
   if(r.sourceFamily!=='INTERNAL_SYNTHETIC'||r.realLeadVerified)return null;
   return{policy:LEAD_PROVENANCE_POLICY,sourceReference,sourceFamily:'INTERNAL_SYNTHETIC',authority:null,realLeadVerified:false,
    checkedAt:r.checkedAt===null?null:instant(r.checkedAt)};
  }
  const authority=parsePinnedSourceAuthority(r.authority);
  if(!authority||!authority.verified)return null;
  if(r.sourceFamily!==authority.family||!r.realLeadVerified)return null;
  if(r.checkedAt===null)return null;
  return{policy:LEAD_PROVENANCE_POLICY,sourceReference,sourceFamily:authority.family,authority,realLeadVerified:true,
   checkedAt:instant(r.checkedAt)};
 }catch{return null;}
}

/** A qualification may only claim a verified real lead when its pinned authority says so. */
export const leadProvenanceVerified=(p:LeadQualificationProvenance):boolean=>
 p.realLeadVerified&&p.authority!==null&&p.authority.verified;

export function assertLeadProvenanceUsable(p:LeadQualificationProvenance|null,sourceReference:string){
 if(!p||p.sourceReference!==sourceReference)
  throw new ConflictException('Lead qualification provenance does not match the evidence it qualifies');
 if(p.sourceFamily!=='INTERNAL_SYNTHETIC'&&!leadProvenanceVerified(p))
  throw new ConflictException('Lead qualification names a source that is not verified; verify the source authority first');
 return p;
}
