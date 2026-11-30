"use client";
import {useConfirmDialog} from "../shared/ConfirmDialog";
// Close-out Z6b
import BrandClaimPolicy from "./BrandClaimPolicy";
import VoiceEvidencePanel from "./VoiceEvidencePanel";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {TRAITS,VOICE_BAND,friendlyError,splitList,statusLabel} from "../../lib/k6";

/** WF50 brand voice, tone and character, plus the brand-foundation builder. */
type Voice={personality:string;traits:Record<string,number>;preferredWords:string[];bannedWords:string[];examples:{good:string;bad:string;note:string}[];
 channelTone:Record<string,string>;audienceTone:Record<string,string>;foundation:Foundation|null};
type Foundation={positioning:string;values:string[];personality:string[];palette:{name:string;hex:string;use:string}[];typography:{heading:string;body:string;arabic:string};logoBrief:string;guidelinesOutline:string[]};
type Profile={id:string;version:number;status:string;content:Voice;submittedBy:string};
type State={approved:Profile|null;working:Profile|null;history:{version:number}[];canEdit:boolean;canDecide:boolean};
type Score={scored:boolean;message?:string;score?:number;band?:string;reasons?:{code:string;severity:string;message:string}[]};
const EMPTY:Voice={personality:"",traits:{formality:0,warmth:0,energy:0,technicality:0,humor:0},preferredWords:[],bannedWords:[],examples:[],channelTone:{},audienceTone:{},foundation:null};

