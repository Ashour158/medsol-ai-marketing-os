"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {splitActions,type RecordAction} from "./index";
import styles from "./record-shell.module.css";

export function ActionsRegion({actions,onAction}:{actions:readonly RecordAction[];onAction?:((id:string)=>void)|undefined}){
 const tr=usePilotMessages();
 const {enabled,disabled}=splitActions(actions);
 return <section className={styles.region!} aria-label={tr("Actions")}>
  <div className={styles.regionHead!}><span className={styles.regionDot!} aria-hidden="true"/><h2 className={styles.regionTitle!}>{tr("Actions")}</h2></div>
  {enabled.length===0&&disabled.length===0
   ?<div className={styles.emptyRegion!}><p className={styles.emptyTitle!}>{tr("Nothing for you to do here")}</p><p className={styles.emptyHint!}>{tr("No action is open to your role on this record.")}</p></div>
   :<>
    <div className={styles.actions!}>
     {enabled.map(a=><button key={a.id} type="button" disabled={false}
       className={"ui-btn "+(a.intent==="primary"?"ui-btn-primary":a.intent==="danger"?styles.dangerFill!:"ui-btn-ghost")}
       onClick={()=>onAction?.(a.id)}><span>{tr(a.label)}</span>{a.needsApproval&&<span className="ui-badge ui-badge-approval" style={{marginInlineStart:8}}>{tr("Needs approval")}</span>}</button>)}
     {disabled.map(a=><button key={a.id} type="button" disabled className={"ui-btn "+(a.intent==="danger"?styles.dangerOutline!:"ui-btn-ghost")}>{tr(a.label)}</button>)}
    </div>
    {disabled.length>0&&<ul className={styles.reasonList!}>
     {disabled.map(a=><li key={a.id}>{tr(a.label)}: {tr(a.reason??"")}</li>)}
    </ul>}
   </>}
 </section>;
}
