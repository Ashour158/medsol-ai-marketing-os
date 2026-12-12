// Blueprint: E28/WF14
"use client";
import {useConfirmDialog} from "../features/shared/ConfirmDialog";
import StructuredJson from "../features/shared/StructuredJson";
import {useState} from "react";
import {usePilotMessages} from "../lib/pilot-messages";

type Identity={userId:string;organizationId:string;email:string;role:string}|null;
type ToolRow={id:string;kind:string;serverKey:string;name:string;
 trustTier:string;status:string;version:number;manifestDigest:string;
 signatureTrusted:boolean;createdBy?:string;approvedBy:string|null;
 manifest:{toolKeys:string[];declaredScopes:string[];endpointOrigin:string|null};
 remoteExecutionAuthorized:false;actualToolCalls:0};
const sample=JSON.stringify({
 kind:"MCP",serverKey:"offline_research",name:"Offline Research Catalog",
 endpointOrigin:null,toolKeys:["search_citations"],declaredScopes:["read_internal"],
 trustTier:"T0",dataClass:"INTERNAL",supportsWrites:false,
 maxResponseBytes:20000,timeoutMs:3000
},null,2);
const field={width:"100%",boxSizing:"border-box" as const,
 padding:10,border:"1px solid var(--line-2)",borderRadius:8,marginTop:6};
const button={padding:"9px 13px",background:"var(--brand)",color:"white",
 border:0,borderRadius:8,cursor:"pointer"};
export default function GovernedToolRegistryStudio({identity}:{identity:Identity}){
 const tr=usePilotMessages();
 const {confirm}=useConfirmDialog();
 const [rows,setRows]=useState<ToolRow[]>([]);
 const [manifest,setManifest]=useState(sample);
 const [signature,setSignature]=useState("");
 const [signerKeyId,setSignerKeyId]=useState("");
 const [reason,setReason]=useState("");
 const [inspection,setInspection]=useState<unknown>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const admin=identity&&["ADMIN","SUPER_ADMIN"].includes(identity.role.toUpperCase());
 async function call(path:string,body?:unknown){
  const response=await fetch("/api/marketing/tools/"+path,{
   method:body===undefined?"GET":"POST",
   headers:body===undefined?{}:{"content-type":"application/json"},
   ...(body===undefined?{}:{body:JSON.stringify(body)}),cache:"no-store"
  });
  const result=await response.json();
  if(!response.ok)throw new Error(result.message??tr("Tool registry request denied"));
  return result;
 }
 async function perform(action:()=>Promise<void>){
  setBusy(true);setError("");
  try{await action();}catch(e){setError(e instanceof Error?e.message:tr("Request failed"));}
  finally{setBusy(false);}
 }
 async function refresh(){setRows(await call("registrations") as ToolRow[]);}
 if(!admin)return null;
 return <section style={{background:"white",padding:24,borderRadius:14,marginTop:24}}>
  <h2 style={{marginTop:0}}>{tr("MCP & A2A Governance Studio")}</h2>
  <p style={{color:"var(--muted)",fontSize:13}}>
   {tr("Signed tool metadata, independent human approval and permanent revocation.")}<strong>  {tr("No tool or peer can be called from this studio.")}</strong>
   {tr("Real network execution is locked, even for approved registrations.")}</p>
  <button style={button} disabled={busy} onClick={()=>perform(refresh)}>
   {tr("Refresh tenant tool registry")}</button>
  <details style={{marginTop:14}}>
   <summary>{tr("Register a signed manifest (quarantined only)")}</summary>
    <StructuredJson label={tr("Tool manifest package")} value={manifest} onChange={(value)=>{setManifest(value);setSignature("");}} disabled={busy} file/>
   <label style={{display:"block",marginTop:12}}>{tr("Trusted signer key ID")}<input style={field} value={signerKeyId}
     onChange={e=>setSignerKeyId(e.target.value)}
     placeholder={tr("Server-configured signer key ID")}/>
   </label>
   <label style={{display:"block",marginTop:12}}>{tr("Ed25519 detached signature (base64url)")}<textarea style={{...field,minHeight:68}} value={signature}
     onChange={e=>setSignature(e.target.value)}/>
   </label>
   <button style={{...button,marginTop:12}} disabled={busy||!signature||!signerKeyId}
    onClick={()=>perform(async()=>{
     await call("registrations",{manifest:JSON.parse(manifest),signature,signerKeyId});
     await refresh();
    })}>{tr("Quarantine signed manifest")}</button>
  </details>
  {rows.length===0?<p style={{fontSize:13,color:"var(--muted)"}}>
   {tr("No registrations loaded. A trusted Ed25519 signer must be configured by the platform operator before independent approval can succeed.")}</p>:rows.map(row=>
   <div key={row.id} style={{border:"1px solid var(--line-2)",padding:16,
    borderRadius:10,marginTop:12}}>
    <strong>{row.name}</strong> · {row.kind} · {row.trustTier}
    <p style={{fontSize:13}}>{tr("Status:")} <strong>{row.status}</strong> {tr("· Trusted signature:")} {row.signatureTrusted?tr("verified"):tr("unverified")} {tr("· Version")} {row.version}</p>
    <p style={{fontSize:12,overflowWrap:"anywhere"}}>
     {tr("Manifest:")}{row.manifestDigest}</p>
    <p style={{fontSize:12}}>{tr("Declared tools:")} {row.manifest.toolKeys.join(", ")} {tr("· scopes:")}{row.manifest.declaredScopes.join(", ")}</p>
    <p style={{fontSize:12}}>{tr("Actual calls:")} {row.actualToolCalls} {tr("· remote execution: disabled")}</p>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
     {row.status==="QUARANTINED"&&
      <button style={button} disabled={busy||!row.signatureTrusted}
       onClick={()=>perform(async()=>{
        await call("registrations/"+encodeURIComponent(row.id)+"/approve",
         {expectedVersion:row.version});
        await refresh();
       })}>{tr("Independent approval")}</button>}
     {row.status!=="REVOKED"&&
      <button style={{...button,background:"var(--danger)"}} disabled={busy||reason.trim().length<12}
       onClick={()=>perform(async()=>{
        if(!await confirm(tr("Permanently revoke this tool manifest?")))return;
        await call("registrations/"+encodeURIComponent(row.id)+"/revoke",
         {expectedVersion:row.version,reason});
        await refresh();setReason("");
       })}>{tr("Permanently revoke")}</button>}
     <button style={button} disabled={busy} onClick={()=>perform(async()=>{
      setInspection(await call("registrations/"+encodeURIComponent(row.id)+"/inspect",{
       toolKey:row.manifest.toolKeys[0],requestedScope:row.manifest.declaredScopes[0]
      }));
     })}>{tr("Inspect no-egress policy")}</button>
    </div>
   </div>
  )}
  <label style={{display:"block",marginTop:12}}>{tr("Revocation rationale (12+ characters)")}<input style={field} value={reason} onChange={e=>setReason(e.target.value)}/>
  </label>
  {inspection!==null&&<details open style={{marginTop:12}}>
   <summary>{tr("Tool policy inspection — zero calls")}</summary>
   <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>
    {JSON.stringify(inspection,null,2)}</pre>
  </details>}
  {error&&<p role="alert" style={{color:"var(--danger)"}}>{error}</p>}
 </section>;
}
