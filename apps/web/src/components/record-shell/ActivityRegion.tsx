"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {relativeTime} from "../../lib/ui-format";
import {regionIsEmpty,sortedActivity,type ActivityEvent} from "./index";
import styles from "./record-shell.module.css";

export function ActivityRegion({events,now}:{events:readonly ActivityEvent[];now?:Date|undefined}){
 const tr=usePilotMessages();
 const language=usePilotLanguage();
 const rows=sortedActivity(events);
 return <section className={styles.region!} aria-label={tr("Activity")}>
  <div className={styles.regionHead!}><span className={styles.regionDot!} aria-hidden="true"/><h2 className={styles.regionTitle!}>{tr("Activity")}</h2></div>
  {regionIsEmpty(rows)
   ?<div className={styles.emptyRegion!}><p className={styles.emptyTitle!}>{tr("Nothing has happened yet")}</p><p className={styles.emptyHint!}>{tr("Changes, decisions and notes appear here as they are recorded.")}</p></div>
   :<ul className={styles.timeline!}>
    {rows.map(e=><li className={styles.event!} key={e.id}>
     <div className={styles.eventMain!}>
      <div className={styles.eventTitle!}>{e.title}</div>
      <div className={styles.eventMeta!}>{e.actor} · {tr(e.kind)}</div>
     </div>
     <span className={styles.eventTime!}>{relativeTime(e.at,now??new Date(),language)}</span>
    </li>)}
   </ul>}
 </section>;
}
