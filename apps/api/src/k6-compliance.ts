import {BadRequestException} from '@nestjs/common';

/**
 * Build-24 K6b — E40 regulated promotional review and WF45 material lifecycle.
 * A rulebook is a tenant-approved set of deterministic checks, keyed by
 * jurisdiction × product type × audience. Checks FLAG and ROUTE; nothing here
 * certifies compliance. Sign-off is always a named human reviewer.
 */
export const JURISDICTIONS=['US','EU','UK','EG','SA','AE','GLOBAL'] as const;
export const PRODUCT_TYPES=['RX_DRUG','OTC_DRUG','MEDICAL_DEVICE','SUPPLEMENT','COSMETIC','GENERAL'] as const;
export const MATERIAL_AUDIENCES=['PROFESSIONAL','PATIENT_CONSUMER','DISTRIBUTOR','TENDER','INTERNAL','GENERAL'] as const;
export const MATERIAL_SECTIONS=['indication','safetyInformation','prescribingInformationRef','adverseEventReporting','references','disclaimer','audienceStatement'] as const;
export type Jurisdiction=typeof JURISDICTIONS[number];
export type ProductType=typeof PRODUCT_TYPES[number];
export type MaterialAudience=typeof MATERIAL_AUDIENCES[number];
export type CheckType='REQUIRE_CLAIM_REFERENCES'|'REQUIRE_SECTION'|'FORBID_TERMS'|'REQUIRE_TERMS'|'BLOCK_AUDIENCE'|'HUMAN_CHECK';
export interface RuleCheck{id:string;label:string;type:CheckType;severity:'BLOCKER'|'WARNING';guidance:string;
 section?:typeof MATERIAL_SECTIONS[number];terms?:string[]}
export interface Rulebook{name:string;jurisdiction:Jurisdiction;productType:ProductType;audience:MaterialAudience;
 maxValidityDays:number;reviewLeadDays:number;checks:RuleCheck[];sourceNotes:string;validatedBy:string}
type Raw=Record<string,unknown>;
const obj=(v:unknown):v is Raw=>!!v&&typeof v==='object'&&!Array.isArray(v);
const oneOf=<T extends string>(v:unknown,at:string,o:readonly T[]):T=>{if(typeof v!=='string'||!o.includes(v as T))throw new BadRequestException(at+' must be one of '+o.join(', '));return v as T;};
const text=(v:unknown,at:string,max:number,required=true)=>{if(v===undefined||v===null||v===''){if(required)throw new BadRequestException(at+' is required');return '';}
 if(typeof v!=='string'||v.length>max)throw new BadRequestException(at+' must be text up to '+max+' characters');return v.trim();};

export function validateRulebook(raw:unknown):Rulebook{
 if(!obj(raw))throw new BadRequestException('Rulebook must be an object');
 const allowed=['name','jurisdiction','productType','audience','maxValidityDays','reviewLeadDays','checks','sourceNotes','validatedBy'];
 const bad=Object.keys(raw).filter(k=>!allowed.includes(k));if(bad.length)throw new BadRequestException('Unknown rulebook field(s) '+bad.join(', '));
 const days=(v:unknown,at:string,min:number,max:number)=>{if(!Number.isSafeInteger(v)||(v as number)<min||(v as number)>max)throw new BadRequestException(at+' must be '+min+'–'+max+' days');return v as number;};
 if(!Array.isArray(raw.checks)||raw.checks.length<1||raw.checks.length>60)throw new BadRequestException('checks: 1–60 required');
 const ids=new Set<string>();
 const checks=raw.checks.map((c,i):RuleCheck=>{
  const at='checks['+i+']';
  if(!obj(c))throw new BadRequestException(at+' must be an object');
  const id=text(c.id,at+'.id',40);
  if(!/^[a-z0-9-]+$/.test(id)||ids.has(id))throw new BadRequestException(at+'.id must be unique kebab-case');ids.add(id);
  const type=oneOf(c.type,at+'.type',['REQUIRE_CLAIM_REFERENCES','REQUIRE_SECTION','FORBID_TERMS','REQUIRE_TERMS','BLOCK_AUDIENCE','HUMAN_CHECK'] as const);
  const out:RuleCheck={id,label:text(c.label,at+'.label',160),type,severity:oneOf(c.severity,at+'.severity',['BLOCKER','WARNING'] as const),guidance:text(c.guidance,at+'.guidance',600,false)};
  if(type==='REQUIRE_SECTION')out.section=oneOf(c.section,at+'.section',MATERIAL_SECTIONS);
  if(type==='FORBID_TERMS'||type==='REQUIRE_TERMS'){
   if(!Array.isArray(c.terms)||c.terms.length<1||c.terms.length>80)throw new BadRequestException(at+'.terms: 1–80 required');
   out.terms=c.terms.map((t,j)=>text(t,at+'.terms['+j+']',80).toLowerCase());
  }
  return out;
 });
 return{name:text(raw.name,'name',120),jurisdiction:oneOf(raw.jurisdiction,'jurisdiction',JURISDICTIONS),productType:oneOf(raw.productType,'productType',PRODUCT_TYPES),
  audience:oneOf(raw.audience,'audience',MATERIAL_AUDIENCES),maxValidityDays:days(raw.maxValidityDays,'maxValidityDays',1,1095),
  reviewLeadDays:days(raw.reviewLeadDays??30,'reviewLeadDays',0,180),checks,sourceNotes:text(raw.sourceNotes,'sourceNotes',3000,false),
  validatedBy:text(raw.validatedBy,'validatedBy',120,false)};
}
export const rulebookScopeKey=(r:Pick<Rulebook,'jurisdiction'|'productType'|'audience'>)=>r.jurisdiction+':'+r.productType+':'+r.audience;

