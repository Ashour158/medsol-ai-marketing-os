"use client";
import {useMemo,useState} from "react";
import {connect,disconnect,layoutGraph,nodeTypeLabel,removeNode,type StudioGraph} from "../../lib/workflow-studio";

/**
 * Close-out Z2 (S09): visual canvas over the same graph JSON the form edits. Click a step to select it,
 * then "Connect to…" and click the target; click a connection to remove it. Loops and invalid links are refused
 * by the same rules the compiler applies.
 */
export default function WorkflowCanvas({graph,onChange,disabled}:{graph:StudioGraph;onChange:(g:StudioGraph)=>void;disabled:boolean}){
 const layout=useMemo(()=>layoutGraph(graph),[graph]);
 const [sel,setSel]=useState<string|null>(null),[linking,setLinking]=useState(false),[note,setNote]=useState<string|null>(null);
 const {pos,box}=layout;
 const click=(id:string)=>{
  if(disabled)return;
  if(linking&&sel&&sel!==id){const r=connect(graph,sel,id);setNote(r.error);if(!r.error)onChange(r.graph);setLinking(false);return;}
  setSel(sel===id?null:id);setLinking(false);setNote(null);
 };
 const color=(t:string)=>t==="TRIGGER"||t==="END"?"#64748b":t==="AGENT_TASK"?"#2563eb":t==="HUMAN_TASK"||t==="APPROVAL"?"#b45309":"#047857";
 return <div style={{marginTop:8}}>
  <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
   <strong>Canvas</strong>
   {sel&&<><span>Selected: {sel}</span>
    <button type="button" disabled={disabled} onClick={()=>{setLinking(true);setNote("Now click the step it leads to");}}>Connect to…</button>
    <button type="button" disabled={disabled} onClick={()=>{onChange(removeNode(graph,sel));setSel(null);}}>Remove step</button></>}
   {note&&<span role="status">{note}</span>}
  </div>
  <div style={{overflowX:"auto",border:"1px solid #cbd5e1",borderRadius:8,marginTop:6}}>
   <svg width={layout.width} height={layout.height} role="img" aria-label="Workflow diagram">
    <defs><marker id="z2-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
     <path d="M0,0 L10,5 L0,10 z" fill="#475569"/></marker></defs>
    {graph.edges.map(e=>{const a=pos[e.from],b=pos[e.to];if(!a||!b)return null;
     const x1=a.x+box.w,y1=a.y+box.h/2,x2=b.x,y2=b.y+box.h/2,mx=(x1+x2)/2;
     return <path key={e.from+">"+e.to} d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke="#475569" strokeWidth={2}
      markerEnd="url(#z2-arrow)" style={{cursor:disabled?"default":"pointer"}} onClick={()=>!disabled&&onChange(disconnect(graph,e.from,e.to))}>
      <title>{e.from+" → "+e.to+" (click to remove)"}</title></path>;})}
    {graph.nodes.map(n=>{const p=pos[n.id]!;return <g key={n.id} transform={`translate(${p.x},${p.y})`} onClick={()=>click(n.id)} style={{cursor:disabled?"default":"pointer"}}>
     <rect width={box.w} height={box.h} rx={10} fill="#fff" stroke={sel===n.id?"#0f172a":color(n.type)} strokeWidth={sel===n.id?3:2}/>
     <text x={10} y={22} fontSize={13} fontWeight={700} fill="#0f172a">{n.id.slice(0,18)}</text>
     <text x={10} y={40} fontSize={11} fill={color(n.type)}>{nodeTypeLabel(n.type)}</text></g>;})}
   </svg>
  </div>
 </div>;
}
