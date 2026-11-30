"use client";
import Link from "next/link";
import {humanize} from "../../lib/ui-format";

type Gate={id:string;label:string;ok:boolean;tab:string;blocking:boolean};
export type Phase={status:string;version:number;next:{text:string;tab:string}|null;moves:{to:string;gates:Gate[];ready:boolean}[]};

/** What happens next for one campaign: the next action, and each move with the checks it needs (enforced by the server). */
export default function CampaignPhase({phase:p,busy,canMove,onMove}:{phase:Phase|undefined;busy:boolean;canMove:boolean;onMove:(to:string,version:number)=>void}){
 if(!p)return <div className="ui-skeleton-line" aria-busy="true"/>;
 return <div className="ui-phase">
  {p.next&&<p className="ui-phase-next"><span className="ui-phase-label">Next</span> {p.next.text} <Link href={"/app/"+p.next.tab} aria-label={"Open: "+p.next.text}>Open</Link></p>}
  {p.moves.map(m=><div key={m.to} className="ui-phase-move">
   {m.gates.length>0&&<ul className="ui-checklist">{m.gates.map(g=><li key={g.id} className={g.ok?"ui-check-ok":g.blocking?"ui-check-missing":"ui-check-advice"}>
    <span aria-hidden="true">{g.ok?"✓":g.blocking?"○":"!"}</span> {g.label}{!g.ok&&<> · <Link href={"/app/"+g.tab} aria-label={"Fix: "+g.label}>fix</Link></>}{!g.ok&&!g.blocking&&<span className="ui-muted"> (recommended)</span>}</li>)}</ul>}
   {canMove&&<button type="button" className={"ui-btn "+(m.ready?"ui-btn-primary":"ui-btn-ghost")} disabled={busy||!m.ready} title={m.ready?undefined:"Complete the checks above first"}
    onClick={()=>onMove(m.to,p.version)}>{m.to==="APPROVAL_PENDING"?"Send for approval":"Move to "+humanize(m.to).toLowerCase()}</button>}
  </div>)}
 </div>;
}
