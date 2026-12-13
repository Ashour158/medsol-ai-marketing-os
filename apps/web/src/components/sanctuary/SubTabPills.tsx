"use client";
import {tabFocusIndex} from "../../lib/section-tabs";
import {useEffect,useRef,useState,type KeyboardEvent} from "react";
import type {JourneyTone} from "../../lib/workspace-journey";

export interface SubTabOption{
 id:string;
 label:string;
 count?:number|undefined;
 tone?:JourneyTone|undefined;
 badge?:string|undefined;
}

export interface SubTabPillsProps{
 items:readonly SubTabOption[];
 activeId:string;
 onChange:(id:string)=>void;
 ariaLabel:string;
 panelId?:string|undefined;
 /** When defined (e.g. "" for `#quarterly-objectives`), syncs active pill with window.location.hash. */
 hashPrefix?:string|undefined;
}

export function SubTabPills({items,activeId,onChange,ariaLabel,hashPrefix,panelId}:SubTabPillsProps){
 const [focused,setFocused]=useState<string>();
 const hasActive=items.some(item=>item.id===activeId);
 const btnRefs=useRef<Array<HTMLButtonElement|null>>([]);

 useEffect(()=>{
  if(hashPrefix===undefined||typeof window==="undefined")return;
  const applyHash=()=>{
   const raw=window.location.hash.slice(1);
   if(!raw.startsWith(hashPrefix))return;
   const candidate=raw.slice(hashPrefix.length);
   if(items.some(i=>i.id===candidate)&&candidate!==activeId){
    onChange(candidate);
   }
  };
  applyHash();
  window.addEventListener("hashchange",applyHash);
  return()=>window.removeEventListener("hashchange",applyHash);
 },[hashPrefix,items,activeId,onChange]);

 function select(id:string){
  onChange(id);
  if(hashPrefix!==undefined&&typeof window!=="undefined"){
   window.history.replaceState(null,"","#"+hashPrefix+id);
  }
 }

 function onKeyDown(e:KeyboardEvent<HTMLButtonElement>,index:number){
  const nextIdx=tabFocusIndex(e.key,index,items.length,document.documentElement.dir==="rtl");
  if(nextIdx===null)return;
  const target=items[nextIdx];
  if(!target)return;
  e.preventDefault();
  if(panelId)setFocused(target.id);
  else select(target.id);
  btnRefs.current[nextIdx]?.focus();
 }

 return <div className="sanc-subtabs" role="tablist" aria-label={ariaLabel}
  onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(undefined);}}>
  {items.map((item,idx)=>{
   const active=item.id===activeId;
   return <button
    key={item.id}
    ref={el=>{btnRefs.current[idx]=el;}}
    id={panelId?panelId+"-tab-"+item.id:undefined}
    type="button"
    role="tab"
    aria-selected={active}
    aria-controls={active?panelId:undefined}
    tabIndex={(focused?focused===item.id:active||!hasActive&&idx===0)?0:-1}
    data-tone={item.tone}
    className="sanc-subtab"
    onClick={()=>{setFocused(undefined);select(item.id);}}
    onKeyDown={e=>onKeyDown(e,idx)}
   >
    {item.tone&&<span className={"sanc-journey-dot sanc-tone-"+item.tone} aria-hidden="true"/>}
    <span>{item.label}</span>
    {item.count!==undefined&&<span className="sanc-subtab-count">{item.count}</span>}
    {item.badge&&<span className="sanc-subtab-count">{item.badge}</span>}
   </button>;
  })}
 </div>;
}
