import {previewLabel} from "../../lib/structured-form";

export default function RecordSummary({value,depth=0}:{value:unknown;depth?:number}){
 if(value===null||value===undefined)return <span>Unavailable</span>;
 if(typeof value==="boolean")return <span>{value?"Yes":"No"}</span>;
 if(typeof value!=="object")return <span>{String(value)}</span>;
 if(depth>=5)return <span>More details available in the exported record</span>;
 if(Array.isArray(value))return value.length?<ul>{value.slice(0,100).map((item,index)=>
  <li key={index}><RecordSummary value={item} depth={depth+1}/></li>)}</ul>:<span>None</span>;
 const entries=Object.entries(value);
 return entries.length?<dl>{entries.slice(0,100).map(([key,entry])=><div key={key}>
  <dt>{previewLabel(key)}</dt><dd><RecordSummary value={entry} depth={depth+1}/></dd>
 </div>)}</dl>:<span>None</span>;
}
