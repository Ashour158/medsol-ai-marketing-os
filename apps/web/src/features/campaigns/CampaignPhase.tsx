"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import Link from "next/link";
import {useId} from "react";
import {humanize} from "../../lib/ui-format";
import {campaignFollowUps,moveBlocker} from "../../lib/planning-guidance";

type Gate={id:string;label:string;ok:boolean;tab:string;blocking:boolean};
export type Phase={status:string;version:number;next:{text:string;tab:string}|null;moves:{to:string;gates:Gate[];ready:boolean}[]};

/** What happens next for one campaign: the next action, and each move with the checks it needs (enforced by the server). */
export default function CampaignPhase({phase:p,busy,canMove,onMove}:{phase:Phase|undefined;busy:boolean;canMove:boolean;onMove:(to:string,version:number)=>void}){
 const tr=usePilotMessages(),uid=useId();
 if(!p)return <div className="ui-skeleton-line" aria-busy="true"/>;
 return <div className="ui-phase">
  {p.next&&<p className="ui-phase-next"><span className="ui-phase-label">{tr("Next")}</span> {tr(p.next.text)} <Link href={"/app/"+p.next.tab} aria-label={tr("Open")+" · "+tr(p.next.text)}>{tr("Open")}</Link></p>}
  {campaignFollowUps(p.status,tr).length>0&&<p className="ui-hint">{tr("Then write the strategy and draft the content:")} {campaignFollowUps(p.status,tr).map((f,i)=><span key={f.href}>{i>0&&" · "}<Link href={f.href}>{f.label}</Link></span>)}</p>}
  {p.moves.map(m=>{const left=m.gates.filter(g=>!g.ok&&g.blocking).length,blocker=moveBlocker(m,canMove,tr),hintId=uid+"-"+m.to;return <div key={m.to} className="ui-phase-move">
   {!m.ready&&left>0&&<p className="ui-hint">{tr("Before this step:")} {left} {left===1?tr("required check left. Use the fix link next to it."):tr("required checks left. Use the fix links next to them.")}</p>}
   {m.gates.length>0&&<ul className="ui-checklist">{m.gates.map(g=><li key={g.id} className={g.ok?"ui-check-ok":g.blocking?"ui-check-missing":"ui-check-advice"}>
    <span aria-hidden="true">{g.ok?"✓":g.blocking?"○":"!"}</span> {tr(g.label)} {!g.ok&&<>· <Link href={"/app/"+g.tab} aria-label={tr("Fix this")+" · "+tr(g.label)}>{tr("Fix this")}</Link></>}{!g.ok&&!g.blocking&&<span className="ui-muted"> {tr("(recommended)")}</span>}</li>)}</ul>}
   {canMove&&blocker&&left===0&&<p className="ui-hint" id={hintId}>{blocker}</p>}
   {canMove&&<button type="button" className={"ui-btn "+(m.ready?"ui-btn-primary":"ui-btn-ghost")} disabled={busy||!m.ready} title={blocker??undefined} aria-describedby={blocker&&left===0?hintId:undefined}
    onClick={()=>onMove(m.to,p.version)}>{m.to==="APPROVAL_PENDING"?tr("Send for approval"):tr("Move to")+" "+tr(humanize(m.to))}</button>}
  </div>;})}
  {!canMove&&p.moves.length>0&&<p className="ui-hint">{moveBlocker(p.moves[0]!,false,tr)}</p>}
 </div>;
}
