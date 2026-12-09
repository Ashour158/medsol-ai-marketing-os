"use client";
import {useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";

type Document={organizationId:string;scopeRef:string;version:number;values:Record<string,unknown>};
const key="user.pinnedWorkspaceSections";

export default function WorkspacePin({tabId,pinnedSections,session,ar}:{
 tabId:string;pinnedSections:readonly string[];session:WorkspaceSession;ar:boolean;
}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const pinned=pinnedSections.includes(tabId);
 const limited=pinnedSections.length>=8&&!pinned;

 async function save(){
  setBusy(true);
  setError("");
  try{
   const doc=await apiJson<Document>("admin/settings?scope=USER");
   if(doc.organizationId!==session.organizationId||doc.scopeRef!==session.userId)throw Error("Settings scope changed");
   const prior=Array.isArray(doc.values[key])?doc.values[key].filter((id):id is string=>typeof id==="string"):[];
   const next=pinned?prior.filter(id=>id!==tabId):[...new Set([...prior,tabId])];
   await apiJson<Document>("admin/settings/update",{method:"POST",body:{scope:"USER",ref:"",patch:{[key]:next},expectedVersion:doc.version}});
   window.dispatchEvent(new Event("workspace-preferences-changed"));
  }catch{
   setError(ar?"تعذّر حفظ القسم المثبت. حاول مرة أخرى.":"The pin could not be saved. Try again.");
  }finally{
   setBusy(false);
  }
 }
 return <div className="ws-hub-pin">
  <button className="ui-btn" type="button" aria-pressed={pinned} aria-describedby={limited?"workspace-pin-limit":undefined}
   disabled={busy||limited} onClick={()=>void save()}>
   {pinned?(ar?"إلغاء تثبيت القسم":"Unpin section"):(ar?"تثبيت القسم":"Pin section")}
  </button>
  {limited&&<span className="ui-hint" id="workspace-pin-limit">{ar?"يمكنك تثبيت ثمانية أقسام.":"You can pin up to eight sections."}</span>}
  {error&&<span role="alert">{error}</span>}
 </div>;
}
