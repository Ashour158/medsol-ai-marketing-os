// Blueprint: E04/E29/WF16/WF18/WF35/S06
"use client";
import {usePilotMessages} from "../lib/pilot-messages";
import WorkflowApprovalRecovery from "../features/approvals/WorkflowApprovalRecovery";
import {useWorkspaceOptions} from "../lib/workspace-options";
import type {FormSchema} from "../lib/structured-form";
import StructuredJson from "../features/shared/StructuredJson";
import {useState} from "react";
import {emailSimulationCsv,saveOfflineCsv,type EmailTrialExport}
 from "../lib/offline-evidence-csv";

type Identity={organizationId:string;userId:string;role:string};
type Contact={contactId:string;syntheticRecipientRef:string;
 latestSimulatedConsent:string;effectiveSyntheticEligibility?:string;syntheticOnly:true};
type EmailResult=EmailTrialExport&{simulationId:string;audienceDigest:string};
const safeRole=(identity:Identity|null)=>!!identity&&
 ["ADMIN","SUPER_ADMIN"].includes(identity.role.toUpperCase());
const journeySchema:FormSchema={fields:{
 timeZone:{label:"Time zone",sample:"Africa/Cairo"},
 startAt:{label:"Start time (ISO 8601 with time zone)"},
 quietHours:{label:"Quiet hours",fields:{start:{label:"From",type:"time"},end:{label:"Until",type:"time"}}},
 dailyCap:{label:"Daily messages per contact",type:"number"},
 rolling7DayCap:{label:"Seven-day messages per contact",type:"number"},
 steps:{label:"Journey steps",item:{sample:{key:"",delayMinutes:0,scenario:"ACCEPTED"},fields:{
  key:{label:"Step name"},delayMinutes:{label:"Wait in minutes",type:"number"},
  scenario:{label:"Simulated provider outcome",options:[
   {id:"ACCEPTED",name:"Accepted"},{id:"BOUNCED",name:"Bounced"},{id:"COMPLAINT",name:"Complaint"},
   {id:"RATE_LIMITED",name:"Rate limited"},{id:"ESP_5XX",name:"Provider unavailable"},
   {id:"TIMEOUT_AFTER_ACCEPT",name:"Timed out after acceptance"},{id:"DUPLICATE_CALLBACK",name:"Duplicate confirmation"},
   {id:"UNSUBSCRIBE_BEFORE_SEND",name:"Unsubscribed before send"},{id:"DELAYED_WEBHOOK",name:"Delayed confirmation"},
   {id:"TEMPLATE_REJECTED",name:"Template rejected"},{id:"TOKEN_EXPIRED",name:"Token expired"},{id:"READBACK_MISMATCH",name:"Readback mismatch"},
  ]},
 }}},
}};
export default function SyntheticEmailStudio({identity}:{identity:Identity|null}){
 const tr=usePilotMessages();
 const enabled=safeRole(identity);
 const brands=useWorkspaceOptions("tenancy/brands",enabled);
 const campaigns=useWorkspaceOptions("campaigns",enabled);
 const [brandId,setBrandId]=useState("");
 const [campaignId,setCampaignId]=useState("");
 const [contacts,setContacts]=useState<Contact[]>([]);
 const [selected,setSelected]=useState<string[]>([]);
 const [selectedContact,setSelectedContact]=useState("");
 const [action,setAction]=useState("SIMULATED_OPT_IN");
 const [consentKey,setConsentKey]=useState("");
 const [feedbackChoice,setFeedbackChoice]=useState("SENDGRID:bounce");
 const [fixtureEventId,setFixtureEventId]=useState("");
 const [feedbackNotice,setFeedbackNotice]=useState("");
 const [mailKey,setMailKey]=useState("");
 const [pendingEmailKey,setPendingEmailKey]=useState<string|null>(null);
 const [content,setContent]=useState("Controlled mock email campaign. No real recipients.");
 const [scenario,setScenario]=useState("ACCEPTED");
 const [domainScenario,setDomainScenario]=useState("ALIGNED");
 const [journeyEnabled,setJourneyEnabled]=useState(false);
 const [journeyJson,setJourneyJson]=useState(JSON.stringify({
  timeZone:"Africa/Cairo",startAt:"2026-11-21T08:00:00Z",
  quietHours:{start:"21:00",end:"08:00"},
  dailyCap:1,rolling7DayCap:3,
  steps:[{key:"welcome",delayMinutes:0,scenario:"ACCEPTED"},
   {key:"follow_up",delayMinutes:1440,scenario:"DELAYED_WEBHOOK"}]
 },null,2));
 const [rewardKind,setRewardKind]=useState("EARN"),[rewardPoints,setRewardPoints]=useState("100"),[rewardEvent,setRewardEvent]=useState(""),[rewardExpiry,setRewardExpiry]=useState(""),[rewardConfirmed,setRewardConfirmed]=useState(false),[rewardResult,setRewardResult]=useState<{contactId:string;balance:number;entries:{approvalId:string;kind:string;points:number;sourceEventKey:string}[];pending:{approvalId:string;input:{kind:string;points:number};expired:boolean}[]}|null>(null);
 const [channel,setChannel]=useState("EMAIL"),[purpose,setPurpose]=useState("CAMPAIGN"),[messageScenario,setMessageScenario]=useState("MOCK_ACCEPTED"),[messageResult,setMessageResult]=useState<{status:string;syntheticEligible:number;virtualAccepted:number;virtualOutcomeUnknown:number;actualMessagesSent:number}|null>(null);
 const [result,setResult]=useState<EmailResult|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function call(path:string,body?:unknown){
  const response=await fetch("/api/marketing/"+path,{
   method:body===undefined?"GET":"POST",
   credentials:"same-origin",cache:"no-store",
   ...(body===undefined?{}:{headers:{"content-type":"application/json"},
    body:JSON.stringify(body)})
  });
  const output:unknown=await response.json();
  if(!response.ok){
   const message=output&&typeof output==="object"&&"message" in output?
    String((output as {message:unknown}).message):tr("Request was rejected");
   throw new Error(message);
  }
  return output;
 }
 async function run(fn:()=>Promise<void>){
  setBusy(true);setError("");
  try{await fn();}catch(e){setError(e instanceof Error?e.message:tr("The request could not be completed. Try again."));}
  finally{setBusy(false);}
 }
 async function refresh(){
  const value=await call("audience/synthetic-contacts?brandId="+encodeURIComponent(brandId)+"&channel="+encodeURIComponent(channel));
  setContacts(value as Contact[]);
 }
 return <details className="ui-card" aria-label={tr("R2 synthetic audience consent and email simulation")}>
  <summary>
   <span className="ui-badge ui-badge-sim">{tr("Simulation")}</span> {tr("R2 · Audience, Consent & Email Simulation")}</summary>
  <p className="ui-lead">
   {tr("Test permissioned audience snapshots, withdrawals, complaints and email eligibility without live contacts, mailboxes or ESP credentials. All recipients are synthetic references;")}<strong>{tr("zero messages are sent.")}</strong>
   {tr("These simulated opt-ins are not legal proof of consent.")}
  </p>
  {!enabled?<p>{tr("Verified tenant ADMIN access is required for the synthetic lab.")}</p>:<>
  {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}
  <p className="ui-hint">{tr("To continue a request that already went for approval, open Previous approval requests below. To start a new rehearsal, fill in the form after it.")}</p>
  <WorkflowApprovalRecovery type="EmailSend" onComplete={output=>{setResult(output as EmailResult);setPendingEmailKey(null);}}/>
  <div className="ui-form-grid">
   <label>{tr("Brand")}<select value={brandId} onChange={event=>{
    setBrandId(event.target.value);setContacts([]);setSelected([]);setSelectedContact("");
    setConsentKey("");setFixtureEventId("");setFeedbackNotice("");setResult(null);setMailKey("");
   }}>
    <option value="">{brands.data?tr("Choose a brand"):tr("Loading brands…")}</option>
    {brands.data?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
   </select></label>
   <label>{tr("Campaign")}<select value={campaignId} onChange={event=>{
    setCampaignId(event.target.value);setResult(null);setMailKey("");
   }}>
    <option value="">{campaigns.data?tr("Choose an approved campaign"):tr("Loading campaigns…")}</option>
    {campaigns.data?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
   </select></label>
   {(brands.error||campaigns.error)&&<p role="alert">{brands.error||campaigns.error}</p>}
  </div>
  <label className="ui-hint">{tr("Consent and rehearsal channel")}<select className="ui-select" disabled={busy} value={channel} onChange={e=>{setChannel(e.target.value);setSelected([]);setContacts([]);setSelectedContact("");setConsentKey("");setMailKey("");setResult(null);setMessageResult(null);}}>{["EMAIL","WHATSAPP","SMS"].map(x=><option key={x}>{x}</option>)}</select></label>
  <p className="ui-hint">{tr("Channel-specific synthetic consent only; refresh the audience after changing channel. No phone numbers or provider accounts.")}</p>
  <div className="ui-actions">
   <button type="button" className="ui-btn ui-btn-primary" disabled={busy||!brandId.trim()} onClick={()=>void run(async()=>{
    await call("audience/synthetic-contacts",{brandId});
    await refresh();
   })}>{tr("Create synthetic recipient")}</button>
   <button type="button" className="ui-btn" disabled={busy||!brandId.trim()}
    onClick={()=>void run(refresh)}>{tr("Refresh synthetic audience")}</button>
  </div>
  <p className="ui-hint">
   {tr("Synthetic contacts available:")} {contacts.length}{tr(". No recipient email addresses are stored.")}</p>
  {contacts.length>0&&<>
   <label className="ui-hint">{tr("Recipient for mock consent")}
    <select className="ui-select" value={selectedContact} onChange={e=>{
     setSelectedContact(e.target.value);setConsentKey("");setFixtureEventId("");setFeedbackNotice("");
    }}>
     <option value="">{tr("Select synthetic contact")}</option>
     {contacts.map(c=><option key={c.contactId} value={c.contactId}>
      {c.contactId.slice(0,12)} — {c.effectiveSyntheticEligibility??c.latestSimulatedConsent}</option>)}
    </select>
   </label>
   <label className="ui-hint">{tr("Mock consent event")}
    <select className="ui-select" value={action} onChange={e=>{
     setAction(e.target.value);setConsentKey("");
    }}>
     <option value="SIMULATED_OPT_IN">{tr("Simulated opt-in")}</option>
     <option value="SIMULATED_WITHDRAWAL">{tr("Simulated withdrawal")}</option>
     <option value="SIMULATED_COMPLAINT">{tr("Simulated complaint (irreversible)")}</option>
     <option value="SIMULATED_HARD_BOUNCE">{tr("Simulated hard bounce (irreversible)")}</option>
    </select>
   </label>
   <button type="button" className="ui-btn ui-btn-primary"
    disabled={busy||!selectedContact}
    onClick={()=>void run(async()=>{
     const requestKey=consentKey||crypto.randomUUID();
     if(!consentKey)setConsentKey(requestKey);
     await call("audience/synthetic-contacts/"+
      encodeURIComponent(selectedContact)+"/consent",{action,requestKey,channel});
     setMailKey("");setResult(null);setMessageResult(null);
     await refresh();
    })}>{tr("Record mock consent event · No real opt-in")}</button>
   {channel==="EMAIL"&&<fieldset className="ui-fieldset">
    <legend>{tr("Synthetic provider feedback · no webhook connection")}</legend>
    <p className="ui-hint">{tr("Select a fixture event for the chosen synthetic contact. No real provider data or delivery receipt is accepted.")}</p>
    <label className="ui-hint">{tr("Provider suppression fixture")}
     <select className="ui-select" value={feedbackChoice} onChange={e=>{
      setFeedbackChoice(e.target.value);setFixtureEventId("");setFeedbackNotice("");
     }}>
      <option value="SENDGRID:bounce">{tr("SendGrid · explicit hard bounce")}</option>
      <option value="SENDGRID:spamreport">{tr("SendGrid · complaint")}</option>
      <option value="SENDGRID:unsubscribe">{tr("SendGrid · withdrawal")}</option>
      <option value="MAILCHIMP_TRANSACTIONAL:hard_bounce">{tr("Mailchimp · hard bounce")}</option>
      <option value="MAILCHIMP_TRANSACTIONAL:spam">{tr("Mailchimp · complaint")}</option>
     </select>
    </label>
    <button type="button" className="ui-btn ui-btn-primary" disabled={busy||!selectedContact}
     onClick={()=>void run(async()=>{
      const [provider,event]=feedbackChoice.split(":");
      const fixtureId=fixtureEventId||"fixture-"+crypto.randomUUID();
      if(!fixtureEventId)setFixtureEventId(fixtureId);
      const response=await call("audience/synthetic-contacts/"+
       encodeURIComponent(selectedContact)+"/consent",{providerFeedback:{
        provider,event,fixtureEventId:fixtureId,
        ...(provider==="SENDGRID"&&event==="bounce"?{bounceType:"HARD"}:{})
       }}) as {action:string;replayed:boolean;verifiedProviderReceipt:false};
      if(response.verifiedProviderReceipt!==false)throw Error(tr("Unexpected provider receipt assertion"));
      setResult(null);setMailKey("");
      setFeedbackNotice(response.action+(response.replayed?" · replayed":" · recorded")+
       " · no real provider receipt");
      await refresh();
     })}>{fixtureEventId?tr("Replay same synthetic feedback"):tr("Record synthetic provider feedback")}</button>
    <button type="button" className="ui-btn" disabled={busy||!fixtureEventId}
     onClick={()=>{setFixtureEventId("");setFeedbackNotice("");}}>{tr("Prepare new fixture")}</button>
    {feedbackNotice&&<p role="status" className="ui-hint">{feedbackNotice}</p>}
   </fieldset>}
   <fieldset className="ui-fieldset">
    <legend>{tr("Synthetic campaign audience")}</legend>
    {contacts.map(c=><label key={c.contactId}>
     <input type="checkbox" checked={selected.includes(c.contactId)}
      onChange={e=>{
       const next=e.target.checked?[...selected,c.contactId]:
        selected.filter(id=>id!==c.contactId);
       setSelected(next);setMailKey("");setResult(null);
      }}/>
     {" "}{c.contactId.slice(0,14)} · {c.effectiveSyntheticEligibility??c.latestSimulatedConsent}
    </label>)}
   </fieldset>
  </>}
  <label>
   {tr("Draft message text (simulation only)")}<textarea value={content} onChange={e=>{
    setContent(e.target.value);setMailKey("");setResult(null);
   }} className="ui-select" rows={4}/>
  </label>
  {channel==="EMAIL"?<>
  <div className="ui-form-stack">
   <label className="ui-hint">{tr("Synthetic sender-domain authentication")}
    <select className="ui-select" value={domainScenario} onChange={e=>{setDomainScenario(e.target.value);setMailKey("");setResult(null);}}>
     {["ALIGNED","SPF_MISSING","SPF_PERMERROR","DKIM_MISSING","DKIM_MISALIGNED","DMARC_MISSING","DMARC_MONITOR_ONLY","AUTH_TEMPERROR"].map(x=><option key={x}>{x}</option>)}
    </select>
    <small>{tr("Strict internal SPF/DKIM alignment and enforced DMARC fixture only. No DNS query or real domain verification.")}</small>
   </label>
   <label className="ui-hint">{tr("Synthetic ESP outcome")}
    <select className="ui-select" value={scenario} onChange={e=>{
     setScenario(e.target.value);setMailKey("");setResult(null);
    }}>
     {["ACCEPTED","BOUNCED","COMPLAINT","RATE_LIMITED","ESP_5XX",
       "TIMEOUT_AFTER_ACCEPT","DUPLICATE_CALLBACK","UNSUBSCRIBE_BEFORE_SEND",
       "DELAYED_WEBHOOK","TEMPLATE_REJECTED","TOKEN_EXPIRED",
       "READBACK_MISMATCH"].map(x=><option key={x} value={x}>{x}</option>)}
    </select>
   </label>
   <label className="ui-hint">
    <input type="checkbox" checked={journeyEnabled} onChange={e=>{
     setJourneyEnabled(e.target.checked);setMailKey("");setResult(null);
    }}/> {tr("Simulate multi-step quiet hours, DST and frequency caps")}
   </label>
   {journeyEnabled&&<StructuredJson label={tr("Virtual journey")} schema={journeySchema} value={journeyJson}
    onChange={value=>{setJourneyJson(value);setMailKey("");setResult(null);}}/>}
  </div>
  <button type="button" className="ui-btn ui-btn-primary"
   disabled={busy||!campaignId.trim()||!brandId.trim()||
    selected.length===0||!content.trim()}
   onClick={()=>void run(async()=>{
    const message=await crypto.subtle.digest("SHA-256",
     new TextEncoder().encode(content));
    const hex=Array.from(new Uint8Array(message))
     .map(v=>v.toString(16).padStart(2,"0")).join("");
    const requestKey=mailKey||crypto.randomUUID();
    if(!mailKey)setMailKey(requestKey);
    const r=await call("email/simulations",{
     brandId,campaignId,contactIds:selected,
     contentDigest:"sha256:"+hex,requestKey,scenario,senderDomainScenario:domainScenario,
     ...(journeyEnabled?{journey:JSON.parse(journeyJson)}:{})
    });
    if(r&&typeof r==="object"&&"status" in r&&r.status==="APPROVAL_PENDING"){
     setPendingEmailKey(requestKey);setResult(null);return;
    }
    setPendingEmailKey(null);setResult(r as EmailResult);
   })}>{tr("Simulate consent-gated email journey · No send")}</button>
  {pendingEmailKey&&pendingEmailKey===mailKey&&<p role="status" className="ui-feedback">{tr("Email approval requested. After independent review, resume it under Previous approval requests.")}</p>}
  {result&&<section className="ui-card" aria-label={tr("Simulation result")}>
   <p><span className="ui-badge ui-badge-sim">{tr("Simulation")}</span> {tr("No email was sent.")}</p>
   <p><strong>{result.status}</strong>  {tr("· Audience:")} {result.results.syntheticRecipients} {tr("· Synthetic eligible:")}{result.results.syntheticEligible}</p>
   <p>{tr("Withdrawn:")} {result.results.withdrawn} {tr("· Complaint-suppressed:")}{result.results.complaintSuppressed} {tr("· Hard-bounce suppressed:")}{result.results.hardBounceSuppressed??0} {tr("· Missing opt-in:")}{result.results.missingConsent}</p>
   {result.results.senderDomainPreflight&&<p>{tr("Domain fixture:")} {result.results.senderDomainPreflight.scenario} · {result.results.senderDomainPreflight.fixtureEligible?tr("Mock gate passed"):tr("Mock gate blocked")}  {tr("· blocked eligible")} {result.results.domainBlockedEligible??0}  {tr("· real domain not verified.")}</p>}
   <p>{tr("Actual emails sent:")} <strong>0</strong>  {tr("· Verified external receipts:")} <strong>0</strong></p>
   <button type="button" className="ui-btn"
    disabled={busy||!enabled}
    onClick={()=>{
     try{saveOfflineCsv(emailSimulationCsv(result),
      "medsol-email-simulation-evidence.csv");setError("");}
     catch(e){setError(e instanceof Error?e.message:tr("Synthetic email export denied"));}
    }}>{tr("Export synthetic email evidence (unsigned CSV)")}</button>
   {result.results.syntheticJourneyPlan&&<details open>
    <summary>{tr("Virtual journey schedule · Fresh consent required at execution")}</summary>
    <table>
     <thead><tr><th align="left">{tr("Step")}</th><th align="left">{tr("Scheduled UTC")}</th>
      <th align="left">{tr("Virtual scenario")}</th><th align="left">{tr("Unknown outcomes")}</th></tr></thead>
     <tbody>{result.results.syntheticJourneyPlan.steps.map(step=>
      <tr key={step.key}><td>{step.key}</td><td>{step.scheduledAt}</td>
       <td>{step.scenario}</td><td>{step.virtualOutcomeUnknown}</td></tr>)}</tbody>
    </table>
   </details>}
   <p className="ui-hint">{tr("Immutable synthetic snapshot:")}
    {" "}{result.audienceDigest}</p>
  </section>}
  </>:<section className="ui-card">
   <h4>{tr("WhatsApp / SMS and retention rehearsal")}</h4>
   <label>{tr("Purpose")}<select className="ui-select" disabled={busy} value={purpose} onChange={e=>{setPurpose(e.target.value);setMailKey("");setMessageResult(null);}}>{["CAMPAIGN","RETENTION_CHECK_IN","RENEWAL_REMINDER","WIN_BACK"].map(x=><option key={x}>{x}</option>)}</select></label>
   <label>{tr("Mock outcome")}<select className="ui-select" disabled={busy} value={messageScenario} onChange={e=>{setMessageScenario(e.target.value);setMailKey("");setMessageResult(null);}}>{["MOCK_ACCEPTED","MOCK_REJECTED","OUTCOME_UNKNOWN","TEMPLATE_REJECTED"].map(x=><option key={x}>{x}</option>)}</select></label>
   <p>{tr("No actual messages, points, rewards or financial liability. Consent and suppression remain channel-specific.")}</p>
   <button type="button" className="ui-btn ui-btn-primary" disabled={busy||!campaignId||!brandId||!selected.length||!content.trim()} onClick={()=>void run(async()=>{
    const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(content)),contentDigest="sha256:"+Array.from(new Uint8Array(bytes)).map(v=>v.toString(16).padStart(2,"0")).join("");
    const requestKey=mailKey||crypto.randomUUID();setMailKey(requestKey);
    const data=await call("audience/message-rehearsals",{campaignId,brandId,contactIds:selected,contentDigest,requestKey,channel,purpose,scenario:messageScenario,fixtureOnly:true});
    setMessageResult(data as NonNullable<typeof messageResult>);
   })}>{tr("Record channel rehearsal — no send")}</button>
   {messageResult&&<p role="status">{messageResult.status}  {tr("· eligible")} {messageResult.syntheticEligible}  {tr("· virtual accepted")} {messageResult.virtualAccepted}  {tr("· unknown")} {messageResult.virtualOutcomeUnknown}  {tr("· actual sent")} {messageResult.actualMessagesSent}</p>}
  </section>}
  </>}
  <section className="ui-card">
   <h4>{tr("Fictional loyalty account — independently approved points")}</h4>
   <p>{tr("Choose an anonymous synthetic contact in the audience above. No cash value, real points, discounts or customer rewards.")}</p>
   <label>{tr("Entry type")}<select className="ui-select" value={rewardKind} disabled={busy} onChange={e=>setRewardKind(e.target.value)}><option value="EARN">{tr("EARN")}</option><option value="REDEEM">{tr("REDEEM")}</option></select></label>
   <label>{tr("Fictional points")}<input type="number" min={1} max={100000} className="ui-select" value={rewardPoints} onChange={e=>setRewardPoints(e.target.value)}/></label>
   <label>{tr("Unique fictional source event key")}<input className="ui-select" value={rewardEvent} placeholder={tr("fixture-event-unique-key")} onChange={e=>setRewardEvent(e.target.value)}/></label>
   <label>{tr("Request expiry")}<input type="date" className="ui-select" value={rewardExpiry} onChange={e=>setRewardExpiry(e.target.value)}/></label>
   <label><input type="checkbox" checked={rewardConfirmed} onChange={e=>setRewardConfirmed(e.target.checked)}/>  {tr("Fictional only; no monetary entitlement.")}</label>
   <p><button type="button" className="ui-btn ui-btn-primary" disabled={busy||!selectedContact||!rewardConfirmed||!rewardEvent||!rewardExpiry||!campaignId||!brandId} onClick={()=>void run(async()=>{
    await call("audience/loyalty",{contactId:selectedContact,brandId,campaignId,sourceEventKey:rewardEvent,kind:rewardKind,points:Number(rewardPoints),expiresAt:new Date(rewardExpiry+"T23:59:59Z").toISOString(),fixtureOnly:true});
    setRewardResult(await call("audience/loyalty/"+encodeURIComponent(selectedContact)) as NonNullable<typeof rewardResult>);
   })}>{tr("Request independent reward review")}</button>{" "}<button type="button" className="ui-btn ui-btn-primary" disabled={busy||!selectedContact} onClick={()=>void run(async()=>setRewardResult(await call("audience/loyalty/"+encodeURIComponent(selectedContact)) as NonNullable<typeof rewardResult>))}>{tr("Read fictional balance")}</button></p>
   {rewardResult?.contactId===selectedContact&&<><p role="status">{tr("Approved fictional balance:")} {rewardResult.balance}  {tr("points.")}</p><ul>{rewardResult.entries.map(e=><li key={e.approvalId}>{e.kind} {e.points} · {e.sourceEventKey}</li>)}</ul><p>{tr("Pending reviews")}</p><ul>{rewardResult.pending.map(e=><li key={e.approvalId}>{e.input.kind} {e.input.points} · {e.expired?tr("expired"):tr("pending")} · {e.approvalId}</li>)}</ul></>}
  </section>
 </details>;
}
