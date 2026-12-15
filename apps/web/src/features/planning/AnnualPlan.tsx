"use client";
// Blueprint: E54 Annual Operating Cycle (Part XVIII): the CMO's yearly plan. A template draft, not a model call.
import {useCallback,useEffect,useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import {formatMoney,moneyInputValue} from "../../lib/ui-format";
import {CADENCE_LABEL,PLAN_CHANNELS,ROLE_LABEL,describeTarget,emptyPlanForm,planRequest,setTargetCount,type PlanChannel,type PlanForm,type PlanTarget} from "../../lib/annual-plan-form";

type Summary={allocatedMinor:number;unallocatedMinor:number;overBudget:boolean;byRole:{roleKey:keyof typeof ROLE_LABEL;budgetMinor:number;deliverablesPerYear:number}[];byChannel:{channel:string;budgetMinor:number;sharePct:number}[]};
type Plan={id:string;year:number;status:string;budgetMinor:number;currency:string;draftSource:string;version:number;createdBy:string;targets:PlanTarget[];summary:Summary;
 goals:{text:string;metric:string;target:string}[];strategies:{title:string;detail:string}[]};
const STATUS:Record<string,string>={DRAFT:"Draft",IN_REVIEW:"Waiting for review",APPROVED:"Approved",CLOSED:"Closed"};

export default function AnnualPlan({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),{askReason}=useConfirmDialog();
 const [form,setForm]=useState<PlanForm>(()=>emptyPlanForm()),[plan,setPlan]=useState<Plan|null>(null),[targets,setTargets]=useState<PlanTarget[]>([]);
 const [error,setError]=useState(""),[note,setNote]=useState(""),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 const view=can(session,"budget:view"),manage=can(session,"budget:manage"),approve=can(session,"campaign:approve");
 const load=useCallback(async(year:string)=>{
  try{const r=await apiJson<{plan:Plan|null}>("annual-plan?year="+encodeURIComponent(year));setPlan(r.plan);setTargets(r.plan?.targets??[]);
   if(r.plan)setForm(f=>({...f,budget:moneyInputValue(r.plan!.budgetMinor,r.plan!.currency),currency:r.plan!.currency,goals:r.plan!.goals.map(g=>g.text+" | "+g.metric+" | "+g.target).join("\n"),
    strategies:r.plan!.strategies.map(s=>s.title+" | "+s.detail).join("\n"),channels:[...new Set(r.plan!.targets.map(t=>t.channel))] as PlanChannel[]}));}
  catch(e){setError(e instanceof Error?e.message:"Could not load the plan.");}finally{setLoaded(true);}
 },[]);
 useEffect(()=>{if(view)void load(form.year);},[view,load]);// eslint-disable-line react-hooks/exhaustive-deps
 async function act(fn:()=>Promise<unknown>,ok:string){setBusy(true);setError("");setNote("");try{await fn();setNote(ok);await load(form.year);}catch(e){setError(e instanceof Error?e.message:"Something went wrong.");}finally{setBusy(false);}}
 const editable=manage&&(!plan||plan.status==="DRAFT");
 const save=(useTargets:boolean)=>{const r=planRequest(form,useTargets?targets:undefined);if(!r.ok){setError(r.error);return;}
  void act(()=>apiJson("annual-plan/draft",{method:"POST",body:{...r.body,...(plan?{expectedVersion:plan.version}:{})}}),useTargets?"Your changes are saved as a draft.":"A starting plan is ready. Edit the numbers, then send it for review.");};
 const review=async(action:"SUBMIT"|"APPROVED"|"REJECTED")=>{if(!plan)return;
  const rationale=action==="SUBMIT"?undefined:await askReason(action==="APPROVED"?"Why is this plan right?":"What should change?",3);
  if(action!=="SUBMIT"&&rationale===null)return;
  void act(()=>apiJson("annual-plan/"+plan.id+"/review",{method:"POST",body:{action,...(rationale?{rationale}:{})}}),action==="SUBMIT"?"Sent for review.":action==="APPROVED"?"Plan approved.":"Sent back to the drafter.");};
 if(!view)return null;
 if(!loaded)return <p role="status">{tr("Loading the yearly plan…")}</p>;
 const money=(n:number)=>formatMoney(n,plan?.currency??form.currency);
 return <section className="alpha-card" aria-labelledby="annual-plan-heading">
  <div className="alpha-kicker">{tr("Yearly plan")}</div>
  <h2 id="annual-plan-heading">{tr("Plan the year")} {form.year}{plan?" · "+tr(STATUS[plan.status]??plan.status):""}</h2>
  <p className="alpha-subtle">{tr("Set the year's goals and budget. The system drafts a starting plan from a template. It is not an AI guess, so check every number. Once approved, each role gets its share.")}</p>
  {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{note&&<p role="status">{note}</p>}
  {editable&&<div className="ws-form">
   <label>{tr("Year")}<input value={form.year} inputMode="numeric" disabled={!!plan} onChange={e=>setForm({...form,year:e.target.value})}/></label>
   <label>{tr("Yearly budget")}<input value={form.budget} inputMode="decimal" onChange={e=>setForm({...form,budget:e.target.value})}/></label>
   <label>{tr("Currency")}<input value={form.currency} maxLength={3} onChange={e=>setForm({...form,currency:e.target.value.toUpperCase()})}/></label>
   <label>{tr("Goals, one per line: goal | metric | target")}<textarea rows={3} value={form.goals} onChange={e=>setForm({...form,goals:e.target.value})}/></label>
   <label>{tr("Strategies, one per line: title | detail")}<textarea rows={3} value={form.strategies} onChange={e=>setForm({...form,strategies:e.target.value})}/></label>
   <fieldset><legend>{tr("Channels")}</legend>{PLAN_CHANNELS.map(c=><label key={c} className="ui-check"><input type="checkbox" checked={form.channels.includes(c)}
    onChange={e=>setForm({...form,channels:e.target.checked?[...form.channels,c]:form.channels.filter(x=>x!==c)})}/> {c.replace(/_/g," ")}</label>)}</fieldset>
   <button className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>save(false)}>{plan?tr("Redraft from the template"):tr("Draft the plan")}</button>
  </div>}
  {plan&&<>
   <h3>{tr("Who delivers what")}</h3>
   <table className="ui-table"><thead><tr><th>{tr("Role")}</th><th>{tr("Channel")}</th><th>{tr("Target")}</th><th>{tr("Budget")}</th>{plan?.status==="APPROVED"&&<th/>}</tr></thead><tbody>
    {targets.map((t,i)=><tr key={t.roleKey+t.channel+t.deliverable}><td>{tr(ROLE_LABEL[t.roleKey])}</td><td>{t.channel.replace(/_/g," ")}</td>
     <td>{editable?<><input aria-label={tr("Count")} type="number" min={1} max={1000} value={t.count} style={{width:"5rem"}} onChange={e=>setTargets(setTargetCount(targets,i,Number(e.target.value)))}/> {tr(CADENCE_LABEL[t.cadence])}</>:describeTarget(t)}</td><td>{money(t.budgetMinor)}</td>{plan?.status==="APPROVED"&&<td>{(t as PlanTarget&{id?:string}).id&&<button className="ui-btn" disabled={busy} onClick={()=>void act(()=>apiJson("annual-plan/targets/"+(t as PlanTarget&{id:string}).id+"/produce",{method:"POST",body:{}}),"A template draft is ready in Content for your review. Nothing is published.")}>{tr("Draft one")}</button>}</td>}</tr>)}
   </tbody></table>
   {editable&&<button className="ui-btn" disabled={busy} onClick={()=>save(true)}>{tr("Save my changes")}</button>}
   <h3>{tr("Where the money goes")}</h3>
   <p>{tr("Allocated")}: {money(plan.summary.allocatedMinor)} · {tr("Not yet allocated")}: {money(plan.summary.unallocatedMinor)}{plan.summary.overBudget?" · "+tr("Over budget"):""}</p>
   <ul>{plan.summary.byRole.map(r=><li key={r.roleKey}>{tr(ROLE_LABEL[r.roleKey])}: {money(r.budgetMinor)} · {r.deliverablesPerYear} {tr("items a year")}</li>)}</ul>
   <div className="ui-actions">
    {plan.status==="DRAFT"&&manage&&plan.createdBy===session.userId&&<button className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>void review("SUBMIT")}>{tr("Send for review")}</button>}
    {plan.status==="IN_REVIEW"&&approve&&plan.createdBy!==session.userId&&<><button className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>void review("APPROVED")}>{tr("Approve the plan")}</button>
     <button className="ui-btn" disabled={busy} onClick={()=>void review("REJECTED")}>{tr("Send back")}</button></>}
    {plan.status==="IN_REVIEW"&&plan.createdBy===session.userId&&<p role="status">{tr("Waiting for a second person to review. You cannot approve your own plan.")}</p>}
   </div>
  </>}
 </section>;
}
