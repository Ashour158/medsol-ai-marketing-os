"use client";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,label,type Versioned} from "../../lib/x2-events-field";
import {Feedback,Form,Area,Select} from "../events/X2Fields";
type Launch=Versioned&{markets:string[];launchDate:string;evidence:{id:string;market:string;stale:boolean;verifiedAt:string;manualUnverified:boolean}[]};
export default function LaunchReadiness({session}:{session:WorkspaceSession}){
 const allowed=can(session,"budget:view"),manage=can(session,"budget:manage");
 const w=useX2<{launches:Launch[]}>("launches/readiness",allowed);
 if(!allowed)return <p role="alert">You need budget:view.</p>;
 return <section className="alpha-card"><h3>Territorial launch evidence</h3><Feedback {...w}/>
 <p>Stock and price evidence comes from independently approved internal sources or manual references. Evidence expires after 30 days.</p>
 {!w.loading&&!w.data?.launches.length&&<p className="ui-empty">No launch plans. Create a launch readiness draft first.</p>}
 {w.data?.launches.map(l=><article key={l.id}><p>{l.markets.join(", ")} · {l.launchDate.slice(0,10)} · {label(l.status)}</p>
 {l.evidence.map(e=><p key={e.id}>{e.market}: {e.stale?"Refresh required":e.manualUnverified?"Current manual evidence":"Synchronized internal source"} — {e.verifiedAt}</p>)}
 {manage&&["DRAFT","HOLD"].includes(l.status)&&<Form busy={w.busy} button="Synchronize approved internal sources"
  onSubmit={f=>void w.post("launches/"+l.id+"/source-sync",{expectedVersion:l.version,reason:val(f,"reason")})}>
  <Area name="reason" title="Synchronization rationale"/>
 </Form>}
 {manage&&["DRAFT","HOLD"].includes(l.status)&&<Form busy={w.busy} button="Record territory evidence" onSubmit={f=>void w.post(
  "launches/"+l.id+"/territory-action",{expectedVersion:l.version,action:"EVIDENCE",market:val(f,"market"),
   stockEvidence:val(f,"stock"),priceEvidence:val(f,"price"),reason:val(f,"reason")})}>
  <Select name="market" title="Territory" options={l.markets}/><Area name="stock" title="Manual stock evidence"/>
  <Area name="price" title="Manual price evidence"/><Area name="reason" title="Review rationale"/>
 </Form>}{manage&&l.status!=="WITHDRAWN"&&can(session,"tasks:manage")&&<Form busy={w.busy} button="Withdraw and flag dependencies"
  onSubmit={f=>void w.post("launches/"+l.id+"/territory-action",{expectedVersion:l.version,action:"WITHDRAW",reason:val(f,"reason")})}>
  <Area name="reason" title="Withdrawal reason"/></Form>}</article>)}</section>;
}
