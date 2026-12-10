"use client";
import {useEffect,useRef,type KeyboardEvent} from "react";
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
  if(!items.length)return;
  const rtl=typeof document!=="undefined"&&document.documentElement.dir==="rtl";
  const nextKey=rtl?"ArrowLeft":"ArrowRight";
  const prevKey=rtl?"ArrowRight":"ArrowLeft";
  let nextIdx=-1;
  if(e.key===nextKey)nextIdx=(index+1)%items.length;
  else if(e.key===prevKey)nextIdx=(index-1+items.length)%items.length;
  else if(e.key==="Home")nextIdx=0;
  else if(e.key==="End")nextIdx=items.length-1;
  else return;
  const target=items[nextIdx];
  if(!target)return;
  e.preventDefault();
  select(target.id);
  btnRefs.current[nextIdx]?.focus();
 }

 return <div className="sanc-subtabs" role="tablist" aria-label={ariaLabel}>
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
    tabIndex={active||!hasActive&&idx===0?0:-1}
    data-tone={item.tone}
    className="sanc-subtab"
    onClick={()=>select(item.id)}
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