export default function BrandVoice({session}:{session:WorkspaceSession}){
 const {askReason}=useConfirmDialog();
 const [state,setState]=useState<State|null>(null),[voice,setVoice]=useState<Voice>(EMPTY),[busy,setBusy]=useState(false);
 const [error,setError]=useState(""),[message,setMessage]=useState(""),[sample,setSample]=useState(""),[score,setScore]=useState<Score|null>(null);
 const [values,setValues]=useState(""),[personality,setPersonality]=useState("trustworthy");
 const load=useCallback(async()=>{setError("");
  try{const s=await apiJson<State>("brand-voice");setState(s);setVoice({...EMPTY,...((s.working??s.approved)?.content??{})});}catch(e){setError(friendlyError(e));}},[]);
 useEffect(()=>{void load();},[load]);
 const latest=Math.max(0,...(state?.history.map(h=>h.version)??[0]));
 async function act(fn:()=>Promise<unknown>,ok:string){setBusy(true);setError("");setMessage("");try{await fn();setMessage(ok);await load();}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}
 async function preview(){setError("");try{setScore(await apiJson<Score>("brand-voice/score",{method:"POST",body:{text:sample,profile:voice}}));}catch(e){setError(friendlyError(e));}}
 async function propose(){setError("");try{const r=await apiJson<{proposal:Foundation}>("brand-voice/foundation",{method:"POST",body:{values:splitList(values,8),personality:[personality]}});
  setVoice(v=>({...v,foundation:r.proposal}));setMessage("Proposal added below. Edit it, then save the draft.");}catch(e){setError(friendlyError(e));}}
 const working=state?.working,canEdit=!!state?.canEdit&&can(session,"brand:manage");
 if(!state&&!error)return <section className="alpha-card"><p role="status">Loading brand voice…</p></section>;
 return <div className="ws-form">
  <section><h2>Brand & voice</h2>
   <p className="alpha-subtle">Describe how the brand sounds. Every new AI or template draft is scored against the approved voice; the score is a guide for reviewers, not a judgement.</p>
   <p>{state?.approved?"Approved voice: version "+state.approved.version:"No approved voice yet."}{working?" · Draft v"+working.version+" ("+statusLabel(working.status).toLowerCase()+")":""}</p>
   {error&&<p role="alert" aria-live="assertive" style={{color:"#9b1c1c"}}>{error}</p>}{message&&<p role="status" aria-live="polite">{message}</p>}
  </section>
  <fieldset disabled={!canEdit||busy} style={{border:0,padding:0,margin:0}}>
   <section><h3>Character</h3>
    <label style={{minWidth:"min(100%,520px)"}}>Personality in a sentence<input value={voice.personality} maxLength={500} onChange={e=>setVoice({...voice,personality:e.target.value})}/></label>
    {TRAITS.map(t=><label key={t.id}>{t.low} ↔ {t.high}
     <input type="range" min={-2} max={2} step={1} value={voice.traits[t.id]??0} aria-valuetext={String(voice.traits[t.id]??0)}
      onChange={e=>setVoice({...voice,traits:{...voice.traits,[t.id]:Number(e.target.value)}})}/></label>)}
   </section>
   <section><h3>Words</h3>
    <label>Preferred words (comma separated)<input value={voice.preferredWords.join(", ")} onChange={e=>setVoice({...voice,preferredWords:splitList(e.target.value.toLowerCase())})}/></label>
    <label>Words to avoid<input value={voice.bannedWords.join(", ")} onChange={e=>setVoice({...voice,bannedWords:splitList(e.target.value.toLowerCase())})}/></label>
    {voice.examples.map((x,i)=><div key={i}>
     <label style={{minWidth:"min(100%,320px)"}}>Good example<textarea rows={2} value={x.good} onChange={e=>setVoice({...voice,examples:voice.examples.map((y,j)=>j===i?{...y,good:e.target.value}:y)})}/></label>
     <label style={{minWidth:"min(100%,320px)"}}>Bad example<textarea rows={2} value={x.bad} onChange={e=>setVoice({...voice,examples:voice.examples.map((y,j)=>j===i?{...y,bad:e.target.value}:y)})}/></label>
     <button type="button" onClick={()=>setVoice({...voice,examples:voice.examples.filter((_,j)=>j!==i)})}>Remove</button></div>)}
    <button type="button" onClick={()=>setVoice({...voice,examples:[...voice.examples,{good:"",bad:"",note:""}]})}>Add example</button>
   </section>
   <section><h3>Brand builder</h3>
    <p className="alpha-subtle">Generates a starting proposal from the approved company setup. The brand owner edits and approves it.</p>
    <label>Values (comma separated)<input value={values} onChange={e=>setValues(e.target.value)} placeholder="Care, expertise, speed"/></label>
    <label>Personality<select value={personality} onChange={e=>setPersonality(e.target.value)}>
     {["trustworthy","caring","innovative","energetic","premium"].map(p=><option key={p} value={p}>{statusLabel(p.toUpperCase())}</option>)}</select></label>
    <button type="button" onClick={()=>void propose()}>Propose brand foundation</button>
    {voice.foundation&&<div>
     <label style={{minWidth:"min(100%,520px)"}}>Positioning<textarea rows={2} value={voice.foundation.positioning} onChange={e=>setVoice({...voice,foundation:{...voice.foundation!,positioning:e.target.value}})}/></label>
     <div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"8px 0"}}>{voice.foundation.palette.map(c=><div key={c.hex} className="alpha-stat" style={{minWidth:110}}>
      <span aria-hidden="true" style={{display:"block",height:28,borderRadius:6,background:c.hex,border:"1px solid #ccd"}}/><strong style={{fontSize:".9rem"}}>{c.name}</strong><span>{c.hex} · {c.use}</span></div>)}</div>
     <p>Typography: {voice.foundation.typography.heading} / {voice.foundation.typography.body} · Arabic: {voice.foundation.typography.arabic}</p>
     <p className="alpha-subtle">Logo brief: {voice.foundation.logoBrief}</p>
    </div>}
   </section>
  </fieldset>
  <section><h3>Try it</h3>
   <label style={{minWidth:"min(100%,520px)"}}>Sample text<textarea rows={3} value={sample} onChange={e=>setSample(e.target.value)} placeholder="Paste a post or email to score against this voice"/></label>
   <button type="button" disabled={!sample.trim()} onClick={()=>void preview()}>Score sample</button>
   {score&&(score.scored?<div aria-live="polite"><p><strong>{score.score}/100</strong> · {VOICE_BAND[score.band??""]??score.band} (heuristic)</p>
    <ul>{score.reasons?.map(r=><li key={r.code+r.message}>{r.message}</li>)}</ul></div>:<p>{score.message}</p>)}
  </section>
  <section>
   {canEdit&&<button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("brand-voice",{method:"POST",body:{scope:"org",profile:voice,expectedVersion:latest}}),"Draft saved.")}>Save draft</button>}
   {canEdit&&working?.status==="DRAFT"&&<button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("brand-voice/"+working.id+"/submit",{method:"POST"}),"Sent for approval.")}>Submit for approval</button>}
   {state?.canDecide&&working?.status==="IN_REVIEW"&&(working.submittedBy===session.userId?<p className="alpha-subtle">Someone else must approve your submission.</p>:<>
    <button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("brand-voice/"+working.id+"/decide",{method:"POST",body:{decision:"APPROVED"}}),"Approved.")}>Approve voice v{working.version}</button>
    <button type="button" disabled={busy} onClick={async()=>{const r=await askReason("Reason for rejecting");if(r)void act(()=>apiJson("brand-voice/"+working.id+"/decide",{method:"POST",body:{decision:"REJECTED",rationale:r}}),"Rejected.");}}>Reject</button></>)}
  </section>
  <VoiceEvidencePanel session={session}/>
  <BrandClaimPolicy session={session}/>
 </div>;
}
