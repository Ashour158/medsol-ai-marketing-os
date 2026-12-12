// Blueprint: E21/WF11
"use client";
import {useState} from "react";
import {formatMoney,humanize} from "../lib/ui-format";
import MoneyInput from "../features/shared/MoneyInput";
import type {combinedReviewedCommercial} from "@medsol/contracts";
import {reviewedCommercialEvidenceCsv,saveOfflineCsv,type CommercialEvidenceManifest} from "../lib/offline-evidence-csv";
import OfflineRevenueScenarioStudio from "./offline-revenue-scenario-studio";
import SyntheticConversionLab from "./synthetic-conversion-lab";
import SyntheticExperimentStudio from "./synthetic-experiment-studio";
import SyntheticPricingStudio from "./synthetic-pricing-studio";
import {usePilotMessages} from "../lib/pilot-messages";
type Campaign={id:string;name:string;code:string};
type Observation={currency?:string|null;id:string;campaignId:string;metricKey:string;value:string;status:string;sourceReference:string;submittedBy:string};
type MonetarySummary={status:string;matchedGroups:number;incompleteGroups:number;currencyConflictGroups:number;unknownCurrencyRows:number;currencies:{currency:string;matchedGroups:number;reportedSpendMicros:string;reportedRevenueMicros:string;grossProfitMatchedGroups:number;reportedGrossProfitMicros:string|null}[]};
type PerformanceSummary={combinedCommercialReconciliation?:ReturnType<typeof combinedReviewedCommercial>;organizationId:string;evidenceManifest?:CommercialEvidenceManifest;monetaryReconciliation?:MonetarySummary;status:string;campaign:{id:string;name:string};totals:Record<string,string>;
 derived:{ctrPercent:number|null;clickToLeadPercent:number|null;spendMicrosPerLead:string|null;
 leadQualificationPercent:number|null;spendMicrosPerQualifiedLead:string|null};
 warnings:string[];cohortAligned:false;roiValidated:false;revenueVerified:false;
 spendCurrencyVerified:false;pendingReviewCount:number;independentlyVerified:boolean;
 attributionValidated:boolean;
 sourceRecordReconciliation?:{status:string;matchedGroups:number;incompleteGroups:number;
 inconsistentGroups:number;excludedNonFunnelRows:number;
 matchedTotals:{impressions:string;clicks:string;leads:string;qualifiedLeads:string}|null;
 rates:{ctrPercent:number|null;clickToLeadPercent:number|null;leadQualificationPercent:number|null};
 attributionValidated:false;roiValidated:false;revenueVerified:false;spendCurrencyVerified:false;
 independentVerification:false}};
