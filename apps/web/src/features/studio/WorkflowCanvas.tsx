"use client";
import {useMemo,useRef,useState} from "react";
import {GRID,connect,disconnect,moveNode,nodeTypeLabel,positionsFor,removeNode,type Layout,type StudioGraph} from "../../lib/workflow-studio";

/**
 * Close-out Z2 (S09): visual canvas over the same graph JSON the form edits. Click a step to select it,
 * then "Connect to…" and click the target; click a connection to remove it. Loops and invalid links are refused
 * by the same rules the compiler applies.
 * Close-out round 2 (S09): drag a step to place it (or select it and use the arrow keys); positions are saved with the
 * draft as presentation only and never change the graph. "Auto-arrange" returns to the automatic layout.
 */
export default function WorkflowCanvas({graph,onChange,disabled,layout,onLayoutChange}:{graph:StudioGraph;onChange:(g:StudioGraph)=>void;disabled:boolean;
 layout?:Layout|null;onLayoutChange?:(l:Layout|null)=>void}){
 const [drag,setDrag]=useState<{id:string;dx:number;dy:number;x:number;y:number;moved:boolean}|null>(null);
 const live=useMemo(()=>drag?moveNode(layout,drag.id,drag.x,drag.y):layout,[layout,drag]);
 const view=useMemo(()=>positionsFor(graph,live),[graph,live]);
 const [sel,setSel]=useState<string|null>(null),[linking,setLinking]=useState(false),[note,setNote]=useState<string|null>(null);
 const svg=useRef<SVGSVGElement|null>(null);
 const {pos,box}=view;
 const canMove=!disabled&&!!onLayoutChange;
 const point=(e:{clientX:number;clientY:number})=>{const r=svg.current?.getBoundingClientRect();return{x:e.clientX-(r?.left??0),y:e.clientY-(r?.top??0)};};
 const click=(id:string)=>{
  if(disabled)return;
  if(linking&&sel&&sel!==id){const r=connect(graph,sel,id);setNote(r.error);if(!r.error)onChange(r.graph);setLinking(false);return;}
  setSel(sel===id?null:id);setLinking(false);setNote(null);
 };
 const nudge=(id:string,key:string)=>{
  const d:Record<string,[number,number]>={ArrowLeft:[-GRID,0],ArrowRight:[GRID,0],ArrowUp:[0,-GRID],ArrowDown:[0,GRID]};
  const p=pos[id],m=d[key];if(!p||!m||!canMove)return false;
  onLayoutChange!(moveNode(layout,id,p.x+m[0],p.y+m[1]));return true;
 };
 const color=(t:string)=>t==="TRIGGER"||t==="END"?"#64748b":t==="AGENT_TASK"?"#2563eb":t==="HUMAN_TASK"||t==="APPROVAL"?"#b45309":"#047857";
 return <div style={{marginTop:8}}>
  <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
   <strong>Canvas</strong>
   {sel&&<><span>Selected: {sel}</span>
    <button type="button" disabled={disabled} onClick={()=>{setLinking(true);setNote("Now click the step it leads to");}}>Connect to…</button>
    <button type="button" disabled={disabled} onClick={()=>{onChange(removeNode(graph,sel));setSel(null);}}>Remove step</button></>}
   {canMove&&layout&&<button type="button" onClick={()=>onLayoutChange!(null)}>Auto-arrange</button>}
   {canMove&&<span className="alpha-subtle">Drag steps to place them, or select one and use the arrow keys.</span>}
   {note&&<span role="status">{note}</span>}
  </div>
  <div style={{overflowX:"auto",border:"1px solid var(--line-2)",borderRadius:8,marginTop:6}}>
   <svg ref={svg} width={view.width} height={view.height} role="img" aria-label="Workflow diagram" style={{touchAction:canMove?"none":"auto"}}
    onPointerMove={e=>{if(!drag)return;const p=point(e);setDrag({...drag,x:p.x-drag.dx,y:p.y-drag.dy,moved:drag.moved||Math.abs(p.x-drag.dx-drag.x)>2||Math.abs(p.y-drag.dy-drag.y)>2});}}
    onPointerUp={()=>{if(!drag)return;const d=drag;setDrag(null);if(d.moved)onLayoutChange?.(moveNode(layout,d.id,d.x,d.y));else click(d.id);}}
    onPointerLeave={()=>{if(drag){const d=drag;setDrag(null);if(d.moved)onLayoutChange?.(moveNode(layout,d.id,d.x,d.y));}}}>
    <defs><marker id="z2-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
     <path d="M0,0 L10,5 L0,10 z" fill="#475569"/></marker></defs>
    {graph.edges.map(e=>{const a=pos[e.from],b=pos[e.to];if(!a||!b)return null;
     const x1=a.x+box.w,y1=a.y+box.h/2,x2=b.x,y2=b.y+box.h/2,mx=(x1+x2)/2;
     return <path key={e.from+">"+e.to} d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke="#475569" strokeWidth={2}
      markerEnd="url(#z2-arrow)" style={{cursor:disabled?"default":"pointer"}} onClick={()=>!disabled&&onChange(disconnect(graph,e.from,e.to))}>
      <title>{e.from+" → "+e.to+" (click to remove)"}</title></path>;})}
    {graph.nodes.map(n=>{const p=pos[n.id]!;return <g key={n.id} transform={`translate(${p.x},${p.y})`} tabIndex={disabled?-1:0} role="button"
      aria-label={n.id+", "+nodeTypeLabel(n.type)+(sel===n.id?", selected":"")}
      onPointerDown={e=>{if(!canMove){return;}const q=point(e);(e.target as Element).setPointerCapture?.(e.pointerId);setDrag({id:n.id,dx:q.x-p.x,dy:q.y-p.y,x:p.x,y:p.y,moved:false});}}
      onClick={()=>{if(!canMove)click(n.id);}}
      onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();click(n.id);}else if(sel===n.id&&nudge(n.id,e.key))e.preventDefault();}}
      style={{cursor:disabled?"default":canMove?(drag?.id===n.id?"grabbing":"grab"):"pointer"}}>
     <rect width={box.w} height={box.h} rx={10} fill="#fff" stroke={sel===n.id?"#0f172a":color(n.type)} strokeWidth={sel===n.id?3:2}/>
     <text x={10} y={22} fontSize={13} fontWeight={700} fill="#0f172a">{n.id.slice(0,18)}</text>
     <text x={10} y={40} fontSize={11} fill={color(n.type)}>{nodeTypeLabel(n.type)}{n.target?" → "+n.target:""}</text></g>;})}
   </svg>
  </div>
 </div>;
}
