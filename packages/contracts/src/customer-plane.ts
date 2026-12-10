// Blueprint: E51/WF100/WF101
/**
 * Part XVII XVII.2 customer and event plane. Three things live here, and only these three: the event envelope a
 * caller must satisfy before anything is written, the bounded segment grammar and its compiler to SQL, and the
 * erasure certificate shape. Nothing in this file touches a database, and nothing in it accepts a clear email or
 * phone number: the plane stores hashes and references, never contact values.
 */

export const EVENT_SCHEMA_VERSION=1 as const;
export const RETENTION_CLASSES=['STANDARD','EXTENDED','LEGAL_HOLD'] as const;
export type RetentionClass=typeof RETENTION_CLASSES[number];

/** A person reference is either a canonical id or a hashed identity. Never a clear contact value. */
const PERSON_REF=/^(?:p_[A-Za-z0-9_-]{6,64}|sha256:[a-f0-9]{64})$/;
const EVENT_TYPE=/^[a-z][a-z0-9]*(?:[._][a-z0-9]+){0,5}$/;
const IDEMPOTENCY_KEY=/^[A-Za-z0-9._:-]{8,120}$/;
const EMAILISH=/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
/** A run of digits long enough to be a phone number once separators are ignored. */
const PHONEISH=/(?:\+?\d[\s().-]?){9,}/;

/** Whether a string carries something that looks like a clear email address or phone number. */
export function containsClearContact(text:string):boolean{
 return EMAILISH.test(text)||PHONEISH.test(text.replace(/[A-Za-z]/g,' '));
}

export interface CustomerEventInput{
 idempotencyKey:string;
 type:string;
 occurredAt:string;
 retentionClass:RetentionClass;
 subject:string;
 payload:Readonly<Record<string,unknown>>;
 schemaVersion:number;
}

type Result<T>= {ok:true;value:T}|{ok:false;errors:string[]};

const isPlainObject=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const ISO=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

/** Walks a payload and returns every place a clear contact value appears, as a path. */
function contactPaths(value:unknown,path:string,depth=0,out:string[]=[]):string[]{
 if(depth>4){out.push(path+' (too deep)');return out;}
 if(typeof value==='string'){if(containsClearContact(value))out.push(path);return out;}
 if(Array.isArray(value)){
  if(value.length>50)out.push(path+' (too many items)');
  value.slice(0,50).forEach((item,i)=>contactPaths(item,path+'['+i+']',depth+1,out));
  return out;
 }
 if(isPlainObject(value)){
  const keys=Object.keys(value);
  if(keys.length>40)out.push(path+' (too many keys)');
  for(const key of keys.slice(0,40)){
   if(containsClearContact(key))out.push(path+'.'+key+' (key)');
   contactPaths(value[key],path+'.'+key,depth+1,out);
  }
  return out;
 }
 if(value===null||typeof value==='number'||typeof value==='boolean')return out;
 out.push(path+' (unsupported type)');
 return out;
}

/**
 * The event envelope. Every field is checked before the service writes anything, and a payload that carries a
 * clear email or phone is refused rather than scrubbed, because a silent scrub would hide a caller that thinks it
 * may send contact data.
 */
export function parseCustomerEvent(raw:unknown):Result<CustomerEventInput>{
 const errors:string[]=[];
 if(!isPlainObject(raw))return{ok:false,errors:['event must be an object']};
 const {idempotencyKey,type,occurredAt,retentionClass,subject,payload,schemaVersion}=raw;
 if(typeof idempotencyKey!=='string'||!IDEMPOTENCY_KEY.test(idempotencyKey))errors.push('idempotencyKey must be 8-120 characters of A-Z a-z 0-9 . _ : -');
 if(typeof type!=='string'||!EVENT_TYPE.test(type))errors.push('type must be a dotted lower-case name');
 if(typeof occurredAt!=='string'||!ISO.test(occurredAt)||Number.isNaN(Date.parse(occurredAt)))errors.push('occurredAt must be an ISO timestamp with a timezone');
 if(typeof retentionClass!=='string'||!(RETENTION_CLASSES as readonly string[]).includes(retentionClass))errors.push('retentionClass must be one of '+RETENTION_CLASSES.join(', '));
 if(typeof subject!=='string'||!PERSON_REF.test(subject))errors.push('subject must be a canonical person id or a sha256 identity hash, never a clear contact value');
 if(!isPlainObject(payload))errors.push('payload must be an object');
 else{
  const bad=contactPaths(payload,'payload');
  if(bad.length)errors.push('payload carries a clear contact value at '+bad.join(', ')+'; the event plane stores hashes only');
 }
 if(schemaVersion!==undefined&&schemaVersion!==EVENT_SCHEMA_VERSION)errors.push('schemaVersion must be '+EVENT_SCHEMA_VERSION);
 if(errors.length)return{ok:false,errors};
 return{ok:true,value:{idempotencyKey:idempotencyKey as string,type:type as string,occurredAt:occurredAt as string,
  retentionClass:retentionClass as RetentionClass,subject:subject as string,
  payload:payload as Record<string,unknown>,schemaVersion:EVENT_SCHEMA_VERSION}};
}

