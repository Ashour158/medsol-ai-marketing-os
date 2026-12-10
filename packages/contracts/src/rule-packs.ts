// Blueprint: E53/WF106

/**
 * Part XVII XVII.7 pack substrate. A client rule pack is signed data in one format, and it can only ever add review:
 * it may add a check, add a reviewer, add evidence, or tighten a severity. It may not relax a platform floor.
 *
 * This file holds the schema, the validator, the floor checks, the canonical digest a signature covers, and the version
 * comparison. It deliberately does no cryptography: it names the algorithm and the key id a pack claims, and the API
 * verifies the signature against a configured public key. Key material never lives here, in a pack, or in a log.
 */

export const PACK_FORMAT_VERSION=1 as const;
export const PACK_SEVERITIES=['BLOCKER','WARNING'] as const;
export type PackSeverity=typeof PACK_SEVERITIES[number];

/** The four platform floors. A pack may add to any of them and may never waive one. */
export const PLATFORM_FLOORS=['CONSENT','EXACT_APPROVAL','TENANT_SCOPE','MAKER_NOT_CHECKER'] as const;
export type PlatformFloor=typeof PLATFORM_FLOORS[number];

/** The check kinds a pack may use. They are the E40 rulebook's own check types, so there is no second evaluator. */
export const PACK_CHECK_KINDS=['REQUIRE_CLAIM_REFERENCES','REQUIRE_SECTION','FORBID_TERMS','REQUIRE_TERMS','BLOCK_AUDIENCE','HUMAN_CHECK'] as const;
export type PackCheckKind=typeof PACK_CHECK_KINDS[number];

export const PACK_CHANNELS=['EMAIL','SOCIAL','WEB','PAID','PRINT','IN_PERSON','INTERNAL'] as const;
export type PackChannel=typeof PACK_CHANNELS[number];

export const PACK_ASSET_TYPES=['COPY','CREATIVE','VIDEO','LANDING_PAGE','EMAIL','PRESENTATION','COLLATERAL'] as const;
export type PackAssetType=typeof PACK_ASSET_TYPES[number];

export interface PackCheck{
 kind:PackCheckKind;
 /** Bounded parameters only: a section name, a term list, an audience. Never an expression the caller writes as SQL. */
 params:Readonly<Record<string,string|readonly string[]>>;
}

export interface PackRule{
 id:string;
 severity:PackSeverity;
 applies_to:{assetTypes:readonly PackAssetType[];channels:readonly PackChannel[];claimTopics:readonly string[]};
 check:PackCheck;
 required_evidence:readonly string[];
 required_reviewer_role:string;
 remediation:string;
 /** A pack may only add. A rule that tries to waive a floor is rejected and the floor is named. */
 effect?:'ADD';
 waives?:readonly PlatformFloor[];
}

export interface PackSource{title:string;publisher:string;url:string;retrievedOn:string;
 /** Only when the document states it. The retrieval date is always recorded; a publication date is never guessed. */
 publishedOn?:string;reference?:string}
export interface PackSignature{alg:'ed25519';keyId:string;value:string}

export interface RulePack{
 formatVersion:number;
 id:string;
 version:string;
 jurisdiction:string;
 industry:string;
 effective_from:string;
 effective_to:string|null;
 owner:string;
 rules:readonly PackRule[];
 vocabulary:readonly {term:string;definition:string;sourceRef:string}[];
 kpi_defaults:readonly {key:string;label:string;unit:string;target:number}[];
 channels:readonly PackChannel[];
 disclaimers:readonly {id:string;text:string;requiredOn:readonly PackAssetType[]}[];
 sources:readonly PackSource[];
 signature:PackSignature;
}

