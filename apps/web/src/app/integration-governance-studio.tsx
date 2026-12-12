"use client";
import {useWorkspaceOptions} from "../lib/workspace-options";
import {useEffect,useState} from "react";
import {usePilotMessages} from "../lib/pilot-messages";
type Identity={userId:string;organizationId:string;role:string};
type Provider={key:string;label:string;connectionLive:false};
type Connection={id:string;brandId:string;providerKey:string;destinationLabel:string;
 destinationRef:string;status:string;version:number;providerVerified:false;
 credentialsConnected:false;externalEffectsAuthorized:false};
type Proof={id:string;creativeAssetRevisionId:string;sha256Digest:string;
 detectedMime:string;objectVersion:string;sizeBytes:number;status:string};
const field={width:"100%",boxSizing:"border-box" as const,padding:"9px 11px",
 border:"1px solid var(--line-2)",borderRadius:8,background:"white",color:"var(--ink)"};
const button={background:"var(--brand)",color:"white",border:0,borderRadius:8,
 padding:"10px 14px",fontWeight:650 as const,cursor:"pointer"};
const adminRoles=new Set(["ADMIN","SUPER_ADMIN"]);
/** Registration UI only; intentionally contains no token, OAuth or publish input. */
export default function IntegrationGovernanceStudio({identity}:{identity:Identity|null}){
 const tr=usePilotMessages();
 const [providers,setProviders]=useState<Provider[]>([]);
 const [connections,setConnections]=useState<Connection[]>([]);
 const [proofs,setProofs]=useState<Proof[]>([]);
 const authorized=!!identity&&adminRoles.has(identity.role.toUpperCase());
 const brands=useWorkspaceOptions("tenancy/brands",authorized);
 const [brandId,setBrandId]=useState("");
 const [providerKey,setProviderKey]=useState("");
 const [destinationLabel,setDestinationLabel]=useState("");
 const [reason,setReason]=useState("");
 const [selectedId,setSelectedId]=useState("");
 const [connectionHealth,setConnectionHealth]=useState<{tokenReceived:boolean;tokenStatus:string;
  connectionStatus:string;accountOwnershipVerified:false;providerCapabilityVerified:false;
  externalEffectsAuthorized:false}|null>(null);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 async function call(path:string,body?:unknown):Promise<any>{
  const res=await fetch("/api/marketing/"+path,{method:body===undefined?"GET":"POST",
   cache:"no-store",headers:body===undefined?{}:{"content-type":"application/json"},
   ...(body===undefined?{}:{body:JSON.stringify(body)})});
  const result:unknown=await res.json();
  if(!res.ok)throw new Error(typeof result==="object"&&result!==null&&"message" in result?
   String(result.message):tr("Request failed (")+res.status+")");
  return result;
 }
 async function load(){
  const [c,p,m]=await Promise.all([
   call("integrations"),call("integrations/catalog"),call("media/evidence")
  ]);
  setConnections(c as Connection[]);setProviders(p as Provider[]);setProofs(m as Proof[]);
 }
 useEffect(()=>{
  setConnections([]);setProofs([]);setProviders([]);setSelectedId("");setConnectionHealth(null);setNotice("");
  if(!authorized)return;
  void load().catch(e=>setError(e instanceof Error?e.message:tr("Cannot load integration metadata")));
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[identity?.organizationId,identity?.userId,identity?.role]);
 const run=async(fn:()=>Promise<void>)=>{
  setBusy(true);setNotice("");setError("");
  try{await fn();}catch(e){setError(e instanceof Error?e.message:tr("Operation failed"));}
  finally{setBusy(false);}
 };
 const chosen=connections.find(x=>x.id===selectedId);
 return <details style={{marginTop:20,padding:22,borderRadius:14,
  background:"var(--surface)",border:"1px solid var(--line-2)"}} aria-label={tr("Provider integration governance")}>
  <summary style={{fontSize:21,fontWeight:750,color:"var(--brand)",cursor:"pointer"}}>
   {tr("R2B · Integration Hub & Verified Media Evidence")}</summary>
  <p style={{color:"var(--muted)",fontSize:13}}>
   {tr("Register intended social destinations by tenant and brand, inspect server-verified media evidence, or permanently revoke access metadata. No live OAuth tokens, active provider scopes, outbound publishing or email delivery are available.")}</p>
  {!authorized?<p>{tr("Verified tenant-admin OIDC access is required to view integration registrations.")}</p>:<>
   {error&&<p role="alert" style={{color:"var(--danger)"}}>{error}</p>}
   {notice&&<p role="status" style={{color:"var(--ok)"}}>{notice}</p>}
   <button style={button} disabled={busy} onClick={()=>void run(load)}>{tr("Refresh integration evidence")}</button>
   <fieldset style={{marginTop:15,padding:16,border:"1px solid var(--line-2)",borderRadius:10}}>
    <legend style={{fontWeight:700}}>{tr("Register intended brand destination")}</legend>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:12}}>
     <label>{tr("Brand")}<select value={brandId} onChange={event=>setBrandId(event.target.value)}>
      <option value="">{brands.data?tr("Choose a brand"):tr("Loading brands…")}</option>
      {brands.data?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
     </select></label>
     {brands.error&&<p role="alert">{brands.error}</p>}
     <label>{tr("Declared social provider")}<select style={field} value={providerKey} onChange={e=>setProviderKey(e.target.value)}>
       <option value="">{tr("Select provider")}</option>
       {providers.map(p=><option key={p.key} value={p.key}>{p.label}  {tr("(not connected)")}</option>)}
      </select></label>
     <label>{tr("Destination label (not an account connection)")}<input style={field} value={destinationLabel} onChange={e=>setDestinationLabel(e.target.value)}
       maxLength={90} placeholder={tr("Campaign page placeholder")}/></label>
    </div>
    <button style={{...button,marginTop:12}} disabled={busy||!brandId.trim()||!providerKey||
      destinationLabel.trim().length<3}
     onClick={()=>void run(async()=>{
      const created=await call("integrations",{brandId,providerKey,destinationLabel}) as Connection;
      await load();setSelectedId(created.id);setDestinationLabel("");
      setNotice(tr("Destination metadata registered. Provider credentials and permissions remain UNVERIFIED."));
     })}>{tr("Register destination metadata")}</button>
   </fieldset>
   <fieldset style={{marginTop:16,padding:16,border:"1px solid var(--line-2)",borderRadius:10}}>
    <legend style={{fontWeight:700}}>{tr("Govern connection lifecycle")}</legend>
    <label>{tr("Registered destination")}<select style={field} value={selectedId} onChange={e=>{setSelectedId(e.target.value);setConnectionHealth(null);}}>
      <option value="">{tr("Select destination")}</option>
      {connections.map(x=><option key={x.id} value={x.id}>
       {x.destinationLabel} · {x.providerKey} · {x.status}
      </option>)}
     </select>
    </label>
    {chosen&&<>
     <p style={{fontSize:13,overflowWrap:"anywhere"}}>
      {tr("Use this immutable reference in a future creative approval:")}{" "}<code>{chosen.destinationRef}</code>
     </p>
     <button style={{...button,marginTop:8}} disabled={busy} onClick={()=>void run(async()=>{
      setConnectionHealth(await call("integrations/"+encodeURIComponent(chosen.id)+"/health"));
     })}>{tr("Inspect OAuth readiness (read-only)")}</button>
     {connectionHealth&&<p role="status" style={{fontSize:13}}>
      {tr("Encrypted token:")}{" "}<strong>{connectionHealth.tokenStatus}</strong> {tr("· Provider account ownership verified:")}{" "}<strong>{tr("No")}</strong> {tr("· Provider publishing capabilities verified:")}{" "}<strong>{tr("No")}</strong> {tr("· External delivery:")}{" "}<strong>{tr("Disabled")}</strong>
     </p>}
     <p style={{fontSize:13}}>{tr("Status:")} <strong>{chosen.status}</strong> {tr("· Credential verification:")}{" "}<strong>{tr("NOT CONNECTED")}</strong> {tr("· External delivery authorized:")}{" "}<strong>{tr("NO")}</strong>
     </p>
     <label>{tr("Human governance reason")}<textarea style={{...field,minHeight:55}} value={reason} maxLength={500}
       onChange={e=>setReason(e.target.value)}/></label>
     <div style={{marginTop:10,display:"flex",gap:10,flexWrap:"wrap"}}>
      {(["SUSPEND","REVOKE"] as const).map(action=>
       <button key={action} style={{...button,background:action==="REVOKE"?"#a11b30":"#92400e"}}
        disabled={busy||reason.trim().length<12||chosen.status==="REVOKED"||
         (action==="SUSPEND"&&chosen.status!=="PENDING_VERIFICATION")}
        onClick={()=>void run(async()=>{
         await call("integrations/"+encodeURIComponent(chosen.id)+"/"+action.toLowerCase(),{
          expectedVersion:chosen.version,reason:reason.trim()});
         await load();setReason("");
         setNotice(action==="REVOKE"?tr("Connection registration revoked permanently."):tr("Registration suspended."));
        })}>{action==="REVOKE"?tr("Revoke permanently"):tr("Suspend registration")}</button>
      )}
     </div>
    </>}
   </fieldset>
   <fieldset style={{marginTop:16,padding:16,border:"1px solid var(--line-2)",borderRadius:10}}>
    <legend style={{fontWeight:700}}>{tr("Verified media readback evidence")}</legend>
    <p style={{fontSize:12,color:"var(--muted)"}}>
     {tr("Only a trusted backend object reader can create a verified media record after reading actual immutable object-version bytes and checking SHA-256. The UI cannot assert a hash or submit arbitrary URLs as verification.")}</p>
    {proofs.length===0?<p>{tr("No verified byte-readback records.")}</p>:<ul>
     {proofs.map(p=><li key={p.id} style={{marginBottom:8}}>
      {tr("Revision")} {p.creativeAssetRevisionId} · {p.status} · {p.detectedMime} ·
      {p.sizeBytes}  {tr("bytes · object version")} {p.objectVersion}
      <code style={{display:"block",overflowWrap:"anywhere"}}>{p.sha256Digest}</code>
      {p.status!=="REVOKED"&&<button style={{...button,background:"var(--danger)",marginTop:6}}
       disabled={busy||reason.trim().length<12}
       onClick={()=>void run(async()=>{
        await call("media/evidence/"+encodeURIComponent(p.creativeAssetRevisionId)+"/revoke",{
         reason:reason.trim()});
        await load();setReason("");
        setNotice(tr("Media evidence revoked; proof cannot be silently restored."));
       })}>{tr("Revoke media evidence")}</button>}
     </li>)}
    </ul>}
   </fieldset>
  </>}
 </details>;
}