const ABSOLUTE=['cure','cures','guaranteed','guarantee','100% safe','completely safe','no side effects','miracle','risk-free','best in class','number one','the only'];
const base=(audience:MaterialAudience):RuleCheck[]=>[
 {id:'claims-referenced',label:'Every claim has an active, unexpired reference',type:'REQUIRE_CLAIM_REFERENCES',severity:'BLOCKER',guidance:'Link each claim to an approved label, study or approved-claim record.'},
 {id:'no-absolute-claims',label:'No absolute or superlative claims',type:'FORBID_TERMS',severity:'BLOCKER',terms:ABSOLUTE,guidance:'Remove or substantiate absolute wording.'},
 {id:'references-listed',label:'References section present',type:'REQUIRE_SECTION',section:'references',severity:'WARNING',guidance:'List the references cited in the material.'},
 {id:'reviewer-prominence',label:'Reviewer confirms balance and prominence of risk information',type:'HUMAN_CHECK',severity:'BLOCKER',guidance:'Presentation balance cannot be judged automatically.'},
 ...(audience==='PROFESSIONAL'?[{id:'hcp-statement',label:'Audience statement for professionals',type:'REQUIRE_SECTION' as const,section:'audienceStatement' as const,severity:'WARNING' as const,guidance:'e.g. "For healthcare professionals only".'}]:[]),
];
/**
 * Starter templates. They are a STARTING POINT that a qualified regulatory reviewer
 * must validate and adopt; until approved by the tenant they are never used for checks.
 */
