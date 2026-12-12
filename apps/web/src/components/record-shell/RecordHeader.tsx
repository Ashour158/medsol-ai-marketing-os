"use client";
import type {RecordIdentity} from "./index";
import styles from "./record-shell.module.css";

export function RecordHeader({identity,showStatus=true}:{identity:RecordIdentity;showStatus?:boolean|undefined}){
 const accent=`var(--tone-${identity.tone})`;
 return <header className={styles.header!} style={{borderInlineStartColor:accent}}>
  <p className={styles.kicker!} style={{color:accent}}>
   <span className={styles.kickerDot!} aria-hidden="true"/>{identity.typeLabel} · {identity.id}
  </p>
  <div className={styles.titleRow!}>
   <h1 className={styles.title!}>{identity.title}</h1>
   {showStatus&&identity.status&&<span className={"ui-badge ui-badge-"+identity.status.tone}>{identity.status.label}</span>}
  </div>
  {identity.description&&<p className={styles.description!}>{identity.description}</p>}
 </header>;
}
