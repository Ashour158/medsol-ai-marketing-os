"use client";
import {usePilotLanguage} from "../../lib/pilot-messages";
import {orderedWorkspaceHubs} from "../../lib/workspace-hubs";

export default function HubOrderField({value,disabled,onChange}:{
 value:unknown;disabled:boolean;onChange:(ids:string[])=>void;
}){
 const ar=usePilotLanguage()==="ar";
 const saved=Array.isArray(value)?value.filter((id):id is string=>typeof id==="string"):[];
 const order=orderedWorkspaceHubs(saved);
 function move(index:number,direction:-1|1){
  const next=order.map(hub=>hub.id);
  const target=index+direction;
  [next[index],next[target]]=[next[target]!,next[index]!];
  onChange(next);
 }

 return <fieldset className="ui-fieldset" disabled={disabled}>
  <legend>{ar?"ترتيب مساحات العمل للشركة":"Company workspace order"}</legend>
  {!saved.length&&<p className="ui-hint">{ar?"تستخدم مساحة العمل ترتيب كل دور.":"The workspace uses each role’s default order."}</p>}
  <ol className="ws-hub-order">
   {order.map((hub,index)=>{
    const name=ar?hub.labelAr:hub.label;
    return <li key={hub.id}>{name}
     <span className="ui-actions">
      <button type="button" className="ui-btn" disabled={index===0} aria-label={(ar?"انقل لأعلى ":"Move up ")+name} onClick={()=>move(index,-1)}>↑</button>
      <button type="button" className="ui-btn" disabled={index===order.length-1} aria-label={(ar?"انقل لأسفل ":"Move down ")+name} onClick={()=>move(index,1)}>↓</button>
     </span>
    </li>;
   })}
  </ol>
  <button type="button" className="ui-btn" disabled={!saved.length} onClick={()=>onChange([])}>
   {ar?"استخدم ترتيب الأدوار":"Use role defaults"}
  </button>
 </fieldset>;
}
