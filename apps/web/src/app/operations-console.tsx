// Blueprint: E26/E50/WF90/S13
"use client";
import {useCallback,useState} from "react";
import PerformanceConsole from "./performance-console";

type Identity={userId:string;organizationId:string;email:string;role:string};
type Snapshot={
 asOf:string;health:string;totals:Record<string,number>;incidentCoverage?:{shown:number;total:number;truncated:boolean};
 workerFleet?:{health:string;active:number;stale:number;stopped:number;lastHeartbeatAt:string|null;thresholdSeconds:number}|null;
 incidents:Array<{id:string;sourceId?:string;severity:string;kind:string;message:string;runId:string|null;
  response?:{acknowledgedAt:string|null;acknowledgedBy:string|null;lastNotifiedLevel:number}|null}>;
 brainRuns:Array<{id:string;status:string;currentAgentId:string|null;updatedAt:string}>;
 modelBudget:{enabled:boolean;estimatedSpentMicros?:string;verifiedBilledMicros?:string;awaitingInvoiceCount?:number};
 brand:{approved:boolean;version:number|null};
 learning:{topics:Array<{topic:string;sector:string;recentSignals90Days:number;distinctSourceHosts:number;status:string}>};
 controls:{externalPublishingEnabled:boolean;autonomousSkillPromotionEnabled:boolean;modelProviderEnabled:boolean};
};
type BrandRevision={id:string;version:number;status:string;proposedBy:string;sourceReference:string};
type Signal={id:string;topic:string;sourceTitle:string;sourceUrl:string;status:string};
type Proposal={id:string;agentId:string;skillKey:string;status:string};
type Agent={id:string;name:string;capabilities:string[]};

