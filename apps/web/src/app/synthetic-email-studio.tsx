"use client";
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
const btn={background:"#124d83",color:"white",border:0,borderRadius:8,
 padding:"10px 14px",fontWeight:650,cursor:"pointer"} as const;
const field={padding:"8px",border:"1px solid #cbd5e1",borderRadius:7,
 width:"100%",boxSizing:"border-box" as const,marginTop:5};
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
    String((output as {message:unknown}).message):"Request was rejected";
   throw new Error(message);
  }
  return output;
 }
 async function run(fn:()=>Promise<void>){
  setBusy(true);setError("");
  try{await fn();}catch(e){setError(e instanceof Error?e.message:"Request failed");}
  finally{setBusy(false);}
 }
 async function refresh(){
  const value=await call("audience/synthetic-contacts?brandId="+encodeURIComponent(brandId)+"&channel="+encodeURIComponent(channel));
  setContacts(value as Contact[]);
 }
 return <details aria-label="R2 synthetic audience consent and email simulation"
  style={{marginTop:20,padding:22,border:"1px solid #dbe4ed",
   borderRadius:14,background:"white"}}>
  <summary style={{cursor:"pointer",fontWeight:750,color:"#124d83",fontSize:21}}>
   R2 · Audience, Consent & Email Simulation
  </summary>
  <p style={{fontSize:13,color:"#475569"}}>
   Test permissioned audience snapshots, withdrawals, complaints and email
   eligibility without live contacts, mailboxes or ESP credentials.
   All recipients are synthetic references; <strong>zero messages are sent.</strong>
   These simulated opt-ins are not legal proof of consent.
  </p>
  {!enabled?<p>Verified tenant ADMIN access is required for the synthetic lab.</p>:<>
  {error&&<p role="alert" style={{fontSize:13,color:"#b91c1c"}}>{error}</p>}
  <WorkflowApprovalRecovery type="EmailSend" onComplete={output=>{setResult(output as EmailResult);setPendingEmailKey(null);}}/>
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",
   gap:12}}>
   <label>Brand<select value={brandId} onChange={event=>{
    setBrandId(event.target.value);setContacts([]);setSelected([]);setSelectedContact("");
    setConsentKey("");setFixtureEventId("");setFeedbackNotice("");setResult(null);setMailKey("");
   }}>
    <option value="">{brands.data?"Choose a brand":"Loading brands…"}</option>
    {brands.data?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
   </select></label>
   <label>Campaign<select value={campaignId} onChange={event=>{
    setCampaignId(event.target.value);setResult(null);setMailKey("");
   }}>
    <option value="">{campaigns.data?"Choose an approved campaign":"Loading campaigns…"}</option>
    {campaigns.data?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
   </select></label>
   {(brands.error||campaigns.error)&&<p role="alert">{brands.error||campaigns.error}</p>}
  </div>
  <label style={{fontSize:13}}>Consent and rehearsal channel<select style={field} disabled={busy} value={channel} onChange={e=>{setChannel(e.target.value);setSelected([]);setContacts([]);setSelectedContact("");setConsentKey("");setMailKey("");setResult(null);setMessageResult(null);}}>{["EMAIL","WHATSAPP","SMS"].map(x=><option key={x}>{x}</option>)}</select></label>
  <p style={{fontSize:12}}>Channel-specific synthetic consent only; refresh the audience after changing channel. No phone numbers or provider accounts.</p>
  <div style={{display:"flex",gap:10,marginTop:12,flexWrap:"wrap"}}>
   <button style={btn} disabled={busy||!brandId.trim()} onClick={()=>void run(async()=>{
    await call("audience/synthetic-contacts",{brandId});
    await refresh();
   })}>Create synthetic recipient</button>
   <button style={{...btn,background:"#475569"}} disabled={busy||!brandId.trim()}
    onClick={()=>void run(refresh)}>Refresh synthetic audience</button>
  </div>
  <p style={{fontSize:12,color:"#64748b"}}>
   Synthetic contacts available: {contacts.length}. No recipient email addresses are stored.
  </p>
  {contacts.length>0&&<>
   <label style={{fontSize:13}}>Recipient for mock consent
    <select style={field} value={selectedContact} onChange={e=>{
     setSelectedContact(e.target.value);setConsentKey("");setFixtureEventId("");setFeedbackNotice("");
    }}>
     <option value="">Select synthetic contact</option>
     {contacts.map(c=><option key={c.contactId} value={c.contactId}>
      {c.contactId.slice(0,12)} — {c.effectiveSyntheticEligibility??c.latestSimulatedConsent}</option>)}
    </select>
   </label>
   <label style={{fontSize:13}}>Mock consent event
    <select style={field} value={action} onChange={e=>{
     setAction(e.target.value);setConsentKey("");
    }}>
     <option value="SIMULATED_OPT_IN">Simulated opt-in</option>
     <option value="SIMULATED_WITHDRAWAL">Simulated withdrawal</option>
     <option value="SIMULATED_COMPLAINT">Simulated complaint (irreversible)</option>
     <option value="SIMULATED_HARD_BOUNCE">Simulated hard bounce (irreversible)</option>
    </select>
   </label>
   <button style={{...btn,marginTop:10}}
    disabled={busy||!selectedContact}
    onClick={()=>void run(async()=>{
     const requestKey=consentKey||crypto.randomUUID();
     if(!consentKey)setConsentKey(requestKey);
     await call("audience/synthetic-contacts/"+
      encodeURIComponent(selectedContact)+"/consent",{action,requestKey,channel});
     setMailKey("");setResult(null);setMessageResult(null);
     await refresh();
    })}>Record mock consent event · No real opt-in</button>
   {channel==="EMAIL"&&<fieldset style={{marginTop:14,border:"1px solid #e2e8f0",borderRadius:8}}>
    <legend style={{fontSize:13,fontWeight:650}}>Synthetic provider feedback · no webhook connection</legend>
    <p style={{fontSize:12}}>Select a fixture event for the chosen synthetic contact. No real provider data or delivery receipt is accepted.</p>
    <label style={{fontSize:13}}>Provider suppression fixture
     <select style={field} value={feedbackChoice} onChange={e=>{
      setFeedbackChoice(e.target.value);setFixtureEventId("");setFeedbackNotice("");
     }}>
      <option value="SENDGRID:bounce">SendGrid · explicit hard bounce</option>
      <option value="SENDGRID:spamreport">SendGrid · complaint</option>
      <option value="SENDGRID:unsubscribe">SendGrid · withdrawal</option>
      <option value="MAILCHIMP_TRANSACTIONAL:hard_bounce">Mailchimp · hard bounce</option>
      <option value="MAILCHIMP_TRANSACTIONAL:spam">Mailchimp · complaint</option>
     </select>
    </label>
    <button type="button" style={{...btn,marginTop:8}} disabled={busy||!selectedContact}
     onClick={()=>void run(async()=>{
      const [provider,event]=feedbackChoice.split(":");
      const fixtureId=fixtureEventId||"fixture-"+crypto.randomUUID();
      if(!fixtureEventId)setFixtureEventId(fixtureId);
      const response=await call("audience/synthetic-contacts/"+
       encodeURIComponent(selectedContact)+"/consent",{providerFeedback:{
        provider,event,fixtureEventId:fixtureId,
        ...(provider==="SENDGRID"&&event==="bounce"?{bounceType:"HARD"}:{})
       }}) as {action:string;replayed:boolean;verifiedProviderReceipt:false};
      if(response.verifiedProviderReceipt!==false)throw Error("Unexpected provider receipt assertion");
      setResult(null);setMailKey("");
      setFeedbackNotice(response.action+(response.replayed?" · replayed":" · recorded")+
       " · no real provider receipt");
      await refresh();
     })}>{fixtureEventId?"Replay same synthetic feedback":"Record synthetic provider feedback"}</button>
    <button type="button" style={{...btn,background:"#475569",marginLeft:8}} disabled={busy||!fixtureEventId}
     onClick={()=>{setFixtureEventId("");setFeedbackNotice("");}}>Prepare new fixture</button>
    {feedbackNotice&&<p role="status" style={{fontSize:12}}>{feedbackNotice}</p>}
   </fieldset>}
   <fieldset style={{marginTop:14,border:"1px solid #e2e8f0",borderRadius:8}}>
    <legend style={{fontSize:13,fontWeight:650}}>Synthetic campaign audience</legend>
    {contacts.map(c=><label key={c.contactId} style={{display:"block",
     fontSize:12,margin:"6px 0"}}>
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
  <label style={{display:"block",marginTop:12,fontSize:13}}>
   Draft message text (simulation only)
   <textarea value={content} onChange={e=>{
    setContent(e.target.value);setMailKey("");setResult(null);
   }} style={{...field,minHeight:86}}/>
  </label>
  {channel==="EMAIL"?<>
  <div style={{marginTop:12,display:"grid",gap:10}}>
   <label style={{fontSize:13}}>Synthetic sender-domain authentication
    <select style={field} value={domainScenario} onChange={e=>{setDomainScenario(e.target.value);setMailKey("");setResult(null);}}>
     {["ALIGNED","SPF_MISSING","SPF_PERMERROR","DKIM_MISSING","DKIM_MISALIGNED","DMARC_MISSING","DMARC_MONITOR_ONLY","AUTH_TEMPERROR"].map(x=><option key={x}>{x}</option>)}
    </select>
    <small>Strict internal SPF/DKIM alignment and enforced DMARC fixture only. No DNS query or real domain verification.</small>
   </label>
   <label style={{fontSize:13}}>Synthetic ESP outcome
    <select style={field} value={scenario} onChange={e=>{
     setScenario(e.target.value);setMailKey("");setResult(null);
    }}>
     {["ACCEPTED","BOUNCED","COMPLAINT","RATE_LIMITED","ESP_5XX",
       "TIMEOUT_AFTER_ACCEPT","DUPLICATE_CALLBACK","UNSUBSCRIBE_BEFORE_SEND",
       "DELAYED_WEBHOOK","TEMPLATE_REJECTED","TOKEN_EXPIRED",
       "READBACK_MISMATCH"].map(x=><option key={x} value={x}>{x}</option>)}
    </select>
   </label>
   <label style={{fontSize:13}}>
    <input type="checkbox" checked={journeyEnabled} onChange={e=>{
     setJourneyEnabled(e.target.checked);setMailKey("");setResult(null);
    }}/> Simulate multi-step quiet hours, DST and frequency caps
   </label>
   {journeyEnabled&&<StructuredJson label="Virtual journey" schema={journeySchema} value={journeyJson}
    onChange={value=>{setJourneyJson(value);setMailKey("");setResult(null);}}/>}
  </div>
  <button style={{...btn,marginTop:12}}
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
   })}>Simulate consent-gated email journey · No send</button>
  {pendingEmailKey&&pendingEmailKey===mailKey&&<p role="status">Email approval requested. After independent review, resume it under Previous approval requests.</p>}
  {result&&<section style={{marginTop:14,padding:12,background:"#f8fafc",
   borderRadius:9,fontSize:13}}>
   <p><strong>{result.status}</strong> · Audience: {result.results.syntheticRecipients} ·
    Synthetic eligible: {result.results.syntheticEligible}</p>
   <p>Withdrawn: {result.results.withdrawn} ·
    Complaint-suppressed: {result.results.complaintSuppressed} ·
    Hard-bounce suppressed: {result.results.hardBounceSuppressed??0} ·
    Missing opt-in: {result.results.missingConsent}</p>
   {result.results.senderDomainPreflight&&<p>Domain fixture: {result.results.senderDomainPreflight.scenario} · {result.results.senderDomainPreflight.fixtureEligible?"Mock gate passed":"Mock gate blocked"} · blocked eligible {result.results.domainBlockedEligible??0} · real domain not verified.</p>}
   <p>Actual emails sent: <strong>0</strong> · Verified external receipts: <strong>0</strong></p>
   <button type="button" style={{...btn,background:"#475569",marginTop:8}}
    disabled={busy||!enabled}
    onClick={()=>{
     try{saveOfflineCsv(emailSimulationCsv(result),
      "medsol-email-simulation-evidence.csv");setError("");}
     catch(e){setError(e instanceof Error?e.message:"Synthetic email export denied");}
    }}>Export synthetic email evidence (unsigned CSV)</button>
   {result.results.syntheticJourneyPlan&&<details open>
    <summary>Virtual journey schedule · Fresh consent required at execution</summary>
    <table style={{width:"100%",fontSize:12,marginTop:8}}>
     <thead><tr><th align="left">Step</th><th align="left">Scheduled UTC</th>
      <th align="left">Virtual scenario</th><th align="left">Unknown outcomes</th></tr></thead>
     <tbody>{result.results.syntheticJourneyPlan.steps.map(step=>
      <tr key={step.key}><td>{step.key}</td><td>{step.scheduledAt}</td>
       <td>{step.scenario}</td><td>{step.virtualOutcomeUnknown}</td></tr>)}</tbody>
    </table>
   </details>}
   <p style={{fontSize:11,color:"#475569"}}>Immutable synthetic snapshot:
    {" "}{result.audienceDigest}</p>
  </section>}
  </>:<section style={{marginTop:14,border:"1px solid #dbe4ed",padding:12,borderRadius:8}}>
   <h4>WhatsApp / SMS and retention rehearsal</h4>
   <label>Purpose<select style={field} disabled={busy} value={purpose} onChange={e=>{setPurpose(e.target.value);setMailKey("");setMessageResult(null);}}>{["CAMPAIGN","RETENTION_CHECK_IN","RENEWAL_REMINDER","WIN_BACK"].map(x=><option key={x}>{x}</option>)}</select></label>
   <label>Mock outcome<select style={field} disabled={busy} value={messageScenario} onChange={e=>{setMessageScenario(e.target.value);setMailKey("");setMessageResult(null);}}>{["MOCK_ACCEPTED","MOCK_REJECTED","OUTCOME_UNKNOWN","TEMPLATE_REJECTED"].map(x=><option key={x}>{x}</option>)}</select></label>
   <p>No actual messages, points, rewards or financial liability. Consent and suppression remain channel-specific.</p>
   <button style={btn} disabled={busy||!campaignId||!brandId||!selected.length||!content.trim()} onClick={()=>void run(async()=>{
    const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(content)),contentDigest="sha256:"+Array.from(new Uint8Array(bytes)).map(v=>v.toString(16).padStart(2,"0")).join("");
    const requestKey=mailKey||crypto.randomUUID();setMailKey(requestKey);
    const data=await call("audience/message-rehearsals",{campaignId,brandId,contactIds:selected,contentDigest,requestKey,channel,purpose,scenario:messageScenario,fixtureOnly:true});
    setMessageResult(data as NonNullable<typeof messageResult>);
   })}>Record channel rehearsal — no send</button>
   {messageResult&&<p role="status">{messageResult.status} · eligible {messageResult.syntheticEligible} · virtual accepted {messageResult.virtualAccepted} · unknown {messageResult.virtualOutcomeUnknown} · actual sent {messageResult.actualMessagesSent}</p>}
  </section>}
  </>}
  <section style={{marginTop:16,border:"1px solid #dbe4ed",padding:12,borderRadius:8}}>
   <h4>Fictional loyalty account — independently approved points</h4>
   <p>Choose an anonymous synthetic contact in the audience above. No cash value, real points, discounts or customer rewards.</p>
   <label>Entry type<select style={field} value={rewardKind} disabled={busy} onChange={e=>setRewardKind(e.target.value)}><option>EARN</option><option>REDEEM</option></select></label>
   <label>Fictional points<input type="number" min={1} max={100000} style={field} value={rewardPoints} onChange={e=>setRewardPoints(e.target.value)}/></label>
   <label>Unique fictional source event key<input style={field} value={rewardEvent} placeholder="fixture-event-unique-key" onChange={e=>setRewardEvent(e.target.value)}/></label>
   <label>Request expiry<input type="date" style={field} value={rewardExpiry} onChange={e=>setRewardExpiry(e.target.value)}/></label>
   <label><input type="checkbox" checked={rewardConfirmed} onChange={e=>setRewardConfirmed(e.target.checked)}/> Fictional only; no monetary entitlement.</label>
   <p><button style={btn} disabled={busy||!selectedContact||!rewardConfirmed||!rewardEvent||!rewardExpiry||!campaignId||!brandId} onClick={()=>void run(async()=>{
    await call("audience/loyalty",{contactId:selectedContact,brandId,campaignId,sourceEventKey:rewardEvent,kind:rewardKind,points:Number(rewardPoints),expiresAt:new Date(rewardExpiry+"T23:59:59Z").toISOString(),fixtureOnly:true});
    setRewardResult(await call("audience/loyalty/"+encodeURIComponent(selectedContact)) as NonNullable<typeof rewardResult>);
   })}>Request independent reward review</button>{" "}<button style={btn} disabled={busy||!selectedContact} onClick={()=>void run(async()=>setRewardResult(await call("audience/loyalty/"+encodeURIComponent(selectedContact)) as NonNullable<typeof rewardResult>))}>Read fictional balance</button></p>
   {rewardResult?.contactId===selectedContact&&<><p role="status">Approved fictional balance: {rewardResult.balance} points.</p><ul>{rewardResult.entries.map(e=><li key={e.approvalId}>{e.kind} {e.points} · {e.sourceEventKey}</li>)}</ul><p>Pending reviews</p><ul>{rewardResult.pending.map(e=><li key={e.approvalId}>{e.input.kind} {e.input.points} · {e.expired?"expired":"pending"} · {e.approvalId}</li>)}</ul></>}
  </section>
 </details>;
}