// ── Segment grammar ────────────────────────────────────────────────────────────────────────────────────────────
export const SEGMENT_MAX_DEPTH=4;
export const SEGMENT_MAX_NODES=50;
export const TRAIT_OPS=['eq','neq','in','gt','lt'] as const;
export type TraitOp=typeof TRAIT_OPS[number];
export type SegmentNode=
 | {all:SegmentNode[]}
 | {any:SegmentNode[]}
 | {trait:{key:string;op:TraitOp;value:string|number|boolean|readonly (string|number)[]}}
 | {event:{type:string;withinDays:number;minCount:number}};

const TRAIT_KEY=/^[a-z][a-z0-9_.]{1,40}$/;

/**
 * The segment grammar is bounded on purpose: a fixed depth, a fixed node budget, a closed set of operators and no
 * free text. A segment that cannot be validated is not compiled, and nothing in it is ever evaluated row by row.
 */
export function validateSegment(raw:unknown):Result<SegmentNode>{
 const errors:string[]=[];
 let nodes=0;
 const walk=(node:unknown,depth:number,path:string):SegmentNode|null=>{
  if(depth>SEGMENT_MAX_DEPTH){errors.push(path+' is deeper than '+SEGMENT_MAX_DEPTH);return null;}
  if(++nodes>SEGMENT_MAX_NODES){errors.push('segment has more than '+SEGMENT_MAX_NODES+' nodes');return null;}
  if(!isPlainObject(node)){errors.push(path+' must be an object');return null;}
  const keys=Object.keys(node);
  if(keys.length!==1){errors.push(path+' must have exactly one of all, any, trait, event');return null;}
  const key=keys[0]!;
  if(key==='all'||key==='any'){
   const children=node[key];
   if(!Array.isArray(children)||children.length===0||children.length>20){errors.push(path+'.'+key+' must hold 1 to 20 conditions');return null;}
   const built:SegmentNode[]=[];
   children.forEach((child,i)=>{const r=walk(child,depth+1,path+'.'+key+'['+i+']');if(r)built.push(r);});
   return built.length===children.length?(key==='all'?{all:built}:{any:built}):null;
  }
  if(key==='trait'){
   const t=node[key];
   if(!isPlainObject(t)){errors.push(path+'.trait must be an object');return null;}
   const {key:tk,op,value}=t;
   if(typeof tk!=='string'||!TRAIT_KEY.test(tk))errors.push(path+'.trait.key must be a lower-case trait key');
   if(typeof op!=='string'||!(TRAIT_OPS as readonly string[]).includes(op))errors.push(path+'.trait.op must be one of '+TRAIT_OPS.join(', '));
   if(op==='in'){
    if(!Array.isArray(value)||value.length===0||value.length>20||value.some(v=>typeof v!=='string'&&typeof v!=='number'))
     errors.push(path+'.trait.value must be 1 to 20 strings or numbers when op is in');
   }else if(typeof value!=='string'&&typeof value!=='number'&&typeof value!=='boolean')errors.push(path+'.trait.value must be a string, number or boolean');
   if(typeof value==='string'&&containsClearContact(value))errors.push(path+'.trait.value carries a clear contact value');
   if(errors.length)return null;
   return{trait:{key:tk as string,op:op as TraitOp,value:value as string|number|boolean|readonly (string|number)[]}};
  }
  if(key==='event'){
   const e=node[key];
   if(!isPlainObject(e)){errors.push(path+'.event must be an object');return null;}
   const {type,withinDays,minCount}=e;
   if(typeof type!=='string'||!EVENT_TYPE.test(type))errors.push(path+'.event.type must be a dotted lower-case event type');
   if(typeof withinDays!=='number'||!Number.isInteger(withinDays)||withinDays<1||withinDays>365)errors.push(path+'.event.withinDays must be 1 to 365');
   if(typeof minCount!=='number'||!Number.isInteger(minCount)||minCount<1||minCount>1000)errors.push(path+'.event.minCount must be 1 to 1000');
   if(errors.length)return null;
   return{event:{type:type as string,withinDays:withinDays as number,minCount:minCount as number}};
  }
  errors.push(path+' has an unknown condition '+key);
  return null;
 };
 const built=walk(raw,1,'segment');
 if(errors.length||!built)return{ok:false,errors:errors.length?errors:['segment is not a condition']};
 return{ok:true,value:built};
}

