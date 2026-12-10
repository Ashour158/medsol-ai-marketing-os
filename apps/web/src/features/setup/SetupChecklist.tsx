"use client";
// Blueprint: WF98 (Part XVI.3) first-run setup checklist for administrators.
import {useEffect,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {usePilotMessages} from "../../lib/pilot-messages";
import {nextSetupStep,setupProgress,setupSteps,type SetupFacts,type SetupStep} from "../../lib/setup-checklist";

const optional=<T,>(p:Promise<T>)=>p.catch(()=>null);
const MARK:Record<SetupStep["status"],string>={DONE:"✓",IN_REVIEW:"…",TODO:"○",UNKNOWN:"?"};

export default function SetupChecklist({session}:{session:Pick<WorkspaceSession,"permissions">}){
 const tr=usePilotMessages();
 const [steps,setSteps]=useState<SetupStep[]|null>(null);
 const admin=session.permissions.includes("users:manage")||session.permissions.includes("company:manage");
 useEffect(()=>{
  if(!admin)return;
  void Promise.all([
   optional(apiJson<SetupFacts["company"]>("company/context")),
   optional(apiJson<SetupFacts["brand"]>("brand-voice")),
   optional(apiJson<unknown[]>("admin/users")),
   optional(apiJson<unknown[]>("admin/rules")),
   optional(apiJson<unknown[]>("campaigns")),
  ]).then(([company,brand,users,rules,campaigns])=>setSteps(setupSteps({company,brand,users,rules,campaigns})));
 },[admin]);
 if(!admin||!steps)return null;
 const next=nextSetupStep(steps);
 if(!next)return null;
 const {done,total}=setupProgress(steps);
 return <section className="alpha-card" aria-labelledby="setup-heading">
  <div className="alpha-kicker">{tr("Get started")}</div>
  <h2 id="setup-heading">{tr("Set up your company")} · {done}/{total}</h2>
  <progress max={total} value={done} aria-label={tr("Setup progress")}/>
  <ol className="ui-steps">
   {steps.map(s=><li key={s.id} aria-current={s.id===next.id?"step":undefined}>
    <div><strong><span aria-hidden="true">{MARK[s.status]} </span><a href={"/app/"+s.tab}>{tr(s.label)}</a></strong>
     <p>{tr(s.detail)}{s.status==="IN_REVIEW"?" "+tr("Waiting for a second person to review."):""}{s.status==="UNKNOWN"?" "+tr("You cannot see this area."):""}</p></div>
   </li>)}
  </ol>
  <a className="ui-btn ui-btn-primary" href={"/app/"+next.tab}>{tr("Continue")}: {tr(next.label)}</a>
 </section>;
}