export const STARTER_RULEBOOKS:readonly Rulebook[]=[
 {name:'US prescription drug — professional',jurisdiction:'US',productType:'RX_DRUG',audience:'PROFESSIONAL',maxValidityDays:365,reviewLeadDays:30,validatedBy:'',
  sourceNotes:'Starter only. Based on the general structure of US prescription-drug promotion rules (fair balance, full prescribing information, submission of promotional material to FDA at first use). Validate against current FDA regulations and guidance before use.',
  checks:[...base('PROFESSIONAL'),
   {id:'indication',label:'Approved indication stated',type:'REQUIRE_SECTION',section:'indication',severity:'BLOCKER',guidance:'Claims must stay within the approved labeling.'},
   {id:'safety-info',label:'Important safety information present',type:'REQUIRE_SECTION',section:'safetyInformation',severity:'BLOCKER',guidance:'Fair balance of benefit and risk information.'},
   {id:'pi-reference',label:'Full prescribing information reference',type:'REQUIRE_SECTION',section:'prescribingInformationRef',severity:'BLOCKER',guidance:'Provide or link the full prescribing information.'},
   {id:'first-use-submission',label:'Reviewer confirms regulator submission at first use is planned',type:'HUMAN_CHECK',severity:'WARNING',guidance:'Track the submission reference outside the OS.'}]},
 {name:'US prescription drug — patient/consumer',jurisdiction:'US',productType:'RX_DRUG',audience:'PATIENT_CONSUMER',maxValidityDays:365,reviewLeadDays:30,validatedBy:'',
  sourceNotes:'Starter only. Direct-to-consumer promotion is permitted in the US with risk information and a brief summary or major statement. Validate before use.',
  checks:[...base('PATIENT_CONSUMER'),
   {id:'safety-info',label:'Risk information present',type:'REQUIRE_SECTION',section:'safetyInformation',severity:'BLOCKER',guidance:'Include the major risk information in consumer-friendly language.'},
   {id:'ae-reporting',label:'Side-effect reporting statement',type:'REQUIRE_SECTION',section:'adverseEventReporting',severity:'WARNING',guidance:'Tell readers how to report side effects.'}]},
 ...(['EU','EG','SA','AE','UK'] as const).map((j):Rulebook=>({name:j+' prescription drug — patient/consumer (blocked)',jurisdiction:j,productType:'RX_DRUG',audience:'PATIENT_CONSUMER',
  maxValidityDays:365,reviewLeadDays:30,validatedBy:'',
  sourceNotes:'Starter only. Promotion of prescription-only medicines to the general public is generally prohibited in this jurisdiction; disease-awareness material may be possible under separate rules. Validate before use.',
  checks:[{id:'rx-dtc-blocked',label:'Prescription-only medicine promoted to the public',type:'BLOCK_AUDIENCE',severity:'BLOCKER',guidance:'Use disease-awareness material without product promotion, or target professionals.'}]})),
 {name:'EU prescription drug — professional',jurisdiction:'EU',productType:'RX_DRUG',audience:'PROFESSIONAL',maxValidityDays:365,reviewLeadDays:30,validatedBy:'',
  sourceNotes:'Starter only. Professional promotion must be consistent with the summary of product characteristics and applicable industry codes. Validate against national rules and the applicable code before use.',
  checks:[...base('PROFESSIONAL'),
   {id:'smpc-consistency',label:'Reviewer confirms consistency with the approved product information',type:'HUMAN_CHECK',severity:'BLOCKER',guidance:'Compare every claim with the product information.'},
   {id:'prescribing-info',label:'Essential prescribing information reference',type:'REQUIRE_SECTION',section:'prescribingInformationRef',severity:'BLOCKER',guidance:'Include or reference the essential information.'}]},
 {name:'EU medical device — professional',jurisdiction:'EU',productType:'MEDICAL_DEVICE',audience:'PROFESSIONAL',maxValidityDays:730,reviewLeadDays:30,validatedBy:'',
  sourceNotes:'Starter only. Claims must not mislead about intended purpose, safety or performance and must match the labelling and instructions for use. Validate before use.',
  checks:[...base('PROFESSIONAL'),
   {id:'intended-purpose',label:'Intended purpose as labelled',type:'REQUIRE_SECTION',section:'indication',severity:'BLOCKER',guidance:'State the intended purpose exactly as in the labelling.'},
   {id:'no-unapproved-use',label:'No unapproved-use wording',type:'FORBID_TERMS',severity:'BLOCKER',terms:['off-label','also works for','can also be used to'],guidance:'Remove claims outside the intended purpose.'}]},
 {name:'General marketing — general audience',jurisdiction:'GLOBAL',productType:'GENERAL',audience:'GENERAL',maxValidityDays:730,reviewLeadDays:30,validatedBy:'',
  sourceNotes:'Starter only. Generic substantiation and fair-advertising checks.',checks:base('GENERAL')},
];

