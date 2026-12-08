// Blueprint: E21/WF95
/** v2.7 Part XIII WF95: formatting for the revenue brief card. Never converts or sums across currencies. */
export interface MoneyLine{currency:string;micros:string;reviewed:boolean;simulated:boolean}
export interface RevenueRow{key:string;level:"CAMPAIGN"|"SOURCE";campaignId:string;channel:string|null;publicationId:string|null;adRef:string|null;
 visits:number;leads:number;simulatedLeads:number;qualified:number;opportunities:number;customers:number;spend:MoneyLine[];
 costPerLead:{currency:string;micros:string}[];nextSpendSuggestion:string|null;labels:string[]}
export interface RevenueBrief{date:string;windowDays:number;attribution?:{model:string;windowDays:number;label:string;setIn:string};rows:RevenueRow[];bookedCalls:{tracked:false;note:string};customers:{source:string};
 spendSource:string;nextSpend:{available:boolean;note:string}}
export function formatMicros(micros:string,currency:string){
 const v=BigInt(micros),neg=v<0n,abs=neg?-v:v,cents=(abs+5000n)/10000n;
 const whole=(cents/100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,","),frac=(cents%100n).toString().padStart(2,"0");
 return (neg?"-":"")+currency+" "+whole+"."+frac;
}
/** One string per currency; unreviewed and simulated figures are labelled inline. */
export function spendText(lines:readonly MoneyLine[]){
 if(!lines.length)return "No spend recorded";
 return lines.map(l=>formatMicros(l.micros,l.currency)+(l.simulated?" (simulated)":l.reviewed?"":" (unreviewed)")).join(" · ");
}
export function cplText(row:Pick<RevenueRow,"costPerLead"|"leads">){
 if(!row.leads)return "No leads yet";
 if(!row.costPerLead.length)return "No reviewed spend";
 return row.costPerLead.map(c=>formatMicros(c.micros,c.currency)).join(" · ");
}
export function rowLabel(r:RevenueRow){
 if(r.level==="CAMPAIGN")return "Campaign "+r.campaignId;
 return [r.channel,r.adRef?"ad "+r.adRef:r.publicationId?"post "+r.publicationId:"link"].filter(Boolean).join(" · ");
}
export function briefTotals(rows:readonly RevenueRow[]){
 const t=rows.filter(r=>r.level==="CAMPAIGN").reduce((t,r)=>({visits:t.visits+r.visits,leads:t.leads+r.leads,qualified:t.qualified+r.qualified,customers:t.customers+r.customers}),{visits:0,leads:0,qualified:0,customers:0});
 const r2=(n:number)=>Math.round(n*100)/100;
 return {visits:t.visits,leads:r2(t.leads),qualified:r2(t.qualified),customers:r2(t.customers)};
}
