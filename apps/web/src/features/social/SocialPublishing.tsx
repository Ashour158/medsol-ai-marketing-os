"use client";
import {loopError} from "../../lib/desk";
import {usePilotMessages} from "../../lib/pilot-messages";
import WorkflowApprovalRecovery from "../approvals/WorkflowApprovalRecovery";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import {useWorkspaceOptions} from "../../lib/workspace-options";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {humanize} from "../../lib/ui-format";
import {JOURNEY_STEPS,formatWithZone,journeyStep,localTimeZone,preflightSummary} from "../../lib/publish-journey";
import {LoadingList,Select,Submit} from "../shared/WorkspaceFields";
import RecordSummary from "../shared/RecordSummary";
import {useEffect,useState} from "react";
import SocialDiscussionTriageLab from "../../app/social-discussion-triage-lab";
import EditorialCalendarStudio from "../../app/editorial-calendar-studio";
import {socialSimulationCsv,saveOfflineCsv,type SocialTrialExport}
 from "../../lib/offline-evidence-csv";

type Identity={userId:string;organizationId:string;email:string;role:string};
const SIMULATED_SCENARIOS=["SUCCESS","POLICY_REJECTED","RATE_LIMITED","TOKEN_EXPIRED",
 "ACCOUNT_REVOKED","MEDIA_REJECTED","PROVIDER_5XX","TIMEOUT_BEFORE_ACK",
 "TIMEOUT_AFTER_ACCEPT","WEBHOOK_BEFORE_READBACK","DUPLICATE_CALLBACK",
 "READBACK_MISMATCH"] as const;
type ProviderScenario=typeof SIMULATED_SCENARIOS[number];
type SimulationReport=SocialTrialExport&{
 simulation:SocialTrialExport["simulation"]&{simulatedRemotePostRef:string|null}
};

type Campaign={id:string;code:string;name:string;status:string;brandId:string|null};
const publicationStatus=(status:string)=>status==="PUBLISHED_VERIFIED"?"Published (verified)":humanize(status);
type Publication={id:string;campaignId:string;approvalId:string;status:string;
 version:number;creativeAssetRevisionId?:string};
type Gate={internalReady:boolean;externalReady:false;reasons:string[];
 integrationEvidence?:{destinationRegistered:boolean;destinationStatus:string|null;providerKey:string|null;
 mediaBytesReadbackVerified:boolean;mediaObjectVersion:string|null;
 providerCredentialsVerified:false;providerPublishingCapabilityVerified:false;verifiedExternalDestination:false};
 limitations:string[];externalEffectsAuthorized:false};
type Detail=Publication&{scopeDigest:string;preflight:Gate;attempts:Array<{
 id:string;mode:string;outcome:string;evidenceRef:string;recordedAt:string}>};
type ReleaseReadiness={publicationId:string;releaseBlocked:true;
  externalReady:false;externalEffectsAuthorized:false;outgoingProviderCallsMade:0;
  releasePrerequisitesMet:boolean;commercialPolicyEligible:boolean;
  candidateEncryptedTokenPresent:boolean;trustedAccountObservationFresh:boolean;
  mediaReadbackClean:boolean;mediaObjectVersionVerified:boolean;
  checks:Record<string,boolean>;blockers:string[]};
type PreauthorizationStatus={reservationPresent:boolean;
  authorizationEscrowState:string;reservationExpiresAt:string|null;
  requiresIndependentProviderAuthorization:true;authorizedRemoteAttempt:false;
  providerRequestsMade:0;safeToAutomaticallyRetry:false};
type Reconciliation={correlationState:string;publicationStatus:string;
 signedWebhookObservations:number;signedPostAddCandidates:number;
 postClaimsMatchingObservedAccount:number;authorizedRemoteAttempts:number;
 verifiedRemoteReceipts:number;providerReceiptVerified:false;
 externallyPublished:false;externalEffectsAuthorized:false;
 reasons:string[];lastSignedWebhookAt:string|null};
