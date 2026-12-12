"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useMoney} from "../../lib/money";
import MoneyInput from "../shared/MoneyInput";
import {useWorkspaceOptions} from "../../lib/workspace-options";
import {type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label,type Versioned} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select,Review} from "../events/X2Fields";
import AdsLaunch from "./AdsLaunch";
type Proposal=Versioned&{accountRef:string;campaignRef:string;proposal:string;createdBy:string};
type Fixture={totals:{spendMinor:number;impressions:number;clicks:number;conversions:number;qualifiedLeads:number};plannedMinor:number;ctr:number;spendPacing:number|null;creativeFatigue:boolean;overBudget:boolean};
export default function AdvertisingMonitor({session}:{session:WorkspaceSession}){
 const money=useMoney();
 const tr=usePilotMessages();
 const can=(p:string)=>session.permissions.some(x=>x===p),allowed=can("ads:view"),manage=can("ads:manage"),w=useX2<{currency:string;fixture:Fixture;proposals:Proposal[]}>("ads",allowed);
 const campaigns=useWorkspaceOptions("campaigns",manage);
 if(!allowed)return <p>{tr("Advertising access required.")}</p>;
 const f=w.data?.fixture,currency=w.data?.currency;
 return <><AdsLaunch session={session}/><section className="ws-panel"><h2>{tr("Advertising monitor")} <span className="ui-badge ui-badge-sim">{tr("Simulation")}</span></h2><p>Deterministic fixture data. No live ad accounts, spend or campaign changes. Approved recommendations are not applied.</p><Feedback {...w}/>{f&&currency&&<div><p>Fixture spend: {money(f.totals.spendMinor,currency)} / {money(f.plannedMinor,currency)} · {f.totals.impressions} impressions · {f.totals.clicks} clicks · {(100*f.ctr).toFixed(2)}% CTR</p><p>{f.totals.conversions} conversions · {f.totals.qualifiedLeads} qualified leads · {f.creativeFatigue?"Fatigue warning":"No fatigue warning"} · {f.overBudget?"Budget warning":"Within fixture budget"}</p></div>}
 {manage&&currency&&<Form busy={w.busy} button={tr("Submit advisory recommendation")} onSubmit={f=>void w.post("ads/proposals",{accountRef:val(f,"account"),campaignRef:val(f,"campaign"),action:val(f,"action"),rationale:val(f,"reason"),days:num(f,"days"),plannedMinor:num(f,"budget")})}><Select name="account" title={tr("Ad account")} options={[{id:"fixture-account",name:"Simulated demonstration account"}]}/><Select name="campaign" title={tr("Campaign")} options={campaigns.data??[]}/>{campaigns.error&&<p role="alert">{campaigns.error}</p>}<Select name="action" title={tr("Recommendation")} options={["BUDGET_SHIFT","PAUSE_CANDIDATE","CREATIVE_TEST"]}/><Area name="reason" title={tr("Rationale")}/><Field name="days" title={tr("Fixture days")} type="number" min={2} max={30} value={7}/><MoneyInput name="budget" label={tr("Fixture budget")} currency={currency} defaultMinor={8000} minMinor={1}/></Form>}
 {w.data?.proposals.map(p=><article key={p.id}><h3>{campaigns.data?.find(row=>row.id===p.campaignRef)?.name??"Campaign fixture"}</h3><p>{p.accountRef} · {label(p.status)} · {p.proposal}</p>{manage&&can("budget:manage")&&p.createdBy!==session.userId&&<Review path={"ads/proposals/"+p.id} row={p} busy={w.busy} post={(path,body)=>void w.post(path,body)}/>}</article>)}</section></>;
}
