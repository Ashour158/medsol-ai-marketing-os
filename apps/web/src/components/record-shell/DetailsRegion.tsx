"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {regionIsEmpty,type DetailRow} from "./index";
import styles from "./record-shell.module.css";

export function DetailsRegion({rows}:{rows:readonly DetailRow[]}){
 const tr=usePilotMessages();
 return <section className={styles.region!} aria-label={tr("Details")}>
  <div className={styles.regionHead!}><span className={styles.regionDot!} aria-hidden="true"/><h2 className={styles.regionTitle!}>{tr("Details")}</h2></div>
  {regionIsEmpty(rows)
   ?<div className={styles.emptyRegion!}><p className={styles.emptyTitle!}>{tr("No details recorded yet")}</p></div>
   :<dl className={styles.rows!}>
    {rows.map(row=><div className={styles.row!} key={row.label}>
     <dt className={styles.rowLabel!}>{tr(row.label)}</dt>
     <dd className={styles.rowValue!}>{row.value}</dd>
     {row.hint&&<dd className={styles.rowHint!}>{tr(row.hint)}</dd>}
    </div>)}
   </dl>}
 </section>;
}
