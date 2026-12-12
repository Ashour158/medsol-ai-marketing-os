import {createHash} from 'node:crypto';
import {isIP} from 'node:net';
import {lookup} from 'node:dns/promises';

/**
 * E01/E33: the one path by which this codebase fetches a URL it was told about.
 *
 * What this module is: an explicit authorisation record, exactly one GET made under it, and a
 * sealed receipt of what was fetched and under what authority.
 * What this module is NOT: the rights declaration (governed-source-import.ts records that and is
 * untouched here), legal proof of any right, independent verification of the source, or text
 * extraction. A recorded declaration is authority to fetch, never proof: every receipt states
 * legalRightsVerified:false, declarationIsProof:false and requiresIndependentReview:true, and the
 * fetched text must enter the existing QUARANTINED evidence owner before an agent sees it.
 *
 * Non-bypassable by design:
 * - A session opens only on an authorisation this module issued (a WeakSet a caller cannot add to);
 *   a hand-built look-alike authorisation is refused with NO_AUTHORISATION.
 * - The authorised URL is fixed at authorisation time and fetch() takes no argument, so no caller can
 *   point it at another URL, path, host or query. One authorisation = one request, ever.
 * - The receipt is sealed the same way; assertGovernedFetchReceipt refuses any object this module did
 *   not issue, so a consumer that requires a receipt cannot be fed a fabricated one.
 * - The record sink is mandatory and runs before the result is returned: no receipt without a record.
 *
 * Residual gaps, stated rather than papered over: the hostname is resolved and checked, then handed to
 * fetch, which resolves it again (a DNS-rebinding window a pinned-IP transport would close); and a
 * redirect is refused (`redirect:'error'`) rather than followed, so an authorised URL that only
 * resolves via a redirect needs a new authorisation for the final URL.
 */

export type HttpTransport=(url:URL,init:RequestInit)=>Promise<Response>;
export type ResolveHost=(host:string)=>Promise<readonly string[]>;
export type GovernedFetchRightsBasis='PUBLIC_DOMAIN'|'LICENSED_CONTENT'|'OWNER_PERMISSION';
export type GovernedFetchScope='METADATA_ONLY'|'TEXT_EXCERPT';
export type GovernedFetchRefusalCode=
 'NO_AUTHORISATION'|'DECLARATION_INVALID'|'DECLARATION_EXPIRED'|'SELF_APPROVAL'|'URL_NOT_AUTHORISED'|
 'AUTHORISATION_EXPIRED'|'AUTHORISATION_SPENT'|'AUTHORISATION_CLOSED'|'HOST_NOT_RESOLVABLE'|
 'PRIVATE_ADDRESS'|'NETWORK_ERROR'|'REDIRECT_REFUSED'|'HTTP_STATUS'|'UNSUPPORTED_CONTENT_TYPE'|
 'RESPONSE_TOO_LARGE'|'RECORD_FAILED';

export class GovernedFetchRefused extends Error{
 constructor(readonly code:GovernedFetchRefusalCode,message:string){super(message);this.name='GovernedFetchRefused';}
}

export const GOVERNED_FETCH_MAX_BYTES=2*1024*1024;
const SESSION_MINUTES=10,DEFAULT_MAX_BYTES=512*1024,EXCERPT_CHARS=3000,TIMEOUT_MS=12000;
const MAX_PERMISSION_DAYS=366;
const RIGHTS_BASES=new Set(['PUBLIC_DOMAIN','LICENSED_CONTENT','OWNER_PERMISSION']);
const SCOPES=new Set(['METADATA_ONLY','TEXT_EXCERPT']);
const CONTENT_TYPES=new Set(['text/html','application/xhtml+xml','text/plain','text/markdown','application/json','application/ld+json','application/xml','text/xml']);
const PRIVATE_SUFFIXES=['.localhost','.local','.internal','.invalid','.test','.onion','.home.arpa'];
const PERMISSION_REFERENCE=/^internal:source-rights\/[A-Za-z0-9_/-]{8,180}$/;
const CREDENTIAL_QUERY=/(?:^|&)(?:token|access_token|api_?key|secret|password|sig|signature|x-amz-signature)=/i;

