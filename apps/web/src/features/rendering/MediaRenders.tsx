"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {recipeSummary} from "../../lib/y6-rendering";

type Proposal={id:string;revisionId:string;status:string;version:number;recipe:{kind:string;preset?:string;rotation?:string;text?:string;trimStartMs?:number;trimEndMs?:number}};

/** Close-out Y6 / E42: render approved-for-editing proposals into new DAM revisions, which then need their own approval. */
export default function MediaRenders({session}:{session:WorkspaceSession}){
 const view=can(session,"creative:view"),edit=can(session,"media:edit");
 const [items,setItems]=useState<Proposal[]|null>(null),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null),[busy,setBusy]=useState<string|null>(null);
 const load=async()=>{try{setItems((await apiJson<{proposals:Proposal[]}>("media/edit-proposals")).proposals);}catch(e){setMsg({ok:false,text:(e as Error).message});setItems([]);}};
 useEffect(()=>{if(view)void load();},[view]);
 if(!view)return <section className="alpha-card"><h2>Render edits</h2><p role="alert">You need creative:view to see edit proposals.</p></section>;
 const render=async(p:Proposal)=>{setBusy(p.id);setMsg(null);
  try{const r=await apiJson<{version:number}>("media/edit-proposals/"+encodeURIComponent(p.id)+"/render",{method:"POST",body:{expectedVersion:p.version}});
   setMsg({ok:true,text:"Rendered as version "+r.version+". Send it for creative approval before use."});await load();}
  catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(null);}};
 const pending=(items??[]).filter(p=>p.status==="RENDER_PENDING_NO_ENGINE");
 return <section className="alpha-card" style={{marginTop:16}}>
  <h2>Render edits</h2>
  <p className="alpha-subtle">Applies a proposal's crop, rotation and caption to the source image and saves the result as a new version. Video trimming is ready but
   waits for video uploads in the asset library.</p>
  {msg&&<p role={msg.ok?"status":"alert"}>{msg.text}</p>}
  {items===null?<p>Loading…</p>:!pending.length?<p>No proposals waiting to be rendered.</p>:<ul>{pending.map(p=><li key={p.id}>{recipeSummary(p.recipe)}{" "}
   {edit&&<button type="button" disabled={busy===p.id} onClick={()=>void render(p)}>{busy===p.id?"Rendering…":"Render"}</button>}</li>)}</ul>}
 </section>;
}