const currencyMetric=(key:string)=>key.endsWith("_micros");
const metricLabel=(key:string)=>humanize(key.replace(/_micros$/,""));
const micros=(value:string,currency:string)=>formatMoney(Number(value),currency,"en-GB",6);
export default function PerformanceConsole({enabled}:{enabled:boolean}){
 const tr=usePilotMessages();
 const [campaigns,setCampaigns]=useState<Campaign[]>([]);
 const [campaignId,setCampaignId]=useState("");
 const [summary,setSummary]=useState<PerformanceSummary|null>(null);
 const [observations,setObservations]=useState<Observation[]>([]);
 const [metricKey,setMetricKey]=useState("impressions");
 const [value,setValue]=useState(""),[moneyValue,setMoneyValue]=useState<number|null>(null);
 const [currency,setCurrency]=useState("");
 const [sourceId,setSourceId]=useState("");
 const [sourceRecordId,setSourceRecordId]=useState("");
 const [sourceReference,setSourceReference]=useState("");
 const [observedAt,setObservedAt]=useState("");
 const [reviewId,setReviewId]=useState("");
 const [rationale,setRationale]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const button={background:"var(--brand)",color:"white",padding:"9px 13px",border:0,borderRadius:7,cursor:"pointer"};
 const field={padding:10,width:"100%",boxSizing:"border-box" as const,background:"var(--surface)",
  border:"1px solid var(--line-2)",borderRadius:7,marginTop:5};
 const call=async(path:string,body?:unknown)=>{
  const response=await fetch("/api/marketing/"+path,{method:body===undefined?"GET":"POST",
   headers:body===undefined?{}:{"content-type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:"no-store"});
  const result=await response.json();if(!response.ok)throw new Error(result.message??tr("Request failed"));
  return result;
 };
 async function refresh(){
  const [all,list]=await Promise.all([call("campaigns"),call("performance/observations")]);
  setCampaigns(all as Campaign[]);setObservations(list as Observation[]);
  if(campaignId)setSummary(await call("performance/campaigns/"+encodeURIComponent(campaignId)) as PerformanceSummary);
 }
 async function act(callback:()=>Promise<void>){
  setBusy(true);setError("");setNotice("");
  try{await callback();}catch(e){setError(e instanceof Error?e.message:tr("Unexpected error"));}finally{setBusy(false);}
 }
 return <div id="performance" style={{border:"1px solid var(--line-2)",borderRadius:12,padding:18,marginTop:16,background:"var(--surface-2)",scrollMarginTop:110}}>
  <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
   <div><h3 style={{margin:0}}>{tr("Measured campaign performance")}</h3>
    <p style={{fontSize:12,color:"var(--muted)",marginTop:5}}>{tr("Source-backed observations; imports are quarantined until an independent human reviews them.")}</p></div>
   <button style={button} disabled={busy||!enabled} onClick={()=>act(refresh)}>{tr("Refresh evidence")}</button>
  </div>
  {enabled&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(270px,1fr))",gap:14,marginTop:15}}>
   <div>
    <label>{tr("Campaign")}<select style={field} value={campaignId} onChange={e=>{setCampaignId(e.target.value);setSummary(null);}}>
     <option value="">{tr("Choose campaign")}</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
    </select></label>
    <button style={{...button,marginTop:10}} disabled={busy||!campaignId} onClick={()=>act(async()=>{
     setSummary(await call("performance/campaigns/"+encodeURIComponent(campaignId)) as PerformanceSummary);
    })}>{tr("Calculate approved-source KPIs")}</button>
    {summary&&<div style={{marginTop:12,fontSize:13}}>
     <strong>{summary.campaign.name} — {summary.status}</strong>
     <table style={{width:"100%",marginTop:9,borderCollapse:"collapse"}}>
      <tbody>{Object.entries(summary.totals).filter(([key])=>!currencyMetric(key)).map(([k,v])=><tr key={k}><td style={{padding:"5px 0"}}>{metricLabel(k)}</td><td style={{textAlign:"end"}}>{v}</td></tr>)}</tbody>
     </table>
     <p>{tr("CTR:")} {summary.derived.ctrPercent===null?tr("Insufficient denominator"):summary.derived.ctrPercent+"%"}</p>
     <p>{tr("Click-to-lead:")} {summary.derived.clickToLeadPercent===null?tr("Insufficient denominator"):summary.derived.clickToLeadPercent+"%"}</p>

     <p>{tr("Lead qualification:")} {summary.derived.leadQualificationPercent===null?
       tr("Insufficient or inconsistent reviewed funnel"):summary.derived.leadQualificationPercent+"%"}</p>

     <p>{tr("Pending reviews:")} {summary.pendingReviewCount}</p>
     {summary.warnings.length>0&&<div role="note" style={{
      background:"var(--surface-2)",border:"1px solid var(--line-2)",
      borderRadius:7,padding:9,fontSize:12}}>
      <strong>{tr("Evidence quality restrictions")}</strong>
      <ul>{summary.warnings.map(w=><li key={w}>{w.replaceAll("_"," ")}</li>)}</ul>
     </div>}
     {summary.sourceRecordReconciliation&&<section aria-label={tr("Matched source record reconciliation")}
      style={{margin:"12px 0",padding:10,border:"1px solid var(--line-2)",borderRadius:7,background:"var(--surface)"}}>
      <strong>{tr("Exact source-record reconciliation")}</strong>
      <p>{summary.sourceRecordReconciliation.status.replaceAll("_"," ")}</p>
      <p>{tr("Matched groups:")} {summary.sourceRecordReconciliation.matchedGroups} {tr("· Incomplete:")}{summary.sourceRecordReconciliation.incompleteGroups} {tr("· Contradictory:")}{summary.sourceRecordReconciliation.inconsistentGroups}</p>
      {summary.sourceRecordReconciliation.matchedTotals&&<>
       <p>{tr("Matched impressions:")} {summary.sourceRecordReconciliation.matchedTotals.impressions} {tr("· clicks:")}{summary.sourceRecordReconciliation.matchedTotals.clicks} {tr("· leads:")}{summary.sourceRecordReconciliation.matchedTotals.leads} {tr("· qualified:")}{summary.sourceRecordReconciliation.matchedTotals.qualifiedLeads}</p>
       <p>{tr("Matched CTR:")} {summary.sourceRecordReconciliation.rates.ctrPercent??"N/A"} {tr("· click-to-lead:")}{summary.sourceRecordReconciliation.rates.clickToLeadPercent??"N/A"} {tr("· qualification:")}{summary.sourceRecordReconciliation.rates.leadQualificationPercent??"N/A"} (%)</p>
      </>}
      <small>{tr("Exact record matching is not independent cohort verification. No currency, causal attribution, revenue or ROI is certified.")}</small>
     </section>}
     {summary.monetaryReconciliation&&<section aria-label={tr("Reviewed monetary source reconciliation")} style={{margin:"12px 0",padding:10,border:"1px solid var(--line-2)",borderRadius:7,background:"var(--surface)"}}>
      <strong>{tr("Currency-separated reported monetary evidence")}</strong>
      <p>{summary.monetaryReconciliation.status.replaceAll("_"," ")}  {tr("· matched")} {summary.monetaryReconciliation.matchedGroups}  {tr("· incomplete")} {summary.monetaryReconciliation.incompleteGroups}  {tr("· currency conflicts")} {summary.monetaryReconciliation.currencyConflictGroups}</p>
      <p>{tr("Unknown-currency rows:")} {summary.monetaryReconciliation.unknownCurrencyRows}</p>
      {summary.monetaryReconciliation.currencies.map(row=><div key={row.currency} style={{borderTop:"1px solid var(--line-2)",padding:"8px 0"}}>
       <strong>{row.currency} · {row.matchedGroups}  {tr("matched source groups")}</strong>
       <p>{tr("Reported spend:")} {micros(row.reportedSpendMicros,row.currency)}  {tr("· reported revenue:")} {micros(row.reportedRevenueMicros,row.currency)}</p>
       <p>{tr("Reported gross profit:")} {row.reportedGrossProfitMicros===null?tr("Not supplied"):micros(row.reportedGrossProfitMicros,row.currency)} ({row.grossProfitMatchedGroups}  {tr("groups)")}</p>
      </div>)}
      <small>{tr("Human-reviewed source reports only. No cross-currency total, FX, finance verification, attributed revenue or verified ROI.")}</small>
     </section>}
     {summary.combinedCommercialReconciliation&&<section aria-label={tr("Combined commercial source-record reconciliation")} style={{margin:"12px 0",padding:10,border:"1px solid var(--line-2)",borderRadius:7,background:"var(--surface)"}}>
      <strong>{tr("Source-matched funnel and reported returns")}</strong>
      <p>{summary.combinedCommercialReconciliation.status.replaceAll("_"," ")} · {summary.combinedCommercialReconciliation.matchedGroups}  {tr("complete groups ·")} {summary.combinedCommercialReconciliation.excludedGroups}  {tr("excluded ·")} {summary.combinedCommercialReconciliation.invalidGrossProfitGroups}  {tr("invalid gross profit")}</p>
      {summary.combinedCommercialReconciliation.currencies.map(row=><div key={row.currency} style={{borderTop:"1px solid var(--line-2)",padding:"8px 0"}}>
       <strong>{row.currency} · {row.matchedGroups}  {tr("complete source records")}</strong>
       <p>{tr("Impressions")} {row.impressions}  {tr("· clicks")} {row.clicks}  {tr("· leads")} {row.leads}  {tr("· qualified")} {row.qualifiedLeads}</p>
       <p>{tr("Reported spend")} {micros(row.reportedSpendMicros,row.currency)}  {tr("· revenue")} {micros(row.reportedRevenueMicros,row.currency)}  {tr("· gross profit")} {row.reportedGrossProfitMicros===null?tr("Incomplete evidence"):micros(row.reportedGrossProfitMicros,row.currency)}</p>
       <p>{tr("Spend per lead")} {row.spendMicrosPerLead===null?tr("Undefined"):micros(row.spendMicrosPerLead,row.currency)}  {tr("· per qualified lead")} {row.spendMicrosPerQualifiedLead===null?tr("Undefined"):micros(row.spendMicrosPerQualifiedLead,row.currency)}</p>
       <p>{tr("Reported revenue / spend")} {row.reportedRevenueToSpendRatio??tr("Undefined")} ×</p>
      </div>)}
      <small>{tr("Same-record, same-currency evidence only. Ratios and unit costs are shown to the precision of the reviewed source data. No causal attribution, actual ROI, FX or finance certification.")}</small>
     </section>}
     {summary.evidenceManifest&&<div style={{marginTop:12}}>
      <p>{tr("Reviewed evidence rows:")} {summary.evidenceManifest.rowCount??tr("Bound exceeded")}  {tr("· unsigned source fingerprint only")}</p>
      <button type="button" style={button} disabled={busy||!enabled||summary.evidenceManifest.status!=="BOUNDED_REVIEWED_SOURCE_MANIFEST"} onClick={()=>void act(async()=>{
       const fresh=await call("performance/campaigns/"+encodeURIComponent(campaignId)) as PerformanceSummary;
       if(fresh.organizationId!==summary.organizationId||fresh.campaign.id!==campaignId||!fresh.evidenceManifest)
        throw Error(tr("Commercial source scope changed"));
       if(fresh.evidenceManifest.sourceDigest!==summary.evidenceManifest?.sourceDigest){
        setSummary(fresh);throw Error(tr("Reviewed evidence changed; review refreshed data before exporting"));
       }
       saveOfflineCsv(reviewedCommercialEvidenceCsv({...fresh,evidenceManifest:fresh.evidenceManifest},summary.organizationId,campaignId),
        "medsol-reviewed-commercial-evidence.csv");
       setNotice(tr("Exported current bounded reviewed source evidence; not a verified finance report."));
      })}>{tr("Export reviewed commercial evidence (unsigned CSV)")}</button>
     </div>}
     <small>{tr("Rates describe separately reviewed observations; a matched cohort, reliable currency, revenue/ROI and multi-touch attribution have not been verified. Never treat a modeled return as measured commercial revenue.")}</small>
    </div>}
    {summary&&<OfflineRevenueScenarioStudio key={summary.campaign.id} summary={summary}/>}
   </div>
   <div>
    <h4 style={{margin:"0 0 10px"}}>{tr("Import source observation")}</h4>
    <label>{tr("Metric")}<select style={field} value={metricKey} onChange={e=>{setMetricKey(e.target.value);setMoneyValue(null);}}>
     {["impressions","clicks","engagements","leads","qualified_leads","spend_micros","reported_revenue_micros","reported_gross_profit_micros"]
      .map(k=><option key={k} value={k}>{metricLabel(k)}</option>)}
    </select></label>
    {currencyMetric(metricKey)?<>
     <label>{tr("Currency code")}<input style={field} value={currency} maxLength={3} placeholder={"USD, EGP, EUR"}
      onChange={e=>{setCurrency(e.target.value.toUpperCase());setMoneyValue(null);}}/></label>
     <MoneyInput key={metricKey+currency} label={tr("Amount")} currency={currency} precision={6}
      disabled={!/^[A-Z]{3}$/.test(currency)} onMinorChange={setMoneyValue}/>
    </>:<label>{tr("Value")}<input style={field} inputMode="numeric" value={value} onChange={e=>setValue(e.target.value)}/></label>}
    <label style={{display:"block",marginTop:8}}>{tr("Verified source (provider:… or finance:…)")}<input style={field} value={sourceId} onChange={e=>setSourceId(e.target.value)} placeholder={"finance:erp-ledger"}/></label>
    <label style={{display:"block",marginTop:8}}>{tr("Source record ID")}<input style={field} value={sourceRecordId} onChange={e=>setSourceRecordId(e.target.value)} placeholder={"export-20261118-row-5"}/></label>
    <label style={{display:"block",marginTop:8}}>{tr("Evidence reference")}<input style={field} value={sourceReference} onChange={e=>setSourceReference(e.target.value)} placeholder={"internal:approved-analytics-export"}/></label>
    <label style={{display:"block",marginTop:8}}>{tr("Source observation timestamp (UTC ISO)")}<input style={field} value={observedAt} onChange={e=>setObservedAt(e.target.value)}
      placeholder={"2026-11-24T10:00:00.000Z"} maxLength={40}/>
    </label>
    <small>{tr("Use the original identical source timestamp for each metric of the same record. Leave blank for a separate current-time observation.")}</small>
    <button style={{...button,marginTop:10}} disabled={busy||!campaignId||(currencyMetric(metricKey)?moneyValue===null:!/^\d+$/.test(value))||!sourceId.trim()||!sourceRecordId.trim()||!sourceReference.trim()}
     onClick={()=>act(async()=>{
      await call("performance/ingest",{campaignId,sourceId:sourceId.trim(),metricKey,value:currencyMetric(metricKey)?moneyValue:Number(value),sourceSystem:"MANUAL_EXPORT",sourceRecordId:sourceRecordId.trim(),
       sourceReference:sourceReference.trim(),observedAt:observedAt.trim()||new Date().toISOString(),
       ...(currencyMetric(metricKey)?{currency}:{})});
      setNotice(tr("Observation quarantined for independent review."));await refresh();
     })}>{tr("Submit evidence for review")}</button>
   </div>
   <div>
    <h4 style={{margin:"0 0 10px"}}>{tr("Independent performance review")}</h4>
    <label>{tr("Pending observation")}<select style={field} value={reviewId} onChange={e=>setReviewId(e.target.value)}>
     <option value="">{tr("Choose quarantined source")}</option>{observations.filter(x=>x.status==="QUARANTINED").map(x=>
      <option key={x.id} value={x.id}>{metricLabel(x.metricKey)} · {currencyMetric(x.metricKey)?(x.currency?micros(x.value,x.currency):tr("Currency unavailable")):x.value} · {x.campaignId.slice(0,9)} · {x.submittedBy.slice(0,9)}</option>)}
    </select></label>
    <label style={{display:"block",marginTop:8}}>{tr("Evidence review rationale")}<textarea style={field} value={rationale} onChange={e=>setRationale(e.target.value)} rows={3}/></label>
    <button style={{...button,marginTop:10}} disabled={busy||!reviewId||rationale.trim().length<12}
     onClick={()=>act(async()=>{
      await call("performance/review",{observationId:reviewId,rationale:rationale.trim()});
      setNotice(tr("Independent human review recorded. No external analytics claims verified."));setReviewId("");setRationale("");await refresh();
     })}>{tr("Review performance evidence")}</button>
   </div>
  </div>}
  <SyntheticPricingStudio enabled={enabled}/>
  <SyntheticConversionLab enabled={enabled}/>
  {campaignId&&<SyntheticExperimentStudio key={campaignId} enabled={enabled} campaignId={campaignId}/>}
  {error&&<p role="alert" style={{color:"var(--danger)",marginTop:10}}>{error}</p>}
  {notice&&<p role="status" style={{color:"var(--ok)",marginTop:10}}>{notice}</p>}
 </div>;
}
