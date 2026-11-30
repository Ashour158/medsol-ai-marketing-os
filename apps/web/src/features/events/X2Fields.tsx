"use client";
import {val} from "../../lib/x2-events-field";
import {Area,Feedback as WorkspaceFeedback,Select,Submit} from "../shared/WorkspaceFields";
export {Area,Field,Select,Submit as Form} from "../shared/WorkspaceFields";

export function Feedback({reload,...props}:{loading:boolean;error:string;notice:string;reload:()=>Promise<void>}){
 return <WorkspaceFeedback {...props} retry={reload}/>;
}

export function Review({path,row,post,busy}:{
 path:string;row:{id:string;version:number;status:string};post:(path:string,body:unknown)=>void;busy:boolean;
}){
 if(row.status==="DRAFT")return <button className="ui-btn" type="button" disabled={busy}
  onClick={()=>post(path+"/submit",{expectedVersion:row.version})}>Submit for review</button>;
 if(row.status==="IN_REVIEW")return <Submit busy={busy} button="Record independent decision" onSubmit={form=>post(path+"/decide",{
  expectedVersion:row.version,decision:val(form,"decision"),rationale:val(form,"rationale"),
 })}>
  <Select name="decision" label="Decision" options={["APPROVED","REJECTED"]}/>
  <Area name="rationale" label="Review rationale"/>
 </Submit>;
 return null;
}
