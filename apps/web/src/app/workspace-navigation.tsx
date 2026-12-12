"use client";
import {useState} from "react";
import {WORKSPACE_LINKS,filterWorkspaceLinks} from "../lib/workspace-navigation";
import {usePilotMessages} from "../lib/pilot-messages";
export default function WorkspaceNavigation({authenticated,focused,onNavigate,onShowAll}:{authenticated:boolean;focused:string;onNavigate:(id:string)=>void;onShowAll:()=>void}){
 const tr=usePilotMessages();
 const [query,setQuery]=useState("");
 const [category,setCategory]=useState("All");
 const match=filterWorkspaceLinks(query).filter(x=>category==="All"||x.category===category);
 return <nav aria-label={tr("Marketing workspaces")} className="alpha-sidebar">
  <h2>{tr("Workspace directory")}</h2>
  <p className="alpha-subtle">{authenticated?tr("Authorized session"):tr("Sign in to open protected tools")}</p>
  <button type="button" style={{width:"100%"}} onClick={onShowAll}>{tr("Show all workspaces")}</button>
  <label>{tr("Find workspace")}<input aria-label={tr("Find workspace")} type="search" value={query} maxLength={100} onChange={e=>setQuery(e.target.value)} placeholder={tr("Search modules")}/></label>
  <label>{tr("Group")}<select aria-label={tr("Workspace group")} value={category} onChange={e=>setCategory(e.target.value)}>{["All","Execute","Intelligence","Govern","Operate"].map(x=><option key={x}>{x}</option>)}</select></label>
  <div className="alpha-nav-links">
   {(["Operate","Execute","Intelligence","Govern"] as const).map(group=>{const links=match.filter(x=>x.category===group);return links.length>0&&<div key={group} style={{display:"contents"}}><div className="alpha-nav-group">{group}</div>{links.map(x=><a key={x.id} href={"#"+x.id} aria-current={focused===x.id?"location":undefined} onClick={e=>{e.preventDefault();onNavigate(x.id)}}>{x.label}</a>)}</div>})}
  </div>
  {match.length===0&&<p role="status" className="alpha-subtle">{tr("No matching workspace. Clear the filter to show every module.")}</p>}
  <p className="alpha-subtle">{tr("Navigation is not authorization. Server permissions remain authoritative.")}</p>
 </nav>
}