export interface MaterialContent{headline:string;body:string;claims:{text:string;claimRefId:string|null}[];sections:Partial<Record<typeof MATERIAL_SECTIONS[number],string>>}
export function validateMaterialContent(raw:unknown):MaterialContent{
 if(!obj(raw))throw new BadRequestException('content must be an object');
 const bad=Object.keys(raw).filter(k=>!['headline','body','claims','sections'].includes(k));if(bad.length)throw new BadRequestException('Unknown content field(s) '+bad.join(', '));
 const claims=raw.claims===undefined?[]:raw.claims;
 if(!Array.isArray(claims)||claims.length>60)throw new BadRequestException('claims: up to 60');
 const sections=raw.sections===undefined?{}:raw.sections;
 if(!obj(sections))throw new BadRequestException('sections must be an object');
 const outSections:MaterialContent['sections']={};
 for(const [k,v] of Object.entries(sections)){const key=oneOf(k,'sections key',MATERIAL_SECTIONS);outSections[key]=text(v,'sections.'+k,8000,false);}
 return{headline:text(raw.headline,'headline',300),body:text(raw.body,'body',20000,false),sections:outSections,
  claims:claims.map((c,i)=>{if(!obj(c))throw new BadRequestException('claims['+i+'] must be an object');
   const ref=c.claimRefId;if(ref!==undefined&&ref!==null&&(typeof ref!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(ref)))throw new BadRequestException('claims['+i+'].claimRefId invalid');
   return{text:text(c.text,'claims['+i+'].text',600),claimRefId:(ref as string|null|undefined)??null};})};
}
export interface ClaimRefState{id:string;status:string;validUntil:Date|null;claimText:string}
export type CheckOutcome='PASS'|'FAIL'|'NEEDS_HUMAN';
export interface CheckResult{id:string;label:string;severity:'BLOCKER'|'WARNING';outcome:CheckOutcome;detail:string;guidance:string}
const countTerm=(hay:string,term:string)=>hay.includes(term);
/** Deterministic checks. NEEDS_HUMAN is never upgraded to PASS by software. */
export function runRulebookChecks(rb:Rulebook|null,content:MaterialContent,refs:readonly ClaimRefState[],now=new Date()):{results:CheckResult[];blockers:number;needsHuman:number;
 verdict:'BLOCKED'|'CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED'|'NO_APPROVED_RULEBOOK';certifiesCompliance:false}{
 if(!rb)return{results:[{id:'no-rulebook',label:'No approved rulebook for this jurisdiction, product type and audience',severity:'BLOCKER',outcome:'NEEDS_HUMAN',
  detail:'Adopt and approve a rulebook before regulated review.',guidance:'A qualified reviewer must validate the rules for this market.'}],blockers:1,needsHuman:1,verdict:'NO_APPROVED_RULEBOOK',certifiesCompliance:false};
 const all=[content.headline,content.body,...content.claims.map(c=>c.text),...Object.values(content.sections)].join('\n').toLowerCase();
 const byId=new Map(refs.map(r=>[r.id,r]));
 const results=rb.checks.map((c):CheckResult=>{
  const r=(outcome:CheckOutcome,detail:string):CheckResult=>({id:c.id,label:c.label,severity:c.severity,outcome,detail,guidance:c.guidance});
  switch(c.type){
   case 'REQUIRE_CLAIM_REFERENCES':{
    const missing=content.claims.filter(cl=>{const ref=cl.claimRefId?byId.get(cl.claimRefId):undefined;
     return !ref||ref.status!=='ACTIVE'||(ref.validUntil!==null&&ref.validUntil<now);});
    return missing.length?r('FAIL',missing.length+' claim(s) without an active reference: '+missing.map(m=>'"'+m.text.slice(0,60)+'"').join('; ')):
     r('PASS',content.claims.length?content.claims.length+' claim(s) referenced':'No claims declared');
   }
   case 'REQUIRE_SECTION':return (content.sections[c.section!]??'').trim().length>=10?r('PASS','Section present'):r('FAIL','Missing or too short: '+c.section);
   case 'FORBID_TERMS':{const hit=c.terms!.filter(t=>countTerm(all,t));return hit.length?r('FAIL','Found: '+hit.join(', ')):r('PASS','None found');}
   case 'REQUIRE_TERMS':{const miss=c.terms!.filter(t=>!countTerm(all,t));return miss.length?r('FAIL','Missing: '+miss.join(', ')):r('PASS','All present');}
   case 'BLOCK_AUDIENCE':return r('FAIL','This rulebook blocks material for this audience');
   case 'HUMAN_CHECK':return r('NEEDS_HUMAN','Reviewer must confirm');
  }
 });
 const blockers=results.filter(x=>x.severity==='BLOCKER'&&x.outcome==='FAIL').length;
 return{results,blockers,needsHuman:results.filter(x=>x.outcome==='NEEDS_HUMAN').length,
  verdict:blockers?'BLOCKED':'CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED',certifiesCompliance:false};
}
/** Approval validity: the rulebook limit, shortened by the earliest claim-reference expiry. */
export function approvalWindow(rb:Rulebook,refs:readonly ClaimRefState[],now=new Date()){
 let expires=new Date(now.getTime()+rb.maxValidityDays*86400000);
 for(const r of refs)if(r.validUntil&&r.validUntil<expires)expires=r.validUntil;
 const reviewDue=new Date(Math.max(now.getTime(),expires.getTime()-rb.reviewLeadDays*86400000));
 return{validFrom:now,expiresAt:expires,reviewDueAt:reviewDue};
}
export const approvalCode=(prefix:string,now:Date,seq:number)=>prefix.replace(/[^A-Z0-9]/gi,'').toUpperCase().slice(0,6).padEnd(3,'X')+'-'+now.getUTCFullYear()+'-'+String(seq).padStart(4,'0');
