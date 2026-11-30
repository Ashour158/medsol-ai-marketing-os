"use client";
import {useEffect,useState} from "react";
import {apiJson} from "../../lib/workspace-session";
import {humanize} from "../../lib/ui-format";

type Gate={id:string;label:string;ok:boolean;tab:string;blocking:boolean};
export type Phase={status:string;version:number;next:{text:string;tab:string}|null;moves:{to:string;gates:Gate[];ready:boolean}[]};

/** What happens next for one campaign: the next action, and each move with the checks it needs (enforced by the server). */
export default function CampaignPhase({campaignId,refreshKey,busy,canMove,onMove}:{campaignId:string;refreshKey:number;busy:boolean;canMove:boolean;onMove:(to:string,version:number)=>void}){
 const [p,setP]=useState<Phase|null>(null),[err,setErr]=useState("");
 useEffect(()=>{let live=true;setErr("");setP(null);
  apiJson<Phase>("campaigns/"+encodeURIComponent(campaignId)+"/phase").then(x=>{if(live)setP(x);}).catch(e=>{if(live)setErr((e as Error).message);});
  return()=>{live=false;};},[campaignId,refreshKey]);
 if(err)return <p className="ui-hint" role="alert">{err}</p>;
 if(!p)return <div className="ui-skeleton-line" aria-busy="true"/>;
 return <div className="ui-phase">
  {p.next&&<p className="ui-phase-next"><span className="ui-phase-label">Next</span> {p.next.text} <a href={"/app/"+p.next.tab} aria-label={"Open: "+p.next.text}>Open</a></p>}
  {p.moves.map(m=><div key={m.to} className="ui-phase-move">
   {m.gates.length>0&&<ul className="ui-checklist">{m.gates.map(g=><li key={g.id} className={g.ok?"ui-check-ok":g.blocking?"ui-check-missing":"ui-check-advice"}>
    <span aria-hidden="true">{g.ok?"✓":g.blocking?"○":"!"}</span> {g.label}{!g.ok&&<> · <a href={"/app/"+g.tab} aria-label={"Fix: "+g.label}>fix</a></>}{!g.ok&&!g.blocking&&<span className="ui-muted"> (recommended)</span>}</li>)}</ul>}
   {canMove&&<button type="button" className={"ui-btn "+(m.ready?"ui-btn-primary":"ui-btn-ghost")} disabled={busy||!m.ready} title={m.ready?undefined:"Complete the checks above first"}
    onClick={()=>onMove(m.to,p.version)}>{m.to==="APPROVAL_PENDING"?"Send for approval":"Move to "+humanize(m.to).toLowerCase()}</button>}
  </div>)}
 </div>;
}
