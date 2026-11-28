"use client";
import {useMemo,useState} from "react";
import {ROLE_TEMPLATES,WORKSPACE_TABS,validateTabLayout,type TabLayout} from "@medsol/contracts";
import {completeLayout,moveTab,renameTab,setRolePins,setTabEnabled,GROUP_ORDER,type ResolvedSession} from "../../lib/workspace-shell";

/** K1 Tabs & navigation: admins enable/disable, reorder, rename and pin tabs per role. Locked tabs stay on. */
export default function TabManagement({session,layout,version,onSaved}:{session:ResolvedSession;layout:TabLayout;version:number;onSaved:()=>void}){
 const [draft,setDraft]=useState<TabLayout>(()=>completeLayout(layout));
 const [roleKey,setRoleKey]=useState(ROLE_TEMPLATES[2]!.key);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const canManage=session.permissions.includes("tabs:manage");
 const validation=useMemo(()=>validateTabLayout(draft),[draft]);
 const dirty=JSON.stringify(completeLayout(layout))!==JSON.stringify(draft);
 const pins=draft.rolePins?.[roleKey]??[];
 async function save(){
  setBusy(true);setError("");setMessage("");
  try{
   const r=await fetch("/api/marketing/workspace/layout",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},
    body:JSON.stringify({layout:draft,expectedVersion:version})});
   const v=await r.json().catch(()=>({}));
   if(!r.ok)throw Error(Array.isArray(v.message)?v.message.join("; "):v.message??"Save failed");
   setMessage("Saved. Everyone in your organization sees the new navigation on their next page load.");onSaved();
  }catch(e){setError(e instanceof Error?e.message:"Save failed");}finally{setBusy(false);}
 }
 const cell={padding:"6px 8px",borderBottom:"1px solid var(--line)",fontSize:".82rem"} as const;
 return <section className="alpha-card" aria-label="Tabs and navigation management">
  <h2>Tabs & navigation</h2>
  <p className="alpha-subtle">Choose which workspaces your organization uses, their order and names, and which tabs each role sees first. People only see tabs their role permits; turning a tab off here never grants access. Home, Inbox, Users & roles, Settings and this page are locked on.</p>
  {!canManage&&<p role="alert">You can view the navigation layout but need the <code>tabs:manage</code> permission to change it.</p>}
  <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse"}}>
   <thead><tr><th style={cell} align="left">Workspace</th><th style={cell}>Shown</th><th style={cell} align="left">Display name</th><th style={cell}>Order</th><th style={cell}>Pinned for role</th></tr></thead>
   <tbody>{GROUP_ORDER.map(group=>{
    const rows=draft.entries.filter(e=>WORKSPACE_TABS.find(t=>t.id===e.tabId)?.group===group);
    return rows.length?[<tr key={group}><td colSpan={5} className="alpha-nav-group" style={{paddingTop:12}}>{group}</td></tr>,
     ...rows.map(e=>{const def=WORKSPACE_TABS.find(t=>t.id===e.tabId)!;return <tr key={e.tabId}>
      <td style={cell}>{def.label}{def.maturity!=="LIVE"&&<span className="alpha-pill" style={{marginLeft:6}}>{def.maturity.toLowerCase()}</span>}<br/><span className="alpha-subtle">needs {def.requiredPermission}</span></td>
      <td style={cell} align="center"><input type="checkbox" aria-label={"Show "+def.label} checked={e.enabled} disabled={!canManage||def.locked} onChange={x=>setDraft(d=>setTabEnabled(d,e.tabId,x.target.checked))}/>{def.locked&&<span className="alpha-subtle"> locked</span>}</td>
      <td style={cell}><input aria-label={"Display name for "+def.label} value={e.label??""} placeholder={def.label} maxLength={40} disabled={!canManage} onChange={x=>setDraft(d=>renameTab(d,e.tabId,x.target.value))} style={{width:"100%",padding:6,border:"1px solid var(--line)",borderRadius:6}}/></td>
      <td style={cell} align="center"><button type="button" aria-label={"Move "+def.label+" up"} disabled={!canManage} onClick={()=>setDraft(d=>moveTab(d,e.tabId,-1))}>↑</button> <button type="button" aria-label={"Move "+def.label+" down"} disabled={!canManage} onClick={()=>setDraft(d=>moveTab(d,e.tabId,1))}>↓</button></td>
      <td style={cell} align="center"><input type="checkbox" aria-label={"Pin "+def.label+" for "+roleKey} checked={pins.includes(e.tabId)} disabled={!canManage||(!pins.includes(e.tabId)&&pins.length>=8)}
       onChange={x=>setDraft(d=>setRolePins(d,roleKey,x.target.checked?[...pins,e.tabId]:pins.filter(p=>p!==e.tabId)))}/></td>
     </tr>;})]:null;})}</tbody>
  </table></div>
  <label style={{display:"block",marginTop:12,fontSize:".85rem"}}>Role for pinned tabs <select value={roleKey} onChange={e=>setRoleKey(e.target.value)} style={{padding:6,marginLeft:6}}>
   {ROLE_TEMPLATES.map(r=><option key={r.key} value={r.key}>{r.name}</option>)}</select></label>
  {!validation.ok&&<p role="alert">{validation.errors.join("; ")}</p>}
  <div style={{display:"flex",gap:8,marginTop:12,flexWrap:"wrap"}}>
   <button type="button" disabled={!canManage||busy||!dirty||!validation.ok} onClick={()=>void save()} style={{padding:"10px 14px",background:"#124d83",color:"#fff",border:0,borderRadius:8,fontWeight:700}}>{busy?"Saving…":"Save navigation"}</button>
   <button type="button" disabled={!dirty||busy} onClick={()=>setDraft(completeLayout(layout))}>Discard changes</button>
  </div>
  <div aria-live="polite">{message&&<p>{message}</p>}{error&&<p role="alert" style={{color:"#b91c1c"}}>{error}</p>}</div>
 </section>;
}