function refuse(code:GovernedFetchRefusalCode,message:string):never{throw new GovernedFetchRefused(code,message);}
function normaliseHost(value:unknown){return String(value??'').trim().toLowerCase().replace(/\.$/,'');}
function identifier(value:unknown,label:string){
 if(typeof value!=='string')refuse('DECLARATION_INVALID',label+' required');
 const text=value.trim();
 if(!text||text.length>200||/[\u0000-\u001f\u007f]/.test(text))refuse('DECLARATION_INVALID',label+' required');
 return text;
}

/** Loopback, link-local, private, CGNAT, multicast, reserved and documentation ranges are not
 *  fetchable sources. Applied to every address the authorised host resolves to. */
export function isPublicAddress(address:string):boolean{
 const raw=String(address??'').trim().toLowerCase().replace(/^\[|\]$/g,'');
 if(isIP(raw)===4){
  const octets=raw.split('.').map(Number);
  if(octets.length!==4||octets.some(n=>!Number.isInteger(n)||n<0||n>255))return false;
  const a=octets[0]??-1,b=octets[1]??-1,c=octets[2]??-1;
  if(a===0||a===10||a===127||a>=224)return false;
  if(a===100&&b>=64&&b<=127)return false;
  if(a===169&&b===254)return false;
  if(a===172&&b>=16&&b<=31)return false;
  if(a===192&&b===168)return false;
  if(a===192&&b===0&&(c===0||c===2))return false;
  if(a===198&&(b===18||b===19))return false;
  if(a===198&&b===51&&c===100)return false;
  if(a===203&&b===0&&c===113)return false;
  return true;
 }
 if(isIP(raw)!==6)return false;
 if(raw==='::'||raw==='::1')return false;
 const mapped=/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(raw);
 if(mapped?.[1])return isPublicAddress(mapped[1]);
 const head=raw.split(':')[0]??'';
 if(/^f[cd][0-9a-f]{2}$/.test(head))return false;
 if(/^fe[89ab][0-9a-f]$/.test(head))return false;
 if(/^ff[0-9a-f]{2}$/.test(head))return false;
 if(raw.startsWith('2001:db8:')||raw==='2001:db8::'||raw.startsWith('64:ff9b:'))return false;
 return true;
}

export type GovernedFetchAuthorisationInput={
 organizationId:string;requestedBy:string;approvedBy:string;
 /** Exactly what governedSourceImport returned: a recorded declaration, not proof. */
 declaration:unknown;
 targetUrl:string;maxBytes?:number;now?:Date;
};

export type FetchAuthorisation=Readonly<{
 authorisationId:string;organizationId:string;requestedBy:string;approvedBy:string;
 targetUrl:string;host:string;scope:GovernedFetchScope;rightsBasis:GovernedFetchRightsBasis;
 permissionReference:string;declarationExpiresAt:string;declarationClaimsLegalVerification:boolean;
 expiresAt:string;maxBytes:number;authorisedAt:string;
}>;

export type GovernedFetchRecord=Readonly<{
 kind:'GOVERNED_WEB_FETCH';recordId:string;authorisationId:string;
 organizationId:string;requestedBy:string;approvedBy:string;
 rightsBasis:string;scope:string;permissionReference:string;declarationExpiresAt:string;
 declarationClaimsLegalVerification:boolean;
 method:'GET';url:string;host:string;fetchedUrl:string|null;
 outcome:'FETCHED'|'REFUSED'|'FAILED';refusalCode:GovernedFetchRefusalCode|null;
 httpStatus:number|null;contentType:string|null;byteSize:number;sha256:string|null;excerptChars:number;
 startedAt:string;finishedAt:string;networkRequests:0|1;
 legalRightsVerified:false;declarationIsProof:false;independentlyVerified:false;
 requiresIndependentReview:true;contentQuarantined:true;
}>;

export type GovernedFetchReceipt=Readonly<{record:GovernedFetchRecord}>;
export type GovernedFetchResult=Readonly<{receipt:GovernedFetchReceipt;httpStatus:number;contentType:string;
 byteSize:number;sha256:string;excerpt:string|null;excerptChars:number}>;