/** All controls operate on offline evidence and simulation only. */
export default function SocialPublishing({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 return <section><h2>{tr("Social publishing")}</h2><CampaignPublicationStudio identity={session} session={session}/></section>;
}

export function CampaignPublicationStudio({identity,session}:{identity:Identity|null;session?:WorkspaceSession}){
 const tr=usePilotMessages();
 const {askReason}=useConfirmDialog();
 const [campaigns,setCampaigns]=useState<Campaign[]>([]);
 const [publications,setPublications]=useState<Publication[]>([]);
 const [campaignId,setCampaignId]=useState("");
 const [approvalId,setApprovalId]=useState("");
 const [selectedId,setSelectedId]=useState("");
 const [detail,setDetail]=useState<Detail|null>(null);
 const [report,setReport]=useState<unknown>(null);
 const [reconciliation,setReconciliation]=useState<Reconciliation|null>(null);
 const [release,setRelease]=useState<ReleaseReadiness|null>(null);
 const [preauth,setPreauth]=useState<PreauthorizationStatus|null>(null);
 const [preauthReason,setPreauthReason]=useState("");
 const [preauthKey,setPreauthKey]=useState("");
 const [scenario,setScenario]=useState<ProviderScenario>("SUCCESS");
 const [simulationKey,setSimulationKey]=useState("");
 const [simulationReport,setSimulationReport]=useState<SimulationReport|null>(null);
 const [holdReason,setHoldReason]=useState("");
 const [holdKey,setHoldKey]=useState("");
 const [initial,setInitial]=useState(true);
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const call=<T=unknown,>(path:string,body?:unknown)=>apiJson<T>(path,body===undefined?{}:{method:"POST",body});
 async function inventory(){
  const [c,p]=await Promise.all([call("campaigns"),call("publications")]);
  setCampaigns(c as Campaign[]);
  const selected=new URLSearchParams(window.location.search).get("campaign");
  if((c as Campaign[]).some(i=>i.id===selected&&i.status==="APPROVED"&&i.brandId))setCampaignId(previous=>previous||selected||"");setPublications(p as Publication[]);
 }
 async function detailFor(id:string){
  const [d,recon,releaseGate,authorization,checks]=await Promise.all([
   call("publications/"+encodeURIComponent(id)) as Promise<Detail>,
   call("publications/"+encodeURIComponent(id)+"/reconciliation") as Promise<Reconciliation>,
   call("publications/"+encodeURIComponent(id)+"/release-readiness") as Promise<ReleaseReadiness>,
   call("publications/"+encodeURIComponent(id)+"/dispatch-reservation") as Promise<PreauthorizationStatus>,
   call<Gate>("publications/"+encodeURIComponent(id)+"/preflight")
  ]);
  if(selectedId!==id){
   setHoldReason("");setHoldKey("");setPreauthReason("");setPreauthKey("");
   setSimulationKey("");setSimulationReport(null);
  }
  setSelectedId(id);setDetail({...d,preflight:checks});setReconciliation(recon);setRelease(releaseGate);
  setPreauth(authorization);setReport(null);
 }
 async function run(fn:()=>Promise<void>){
  setBusy(true);setError("");setNotice("");
  try{await fn();}catch(e){setError(e instanceof Error?e.message:tr("The request could not be completed. Try again."));}
  finally{setBusy(false);}
 }
 useEffect(()=>{
  setCampaigns([]);setPublications([]);setSelectedId("");setDetail(null);setReport(null);setReconciliation(null);setRelease(null);setPreauth(null);setSimulationKey("");setSimulationReport(null);setHoldReason("");setHoldKey("");setPreauthReason("");setPreauthKey("");
  if(!identity)return;
  void inventory().catch(e=>setError(e instanceof Error?e.message:tr("Unable to load publications"))).finally(()=>setInitial(false));
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[identity?.organizationId,identity?.userId]);
 const canPlan=session?can(session,"campaign:edit"):!!identity&&["ADMIN","SUPER_ADMIN","CMO","MARKETING_DIRECTOR"].includes(identity.role.toUpperCase());
 const canHold=!!identity&&["ADMIN","SUPER_ADMIN"].includes(identity.role.toUpperCase());
 const canSimulate=session?can(session,"social:schedule"):!!identity&&["ADMIN","SUPER_ADMIN","CMO","MARKETING_DIRECTOR",
  "MARKETING_MANAGER","MARKETING_SPECIALIST"].includes(identity.role.toUpperCase());
 const creatives=useWorkspaceOptions("publications/creative-choices?campaignId="+encodeURIComponent(campaignId),canPlan&&!!campaignId);
 return <details className="ui-card" open={session?true:undefined} aria-label={tr("R2 publication sandbox and reconciliation")}>
  <summary>{tr("Social publishing · Campaign-to-Publication Sandbox")}</summary>
  <p className="ui-lead"><span className="ui-badge ui-badge-sim">{tr("Simulation")}</span>{" "}{tr("Approved publication queue — nothing sent externally.")}</p>
  {!identity?<p>{tr("Sign in to inspect publication evidence.")}</p>:<>
   {initial&&<p role="status">{tr("Loading…")}</p>}{error&&<p role="alert" className="ui-feedback ui-feedback-error">{tr(loopError(error))} <button className="ui-btn" onClick={()=>window.location.reload()}>{tr("Try again")}</button></p>}
   {notice&&<p role="status" className="ui-feedback">{notice}</p>}
   <ol className="ui-actions" aria-label={tr("Publishing steps")}>{JOURNEY_STEPS.map((step,i)=>{
    const current=journeyStep(detail?.status,detail?.attempts.length??0);
    return <li key={step} aria-current={i===current?"step":undefined} className={i===current?"ui-badge":"ui-hint"}>
     {i+1}. {tr(step)}{i<current?" ✓":""}</li>;})}</ol>
   <p className="ui-hint">{tr("Copy is drafted and approved in Content studio and Copy variants. Times are shown in your time zone:")} {localTimeZone()}</p>
   <button type="button" className="ui-btn" disabled={busy} onClick={()=>void run(inventory)}>{tr("Refresh workflow")}</button>
   <section className="ui-card">
    <h3>1. {tr("Link approved campaign and creative")}</h3>
    <p className="ui-hint">{tr("Only approved campaigns and independently approved creative can be bound. The bound copy cannot change after preparation.")}</p>
    {canPlan&&<WorkflowApprovalRecovery type="PublicationPlan" onComplete={output=>{
     const result=output as {publicationId?:string};
     if(result.publicationId)void run(async()=>{await inventory();await detailFor(result.publicationId!);});
    }}/>}
    {!canPlan?<p className="ui-hint">{tr("You can inspect existing simulated schedules. A campaign manager can prepare one after independent approval.")}</p>:
    <Submit button={tr("Prepare internal publication intent")} busy={!canPlan||busy||!campaignId||!approvalId} onSubmit={()=>void run(async()=>{
     const key=crypto.randomUUID();
     const output=await call<{publicationId:string|null;status:string}>("publications",{campaignId,approvalId,requestKey:key});
     if(output.status==="APPROVAL_PENDING"){setNotice(tr("Publication approval requested. After independent review, resume it under Previous approval requests."));return;}
     if(!output.publicationId)throw new Error(tr("Publication preparation did not return a record"));
     await inventory();await detailFor(output.publicationId);
     setNotice(tr("Immutable publication intent prepared. External delivery remains disabled."));
    })}>
     <label>{tr("Approved, brand-bound campaign")}
      <select className="ui-select" value={campaignId} required onChange={e=>{setCampaignId(e.target.value);setApprovalId("");}}>
       <option value="">{tr("Choose approved campaign")}</option>
       {campaigns.filter(c=>c.status==="APPROVED"&&c.brandId).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}
      </select>
     </label>
     {!initial&&!error&&!campaigns.length&&<p>{tr("No campaigns yet. Ask a manager to create one.")}</p>}
     {campaigns.length>0&&!campaigns.some(c=>c.status==="APPROVED"&&c.brandId)&&<p className="ui-empty">{tr("No approved campaign with a brand yet. Submit a campaign for approval in Campaigns, then return here.")}</p>}
     {campaignId&&<label>{tr("Approved creative")}
      <select className="ui-select" value={approvalId} required onChange={e=>setApprovalId(e.target.value)}>
       <option value="">{tr("Choose an approved creative")}</option>
       {creatives.data?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
     </label>}
     {campaignId&&!creatives.data&&!creatives.error&&<LoadingList label={tr("Loading approved creative")}/>}
     {creatives.error&&<p role="alert" className="ui-feedback ui-feedback-error">{tr("Approved creative could not be loaded. Try Refresh workflow.")}</p>}
     {creatives.data?.length===0&&<p className="ui-empty">{tr("No approved creative for this campaign. Submit copy or creative for review first.")}</p>}
    </Submit>}
   </section>
   <section className="ui-card">
    <h3>2. {tr("Inspect controls and dry-run")}</h3>
    {!initial&&!error&&!publications.length&&<p className="ui-empty">{tr("There are no simulated schedules yet. A campaign manager must first prepare an approved campaign and creative.")}</p>}
    <label>{tr("Publication plan")}
     <select className="ui-select" value={selectedId} onChange={e=>void run(async()=>{
      if(!e.target.value){setSelectedId("");setDetail(null);setReconciliation(null);setRelease(null);return;}
      await detailFor(e.target.value);
     })}>
      <option value="">{tr("Select existing publication intent")}</option>
      {publications.map(p=><option key={p.id} value={p.id}>
       {campaigns.find(c=>c.id===p.campaignId)?.name??tr("Campaign")} · {tr(publicationStatus(p.status))} · v{p.version}</option>)}
     </select>
    </label>
    {detail&&<>
     <p><strong>{tr(publicationStatus(detail.status))}</strong> · {tr("Version {v}").replace("{v}",String(detail.version))} · {campaigns.find(c=>c.id===detail.campaignId)?.name??tr("Campaign")}</p>
     <p className="ui-hint">{tr("Immutable SHA-256 scope:")}{" "}{detail.scopeDigest}</p>
     <div role="status" className={detail.preflight.internalReady?"ui-feedback":"ui-feedback ui-feedback-error"}>
      <strong>{tr("Preflight result")}</strong>
      <ul>{preflightSummary(detail.preflight).map(line=><li key={line}>{tr(line)}</li>)}</ul>
     </div>
     <p>{tr("Internal simulation gate:")}
      <strong>{detail.preflight.internalReady?" "+tr("PASS"):" "+tr("BLOCKED")}</strong>{" · "}
      {tr("External publication gate:")}{" "}<strong>{tr("BLOCKED")}</strong>
     </p>
     <p className="ui-hint">{tr("Registered destination:")}{" "}<strong>{detail.preflight.integrationEvidence?.destinationRegistered?tr("Yes (unverified)"):tr("No")}</strong>{" · "}{tr("Verified stored media bytes:")}{" "}<strong>{detail.preflight.integrationEvidence?.mediaBytesReadbackVerified?tr("Readback digest matched"):tr("Not yet")}</strong>{" · "}{tr("Provider credentials:")}{" "}<strong>{tr("Not connected")}</strong></p>
     <details><summary>{tr("Unmet conditions for live platforms")}</summary>
      <ul>{detail.preflight.limitations.map(r=><li key={r}>{r.replaceAll("_"," ")}</li>)}</ul>
     </details>
     <div className="ui-actions">
      <button type="button" className="ui-btn" disabled={busy} onClick={()=>void run(()=>detailFor(detail.id))}>
       {tr("Revalidate exact scope")}</button>
      <button type="button" className="ui-btn" disabled={busy||!canSimulate||detail.status!=="PREPARED"||
       !detail.preflight.internalReady}
       onClick={()=>void run(async()=>{
        const r=await call("publications/"+encodeURIComponent(detail.id)+"/simulate",{
         expectedVersion:detail.version}) as {receiptRef?:string;status:string};
        await detailFor(detail.id);await inventory();
        setNotice(r.status==="SIMULATED"?tr("Local sandbox receipt recorded; no platform action occurred."):tr("No simulation completed."));
       })}>{tr("Execute local sandbox (no publish)")}</button>
      <button type="button" className="ui-btn" disabled={busy||!canPlan||detail.status!=="PREPARED"}
       onClick={()=>void run(async()=>{
        const reason=await askReason("Reason to cancel this internal publication plan (12+ characters)",12);
        if(!reason||reason.trim().length<12)return;
        await call("publications/"+encodeURIComponent(detail.id)+"/cancel",{
         expectedVersion:detail.version,reason:reason.trim()});
        await detailFor(detail.id);await inventory();setNotice(tr("Publication plan cancelled."));
       })}>{tr("Cancel pending intent")}</button>
     </div>
     <section aria-label={tr("R2 simulated provider scenario engine")} className="ui-card">
      <h4>{tr("Provider Simulation Lab · No real account")}</h4>
      <p className="ui-hint">
       {tr("Executes the existing publication and approval workflow with deterministic, source-bound mock provider responses. A local acceptance, virtual webhook or readback is never a live post, real delivery receipt or platform metric.")}
      </p>
      <label>{tr("Simulation scenario")}
       <select className="ui-select" disabled={busy||!canSimulate||detail.status!=="PREPARED"}
        value={scenario} onChange={e=>{
         setScenario(e.target.value as ProviderScenario);
         setSimulationKey("");setSimulationReport(null);
        }}>
        {SIMULATED_SCENARIOS.map(s=><option key={s} value={s}>
         {s.replaceAll("_"," ")}</option>)}
       </select>
      </label>
      <button type="button" className="ui-btn"
       disabled={busy||!canSimulate||detail.status!=="PREPARED"||
        !detail.preflight.internalReady||
        !detail.preflight.integrationEvidence?.destinationRegistered}
       onClick={()=>void run(async()=>{
        const key=simulationKey||crypto.randomUUID();
        if(!simulationKey)setSimulationKey(key);
        const r=await call("publications/"+encodeURIComponent(detail.id)+"/simulate",{
         expectedVersion:detail.version,scenario,requestKey:key
        }) as SimulationReport;
        setSimulationReport(r);
        await Promise.all([inventory(),detailFor(detail.id)]);
        setNotice(tr("Mock scenario recorded as {status}. Real provider requests: 0; real receipts: 0.").replace("{status}",r.status));
       })}>{tr("Execute selected provider scenario · No send")}</button>
      {simulationReport&&<div>
       {/* The scenario follows the separator with no space, as it renders today. */}
       <strong>{tr("Simulation:")}{" "}{simulationReport.simulation.providerKey} ·{simulationReport.simulation.scenario}</strong>
       <p>{tr("Transport:")}{" "}{simulationReport.simulation.transport} ·{" "}
        {tr("Readback:")}{" "}{simulationReport.simulation.readback} ·{" "}
        {tr("Duplicate callback count:")}{" "}{simulationReport.simulation.virtualCallbackCount} ·{" "}
        {tr("Deduplicated:")}{" "}{simulationReport.simulation.deduplicatedVirtualCallbackCount}</p>
       <p>{tr("Actual provider requests: 0 · Verified real receipts: 0 · Automatic retry: disabled")}</p>
       <button type="button" className="ui-btn"
        disabled={busy||!canSimulate}
        onClick={()=>{
         try{saveOfflineCsv(socialSimulationCsv(simulationReport),
          "medsol-social-simulation-evidence.csv");setError("");}
         catch(e){setError(e instanceof Error?e.message:tr("Simulated social export denied"));}
        }}>{tr("Export simulated social evidence (unsigned CSV)")}</button>
      </div>}
     </section>
     <section aria-label={tr("Source-reconciled provider delivery evidence")} className="ui-card">
      <h4>{tr("R2E-C · Remote delivery correlation")}</h4>
      <p>{tr("Delivery state:")}{" "}<strong>{reconciliation?.correlationState??tr("Unavailable")}</strong>.{" "}
       {tr("Verified remote receipts:")}{" "}<strong>{reconciliation?.verifiedRemoteReceipts??0}</strong>.{" "}
       {tr("External publishing:")}{" "}<strong>{tr("Disabled")}</strong>.</p>
      <p className="ui-hint">
       {tr("Signed provider notifications:")}{" "}{reconciliation?.signedWebhookObservations??0}{" · "}
       {tr("Unlinked post-add claims:")}{" "}{reconciliation?.signedPostAddCandidates??0}{" · "}
       {tr("Claims consistent with a recently observed provider account:")}
       {" "}{reconciliation?.postClaimsMatchingObservedAccount??0}
      </p>
      <p className="ui-hint">
       {tr("These are provider-claimed event references, not proof of an authorized outbound post. A sandbox receipt never confirms delivery.")}
      </p>
      {reconciliation?.reasons.length?
       <p className="ui-hint">
        {reconciliation.reasons.join(" · ").replaceAll("_"," ")}</p>:null}
      <button type="button" className="ui-btn" disabled={busy}
       onClick={()=>void run(()=>detailFor(detail.id))}>
       {tr("Recheck source correlation")}</button>
     </section>
     <section aria-label={tr("R2F official social release decision")} className="ui-card">
      <h4>{tr("R2F · Governed live-release assessment")}</h4>
      <p>{tr("Publishing state:")}{" "}<strong>{tr("DISABLED")}</strong>{" · "}
       {tr("External API calls made:")}{" "}<strong>{release?.outgoingProviderCallsMade??0}</strong>{" · "}
       {tr("Operator egress:")}{" "}<strong>{tr("LOCKED")}</strong>.</p>
      <p className="ui-hint">
       {tr("This report compares the active campaign and independent creative approval, tenant and provider authority, media integrity and operational safety controls. No result here permits publishing.")}</p>
      <details><summary>{tr("Required release evidence ({count} blockers)").replace("{count}",String(release?.blockers.length??0))}</summary>
       <ul>{(release?.blockers??[]).map(reason=>
        <li key={reason}>{reason.replaceAll("_"," ")}</li>)}</ul>
      </details>
      <button type="button" className="ui-btn" disabled={busy}
       onClick={()=>void run(()=>detailFor(detail.id))}>{tr("Refresh governed-release evidence")}</button>
     </section>
     <section aria-label={tr("Operator permanent dispatch hold")} className="ui-card">
      <h4>{tr("R2F-C · One-use dispatch hold")}</h4>
      <p className="ui-hint">
       {tr("An authorized tenant administrator may permanently block a prepared publication, creating a single immutable release-fence record. This does not schedule or authorize any external provider call. A new creative approval and publication are required to replace a blocked intent.")}
      </p>
      <textarea aria-label={tr("Reason for permanent dispatch hold")}
       className="ui-select" disabled={busy||!canHold||detail.status!=="PREPARED"}
       value={holdReason} onChange={e=>setHoldReason(e.target.value)}
       placeholder={tr("Specific security or release hold rationale (12–500 characters)")} />
      <button type="button" className="ui-btn"
       disabled={busy||!canHold||detail.status!=="PREPARED"||
        holdReason.trim().length<12||holdReason.trim().length>500}
       onClick={()=>void run(async()=>{
        const key=holdKey||crypto.randomUUID();
        if(!holdKey)setHoldKey(key);
        await call("publications/"+encodeURIComponent(detail.id)+"/dispatch-hold",{
         expectedVersion:detail.version,requestKey:key,reason:holdReason
        });
        setNotice(tr("Immutable dispatch hold recorded. No external post was sent."));
        await Promise.all([inventory(),detailFor(detail.id)]);
       })}>{tr("Permanently hold publication · No send")}</button>
     </section>
     <section aria-label={tr("Provider preauthorization escrow")} className="ui-card">
      <h4>{tr("R2F-D · Durable preauthorization · No send")}</h4>
      <p className="ui-hint">
       {tr("Stage one tenant-bound, immutable provider authorization escrow for a prepared publication. This is NOT a remote dispatch, does not contact a provider and cannot be converted to an approved send without independent account ownership, commercial entitlement and provider verification.")}
      </p>
      <p>
       {tr("Escrow state:")}{" "}<strong>{preauth?.authorizationEscrowState??tr("Unavailable")}</strong>
       {" · "}{tr("Expiry:")}{" "}<strong>{preauth?.reservationExpiresAt?
        formatWithZone(preauth.reservationExpiresAt):"—"}</strong>
       {" · "}{tr("Real provider requests:")}{" "}<strong>0</strong>
      </p>
      <textarea aria-label={tr("Preauthorization escrow rationale")}
       className="ui-select"
       disabled={busy||!canHold||detail.status!=="PREPARED"}
       value={preauthReason} onChange={e=>setPreauthReason(e.target.value)}
       placeholder={tr("Reason for staging a no-send authorization escrow (12–500 characters)")} />
      <button type="button" className="ui-btn"
       disabled={busy||!canHold||detail.status!=="PREPARED"||
        preauthReason.trim().length<12||preauthReason.trim().length>500}
       onClick={()=>void run(async()=>{
        const key=preauthKey||crypto.randomUUID();
        if(!preauthKey)setPreauthKey(key);
        await call("publications/"+encodeURIComponent(detail.id)+"/dispatch-reservation",{
         expectedVersion:detail.version,requestKey:key,reason:preauthReason
        });
        setNotice(tr("Preauthorization escrow recorded. No provider send occurred."));
        await Promise.all([inventory(),detailFor(detail.id)]);
       })}>{tr("Stage authorization escrow · No send")}</button>
      {preauth?.authorizationEscrowState==="EXPIRED_NOT_SENT"&&
       <button type="button" className="ui-btn"
        disabled={busy||!canHold||detail.status!=="AWAITING_AUTHORIZATION"}
        onClick={()=>void run(async()=>{
         await call("publications/"+encodeURIComponent(detail.id)+
          "/dispatch-reservation/expire",{expectedVersion:detail.version});
         setNotice(tr("Expired preauthorization closed. No provider send occurred."));
         await Promise.all([inventory(),detailFor(detail.id)]);
        })}>{tr("Close expired escrow · No send")}</button>}
     </section>
     <h4>{tr("Internal attempt evidence")} <span className="ui-badge ui-badge-sim">{tr("Simulation")}</span></h4>
     {detail.attempts.length===0?<p className="ui-empty">{tr("No simulation attempt recorded.")}{" "}{canSimulate?tr("Run Execute local sandbox (no publish) above to record a simulated receipt."):tr("You can inspect the simulation history. Ask a marketing manager with scheduling access to run a simulation.")}</p>:
      <ul>{detail.attempts.map(a=><li key={a.id}>
       {a.outcome} · {a.evidenceRef} · {formatWithZone(a.recordedAt)}
      </li>)}</ul>}
    </>}
   </section>
   <section className="ui-card">
    <h3>3. {tr("Verify campaign performance evidence")}</h3>
    <button type="button" className="ui-btn" disabled={busy||!detail} onClick={()=>void run(async()=>{
     setReport(await call("publications/"+encodeURIComponent(detail!.id)+"/performance"));
    })}>{tr("Load independently reviewed metric observations")}</button>
    <p className="ui-hint">{tr("Sandbox simulations generate zero impressions, clicks, leads or revenue. Only separately ingested and independently reviewed source observations can appear in this report.")}</p>
    {report!==null&&<RecordSummary value={report}/>}
   </section>
  </>}
  {identity&&<EditorialCalendarStudio key={identity.organizationId+":"+identity.userId} organizationId={identity.organizationId}
   enabled={["ADMIN","SUPER_ADMIN","CMO","MARKETING_DIRECTOR"].includes(identity.role.toUpperCase())}/>}
  <SocialDiscussionTriageLab identity={identity}/>
 </details>;
}
