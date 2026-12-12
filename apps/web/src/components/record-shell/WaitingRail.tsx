"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {relativeTime} from "../../lib/ui-format";
import type {WaitingItem} from "./index";
import styles from "./record-shell.module.css";

/** Rendered only when something is waiting; the shell decides that, not this card. */
export function WaitingRail({waiting,now}:{waiting:readonly WaitingItem[];now?:Date|undefined}){
 const tr=usePilotMessages();
 const language=usePilotLanguage();
 return <aside className={styles.waiting!} aria-label={tr("Waiting on")}>
  <div className={styles.regionHead!}><span className={styles.regionDot!} aria-hidden="true" style={{background:"var(--ochre)"}}/><h2 className={styles.regionTitle!}>{tr("Waiting on")}</h2></div>
  {waiting.map(item=><div className={styles.waitingItem!} key={item.id}>
   <div className={styles.waitingTop!}>
    <span className={styles.waitingLabel!}>{item.label}</span>
    {item.due&&<span className={(styles.waitingDue!)+" "+(item.overdue?styles.overdue!:"")}>{relativeTime(item.due,now??new Date(),language)}</span>}
   </div>
   <p className={styles.waitingDetail!}>{item.detail}</p>
  </div>)}
 </aside>;
}