/**
 * Compiles a validated segment to one SQL predicate over the alias `p` (a "Person" row). Values are bound as
 * parameters and never interpolated, so the grammar cannot carry SQL. The caller adds the tenant predicate.
 */
export function compileSegment(node:SegmentNode):{sql:string;params:(string|number|boolean)[]}{
 const params:(string|number|boolean)[]=[];
 const bind=(value:string|number|boolean)=>{params.push(value);return '$'+params.length;};
 const walk=(n:SegmentNode):string=>{
  if('all' in n)return '('+n.all.map(walk).join(' AND ')+')';
  if('any' in n)return '('+n.any.map(walk).join(' OR ')+')';
  if('trait' in n){
   const {key,op,value}=n.trait;
   const keyParam=bind(key);
   if(op==='in'){
    const list=(value as readonly (string|number)[]).map(v=>bind(v)).join(', ');
    return `EXISTS (SELECT 1 FROM "ProfileTrait" t WHERE t."personId"=p."id" AND t."key"=${keyParam} AND t."valueText" IN (${list}))`;
   }
   const column=typeof value==='number'?'t."valueNumber"':typeof value==='boolean'?'t."valueBool"':'t."valueText"';
   const sqlOp={eq:'=',neq:'<>',gt:'>',lt:'<'}[op as Exclude<TraitOp,'in'>];
   return `EXISTS (SELECT 1 FROM "ProfileTrait" t WHERE t."personId"=p."id" AND t."key"=${keyParam} AND ${column} ${sqlOp} ${bind(value as string|number|boolean)})`;
  }
  const {type,withinDays,minCount}=n.event;
  return `(SELECT count(*) FROM "CustomerEvent" e WHERE e."personId"=p."id" AND e."type"=${bind(type)}`+
   ` AND e."occurredAt" >= now() - make_interval(days => ${bind(withinDays)})) >= ${bind(minCount)}`;
 };
 const sql=walk(node);
 return{sql,params};
}

/** A definition and its compiled form, which is what a snapshot stores so the count can be reproduced. */
export interface CompiledSegment{definition:SegmentNode;sql:string;params:(string|number|boolean)[]}
export function compileValidatedSegment(raw:unknown):Result<CompiledSegment>{
 const parsed=validateSegment(raw);
 if(!parsed.ok)return parsed;
 return{ok:true,value:{definition:parsed.value,...compileSegment(parsed.value)}};
}

// ── Erasure certificate ───────────────────────────────────────────────────────────────────────────────────────
export const ERASURE_STORES=['PROFILE','TRAITS','EVENTS','OBJECT_STORAGE','MODEL_CACHE'] as const;
export type ErasureStore=typeof ERASURE_STORES[number];

export interface ErasureCertificate{
 certificateId:string;
 organizationId:string;
 personRef:string;
 requestedAt:string;
 completedAt:string;
 stores:readonly {store:ErasureStore;rowsRemoved:number;note?:string}[];
 digest:string;
}

/** The certificate is only complete when every store the plane can reach has answered. */
export type ErasureHash=(payload:string)=>string;

