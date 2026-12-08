import {BadRequestException} from '@nestjs/common';

/**
 * Build-24 K6d — WF63 corrective and preventive action (CAPA), WF64 safety and product
 * complaint escalation, WF66 measurement data quality.
 * Safety escalation FLAGS and ROUTES text to the tenant's quality/pharmacovigilance owner.
 * It never assesses causality, seriousness or reportability; that is a qualified human's job.
 */
export const QUALITY_KINDS=['CAPA','SAFETY','DATA_QUALITY'] as const;
export type QualityKind=typeof QUALITY_KINDS[number];
export const SEVERITIES=['LOW','MEDIUM','HIGH','CRITICAL'] as const;
export const FLOW:Record<QualityKind,Record<string,readonly string[]>>={
 // Close-out Z4: a closed corrective action can reenter investigation.
 CAPA:{OPEN:['INVESTIGATING','REJECTED'],INVESTIGATING:['ACTION_PLANNED','REJECTED'],ACTION_PLANNED:['VERIFYING'],
  VERIFYING:['CLOSED','ACTION_PLANNED'],CLOSED:['INVESTIGATING'],REJECTED:[]},
 SAFETY:{REPORTED:['ACKNOWLEDGED'],ACKNOWLEDGED:['FORWARDED','CLOSED_NOT_SAFETY'],FORWARDED:['CLOSED'],CLOSED:[],CLOSED_NOT_SAFETY:[]},
 DATA_QUALITY:{OPEN:['FIXING','ACCEPTED_RISK'],FIXING:['RESOLVED','OPEN'],RESOLVED:['OPEN'],ACCEPTED_RISK:['OPEN']},
};
export const INITIAL:Record<QualityKind,string>={CAPA:'OPEN',SAFETY:'REPORTED',DATA_QUALITY:'OPEN'};
export const TERMINAL=new Set(['CLOSED','REJECTED','CLOSED_NOT_SAFETY','RESOLVED','ACCEPTED_RISK']);
/** Closing a CAPA or a safety case needs someone other than the person who opened it. */
export const INDEPENDENT_CLOSE=new Set(['CLOSED','CLOSED_NOT_SAFETY']);
export function assertTransition(kind:QualityKind,from:string,to:string){
 if(!(FLOW[kind][from]??[]).includes(to))throw new BadRequestException('Cannot move a '+kind+' case from '+from+' to '+to);
}

export function correctiveActionDueAt(now:Date){
 return new Date(now.getTime()+30*86_400_000);
}

const SIGNALS:{re:RegExp;signal:string}[]=[
 {re:/\b(side[- ]?effects?|adverse (event|reaction)|reaction to|allerg(y|ic)|rash|swelling|dizz(y|iness)|vomit(ing)?|nause(a|ous))\b/i,signal:'Possible adverse event'},
 {re:/\b(hospital(ised|ized)?|emergency room|\bER\b|intensive care|died|death|overdose|seizure)\b/i,signal:'Possible serious outcome'},
 {re:/\b(defect(ive)?|broken|leak(ing|ed)?|contaminat(ed|ion)|wrong (dose|label|product)|counterfeit|fake product|tamper(ed)?)\b/i,signal:'Possible product quality complaint'},
 {re:/\b(pregnan(t|cy)|breast[- ]?feeding|child|baby|infant)\b/i,signal:'Special population mentioned'},
 {re:/(آثار جانبية|عرض جانبي|حساسية|مستشفى|تسمم|منتج مغشوش|عيب في المنتج|وفاة)/,signal:'Possible safety signal (Arabic)'},
];
/** Keyword screen only. A hit means "a qualified person must look at this", nothing more. */
export function detectSafetySignals(text:string){
 const t=text.slice(0,20000);
 const hits=SIGNALS.filter(s=>s.re.test(t)).map(s=>s.signal);
 const serious=hits.includes('Possible serious outcome');
 return{escalate:hits.length>0,signals:hits,severity:(serious?'CRITICAL':hits.length?'HIGH':'LOW') as typeof SEVERITIES[number],
  dueHours:serious?4:24,method:'KEYWORD_SCREEN' as const,
  disclaimer:'Keyword screen only. It does not assess causality, seriousness or reportability; forward to your safety/quality owner within your procedure.'};
}

/** WF66 measurement data-quality rules over tenant facts gathered by the service. */
export interface DataFacts{staleReservations:{id:string;agentId:string;createdAt:Date}[];oldPendingApprovals:{id:string;objectType:string;createdAt:Date}[];
 expiredActiveClaimRefs:{id:string;claimText:string;validUntil:Date}[];expiredApprovedMaterials:{id:string;title:string;expiresAt:Date}[];
 futureObservations:{id:string;subject:string;observedAt:Date}[];
 /** Part XV (WF66): metric observations of the check window, for figure checks. Optional so older callers still work. */
 figures?:FigureRow[];strategyCurrencies?:ReadonlyMap<string,string>}