export type GovernedFetchDeps={request?:HttpTransport;resolveHost?:ResolveHost;
 record:(record:GovernedFetchRecord)=>void|Promise<void>;now?:()=>Date};
export type GovernedFetchSession={authorisationId:string;fetch:()=>Promise<GovernedFetchResult>;
 close:()=>void;recorded:()=>readonly GovernedFetchRecord[]};

const issuedAuthorisations=new WeakSet<object>(),issuedReceipts=new WeakSet<object>();

/**
 * Validate the recorded declaration and the exact URL it is being used for, and return the
 * authorisation record. Refuses when the declaration is absent, expired, unbounded, missing its
 * internal source-rights reference, or was recorded for a different host; and when the person
 * approving the fetch is the person who asked for it.
 */
export function authoriseGovernedFetch(input:GovernedFetchAuthorisationInput):FetchAuthorisation{
 const now=input?.now??new Date();
 if(!(now instanceof Date)||Number.isNaN(now.getTime()))refuse('DECLARATION_INVALID','A valid authorisation time is required');
 const organizationId=identifier(input?.organizationId,'Organization');
 const requestedBy=identifier(input?.requestedBy,'Requesting operator');
 const approvedBy=identifier(input?.approvedBy,'Approving operator');
 if(approvedBy===requestedBy)refuse('SELF_APPROVAL','The operator who requested a fetch cannot approve it');

 const raw=input?.declaration;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))refuse('DECLARATION_INVALID','A recorded source-rights declaration is required');
 const declaration=raw as Record<string,unknown>;
 if(declaration.collectionPermitted!==true||declaration.noPersonalData!==true)
  refuse('DECLARATION_INVALID','The declaration must permit collection and declare no personal data');
 const rightsBasis=String(declaration.rightsBasis??''),scope=String(declaration.scope??'');
 if(!RIGHTS_BASES.has(rightsBasis)||!SCOPES.has(scope))
  refuse('DECLARATION_INVALID','The declaration must record a known rights basis and collection scope');
 const permissionReference=String(declaration.permissionReference??'');
 if(!PERMISSION_REFERENCE.test(permissionReference))
  refuse('DECLARATION_INVALID','An internal source-rights reference is required');
 const declaredExpiry=Date.parse(String(declaration.permissionExpiresAt??''));
 if(!Number.isFinite(declaredExpiry))refuse('DECLARATION_INVALID','The declaration must record a permission expiry');
 if(declaredExpiry<=now.getTime())refuse('DECLARATION_EXPIRED','The recorded permission has expired');
 if(declaredExpiry>now.getTime()+MAX_PERMISSION_DAYS*86400000)
  refuse('DECLARATION_INVALID','The recorded permission must be bounded to a year');

 const host=normaliseHost(declaration.sourceHost);
 if(!host||isIP(host.replace(/^\[|\]$/g,''))!==0||!host.includes('.')||host.includes('..')||
  !/^[a-z0-9.-]+$/.test(host)||PRIVATE_SUFFIXES.some(suffix=>host.endsWith(suffix)))
  refuse('DECLARATION_INVALID','The declaration must name a public source host, not an address or private name');

 let url:URL;
 try{url=new URL(String(input?.targetUrl??''));}catch{refuse('URL_NOT_AUTHORISED','A valid target URL is required');}
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash)
  refuse('URL_NOT_AUTHORISED','A plain public HTTPS URL is required: no credentials, port or fragment');
 if(normaliseHost(url.hostname)!==host)
  refuse('URL_NOT_AUTHORISED','The target host differs from the host the declaration was recorded for');
 if(CREDENTIAL_QUERY.test(url.search.slice(1)))
  refuse('URL_NOT_AUTHORISED','A URL carrying a credential in its query is never fetched or recorded');

 const maxBytes=input?.maxBytes??DEFAULT_MAX_BYTES;
 if(!Number.isInteger(maxBytes)||maxBytes<1||maxBytes>GOVERNED_FETCH_MAX_BYTES)
  refuse('URL_NOT_AUTHORISED','Byte limit must be a whole number within the fetch ceiling');

 const sessionExpiry=Math.min(declaredExpiry,now.getTime()+SESSION_MINUTES*60000);
 const authorisation:FetchAuthorisation=Object.freeze({
  authorisationId:'gfa_'+createHash('sha256').update([organizationId,requestedBy,approvedBy,url.href,
   permissionReference,String(now.getTime())].join('\u0000')).digest('hex').slice(0,32),
  organizationId,requestedBy,approvedBy,targetUrl:url.href,host,scope:scope as GovernedFetchScope,
  rightsBasis:rightsBasis as GovernedFetchRightsBasis,permissionReference,
  declarationExpiresAt:new Date(declaredExpiry).toISOString(),
  declarationClaimsLegalVerification:declaration.legalRightsVerified===true,
  expiresAt:new Date(sessionExpiry).toISOString(),maxBytes,authorisedAt:now.toISOString()
 });
 issuedAuthorisations.add(authorisation);
 return authorisation;
}

