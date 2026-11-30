"use client";
import {useState} from "react";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ObservanceCalendarStudio from "../../app/observance-calendar-studio";
import EditorialCalendarStudio from "../../app/editorial-calendar-studio";

/** One marketing calendar: your approved posting schedule (with conflict moves) and the market moments to plan around. */
export default function CalendarWorkspace({session}:{session:WorkspaceSession}){
 const [view,setView]=useState<"schedule"|"moments">("schedule");
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <section className="ui-page">
  <header className="ui-page-head"><div><h2>Marketing calendar</h2><p className="ui-lead">See what is scheduled, fix clashes, and plan around holidays and awareness days.</p></div></header>
  <div className="ui-chips" role="tablist" aria-label="Calendar view">
   <button type="button" role="tab" aria-selected={view==="schedule"} className={"ui-chip"+(view==="schedule"?" ui-chip-on":"")} onClick={()=>setView("schedule")}>Posting schedule</button>
   <button type="button" role="tab" aria-selected={view==="moments"} className={"ui-chip"+(view==="moments"?" ui-chip-on":"")} onClick={()=>setView("moments")}>Holidays & moments</button>
  </div>
  {view==="schedule"?<EditorialCalendarStudio organizationId={session.organizationId} enabled={true}/>:<ObservanceCalendarStudio identity={identity}/>}
 </section>;
}
