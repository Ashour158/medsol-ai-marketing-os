"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import type {WorkspaceHub} from "@medsol/contracts";
import {SubTabPills} from "../../components/sanctuary/SubTabPills";
import {workspaceSectionHref,type HubSection} from "../../lib/workspace-hubs";

export const HUB_PANEL_ID="workspace-hub-panel";

export default function HubSections({hub,sections,active,ar}:{
 hub:WorkspaceHub;sections:readonly HubSection[];active:string;ar:boolean;
}){
 const router=useRouter();
 const [compact,setCompact]=useState(false);
 const [open,setOpen]=useState(false);
 useEffect(()=>{
  const media=window.matchMedia("(max-width: 680px)");
  const update=()=>setCompact(media.matches);
  update();
  media.addEventListener("change",update);
  return()=>media.removeEventListener("change",update);
 },[]);
 if(!sections.length)return null;
 const label=ar?"أقسام "+hub.labelAr:hub.label+" sections";
 return <nav aria-label={label} className="ws-hub-sections ws-no-print">
  {compact&&<button className="ui-btn ws-hub-section-toggle" type="button" aria-controls="workspace-hub-sections"
   aria-expanded={open} onClick={()=>setOpen(value=>!value)}>{label}</button>}
  <div id="workspace-hub-sections" hidden={compact&&!open}>
   <SubTabPills items={sections.map(section=>({id:section.id,label:ar?section.labelAr:section.label}))}
    activeId={active} panelId={HUB_PANEL_ID} ariaLabel={label}
    onChange={id=>{if(id!==active)router.push(workspaceSectionHref(id),{scroll:false});}}/>
  </div>
 </nav>;
}