/** Refuse any authorisation object this module did not issue, then open the single-request session. */
export function openGovernedFetchSession(authorisation:unknown,deps:GovernedFetchDeps):GovernedFetchSession{
 if(!authorisation||typeof authorisation!=='object'||!issuedAuthorisations.has(authorisation))
  refuse('NO_AUTHORISATION','A governed fetch needs an authorisation record issued by authoriseGovernedFetch');
 if(!deps||typeof deps.record!=='function')
  refuse('NO_AUTHORISATION','A record sink is required: a fetch that is not recorded does not happen');
 const auth=authorisation as FetchAuthorisation;
 const request=deps.request??((url:URL,init:RequestInit)=>fetch(url,init));
 const resolveHost=deps.resolveHost??(async(host:string)=>(await lookup(host,{all:true,verbatim:true})).map(entry=>entry.address));
 const clock=deps.now??(()=>new Date());
 const records:GovernedFetchRecord[]=[];
 let spent=false,closed=false;

 const build=(fields:{outcome:GovernedFetchRecord['outcome'];refusalCode:GovernedFetchRefusalCode|null;
  httpStatus:number|null;contentType:string|null;byteSize:number;sha256:string|null;
  excerptChars:number;fetchedUrl:string|null;networkRequests:0|1;startedAt:Date;finishedAt:Date}):GovernedFetchRecord=>Object.freeze({
  kind:'GOVERNED_WEB_FETCH',
  recordId:'gfr_'+createHash('sha256').update([auth.authorisationId,String(records.length),
   String(fields.finishedAt.getTime()),fields.outcome].join('\u0000')).digest('hex').slice(0,32),
  authorisationId:auth.authorisationId,organizationId:auth.organizationId,
  requestedBy:auth.requestedBy,approvedBy:auth.approvedBy,
  rightsBasis:auth.rightsBasis,scope:auth.scope,permissionReference:auth.permissionReference,
  declarationExpiresAt:auth.declarationExpiresAt,
  declarationClaimsLegalVerification:auth.declarationClaimsLegalVerification,
  method:'GET',url:auth.targetUrl,host:auth.host,fetchedUrl:fields.fetchedUrl,
  outcome:fields.outcome,refusalCode:fields.refusalCode,httpStatus:fields.httpStatus,
  contentType:fields.contentType,byteSize:fields.byteSize,sha256:fields.sha256,
  excerptChars:fields.excerptChars,startedAt:fields.startedAt.toISOString(),
  finishedAt:fields.finishedAt.toISOString(),networkRequests:fields.networkRequests,
  legalRightsVerified:false,declarationIsProof:false,independentlyVerified:false,
  requiresIndependentReview:true,contentQuarantined:true
 });

 /** A refusal is recorded before it is raised; a failed record never turns a refusal into a fetch. */
 const stop=async(fields:Parameters<typeof build>[0]):Promise<never>=>{
  const record=build(fields);
  records.push(record);
  try{await deps.record(record);}catch{/* the refusal stands whether or not the sink accepted it */}
  return refuse(fields.refusalCode??'NETWORK_ERROR',refusalMessage(fields.refusalCode));
 };

 const run=async():Promise<GovernedFetchResult>=>{
  if(closed)return stop(refusal('AUTHORISATION_CLOSED',0,0,clock()));
  if(spent)return stop(refusal('AUTHORISATION_SPENT',0,0,clock()));
  const startedAt=clock();
  if(startedAt.getTime()>Date.parse(auth.expiresAt))
   return stop(refusal('AUTHORISATION_EXPIRED',0,0,clock(),{startedAt}));
  spent=true;

  let addresses:readonly string[];
  try{addresses=await resolveHost(auth.host);}catch{addresses=[];}
  if(!addresses.length)return stop(refusal('HOST_NOT_RESOLVABLE',0,0,clock(),{startedAt}));
  if(addresses.some(address=>!isPublicAddress(address)))
   return stop(refusal('PRIVATE_ADDRESS',0,0,clock(),{startedAt}));

  let response:Response;
  try{
   response=await request(new URL(auth.targetUrl),{method:'GET',redirect:'error',
    headers:{accept:'text/html,application/xhtml+xml,text/plain;q=0.9,application/json;q=0.8','cache-control':'no-store'},
    signal:AbortSignal.timeout(TIMEOUT_MS)});
  }catch{return stop(refusal('NETWORK_ERROR',0,0,clock(),{startedAt,networkRequests:1}));}

  const fetchedUrl=typeof response.url==='string'&&response.url?response.url:null;
  if(fetchedUrl&&fetchedUrl!==auth.targetUrl)
   return stop(refusal('REDIRECT_REFUSED',response.status,0,clock(),{startedAt,fetchedUrl,networkRequests:1}));

  const contentType=(response.headers.get('content-type')??'').split(';')[0]?.trim().toLowerCase()||null;
  if(!response.ok)
   return stop(refusal('HTTP_STATUS',response.status,0,clock(),{startedAt,contentType,fetchedUrl,networkRequests:1}));
  if(!contentType||!CONTENT_TYPES.has(contentType))
   return stop(refusal('UNSUPPORTED_CONTENT_TYPE',response.status,0,clock(),{startedAt,contentType,fetchedUrl,networkRequests:1}));

  const body=await readBounded(response,auth.maxBytes);
  if(!body.ok)
   return stop(refusal('RESPONSE_TOO_LARGE',response.status,body.byteSize,clock(),{startedAt,contentType,fetchedUrl,networkRequests:1}));

  const sha256=createHash('sha256').update(body.bytes).digest('hex');
  const text=auth.scope==='TEXT_EXCERPT'?excerpt(body.bytes,contentType):'';
  const record=build({outcome:'FETCHED',refusalCode:null,httpStatus:response.status,contentType,
   byteSize:body.bytes.byteLength,sha256,excerptChars:text.length,fetchedUrl,networkRequests:1,
   startedAt,finishedAt:clock()});
  try{await deps.record(record);}
  catch{return stop(refusal('RECORD_FAILED',response.status,body.bytes.byteLength,clock(),
   {startedAt,contentType,fetchedUrl,networkRequests:1,sha256}));}
  records.push(record);
  const receipt:GovernedFetchReceipt=Object.freeze({record});
  issuedReceipts.add(receipt);
  return Object.freeze({receipt,httpStatus:response.status,contentType,byteSize:body.bytes.byteLength,
   sha256,excerpt:text||null,excerptChars:text.length});
 };

 return {
  authorisationId:auth.authorisationId,
  fetch:run,
  close(){closed=true;},
  recorded:()=>Object.freeze([...records])
 };
}

