"use client";
// Blueprint: WF98 (Part XVI.3) first-run setup checklist for administrators.
import {useEffect,useState} from "react";
import {workspaceSectionHref} from "../../lib/workspace-hubs";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {usePilotMessages} from "../../lib/pilot-messages";
import {nextSetupStep,setupProgress,setupSteps,type SetupFacts,type SetupStep} from "../../lib/setup-checklist";

const optional=<T,>(p:Promise<T>)=>p.catch(()=>null);
const STATUS={TODO:"To do",DONE:"Complete",UNKNOWN:"Unavailable",IN_REVIEW:"Waiting for review"};
const MARK:Record<SetupStep["status"],string>={DONE:"✓",IN_REVIEW:"…",TODO:"○",UNKNOWN:"?"};

export default function SetupChecklist({session}:{session:Pick<WorkspaceSession,"permissions">}){
 const tr=usePilotMessages();
 const [attempt,retry]=useState(0);
 const [steps,setSteps]=useState<SetupStep[]|null>(null);
 const admin=session.permissions.includes("users:manage")||session.permissions.includes("company:manage");
 useEffect(()=>{
  if(!admin)return;
  let live=true;setSteps(null);
  void Promise.all([
   optional(apiJson<SetupFacts["company"]>("company/context")),
   optional(apiJson<SetupFacts["brand"]>("brand-voice")),
   optional(apiJson<{disabled:boolean;invitationExpired?:boolean}[]>("admin/users").then(users=>users.filter(u=>!u.disabled&&!u.invitationExpired))),
   optional(apiJson<{enabled:boolean}[]>("admin/rules").then(rules=>rules.filter(r=>r.enabled))),
   optional(apiJson<SetupFacts["objectives"]>("objectives")),
   optional(apiJson<unknown[]>("campaigns")),
   optional(apiJson<unknown[]>("tenancy/brands")),
  ]).then(([company,brand,users,rules,objectives,campaigns,brands])=>{if(live)setSteps(setupSteps({company,brand,users,rules,objectives,campaigns,brands}));});
  return()=>{live=false;};
 },[admin,attempt]);
 if(!admin)return null;
 if(!steps)return <p role="status">{tr("Loading setup…")}</p>;
 const next=nextSetupStep(steps);
 if(!next)return null;
 const {done,total}=setupProgress(steps);
 return <section className="alpha-card" aria-labelledby="setup-heading">
  <div className="alpha-kicker">{tr("Get started")}</div>
  <h2 id="setup-heading">{tr("Set up your company")} · {done}/{total}</h2>
  <progress max={total} value={done} aria-label={tr("Setup progress")}/>
  <ol className="ui-steps">
   {steps.map(s=><li key={s.id} aria-current={s.id===next.id?"step":undefined}>
    <div><strong><span aria-hidden="true">{MARK[s.status]} </span>{s.status==="UNKNOWN"?tr(s.label):<a href={workspaceSectionHref(s.tab)}>{tr(s.label)}</a>} · {tr(STATUS[s.status])}</strong>
     <p>{tr(s.detail)}{s.status==="IN_REVIEW"?" "+tr("Waiting for a second person to review."):""}{s.status==="UNKNOWN"?" "+tr("You cannot see this area."):""}</p></div>
   </li>)}
  </ol>
  {steps.some(s=>s.status==="UNKNOWN")&&<p role="alert">{tr("Setup status unavailable. Try again or ask an administrator.")} <button className="ui-btn" onClick={()=>retry(n=>n+1)}>{tr("Try again")}</button></p>}
  {next.status!=="UNKNOWN"&&<a className="ui-btn ui-btn-primary" href={workspaceSectionHref(next.tab)}>{tr("Continue")}: {tr(next.label)}</a>}
 </section>;
}
