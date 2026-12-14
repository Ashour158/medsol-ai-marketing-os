// Blueprint: WF92
"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useMoney} from "../../lib/money";
import {type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,toMinor} from "../../lib/x2-events-field";
import {useWorkspaceOptions} from "../../lib/workspace-options";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
import {SanctuaryCard,HonestStatusBadge,StatusPill,EmptyState} from "../../components/sanctuary";
import {canDecide,canLaunch,canReverse,isSimulated,metricLabel,moveSummary,newRequestKey,ruleCandidates,type AdsGrowthData} from "../../lib/ads-launch";

/** WF92: launch independently approved ads and run owner-approved budget rules. SIMULATION when the live connector gate is closed. */
export default function AdsLaunch({session}:{session:WorkspaceSession}){
 const money=useMoney();
 const tr=usePilotMessages();
 const can=(p:string)=>session.permissions.some(x=>x===p);
 const allowed=can("ads:view"),manage=can("ads:manage"),budget=can("budget:manage"),launch=can("ads:launch");
 const w=useX2<AdsGrowthData>("growth/ads",allowed);
 const campaigns=useWorkspaceOptions("campaigns",manage);
 if(!allowed)return null;
 const d=w.data,uid=session.userId;
 const headline=(id:string)=>d?.launches.find(l=>l.id===id)?.headline??id;
 const sim=(row:{mode:"LIVE"|"SIMULATION"|null})=>isSimulated(row)?<HonestStatusBadge kind="SIMULATION" label={tr("Simulation")}/>:<StatusPill label={tr("Live")} tone="ok"/>;
 const decide=(path:string,version:number)=><span>
  <button type="button" disabled={w.busy} onClick={()=>void w.post(path,{expectedVersion:version,decision:"APPROVED"})}>{tr("Approve")}</button>{" "}
  <button type="button" disabled={w.busy} onClick={()=>{const why=window.prompt(tr("Reason for rejecting"));if(why)void w.post(path,{expectedVersion:version,decision:"REJECTED",rationale:why});}}>{tr("Reject")}</button></span>;
 return <section className="ws-panel">
  <h2>{tr("Ad launch and budget rules")}</h2>
  <Feedback {...w}/>
  {d&&<p>{d.gates.map(g=><span key={g.provider}>{g.provider}: {g.allowed?<StatusPill label={tr("Live connector allowed")} tone="ok"/>:<HonestStatusBadge kind="SIMULATION" label={tr("Simulation")} detail={g.reasons.join(" ")}/>} </span>)}</p>}
  {manage&&<SanctuaryCard title={tr("Submit an ad for approval")} subtitle={tr("Copy, creative, audience, budget, schedule and destination are approved together.")} collapsible>
   <Form busy={w.busy} button={tr("Submit for approval")} onSubmit={f=>void w.post("growth/ads/launches",{provider:val(f,"provider"),accountRef:val(f,"account"),
    ...(val(f,"page")?{identityRef:val(f,"page")}:{}),campaignId:val(f,"campaign"),headline:val(f,"headline"),body:val(f,"body"),cta:val(f,"cta"),creativeRef:val(f,"creative"),
    audience:{countries:val(f,"countries").split(",").map(c=>c.trim().toUpperCase()).filter(Boolean),ageMin:num(f,"ageMin"),ageMax:num(f,"ageMax")},
    dailyBudgetMinor:toMinor(num(f,"budget"),val(f,"currency").toUpperCase()),currency:val(f,"currency").toUpperCase(),startsAt:new Date(val(f,"starts")).toISOString(),endsAt:new Date(val(f,"ends")).toISOString(),destinationUrl:val(f,"url")})}>
    <Select name="provider" title={tr("Ad platform")} options={["META","GOOGLE"]}/>
    <Field name="account" title={tr("Ad account id")}/>
    <Field name="page" title={tr("Facebook Page id (Meta only)")} required={false}/>
    <Select name="campaign" title={tr("Campaign")} options={campaigns.data??[]}/>
    <Field name="headline" title={tr("Headline")}/>
    <Area name="body" title={tr("Ad text")}/>
    <Select name="cta" title={tr("Call to action")} options={["LEARN_MORE","SIGN_UP","CONTACT_US","BOOK_NOW","GET_QUOTE"]}/>
    <Field name="creative" title={tr("Creative reference (provider creative id, not checked against the creative library)")}/>
    <Field name="countries" title={tr("Countries (comma separated)")} value="EG"/>
    <Field name="ageMin" title={tr("Minimum age")} type="number" min={18} max={65} value={25}/>
    <Field name="ageMax" title={tr("Maximum age")} type="number" min={18} max={65} value={55}/>
    <Field name="budget" title={tr("Daily budget (in the currency below)")} type="number" min={0.01} step="0.01" value={100}/>
    <Field name="currency" title={tr("Currency")} value="EGP"/>
    <Field name="starts" title={tr("Starts")} type="datetime-local"/>
    <Field name="ends" title={tr("Ends")} type="datetime-local"/>
    <Field name="url" title={tr("Destination URL")} type="url"/>
   </Form></SanctuaryCard>}
  <SanctuaryCard title={tr("Ads")}>
   {!d?.launches.length&&<EmptyState title={tr("No ads submitted yet")}/>}
   {d?.launches.map(l=><article key={l.id}><h3>{l.headline} {sim(l)}</h3>
    <p>{l.provider} · {l.accountRef} · {money(l.currentDailyBudgetMinor,l.currency)} {tr("per day")} · {l.status}{l.providerAdRef?" · "+l.providerAdRef:""}{l.failure?" · "+l.failure:""}</p>
    {manage&&budget&&canDecide(l,uid,"IN_REVIEW")&&decide("growth/ads/launches/"+l.id+"/decide",l.version)}
    {manage&&launch&&budget&&canLaunch(l)&&<button type="button" disabled={w.busy} onClick={()=>void w.post("growth/ads/launches/"+l.id+"/launch",{expectedVersion:l.version,requestKey:newRequestKey(l.id)})}>{tr("Launch approved ad")}</button>}
   </article>)}
  </SanctuaryCard>
  {budget&&<SanctuaryCard title={tr("Create a budget rule")} subtitle={tr("The rule itself needs an independent approval before it can move money.")} collapsible>
   <Form busy={w.busy} button={tr("Submit rule for approval")} onSubmit={f=>{const provider=val(f,"provider"),account=val(f,"account"),currency=val(f,"currency").toUpperCase();
    void w.post("growth/ads/rules",{name:val(f,"name"),provider,accountRef:account,currency,metric:val(f,"metric"),windowHours:num(f,"window"),minSpendMinor:toMinor(num(f,"minSpend"),currency),
     minImpressions:num(f,"minImpressions"),maxSharePercent:num(f,"share"),spendCapMinor:toMinor(num(f,"cap"),currency),periodDays:num(f,"period"),launchIds:ruleCandidates(d?.launches??[],provider,account,currency).map(l=>l.id)});}}>
    <Field name="name" title={tr("Rule name")}/>
    <Select name="provider" title={tr("Ad platform")} options={["META","GOOGLE"]}/>
    <Field name="account" title={tr("Ad account id")}/>
    <Field name="currency" title={tr("Currency")} value="EGP"/>
    <Select name="metric" title={tr("Metric")} options={["COST_PER_LEAD","ROAS","CTR"]}/>
    <Field name="window" title={tr("Evaluation window (hours)")} type="number" min={24} max={336} value={48}/>
    <Field name="minSpend" title={tr("Minimum spend per ad (in the currency above)")} type="number" min={0} step="0.01" value={0}/>
    <Field name="minImpressions" title={tr("Minimum impressions per ad")} type="number" min={0} value={1000}/>
    <Field name="share" title={tr("Maximum share moved per evaluation (%)")} type="number" min={1} max={50} value={30}/>
    <Field name="cap" title={tr("Hard spend cap per period (in the currency above)")} type="number" min={0.01} step="0.01"/>
    <Field name="period" title={tr("Period (days)")} type="number" min={1} max={31} value={30}/>
   </Form><p>{tr("The rule covers every launched ad in the same platform, account and currency.")}</p></SanctuaryCard>}
  <SanctuaryCard title={tr("Budget rules")}>
   {!d?.rules.length&&<EmptyState title={tr("No budget rules yet")}/>}
   {d?.rules.map(r=><article key={r.id}><h3>{r.name} <StatusPill label={r.status}/></h3>
    <p>{tr(metricLabel(r.metric))} · {r.windowHours}h · {r.maxShareBps/100}% · {tr("cap")} {money(r.spendCapMinor,r.currency)} / {r.periodDays}d · {r.launchIds.length} {tr("ads")}</p>
    {budget&&canDecide(r,uid,"IN_REVIEW")&&decide("growth/ads/rules/"+r.id+"/decide",r.version)}
    {budget&&r.status==="ACTIVE"&&<button type="button" disabled={w.busy} onClick={()=>void w.post("growth/ads/rules/"+r.id+"/evaluate",{})}>{tr("Evaluate now")}</button>}
   </article>)}
  </SanctuaryCard>
  <SanctuaryCard title={tr("Evaluation history and budget moves")}>
   {!d?.moves.length&&!d?.evaluations.length&&<EmptyState title={tr("No evaluations yet")}/>}
   {d?.evaluations.map(e=><p key={e.id}>{new Date(e.createdAt).toLocaleString()} · {e.status} · {e.result.sources.join(", ")}{e.result.sources.includes("SIMULATED")?" ("+tr("synthetic data")+")":""} {e.result.reasons.join(" ")}</p>)}
   {d?.moves.map(m=><article key={m.id}><h3>{m.kind} · {m.status} {sim(m)}</h3><p>{moveSummary(m,headline)} ({m.currency})</p>
    {budget&&canDecide(m,uid,"PROPOSED")&&decide("growth/ads/moves/"+m.id+"/decide",m.version)}
    {budget&&canReverse(m)&&<button type="button" disabled={w.busy} onClick={()=>void w.post("growth/ads/moves/"+m.id+"/reverse",{expectedVersion:m.version})}>{tr("Reverse this move")}</button>}
   </article>)}
  </SanctuaryCard>
 </section>;
}
