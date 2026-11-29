import {BadRequestException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {JURISDICTIONS,MATERIAL_AUDIENCES,MATERIAL_SECTIONS,PRODUCT_TYPES,type MaterialContent} from './k6-compliance.js';
import {evaluateRegulatedContent,type RegulatedSelector} from './k6.service.js';

/**
 * Close-out K8: the E40 ↔ X3 seam. Regulated collateral cannot be approved for release
 * unless the tenant's approved rulebook for its jurisdiction / product type / audience
 * passes with no blocker. The check is advisory evidence for the human reviewer; it never
 * certifies compliance, and NEEDS_HUMAN outcomes stay with the reviewer.
 */
export interface CollateralForGate{
 title:string;market:string;audience:string;
 content:unknown;
}

const AUDIENCE_HINTS:readonly [RegExp,typeof MATERIAL_AUDIENCES[number]][]=[
 [/professional|hcp|physician|doctor|pharmacist|clinician|nurse/i,'PROFESSIONAL'],
 [/patient|consumer|public|caregiver/i,'PATIENT_CONSUMER'],
 [/distributor|wholesal|partner/i,'DISTRIBUTOR'],
 [/tender|procurement/i,'TENDER'],
 [/internal|employee|staff/i,'INTERNAL'],
];

function pick<T extends string>(v:unknown,at:string,allowed:readonly T[]):T{
 if(typeof v!=='string'||!allowed.includes(v as T))throw new BadRequestException(at+' must be one of '+allowed.join(', '));
 return v as T;
}

/** Rulebook selector: explicit override first, otherwise derived from the collateral's market and audience. */
export function collateralSelector(doc:Pick<CollateralForGate,'market'|'audience'>,override?:unknown):RegulatedSelector{
 if(override!==undefined&&override!==null){
  if(typeof override!=='object'||Array.isArray(override))throw new BadRequestException('regulatory must be an object');
  const o=override as Record<string,unknown>;
  const bad=Object.keys(o).filter(k=>!['jurisdiction','productType','audience'].includes(k));
  if(bad.length)throw new BadRequestException('Unknown regulatory field(s) '+bad.join(', '));
  return{
   jurisdiction:pick(o.jurisdiction,'regulatory.jurisdiction',JURISDICTIONS),
   productType:pick(o.productType,'regulatory.productType',PRODUCT_TYPES),
   audience:pick(o.audience,'regulatory.audience',MATERIAL_AUDIENCES),
  };
 }
 const market=doc.market.trim().toUpperCase();
 const jurisdiction=(JURISDICTIONS as readonly string[]).includes(market)?market:'GLOBAL';
 const audience=AUDIENCE_HINTS.find(([re])=>re.test(doc.audience))?.[1]??'GENERAL';
 return{jurisdiction,productType:'GENERAL',audience};
}

/** Maps the X3 collateral content shape onto the E40 material content shape. */
export function collateralMaterialContent(raw:unknown):MaterialContent{
 const c=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>;
 const str=(v:unknown)=>typeof v==='string'?v:'';
 const bullets=Array.isArray(c.bullets)?c.bullets.filter((x):x is string=>typeof x==='string'):[];
 const references=Array.isArray(c.references)?c.references.filter((x):x is string=>typeof x==='string'):[];
 const sections:MaterialContent['sections']={};
 const given=(c.sections&&typeof c.sections==='object'&&!Array.isArray(c.sections)?c.sections:{}) as Record<string,unknown>;
 for(const k of MATERIAL_SECTIONS)if(typeof given[k]==='string'&&given[k])sections[k]=given[k] as string;
 if(str(c.footer)&&!sections.disclaimer)sections.disclaimer=str(c.footer);
 if(references.length&&!sections.references)sections.references=references.join('\n');
 const body=[str(c.body),...bullets.map(b=>'• '+b)].filter(Boolean).join('\n');
 return{headline:str(c.headline),body,claims:[],sections};
}

export async function regulatedCollateralGate(tx:Prisma.TransactionClient,org:string,doc:CollateralForGate,override?:unknown){
 const selector=collateralSelector(doc,override);
 const e=await evaluateRegulatedContent(tx,org,{...selector,content:collateralMaterialContent(doc.content)});
 return{
  selector,rulebookId:e.rb?.id??null,verdict:e.checks.verdict,blockers:e.checks.blockers,needsHuman:e.checks.needsHuman,
  results:e.checks.results,releasable:e.checks.verdict==='CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED',
  certifiesCompliance:false as const,externalEffectsAuthorized:false as const,
 };
}

/** Short reason listing the blocking checks, for the 409 the reviewer sees. */
export function gateRefusal(g:{verdict:string;results:readonly {label:string;severity:string;outcome:string}[]}){
 const blocking=g.results.filter(r=>r.severity==='BLOCKER'&&r.outcome!=='PASS').map(r=>r.label);
 return 'Regulated review blocked ('+g.verdict.toLowerCase().replace(/_/g,' ')+'): '+(blocking.join('; ')||'no approved rulebook');
}
