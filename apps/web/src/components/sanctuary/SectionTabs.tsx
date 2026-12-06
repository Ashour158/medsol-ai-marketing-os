"use client";
import {useEffect,useState,type ReactNode} from "react";
import {pilotMessage} from "@medsol/contracts";
import type {JourneyTone} from "../../lib/workspace-journey";
import {markVisited,resolveActiveSection,visibleSections,type SectionSpec} from "../../lib/section-tabs";
import {SubTabPills} from "./SubTabPills";

export interface WorkspaceSection extends SectionSpec{readonly render:()=>ReactNode}
export interface SectionTabsProps{
 sections:readonly WorkspaceSection[];
 ariaLabel:string;
 tone?:JourneyTone|undefined;
 defaultId?:string|undefined;
}

/** Splits a composite workspace into calm sub-views. Opened views stay mounted so drafts survive switching. */
export function SectionTabs({sections,ariaLabel,tone,defaultId}:SectionTabsProps){
 const shown=visibleSections(sections);
 const [requested,setRequested]=useState<string|undefined>(defaultId);
 const active=resolveActiveSection(sections,requested);
 const [visited,setVisited]=useState<string[]>(()=>markVisited([],active));
 const [ar,setAr]=useState(false);
 useEffect(()=>{setVisited(v=>markVisited(v,active));},[active]);
 // Deep link: /app/<tab>?section=<id> opens that sub-view (used by the approvals inbox).
 useEffect(()=>{const id=new URLSearchParams(window.location.search).get("section");if(id&&sections.some(s=>s.id===id))setRequested(id);},[]);
 useEffect(()=>{
  const read=()=>setAr(document.documentElement.lang==="ar");
  read();
  const obs=new MutationObserver(read);
  obs.observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  return()=>obs.disconnect();
 },[]);
 if(shown.length<=1)return <>{shown[0]?.render()}</>;
 const label=(text:string)=>pilotMessage(ar?"ar":"en",text);
 return <div className="sanc-section-tabs" data-tone={tone}>
  <SubTabPills items={shown.map(s=>({id:s.id,label:label(s.label),tone}))} activeId={active} onChange={setRequested} ariaLabel={label(ariaLabel)}/>
  {shown.filter(s=>visited.includes(s.id)||s.id===active).map(s=>
   <div key={s.id} role="tabpanel" aria-label={label(s.label)} hidden={s.id!==active} className="sanc-section-panel">{s.render()}</div>)}
 </div>;
}