export default function OperationsConsole({identity,onRunSelected}:{identity:Identity|null;onRunSelected:(id:string)=>void}){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [incidentKind,setIncidentKind]=useState("BRAIN_NEEDS_INTERVENTION");
 const [incidentRows,setIncidentRows]=useState<Snapshot["incidents"]>([]);
 const [incidentCursor,setIncidentCursor]=useState<string|null>(null);
 const [incidentTotal,setIncidentTotal]=useState<number|null>(null);
 const [ackReason,setAckReason]=useState("");
 const [brand,setBrand]=useState<{version:number;rules:unknown;sourceReference:string}|null>(null);
 const [revisions,setRevisions]=useState<BrandRevision[]>([]);
 const [signals,setSignals]=useState<Signal[]>([]);
 const [proposals,setProposals]=useState<Proposal[]>([]);
 const [agents,setAgents]=useState<Agent[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [researchQuery,setResearchQuery]=useState("");
 const [researchSector,setResearchSector]=useState("genomics");
 const [reviewSignalId,setReviewSignalId]=useState("");
 const [skillAgent,setSkillAgent]=useState("");
 const [skillKey,setSkillKey]=useState("");
 const [skillReason,setSkillReason]=useState("");
 const [selectedProposal,setSelectedProposal]=useState("");
 const [decisionReason,setDecisionReason]=useState("");
 const [brandSource,setBrandSource]=useState("");
 const [brandVoice,setBrandVoice]=useState("");
 const [brandColor,setBrandColor]=useState("#125A83");
 const [prohibited,setProhibited]=useState("");
 const [disclaimers,setDisclaimers]=useState("");
 const [selectedRevision,setSelectedRevision]=useState("");
 const [brandDecisionReason,setBrandDecisionReason]=useState("");
 const manageable=!!identity&&["SUPER_ADMIN","ADMIN","MARKETING_DIRECTOR","CMO"].includes(identity.role.toUpperCase());
 const button={padding:"9px 13px",border:0,borderRadius:7,background:"var(--brand)",color:"#fff",fontWeight:700 as const,cursor:"pointer"};
 const field={padding:10,border:"1px solid var(--line-2)",borderRadius:7,width:"100%",boxSizing:"border-box" as const,marginTop:6,background:"var(--surface)"};
 const surface={border:"1px solid var(--line-2)",borderRadius:12,padding:16,background:"var(--surface-2)"};
 const call=async(path:string,data?:unknown)=>{
  const response=await fetch("/api/marketing/"+path,{method:data===undefined?"GET":"POST",
   headers:data===undefined?{}:{"content-type":"application/json"},
   ...(data===undefined?{}:{body:JSON.stringify(data)}),cache:"no-store"});
  const result=await response.json();
  if(!response.ok)throw new Error(typeof result.message==="string"?result.message:"Operation failed ("+response.status+")");
  return result;
 };
 const load=useCallback(async()=>{
  const [snap,active,list,evidence,skills,roster]=await Promise.all([
   call("command-center"),call("brand/active"),call("brand/revisions"),
   call("learning/signals"),call("learning/proposals"),call("agents")]);
  setSnapshot(snap as Snapshot);
  setIncidentRows([]);setIncidentCursor(null);setIncidentTotal(null);
  setBrand(active as typeof brand);
  setRevisions(list as BrandRevision[]);setSignals(evidence as Signal[]);
  setProposals(skills as Proposal[]);setAgents(roster as Agent[]);
 },[]);
 async function act(action:()=>Promise<void>){
  setBusy(true);setError("");setNotice("");
  try{await action();}catch(e){setError(e instanceof Error?e.message:"Unexpected error");}
  finally{setBusy(false);}
 }
 async function loadIncidentPage(kind:string,cursor?:string|null){
  const params=new URLSearchParams({limit:"25"});
  if(cursor)params.set("cursor",cursor);
  const response=await fetch("/api/marketing/command-center/incidents/"+kind+"?"+params.toString(),{cache:"no-store"});
  const result=await response.json();
  if(!response.ok)throw new Error(typeof result.message==="string"?result.message:"Unable to load incident inventory");
  setIncidentKind(kind);
  setIncidentRows(previous=>cursor?[...previous,...result.incidents]:result.incidents);
  setIncidentTotal(result.total);setIncidentCursor(result.nextCursor);
 }
 const availableSkills=agents.find(x=>x.id===skillAgent)?.capabilities??[];
 const claims=(value:string)=>value.split("\n").map(x=>x.trim()).filter(Boolean);
 if(!identity)return <section style={{...surface,marginTop:18}}><h2>Operations & Intelligence Console</h2><p>Sign in and load your authenticated workspace to inspect governed operations.</p></section>;
 return <section id="operations-console" style={{background:"var(--surface)",borderRadius:14,padding:24,marginTop:20}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
   <div><h2 style={{margin:"0 0 5px"}}>Operations & Intelligence Console</h2>
    <p style={{color:"var(--muted)",margin:0,fontSize:13}}>Live tenant-scoped controls · approval and publishing remain separate authorities</p></div>
   <button style={button} disabled={busy||!manageable} onClick={()=>act(load)}>Refresh operational snapshot</button>
  </div>
  {!manageable&&<p style={{color:"var(--warn)"}}>Manager-level audit permission required for this console.</p>}
  {snapshot&&<div style={{marginTop:18}}>
   <div style={{...surface,borderLeft:"4px solid "+(snapshot.health==="ACTION_REQUIRED"?"#b91c1c":snapshot.health==="ATTENTION"?"#b45309":"#15803d")}}>
    <strong>Operational status: {snapshot.health.replaceAll("_"," ")}</strong>
    <div style={{fontSize:12,color:"var(--muted)",marginTop:4}}>Observed {new Date(snapshot.asOf).toLocaleString()} · monitoring is not an uptime SLA</div>
   </div>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(155px,1fr))",gap:10,marginTop:12}}>
    {Object.entries(snapshot.totals).filter(([k])=>["brainRuns","pendingApprovals","pendingSkillDecisions","failedAgentExecutions","interventionBrainRuns","staleBrainRuns"].includes(k))
     .map(([k,v])=><div key={k} style={surface}><strong style={{fontSize:24,color:"var(--brand)"}}>{v}</strong><div style={{fontSize:12,color:"var(--muted)"}}>{k.replace(/([A-Z])/g," $1")}</div></div>)}
   </div>
   <div style={{...surface,marginTop:12}}>
     <h3 style={{marginTop:0}}>Brain worker liveness</h3>
     {snapshot.workerFleet?<div style={{fontSize:13}}>
      <strong>{snapshot.workerFleet.health.replaceAll("_"," ")}</strong>
      <span style={{marginLeft:10}}>Healthy: {snapshot.workerFleet.active} · Stale: {snapshot.workerFleet.stale} · Stopped in 24h: {snapshot.workerFleet.stopped}</span>
      <div style={{color:"var(--muted)",marginTop:5}}>Last heartbeat: {snapshot.workerFleet.lastHeartbeatAt?new Date(snapshot.workerFleet.lastHeartbeatAt).toLocaleString():"None"} · stale after {snapshot.workerFleet.thresholdSeconds}s. No active heartbeat is not healthy.</div>
     </div>:<p style={{fontSize:13,color:"var(--warn)"}}>Worker liveness data unavailable.</p>}
    </div>
    <h3>Incidents requiring investigation ({snapshot.incidentCoverage?.total??snapshot.incidents.length} total)</h3>
   {snapshot.incidentCoverage?.truncated&&<p style={{fontSize:13,color:"var(--warn)"}}>Showing {snapshot.incidentCoverage.shown} sampled incidents. Use the full inventory below to investigate all records.</p>}
   {snapshot.incidents.length===0?<p style={{color:"var(--muted)"}}>No incidents detected by the current checks.</p>:
    <div style={{display:"grid",gap:8}}>{snapshot.incidents.map(issue=><div key={issue.id} style={{...surface,background:issue.severity==="CRITICAL"?"#fff8f8":"#fffcf4"}}>
      <strong>{issue.severity} · {issue.kind.replaceAll("_"," ")}</strong>
      <div style={{fontSize:13,margin:"6px 0"}}>{issue.message}</div>
      {issue.runId&&<button disabled={busy} onClick={()=>onRunSelected(issue.runId!)}>Inspect Brain run {issue.runId.slice(0,10)}</button>}
     </div>)}</div>}
   <div style={{...surface,marginTop:12}}>
    <h3 style={{marginTop:0}}>Complete incident inventory</h3>
    <label>Incident type <select style={{...field,width:"auto",marginLeft:8}} value={incidentKind}
     onChange={e=>{setIncidentKind(e.target.value);setIncidentRows([]);setIncidentCursor(null);setIncidentTotal(null);}}>
     <option value="BRAIN_NEEDS_INTERVENTION">Runs requiring intervention</option>
     <option value="BRAIN_STALE">Stale running Brain jobs</option>
     <option value="OUTBOX_DEAD_LETTER">Outbox dead letters</option>
    </select></label>
    <button style={{...button,marginLeft:8}} disabled={busy}
     onClick={()=>act(()=>loadIncidentPage(incidentKind))}>Load inventory</button>
    {incidentTotal!==null&&<p style={{fontSize:13}}>Loaded {incidentRows.length} of {incidentTotal} incident records. Acknowledgement does not resolve or replay an incident. An acknowledged dead-lettered hand-off can be replayed by an operator after the cause is fixed.</p>}
    <label style={{display:"block",marginTop:12,fontSize:13}}>Investigation acknowledgement rationale (12–500 characters)
     <textarea style={{...field,minHeight:65}} value={ackReason} maxLength={500} onChange={e=>setAckReason(e.target.value)}
      placeholder="Describe the investigation owner and evidence checked"/></label>
    {incidentRows.map(issue=><div key={issue.id} style={{borderTop:"1px solid var(--line-2)",padding:"10px 0",fontSize:13}}>
     <strong>{issue.severity} · {issue.kind}</strong> — {issue.message}
     {issue.runId&&<button style={{marginLeft:8}} onClick={()=>onRunSelected(issue.runId!)}>Investigate run</button>}
      {issue.response?.acknowledgedAt?
       <span style={{marginLeft:10,color:"var(--ok)"}}>Acknowledged {new Date(issue.response.acknowledgedAt).toLocaleString()}</span>:
       <button style={{...button,marginLeft:8}} disabled={busy||!manageable||ackReason.trim().length<12||!issue.sourceId}
        onClick={()=>act(async()=>{
         await call("command-center/incidents/"+issue.kind+"/"+encodeURIComponent(issue.sourceId!)+"/acknowledge",{reason:ackReason.trim()});
         setAckReason("");
         await loadIncidentPage(incidentKind);
        })}>Acknowledge for investigation</button>}
      {issue.kind==="OUTBOX_DEAD_LETTER"&&issue.response?.acknowledgedAt&&issue.sourceId&&
       <button style={{...button,marginLeft:8}} disabled={busy||!manageable||ackReason.trim().length<12}
        title="Re-queue this hand-off once the cause is fixed. Consumers ignore duplicates, so a step never runs twice."
        onClick={()=>act(async()=>{
         await call("command-center/incidents/OUTBOX_DEAD_LETTER/"+encodeURIComponent(issue.sourceId!)+"/replay",{reason:ackReason.trim()});
         setAckReason("");
         await loadIncidentPage(incidentKind);
        })}>Replay after fix</button>}
    </div>)}
    {incidentCursor&&<button style={button} disabled={busy}
     onClick={()=>act(()=>loadIncidentPage(incidentKind,incidentCursor))}>Load next 25</button>}
   </div>
   <h3>Recent Brain runs</h3>
   {snapshot.brainRuns.length===0?<p style={{color:"var(--muted)"}}>No recorded Brain runs.</p>:<div style={{overflowX:"auto"}}>
    <table style={{width:"100%",borderCollapse:"collapse",fontSize:13,textAlign:"left"}}><thead><tr><th>Run</th><th>State</th><th>Current agent</th><th>Inspect</th></tr></thead>
    <tbody>{snapshot.brainRuns.map(r=><tr key={r.id} style={{borderTop:"1px solid var(--line-2)"}}>
     <td style={{padding:9}}>{r.id.slice(0,12)}</td><td>{r.status}</td><td>{r.currentAgentId??"—"}</td>
     <td><button disabled={busy} onClick={()=>onRunSelected(r.id)}>Open</button></td>
    </tr>)}</tbody></table></div>}
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(235px,1fr))",gap:12,marginTop:16}}>
    <div style={surface}><h3 style={{marginTop:0}}>Model finance</h3>{snapshot.modelBudget.enabled?<>
     <div>Budget estimate: {snapshot.modelBudget.estimatedSpentMicros??"0"} micro-units</div>
     <div>Invoice verified: {snapshot.modelBudget.verifiedBilledMicros??"0"} micro-units</div>
     <div>Unreconciled calls: {snapshot.modelBudget.awaitingInvoiceCount??0}</div>
     </>:<p>No tenant model budget provisioned.</p>}
     <small>Estimates and provider invoices are different financial records.</small></div>
    <div style={surface}><h3 style={{marginTop:0}}>Governance</h3>
     <div>Brand: {snapshot.brand.approved?"Approved v"+snapshot.brand.version:"No approved master"}</div>
     <div>Model: {snapshot.controls.modelProviderEnabled?"Configured":"Disabled"}</div>
     <div>External publishing: {snapshot.controls.externalPublishingEnabled?"Enabled":"Disabled"}</div>
     <div>Self-promoting skills: {snapshot.controls.autonomousSkillPromotionEnabled?"Enabled":"Disabled"}</div></div>
   </div>
   <h3>Reviewed trend signals (not independently verified)</h3>
   {snapshot.learning.topics.length===0?<p style={{color:"var(--muted)"}}>No reviewed learning signals.</p>:
    <ul>{snapshot.learning.topics.map((t,i)=><li key={t.topic+i}><strong>{t.topic}</strong> · {t.sector} · {t.recentSignals90Days} signals in 90 days, {t.distinctSourceHosts} source hosts</li>)}</ul>}
  </div>}
  {manageable&&<div style={{marginTop:20,display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(275px,1fr))",gap:14}}>
   <div style={surface}>
    <h3 style={{marginTop:0}}>Scientific research intake</h3>
    <label>Topic<input style={field} value={researchQuery} onChange={e=>setResearchQuery(e.target.value)} placeholder="long-read sequencing"/></label>
    <label style={{display:"block",marginTop:10}}>Sector<select style={field} value={researchSector} onChange={e=>setResearchSector(e.target.value)}>
     {["genomics","sequencing","molecular diagnostics","proteomics","cell therapy","precision medicine","biotechnology","digital pathology","pathology","clinical research","biobanking"].map(s=><option key={s} value={s}>{s}</option>)}
    </select></label>
    <button style={{...button,marginTop:12}} disabled={busy||!researchQuery.trim()} onClick={()=>act(async()=>{const result=await call("learning/discover",{query:researchQuery.trim(),sector:researchSector,maxResults:5});setNotice("Imported "+result.count+" quarantined literature records.");await load();})}>Discover public literature</button>
    <label style={{display:"block",marginTop:14}}>Review quarantined source<select style={field} value={reviewSignalId} onChange={e=>setReviewSignalId(e.target.value)}>
     <option value="">Choose source</option>{signals.filter(s=>s.status==="QUARANTINED").map(s=><option key={s.id} value={s.id}>{s.sourceTitle.slice(0,55)}</option>)}
    </select></label>
    <button style={{...button,marginTop:10}} disabled={busy||!reviewSignalId} onClick={()=>act(async()=>{await call("learning/verify",{signalId:reviewSignalId});setReviewSignalId("");setNotice("Human-reviewed metadata. Scientific verification NOT established.");await load();})}>Mark metadata reviewed</button>
   </div>
   <div style={surface}>
    <h3 style={{marginTop:0}}>Governed skills</h3>
    <label>Reviewed source<select style={field} value={reviewSignalId} onChange={e=>setReviewSignalId(e.target.value)}>
     <option value="">Choose reviewed evidence</option>{signals.filter(s=>s.status==="REVIEWED").map(s=><option key={s.id} value={s.id}>{s.sourceTitle.slice(0,55)}</option>)}
    </select></label>
    <label style={{display:"block",marginTop:10}}>Agent<select style={field} value={skillAgent} onChange={e=>{setSkillAgent(e.target.value);setSkillKey("");}}>
     <option value="">Choose agent</option>{agents.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
    </select></label>
    <label style={{display:"block",marginTop:10}}>Existing capability<select style={field} value={skillKey} onChange={e=>setSkillKey(e.target.value)}>
     <option value="">Choose capability</option>{availableSkills.map(s=><option key={s}>{s}</option>)}
    </select></label>
    <label style={{display:"block",marginTop:10}}>Proposal rationale<textarea style={field} value={skillReason} onChange={e=>setSkillReason(e.target.value)} rows={2}/></label>
    <button style={{...button,marginTop:10}} disabled={busy||!reviewSignalId||!skillAgent||!skillKey||!skillReason.trim()}
     onClick={()=>act(async()=>{await call("learning/proposals",{signalId:reviewSignalId,agentId:skillAgent,skillKey,rationale:skillReason.trim()});setNotice("Skill proposed; activation remains prohibited.");await load();})}>Propose governed skill</button>
    <label style={{display:"block",marginTop:16}}>Skill decision<select style={field} value={selectedProposal} onChange={e=>setSelectedProposal(e.target.value)}>
     <option value="">Choose proposal</option>{proposals.filter(p=>["PROPOSED","EVALUATED"].includes(p.status)).map(p=><option value={p.id} key={p.id}>{p.agentId} · {p.skillKey} ({p.status})</option>)}
    </select></label>
    <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}>
     <button style={button} disabled={busy||!selectedProposal||proposals.find(p=>p.id===selectedProposal)?.status!=="PROPOSED"}
      onClick={()=>act(async()=>{await call("learning/skills/evaluate",{proposalId:selectedProposal});setNotice("Safety regression recorded; human release still required.");await load();})}>Evaluate</button>
    </div>
    <label style={{display:"block",marginTop:10}}>Release decision rationale<input style={field} value={decisionReason} onChange={e=>setDecisionReason(e.target.value)}/></label>
    <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}>
     {(["APPROVE","REJECT"] as const).map(d=><button key={d} style={{...button,background:d==="REJECT"?"#a12b2b":"#124d83"}}
      disabled={busy||!selectedProposal||decisionReason.trim().length<12||proposals.find(p=>p.id===selectedProposal)?.status!=="EVALUATED"}
      onClick={()=>act(async()=>{await call("learning/skills/decide",{proposalId:selectedProposal,decision:d,reason:decisionReason.trim()});setNotice("Skill decision recorded; deployment requires code review.");await load();})}>{d==="APPROVE"?"Approve for code release":"Reject"}</button>)}
    </div>
   </div>
   <div style={surface}>
    <h3 style={{marginTop:0}}>Authoritative Brand Master</h3>
    <p style={{fontSize:12,color:"var(--muted)"}}>Active master: {brand?"Version "+brand.version+" · "+brand.sourceReference:"None approved"}. Independent reviewer required.</p>
    <label>Source reference<input style={field} value={brandSource} onChange={e=>setBrandSource(e.target.value)} placeholder="internal:official-medsol-brand-guide"/></label>
    <label style={{display:"block",marginTop:10}}>Brand voice<textarea style={field} rows={2} value={brandVoice} onChange={e=>setBrandVoice(e.target.value)}/></label>
    <label style={{display:"block",marginTop:10}}>Primary color<input style={field} value={brandColor} onChange={e=>setBrandColor(e.target.value)} placeholder="#125A83"/></label>
    <label style={{display:"block",marginTop:10}}>Prohibited claims (one per line)<textarea style={field} rows={2} value={prohibited} onChange={e=>setProhibited(e.target.value)}/></label>
    <label style={{display:"block",marginTop:10}}>Required disclaimers (one per line)<textarea style={field} rows={2} value={disclaimers} onChange={e=>setDisclaimers(e.target.value)}/></label>
    <button style={{...button,marginTop:10}} disabled={busy||!brandSource.trim()||!brandVoice.trim()}
     onClick={()=>act(async()=>{await call("brand/propose",{sourceReference:brandSource.trim(),rules:{
      voice:brandVoice.trim(),primaryColor:brandColor,prohibitedClaims:claims(prohibited),requiredDisclaimers:claims(disclaimers)}});setNotice("Brand draft submitted for independent review.");await load();})}>Submit Brand Master revision</button>
    <label style={{display:"block",marginTop:16}}>Pending brand revision<select style={field} value={selectedRevision} onChange={e=>setSelectedRevision(e.target.value)}>
     <option value="">Choose draft</option>{revisions.filter(x=>x.status==="DRAFT").map(x=><option value={x.id} key={x.id}>v{x.version} · proposed by {x.proposedBy}</option>)}
    </select></label>
    <label style={{display:"block",marginTop:10}}>Independent reviewer rationale<input style={field} value={brandDecisionReason} onChange={e=>setBrandDecisionReason(e.target.value)}/></label>
    <div style={{display:"flex",gap:8,marginTop:10}}>
     {(["APPROVE","REJECT"] as const).map(decision=><button key={decision} style={{...button,background:decision==="REJECT"?"#a12b2b":"#124d83"}}
      disabled={busy||!selectedRevision||brandDecisionReason.trim().length<12}
      onClick={()=>act(async()=>{await call("brand/decide",{revisionId:selectedRevision,decision,reason:brandDecisionReason.trim()});setSelectedRevision("");setNotice("Brand review recorded; publishing remains disabled.");await load();})}>{decision==="APPROVE"?"Approve revision":"Reject"}</button>)}
    </div>
   </div>
  </div>}
  <PerformanceConsole enabled={manageable}/>
  {error&&<p role="alert" style={{color:"var(--danger)",background:"var(--danger-50)",padding:12,borderRadius:8}}>{error}</p>}
  {notice&&<p role="status" style={{color:"#115e43",padding:12}}>{notice}</p>}
 </section>;
}
