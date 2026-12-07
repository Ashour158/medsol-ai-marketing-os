"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {previewLabel} from "../../lib/structured-form";

export default function RecordSummary({value,depth=0}:{value:unknown;depth?:number}){
 const tr=usePilotMessages();
 if(value===null||value===undefined)return <span>{tr("Unavailable")}</span>;
 if(typeof value==="boolean")return <span>{value?tr("Yes"):tr("No")}</span>;
 if(typeof value!=="object")return <span>{String(value)}</span>;
 if(depth>=5)return <span>{tr("More details available in the exported record")}</span>;
 if(Array.isArray(value))return value.length?<ul className="sanc-kv-ul">{value.slice(0,100).map((item,index)=>
  <li key={index}><RecordSummary value={item} depth={depth+1}/></li>)}</ul>:<span>{tr("None")}</span>;
 const entries=Object.entries(value);
 return entries.length?<dl className="sanc-kv-list">{entries.slice(0,100).map(([key,entry])=><div key={key}>
  <dt>{previewLabel(key)}</dt><dd><RecordSummary value={entry} depth={depth+1}/></dd>
 </div>)}</dl>:<span>{tr("None")}</span>;
}