type ByteStream={getReader():{read():Promise<{done:boolean;value?:Uint8Array}>;cancel():Promise<void>}};

/** Read at most `limit` bytes; a larger response is abandoned rather than buffered. */
async function readBounded(response:Response,limit:number):Promise<{ok:true;bytes:Uint8Array}|{ok:false;byteSize:number}>{
 const stream=response.body as unknown as ByteStream|null;
 if(!stream)return{ok:true,bytes:new Uint8Array(0)};
 const reader=stream.getReader();
 const chunks:Uint8Array[]=[];let total=0;
 for(;;){
  const step=await reader.read();
  if(step.done)break;
  const chunk=step.value;
  if(!chunk?.byteLength)continue;
  total+=chunk.byteLength;
  if(total>limit){await reader.cancel().catch(()=>undefined);return{ok:false,byteSize:total};}
  chunks.push(chunk);
 }
 const bytes=new Uint8Array(total);
 let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return{ok:true,bytes};
}

/** A bounded, whitespace-collapsed text excerpt. Not extraction, not parsing, not verification. */
function excerpt(bytes:Uint8Array,contentType:string):string{
 const decoded=new TextDecoder('utf-8',{fatal:false}).decode(bytes);
 const plain=contentType==='text/html'||contentType==='application/xhtml+xml'
  ?decoded.replace(/<(script|style)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ')
  :decoded;
 return plain.replace(/[\s\u0000]+/g,' ').trim().slice(0,EXCERPT_CHARS);
}

const REFUSAL_MESSAGES:Record<GovernedFetchRefusalCode,string>={
 NO_AUTHORISATION:'A governed fetch needs an authorisation record this module issued',
 DECLARATION_INVALID:'The recorded source-rights declaration is not usable',
 DECLARATION_EXPIRED:'The recorded source-rights permission has expired',
 SELF_APPROVAL:'The operator who requested a fetch cannot approve it',
 URL_NOT_AUTHORISED:'The target URL is not covered by the authorisation',
 AUTHORISATION_EXPIRED:'The authorisation expired before the fetch was made',
 AUTHORISATION_SPENT:'Each authorisation permits exactly one request',
 AUTHORISATION_CLOSED:'The fetch session is closed',
 HOST_NOT_RESOLVABLE:'The authorised host did not resolve',
 PRIVATE_ADDRESS:'The authorised host resolves to a private or reserved address',
 NETWORK_ERROR:'The authorised request did not complete',
 REDIRECT_REFUSED:'A redirect was refused: the final URL needs its own authorisation',
 HTTP_STATUS:'The source returned a non-success status',
 UNSUPPORTED_CONTENT_TYPE:'The source content type is outside the declared scope',
 RESPONSE_TOO_LARGE:'The response exceeded the authorised byte limit',
 RECORD_FAILED:'The fetch was not recorded, so it is not returned'
};
function refusalMessage(code:GovernedFetchRefusalCode|null){return REFUSAL_MESSAGES[code??'NETWORK_ERROR'];}
function refusal(code:GovernedFetchRefusalCode,httpStatus:number,byteSize:number,at:Date,
 extra:{startedAt?:Date;fetchedUrl?:string|null;contentType?:string|null;networkRequests?:0|1;sha256?:string|null}={}){
 return{outcome:(code==='NETWORK_ERROR'||code==='HTTP_STATUS'||code==='RESPONSE_TOO_LARGE'||code==='RECORD_FAILED'?'FAILED':'REFUSED') as GovernedFetchRecord['outcome'],
  refusalCode:code,httpStatus:httpStatus||null,contentType:extra.contentType??null,byteSize,
  sha256:extra.sha256??null,excerptChars:0,fetchedUrl:extra.fetchedUrl??null,
  networkRequests:extra.networkRequests??0,startedAt:extra.startedAt??at,finishedAt:at};
}

/**
 * The receipt check a consumer must call before it trusts fetched text: refuses anything this module
 * did not issue, so a caller that has not gone through the authorised path cannot present a receipt.
 */
export function assertGovernedFetchReceipt(value:unknown):GovernedFetchRecord{
 if(!value||typeof value!=='object'||!issuedReceipts.has(value))
  refuse('NO_AUTHORISATION','A governed fetch receipt is required: this source was not fetched through the authorised path');
 const record=(value as GovernedFetchReceipt).record;
 if(!record||record.outcome!=='FETCHED'||record.legalRightsVerified!==false||record.independentlyVerified!==false)
  refuse('NO_AUTHORISATION','The receipt does not describe a completed, unverified governed fetch');
 return record;
}