/**
 * The canonical text a certificate digest is taken over. Store order does not matter, so two callers that reach the
 * same stores produce the same digest. Hashing itself is left to the caller: this package stays free of runtime
 * imports so the web app can use it too.
 */
export function erasureCertificatePayload(c:Omit<ErasureCertificate,'digest'>):string{
 return JSON.stringify({certificateId:c.certificateId,organizationId:c.organizationId,personRef:c.personRef,
  requestedAt:c.requestedAt,completedAt:c.completedAt,
  stores:[...c.stores].map(s=>({store:s.store,rowsRemoved:s.rowsRemoved,note:s.note??null})).sort((a,b)=>a.store.localeCompare(b.store))});
}

/** The digest, given the caller's hash. The API passes a sha256; a test can pass a stand-in. */
export function erasureCertificateDigest(c:Omit<ErasureCertificate,'digest'>,hash:ErasureHash):string{
 return hash(erasureCertificatePayload(c));
}

export function validateErasureCertificate(raw:unknown,hash?:ErasureHash):Result<ErasureCertificate>{
 const errors:string[]=[];
 if(!isPlainObject(raw))return{ok:false,errors:['certificate must be an object']};
 const {certificateId,organizationId,personRef,requestedAt,completedAt,stores,digest}=raw;
 for(const [name,value] of [['certificateId',certificateId],['organizationId',organizationId]] as const)
  if(typeof value!=='string'||value.trim()==='')errors.push(name+' is required');
 if(typeof personRef!=='string'||!PERSON_REF.test(personRef))errors.push('personRef must be a canonical person id or a sha256 identity hash');
 for(const [name,value] of [['requestedAt',requestedAt],['completedAt',completedAt]] as const)
  if(typeof value!=='string'||!ISO.test(value))errors.push(name+' must be an ISO timestamp with a timezone');
 if(typeof requestedAt==='string'&&typeof completedAt==='string'&&ISO.test(requestedAt)&&ISO.test(completedAt)&&
  Date.parse(completedAt)<Date.parse(requestedAt))errors.push('completedAt cannot be before requestedAt');
 if(!Array.isArray(stores))errors.push('stores must list every store that was reached');
 else{
  const seen=new Set<string>();
  for(const row of stores){
   if(!isPlainObject(row)){errors.push('each store entry must be an object');continue;}
   const store=row.store,rowsRemoved=row.rowsRemoved;
   if(typeof store!=='string'||!(ERASURE_STORES as readonly string[]).includes(store))errors.push('unknown store '+String(store));
   else if(seen.has(store))errors.push('store '+store+' is listed twice');
   else seen.add(store);
   if(typeof rowsRemoved!=='number'||!Number.isInteger(rowsRemoved)||rowsRemoved<0)errors.push('rowsRemoved must be a non-negative integer for '+String(store));
   if(row.note!==undefined&&typeof row.note!=='string')errors.push('note must be a string for '+String(store));
  }
  for(const store of ERASURE_STORES)if(!seen.has(store))errors.push('certificate is missing store '+store);
 }
 if(errors.length)return{ok:false,errors};
 const base={certificateId:certificateId as string,organizationId:organizationId as string,personRef:personRef as string,
  requestedAt:requestedAt as string,completedAt:completedAt as string,
  stores:(stores as {store:ErasureStore;rowsRemoved:number;note?:string}[]).map(s=>({...s}))};
 let expected='';
 if(digest===undefined||digest===null){
  // A certificate handed in without a digest is accepted only when the caller can derive one, so a caller that has a
  // hash function gets the digest filled in and a caller that does not is told the certificate is incomplete.
  if(!hash)errors.push('digest is required unless the caller supplies a hash function');
  else expected=erasureCertificateDigest(base,hash);
 }else if(typeof digest!=='string'||!/^sha256:[a-f0-9]{64}$/.test(digest))errors.push('digest must be a sha256 of the canonical certificate text');
 else{
  expected=digest;
  if(hash&&digest!==erasureCertificateDigest(base,hash))errors.push('digest does not match the certificate contents');
 }
 if(errors.length)return{ok:false,errors};
 return{ok:true,value:{...base,digest:expected}};
}
