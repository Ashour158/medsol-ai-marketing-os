"use client";

import {useState} from "react";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";

type MediaWorkspace = {
 revisions: {id:string;version:number;asset:{title:string};rightsExpiresAt:string}[];
 proposals: {id:string;revisionId:string;version:number;status:string;recipe:{kind:string;preset:string}}[];
};
const placements = ["SQUARE","PORTRAIT","STORY","LANDSCAPE","A4"] as const;
const aspectRatios = {SQUARE:"1/1",PORTRAIT:"4/5",STORY:"9/16",LANDSCAPE:"16/9",A4:"210/297"};

export default function MediaEditor({session}:{session:WorkspaceSession}) {
 const allowed=can(session,"creative:view");
 const edit=can(session,"media:edit");
 const workspace=useX2<MediaWorkspace>("media/edit-proposals",allowed);
 const [kind,setKind]=useState("PHOTO");
 const [preset,setPreset]=useState<(typeof placements)[number]>("SQUARE");
 if(!allowed) return <section><h2>Media editor</h2><p role="alert">You need creative:view.</p></section>;
 const data=workspace.data;
 const sources=data?.revisions.filter(revision=>Date.parse(revision.rightsExpiresAt)>Date.now())??[];

 function propose(form:FormData) {
  const revision=sources.find(item=>item.id===val(form,"revision"));
  if(!revision) return;
  const recipe=kind==="PHOTO"
   ? {
    kind,preset,rotation:num(form,"rotation"),text:val(form,"text"),backgroundRemoval:form.has("background"),
    crop:{x:num(form,"x"),y:num(form,"y"),width:num(form,"width"),height:num(form,"height")}
   }
   : {kind,preset,trimStartMs:num(form,"start"),trimEndMs:num(form,"end"),captions:val(form,"captions")};
  void workspace.post("media/edit-proposals",{revisionId:revision.id,expectedAssetVersion:revision.version,recipe});
 }

 return <section>
  <h2>Media edit proposals</h2>
  <p>Save an edit recipe for a current asset revision. Rendering requires a configured engine.</p>
  <Feedback {...workspace}/>
  {data&&<>
   {edit&&sources.length===0&&<p className="ui-empty">No current asset revisions with a future rights expiry.</p>}
   {edit&&sources.length>0&&<Form busy={workspace.busy} button="Save edit proposal" onSubmit={propose}>
    <Select name="revision" title="Current source asset"
     options={sources.map(revision=>({id:revision.id,name:revision.asset.title+" — version "+revision.version}))}/>
    <label>Media type
     <select value={kind} onChange={event=>setKind(event.target.value)}>
      <option>PHOTO</option><option>VIDEO</option>
     </select>
    </label>
    <label>Placement
     <select value={preset} onChange={event=>setPreset(event.target.value as typeof preset)}>
      {placements.map(item=><option key={item}>{item}</option>)}
     </select>
    </label>
    {kind==="PHOTO"?<>
     <Select name="rotation" title="Rotate degrees" options={["0","90","180","270"]} value="0"/>
     {["x","y","width","height"].map(name=><Field key={name} name={name} title={name+" (normalized 0–10000)"}
      type="number" value={name==="width"||name==="height"?10000:0} min={0} max={10000}/>)}
     <Field name="text" title="Overlay text" required={false}/>
     <label><input name="background" type="checkbox"/> Background removal (requires engine)</label>
    </>:<>
     <Field name="start" title="Trim start ms" type="number" min={0} value={0}/>
     <Field name="end" title="Trim end ms" type="number" min={1} value={10000}/>
     <Area name="captions" title="Captions" required={false}/>
    </>}
   </Form>}
   <h3>Placement outline</h3>
   <div style={{maxWidth:250,border:"1px solid currentColor",aspectRatio:aspectRatios[preset]}}>Recipe outline</div>
   {data.proposals.length===0?<p className="ui-empty">No media edit proposals.</p>:<ul>
    {data.proposals.map(proposal=>{
     const source=data.revisions.find(revision=>revision.id===proposal.revisionId);
     const pending=proposal.status==="RENDER_PENDING_NO_ENGINE";
     return <li key={proposal.id}>
      {source?.asset.title??"Historical source"} · {label(proposal.recipe.kind)} / {label(proposal.recipe.preset)}
      {" · "}{pending?"Awaiting render engine":label(proposal.status)}
      {edit&&pending&&<button type="button" disabled={workspace.busy}
       onClick={()=>void workspace.post("media/edit-proposals/"+proposal.id+"/cancel",{expectedVersion:proposal.version})}>
       Cancel edit proposal
      </button>}
     </li>;
    })}
   </ul>}
  </>}
 </section>;
}
