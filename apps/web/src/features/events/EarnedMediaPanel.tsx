"use client";
// Blueprint: E36 (Part XV earned media)
import {usePilotMessages} from "../../lib/pilot-messages";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,label} from "../../lib/x2-events-field";
import {canReview,coveragePayload,percent,type EarnedMedia} from "../../lib/earned-media";
import {Feedback,Form,Field,Select,Area} from "./X2Fields";

export default function EarnedMediaPanel({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),manage=can(session,"events:manage"),x=useX2<EarnedMedia>("earned-media",true),d=x.data;
 const post=(p:string,v:unknown)=>void x.post(p,v);
 return <div className="alpha-card"><h3>{tr("Earned media")}</h3>
  <p className="ui-hint">{tr("Record press and online coverage you found in permitted sources. Nothing is collected automatically and nothing is sent to journalists. A second person reviews each item before it counts.")}</p>
  <Feedback {...x}/>
  {d&&<>
   <h4>{tr("Share of voice (last 90 days)")}</h4>
   {!d.shareOfVoice.total?<p className="ui-empty">{tr("No reviewed coverage yet.")}</p>:
    <div className="ui-table-wrap"><table><caption className="ui-hint">{d.shareOfVoice.caveat}</caption>
     <thead><tr><th scope="col">{tr("Voice")}</th><th scope="col">{tr("Items")}</th><th scope="col">{tr("Share")}</th><th scope="col">{tr("Positive")}</th><th scope="col">{tr("Negative")}</th></tr></thead>
     <tbody>{d.shareOfVoice.voices.map(v=><tr key={v.name}><th scope="row">{v.own?tr("Our brand"):v.name}</th><td>{v.items}</td><td>{percent(v.share)}</td><td>{v.positive}</td><td>{v.negative}</td></tr>)}</tbody>
    </table></div>}
   {d.shareOfVoice.unreviewed>0&&<p className="ui-hint">{d.shareOfVoice.unreviewed} {tr("items are waiting for review and are not counted.")}</p>}
   {manage&&<Form busy={x.busy} button={tr("Record coverage")} onSubmit={f=>post("earned-media",coveragePayload(f))}>
    <Select name="subject" title={tr("About")} options={[{id:"OWN",name:tr("Our brand")},{id:"COMPETITOR",name:tr("A competitor")}]}/>
    <Field name="competitor" title={tr("Competitor name (competitor coverage only)")} required={false}/>
    <Field name="outlet" title={tr("Outlet")}/><Field name="headline" title={tr("Headline")}/>
    <Field name="publishedOn" title={tr("Published on")} type="date"/>
    <Select name="tone" title={tr("Tone")} options={["POSITIVE","NEUTRAL","NEGATIVE"]}/>
    <Field name="url" title={tr("Link (https, optional)")} type="url" required={false}/>
    <Field name="reach" title={tr("Reach (optional)")} type="number" min={0} required={false}/>
    <Area name="source" title={tr("Where you found it (permitted source)")}/>
   </Form>}
   {!d.coverage.length&&<p className="ui-empty">{tr("No coverage recorded.")}</p>}
   {d.coverage.map(c=><div key={c.id+":"+c.version}><h4>{c.headline}</h4>
    <p>{c.outlet} · {c.publishedAt.slice(0,10)} · {label(c.tone)} · {c.subject==="OWN"?tr("Our brand"):c.competitorName} · {label(c.status)}</p>
    {c.url&&<p><a href={c.url} rel="noopener noreferrer nofollow" target="_blank">{c.url}</a></p>}
    {manage&&canReview(c,session.userId)&&<Form busy={x.busy} button={tr("Save review")} onSubmit={f=>post("earned-media/"+c.id+"/review",{expectedVersion:c.version,decision:String(f.get("decision")),note:String(f.get("note")??"")})}>
     <Select name="decision" title={tr("Decision")} options={[{id:"REVIEWED",name:tr("Confirmed")},{id:"REJECTED",name:tr("Rejected")}]}/><Area name="note" title={tr("Note")} required={false}/>
    </Form>}
   </div>)}
  </>}
 </div>;
}
