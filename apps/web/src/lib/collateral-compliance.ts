/** Close-out K8: regulated collateral check (E40 rulebook ↔ X3 collateral). Pure helpers for the panel. */
export const JURISDICTIONS=[["US","United States"],["EU","European Union"],["UK","United Kingdom"],["EG","Egypt"],["SA","Saudi Arabia"],["AE","United Arab Emirates"],["GLOBAL","Global"]] as const;
export const PRODUCT_TYPES=[["RX_DRUG","Prescription medicine"],["OTC_DRUG","Over-the-counter medicine"],["MEDICAL_DEVICE","Medical device"],["SUPPLEMENT","Food supplement"],["COSMETIC","Cosmetic"],["GENERAL","General product"]] as const;
export const AUDIENCES=[["PROFESSIONAL","Healthcare professionals"],["PATIENT_CONSUMER","Patients and consumers"],["DISTRIBUTOR","Distributors"],["TENDER","Tender / procurement"],["INTERNAL","Internal"],["GENERAL","General public"]] as const;
export const SECTIONS=[["indication","Approved indication"],["safetyInformation","Important safety information"],["prescribingInformationRef","Prescribing information reference"],
 ["adverseEventReporting","Adverse event reporting"],["references","References"],["disclaimer","Disclaimer"],["audienceStatement","Audience statement"]] as const;
export type Selector={jurisdiction:string;productType:string;audience:string};
export type CheckResult={id:string;label:string;severity:"BLOCKER"|"WARNING";outcome:"PASS"|"FAIL"|"NEEDS_HUMAN";detail:string;guidance:string};
export type GateView={collateralId:string;version:number;regulatedTenant:boolean;selector:Selector;rulebookId:string|null;verdict:string;blockers:number;needsHuman:number;
 results:CheckResult[];releasable:boolean;certifiesCompliance:false};

export function compliancePath(id:string,s:Selector){
 const q=new URLSearchParams({jurisdiction:s.jurisdiction,productType:s.productType,audience:s.audience});
 return "collateral/"+encodeURIComponent(id)+"/compliance?"+q.toString();
}
export function verdictLabel(v:string){
 return v==="CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED"?"Checks passed — a qualified reviewer must still sign off"
  :v==="BLOCKED"?"Blocked — fix the failing checks before approval"
  :v==="NO_APPROVED_RULEBOOK"?"No approved rulebook for this market, product type and audience":v.toLowerCase().replace(/_/g," ");
}
export function outcomeLabel(r:Pick<CheckResult,"outcome"|"severity">){
 return r.outcome==="PASS"?"Pass":r.outcome==="NEEDS_HUMAN"?"Reviewer to confirm":r.severity==="BLOCKER"?"Fails (blocks approval)":"Fails (warning)";
}
/** Keeps only non-empty known sections, trimmed. */
export function cleanSections(input:Record<string,string>){
 const known=new Set<string>(SECTIONS.map(s=>s[0]));
 const out:Record<string,string>={};
 for(const [k,v] of Object.entries(input)){const t=(v??"").trim();if(known.has(k)&&t)out[k]=t;}
 return out;
}
/** Pre-selects a rulebook from the document's market and audience text (the server applies the same fallbacks). */
export function guessSelector(doc:{market:string;audience:string}):Selector{
 const m=doc.market.trim().toUpperCase();
 const jurisdiction=JURISDICTIONS.some(j=>j[0]===m)?m:"GLOBAL";
 const a=doc.audience;
 const audience=/professional|hcp|physician|doctor|pharmacist|clinician|nurse/i.test(a)?"PROFESSIONAL":/patient|consumer|public|caregiver/i.test(a)?"PATIENT_CONSUMER"
  :/distributor|wholesal|partner/i.test(a)?"DISTRIBUTOR":/tender|procurement/i.test(a)?"TENDER":/internal|employee|staff/i.test(a)?"INTERNAL":"GENERAL";
 return{jurisdiction,productType:"GENERAL",audience};
}
