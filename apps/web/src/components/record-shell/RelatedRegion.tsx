"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {visibleRelatedGroups,type RelatedGroup} from "./index";
import styles from "./record-shell.module.css";

export function RelatedRegion({groups}:{groups:readonly RelatedGroup[]}){
 const tr=usePilotMessages();
 const shown=visibleRelatedGroups(groups);
 return <section className={styles.region!} aria-label={tr("Related")}>
  <div className={styles.regionHead!}><span className={styles.regionDot!} aria-hidden="true"/><h2 className={styles.regionTitle!}>{tr("Related")}</h2></div>
  {shown.length===0
   ?<div className={styles.emptyRegion!}><p className={styles.emptyTitle!}>{tr("Nothing linked yet")}</p><p className={styles.emptyHint!}>{tr("Related records appear here once they are linked.")}</p></div>
   :shown.map(group=><div className={styles.group!} key={group.heading}>
    <h3 className={styles.groupHead!}>{tr(group.heading)}</h3>
    {group.items.map(item=><div className={styles.item!} key={item.id}>
     <div className={styles.itemMain!}>
      <div className={styles.itemLabel!}>{item.label}</div>
      <div className={styles.itemKind!}>{tr(item.kind)}</div>
     </div>
     {item.status&&<span className={styles.itemEnd!}><span className={"ui-badge ui-badge-"+item.status.tone}>{item.status.label}</span></span>}
    </div>)}
   </div>)}
 </section>;
}