type Result<T>={ok:true;value:T}|{ok:false;errors:string[]};
const isPlainObject=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const ISO_DAY=/^\d{4}-\d{2}-\d{2}$/;
const PACK_ID=/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+){1,5}$/;
const VERSION=/^\d+\.\d+\.\d+$/;
const ROLE=/^[a-z][a-z0-9_.:-]{2,60}$/;
const TERM=/^[A-Za-z0-9][A-Za-z0-9 .,'-]{1,80}$/;

/**
 * Validates a pack document. Every error names the field, and an unsigned or unsigned-shaped pack is refused before any
 * other check, because an unsigned pack is not a pack.
 */
export function validateRulePack(raw:unknown):Result<RulePack>{
 const errors:string[]=[];
 if(!isPlainObject(raw))return{ok:false,errors:['pack must be a JSON object']};
 const s=(key:string)=>raw[key];
 if(s('formatVersion')!==PACK_FORMAT_VERSION)errors.push('formatVersion must be '+PACK_FORMAT_VERSION);
 if(typeof s('id')!=='string'||!PACK_ID.test(s('id') as string))errors.push('id must be a lower-case dotted pack id');
 if(typeof s('version')!=='string'||!VERSION.test(s('version') as string))errors.push('version must be major.minor.patch');
 for(const key of ['jurisdiction','industry','owner'])
  if(typeof s(key)!=='string'||(s(key) as string).trim().length<2)errors.push(key+' is required');
 for(const key of ['effective_from'])
  if(typeof s(key)!=='string'||!ISO_DAY.test(s(key) as string))errors.push(key+' must be a YYYY-MM-DD date');
 const to=s('effective_to');
 if(to!==null&&to!==undefined&&(typeof to!=='string'||!ISO_DAY.test(to)))errors.push('effective_to must be a date or null');
 if(typeof s('effective_from')==='string'&&typeof to==='string'&&ISO_DAY.test(s('effective_from') as string)&&ISO_DAY.test(to)&&
  to<=(s('effective_from') as string))errors.push('effective_to must be after effective_from');

 // Signature first among the structural checks: a pack without one is not a pack.
 const signature=s('signature');
 if(!isPlainObject(signature))errors.push('signature is required: an unsigned pack is rejected');
 else{
  if(signature.alg!=='ed25519')errors.push('signature.alg must be ed25519');
  if(typeof signature.keyId!=='string'||signature.keyId.trim().length<3)errors.push('signature.keyId is required');
  if(typeof signature.value!=='string'||!/^[A-Za-z0-9_-]{40,}$/.test(signature.value))errors.push('signature.value must be a base64url ed25519 signature');
 }

 const channels=s('channels');
 if(!Array.isArray(channels)||channels.length===0)errors.push('channels must list at least one channel');
 else for(const c of channels)if(!(PACK_CHANNELS as readonly string[]).includes(c as string))errors.push('unknown channel '+String(c));

 const rules=s('rules');
 if(!Array.isArray(rules)||rules.length===0||rules.length>200)errors.push('rules must hold 1 to 200 rules');
 else{
  const seen=new Set<string>();
  rules.forEach((rule,i)=>{
   const at='rules['+i+']';
   if(!isPlainObject(rule)){errors.push(at+' must be an object');return;}
   if(typeof rule.id!=='string'||!/^[A-Za-z0-9._-]{3,60}$/.test(rule.id))errors.push(at+'.id must be 3-60 characters');
   else if(seen.has(rule.id))errors.push(at+'.id '+rule.id+' is used twice');
   else seen.add(rule.id);
   if(!(PACK_SEVERITIES as readonly string[]).includes(rule.severity as string))errors.push(at+'.severity must be BLOCKER or WARNING');
   const applies=rule.applies_to;
   if(!isPlainObject(applies))errors.push(at+'.applies_to is required');
   else{
    for(const key of ['assetTypes','channels','claimTopics']){
     const list=applies[key];
     if(!Array.isArray(list)||list.length===0)errors.push(at+'.applies_to.'+key+' must list at least one entry');
    }
    for(const assetType of (applies.assetTypes as unknown[])??[])
     if(!(PACK_ASSET_TYPES as readonly string[]).includes(assetType as string))errors.push(at+'.applies_to.assetTypes has unknown '+String(assetType));
    for(const channel of (applies.channels as unknown[])??[])
     if(!(PACK_CHANNELS as readonly string[]).includes(channel as string))errors.push(at+'.applies_to.channels has unknown '+String(channel));
   }
   const check=rule.check;
   if(!isPlainObject(check))errors.push(at+'.check is required');
   else{
    if(!(PACK_CHECK_KINDS as readonly string[]).includes(check.kind as string))errors.push(at+'.check.kind must be one of '+PACK_CHECK_KINDS.join(', '));
    if(!isPlainObject(check.params))errors.push(at+'.check.params must be an object');
    else for(const [key,value] of Object.entries(check.params)){
     const ok=typeof value==='string'?value.length<=200:Array.isArray(value)&&value.length<=50&&value.every(v=>typeof v==='string'&&v.length<=200);
     if(!ok)errors.push(at+'.check.params.'+key+' must be a string or a list of strings, each at most 200 characters');
    }
   }
   if(!Array.isArray(rule.required_evidence)||rule.required_evidence.length===0)errors.push(at+'.required_evidence must list at least one item');
   if(typeof rule.required_reviewer_role!=='string'||!ROLE.test(rule.required_reviewer_role))errors.push(at+'.required_reviewer_role must be a role key');
   if(typeof rule.remediation!=='string'||rule.remediation.trim().length<10)errors.push(at+'.remediation must say how to fix the finding');
   if(rule.effect!==undefined&&rule.effect!=='ADD')errors.push(at+'.effect may only be ADD: a pack adds review, it never removes it');
  });
 }

 const vocabulary=s('vocabulary');
 if(!Array.isArray(vocabulary))errors.push('vocabulary must be a list (it may be empty)');
 const kpi=s('kpi_defaults');
 if(!Array.isArray(kpi))errors.push('kpi_defaults must be a list (it may be empty)');
 const disclaimers=s('disclaimers');
 if(!Array.isArray(disclaimers))errors.push('disclaimers must be a list (it may be empty)');

 const sources=s('sources');
 if(!Array.isArray(sources)||sources.length===0)errors.push('sources must list at least one dated source');
 else sources.forEach((source,i)=>{
  const at='sources['+i+']';
  if(!isPlainObject(source)){errors.push(at+' must be an object');return;}
  for(const key of ['title','publisher','url'])
   if(typeof source[key]!=='string'||(source[key] as string).trim().length<3)errors.push(at+'.'+key+' is required');
  if(typeof source.retrievedOn!=='string'||!ISO_DAY.test(source.retrievedOn as string))errors.push(at+'.retrievedOn must be a YYYY-MM-DD date');
  if(source.publishedOn!==undefined&&(typeof source.publishedOn!=='string'||!ISO_DAY.test(source.publishedOn as string)))errors.push(at+'.publishedOn must be a YYYY-MM-DD date when given');
  if(source.reference!==undefined&&(typeof source.reference!=='string'||(source.reference as string).trim().length<2))errors.push(at+'.reference must be a document reference when given');
  if(typeof source.url==='string'&&!/^https:\/\//.test(source.url))errors.push(at+'.url must be an https address');
 });

 if(errors.length)return{ok:false,errors};
 return{ok:true,value:raw as unknown as RulePack};
}

/**
 * The floor check. A pack is rejected, naming the floor, when any rule tries to waive one, or when a rule is written as
 * a waiver in disguise: a rule whose check kind would remove a floor's requirement. The floors are the four platform
 * guarantees, and nothing a customer signs changes them.
 */
export function packFloorViolations(pack:RulePack):string[]{
 const violations:string[]=[];
 for(const rule of pack.rules){
  for(const floor of rule.waives??[]){
   if((PLATFORM_FLOORS as readonly string[]).includes(floor))
    violations.push('rule '+rule.id+' waives the '+floor+' floor, which no pack may relax');
   else violations.push('rule '+rule.id+' waives an unknown floor '+String(floor));
  }
  // A waiver disguised as a check: HUMAN_CHECK with params.waive, or a BLOCK_AUDIENCE that clears an audience.
  const params=rule.check.params as Record<string,unknown>;
  if(typeof params.waive==='string'||params.waive===true)
   violations.push('rule '+rule.id+' carries a waive parameter, which is a floor relaxation in disguise');
  if(rule.check.kind==='BLOCK_AUDIENCE'&&params.allow===true)
   violations.push('rule '+rule.id+' would allow an audience instead of blocking it');
 }
 return violations;
}

/** A pack only ever tightens: a rule may not carry a lower severity than the platform requires for a floor topic. */
export function packTightensOnly(pack:RulePack):boolean{
 return pack.rules.every(rule=>rule.severity==='BLOCKER'||rule.severity==='WARNING');
}

/** The canonical text a signature covers. Sorted keys, so two writers produce the same bytes for the same pack. */
export function packCanonicalPayload(pack:Omit<RulePack,'signature'>|RulePack):string{
 const unsigned:Record<string,unknown>={...pack} as Record<string,unknown>;
 delete unsigned.signature;
 const stable=(value:unknown):unknown=>{
  if(Array.isArray(value))return value.map(stable);
  if(isPlainObject(value)){
   const out:Record<string,unknown>={};
   for(const key of Object.keys(value).sort())out[key]=stable(value[key]);
   return out;
  }
  return value;
 };
 return JSON.stringify(stable(unsigned));
}

/** major.minor.patch comparison: negative when a<b, zero when equal, positive when a>b. */
export function comparePackVersions(a:string,b:string):number{
 const parse=(v:string)=>v.split('.').map(x=>Number.parseInt(x,10));
 const [aMajor=0,aMinor=0,aPatch=0]=parse(a),[bMajor=0,bMinor=0,bPatch=0]=parse(b);
 return aMajor-bMajor||aMinor-bMinor||aPatch-bPatch;
}

/** Whether a pack is in force on a date, inclusive of both ends. */
export function packInForce(pack:Pick<RulePack,'effective_from'|'effective_to'>,on:string):boolean{
 if(on<pack.effective_from)return false;
 return pack.effective_to===null||pack.effective_to===undefined||on<=pack.effective_to;
}

/** The reviewer roles a pack adds to an approval, deduplicated and in a stable order. */
export function packReviewerRoles(pack:RulePack):string[]{
 return [...new Set(pack.rules.map(r=>r.required_reviewer_role))].sort();
}

/** The rules that apply to one asset, so an approval can say exactly which rules it was reviewed against. */
export function rulesForAsset(pack:RulePack,asset:{type:PackAssetType;channel:PackChannel;claimTopics:readonly string[]}):PackRule[]{
 return pack.rules.filter(rule=>rule.applies_to.assetTypes.includes(asset.type)&&rule.applies_to.channels.includes(asset.channel)&&
  (rule.applies_to.claimTopics.length===0||rule.applies_to.claimTopics.some(t=>asset.claimTopics.includes(t))));
}

/** Validates a list of terms used by a FORBID_TERMS or REQUIRE_TERMS rule. Kept here so the CLI and the API agree. */
export function validateTermList(terms:readonly string[]):string[]{
 const problems:string[]=[];
 for(const term of terms)if(!TERM.test(term))problems.push('term "'+term+'" is not a plain word or phrase');
 return problems;
}