export interface FigureRow{id:string;campaignId:string;sourceSystem:string;sourceRecordId:string;metricKey:string;currency:string|null;observedAt:Date}
const dayOf=(d:Date)=>d.toISOString().slice(0,10);
/** Part XV (WF66): daily figure checks — missing days, double imports and currency mismatches. Pure. */
export function figureFindings(rows:readonly FigureRow[],strategyCurrencies:ReadonlyMap<string,string>=new Map()){
 const out:{sourceRef:string;severity:'LOW'|'MEDIUM'|'HIGH';title:string;description:string}[]=[];
 const series=new Map<string,FigureRow[]>();
 for(const r of rows){const k=r.campaignId+'|'+r.metricKey;(series.get(k)??series.set(k,[]).get(k)!).push(r);}
 for(const [k,list] of series){
  const [campaignId,metricKey]=k.split('|') as [string,string];
  const days=[...new Set(list.map(r=>dayOf(r.observedAt)))].sort();
  const missing:string[]=[];
  for(let t=Date.parse(days[0]+'T00:00:00Z');t<=Date.parse(days.at(-1)+'T00:00:00Z');t+=86400000){const d=new Date(t).toISOString().slice(0,10);if(!days.includes(d))missing.push(d);}
  if(missing.length)out.push({sourceRef:'Figures:missing:'+campaignId+':'+metricKey+':'+missing[0],severity:'MEDIUM',title:'Missing days in '+metricKey,
   description:'Campaign '+campaignId+' has no '+metricKey+' figure for '+missing.length+' day(s) between '+days[0]+' and '+days.at(-1)+' ('+missing.slice(0,5).join(', ')+(missing.length>5?'…':'')+'). Missing is not zero: import or confirm the gap before reading trends.'});
  const byDay=new Map<string,FigureRow[]>();
  for(const r of list){const d=r.sourceSystem+'|'+dayOf(r.observedAt);(byDay.get(d)??byDay.set(d,[]).get(d)!).push(r);}
  for(const [d,same] of byDay)if(new Set(same.map(r=>r.sourceRecordId)).size>1){
   const [system,day]=d.split('|');
   out.push({sourceRef:'Figures:duplicate:'+campaignId+':'+metricKey+':'+d,severity:'HIGH',title:'Possible double import of '+metricKey,
    description:same.length+' '+metricKey+' figures from '+system+' for campaign '+campaignId+' on '+day+' under different record ids; totals may be double-counted until one is rejected.'});}
  const currencies=[...new Set(list.map(r=>r.currency).filter((c):c is string=>!!c))];
  const planned=strategyCurrencies.get(campaignId);
  const off=planned?currencies.filter(c=>c!==planned):currencies.length>1?currencies:[];
  if(off.length)out.push({sourceRef:'Figures:currency:'+campaignId+':'+metricKey,severity:'HIGH',title:'Currency mismatch in '+metricKey,
   description:'Campaign '+campaignId+' '+metricKey+' figures are in '+currencies.join(', ')+(planned?' but the approved plan is in '+planned:'')+'. Amounts are never converted; review the source before it reaches dashboards.'});
 }
 return out.slice(0,100);
}
export function dataQualityFindings(f:DataFacts){
 return [
  ...f.staleReservations.map(r=>({sourceRef:'ModelUsage:'+r.id,severity:'MEDIUM' as const,title:'AI budget reservation not settled after 24 hours',description:'Reservation for agent '+r.agentId+' from '+r.createdAt.toISOString()+' is still open; AI usage reports undercount or overcount until it settles.'})),
  ...f.oldPendingApprovals.map(a=>({sourceRef:'Approval:'+a.id,severity:'LOW' as const,title:'Approval waiting more than 7 days',description:a.objectType+' approval opened '+a.createdAt.toISOString().slice(0,10)+' is still pending; cycle-time metrics are skewed.'})),
  ...f.expiredActiveClaimRefs.map(c=>({sourceRef:'ClaimReference:'+c.id,severity:'HIGH' as const,title:'Expired claim reference still active',description:'"'+c.claimText.slice(0,80)+'" expired '+c.validUntil.toISOString().slice(0,10)+'; retire or renew it.'})),
  ...f.expiredApprovedMaterials.map(m=>({sourceRef:'RegulatedMaterial:'+m.id,severity:'HIGH' as const,title:'Regulated material past its expiry',description:'"'+m.title+'" expired '+m.expiresAt.toISOString().slice(0,10)+' and must not be used; run the expiry sweep.'})),
  ...figureFindings(f.figures??[],f.strategyCurrencies),
  ...f.futureObservations.map(o=>({sourceRef:'MarketObservation:'+o.id,severity:'LOW' as const,title:'Observation dated in the future',description:'"'+o.subject+'" is dated '+o.observedAt.toISOString().slice(0,10)+'; trend velocity is distorted.'})),
 ];
}
