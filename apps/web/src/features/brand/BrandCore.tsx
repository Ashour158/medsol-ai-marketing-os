"use client";
// Blueprint: E55 Brand Core, WF110 (Part XVIII). A guided view over the company profile and brand voice owners; it stores nothing itself.
import {useEffect,useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson} from "../../lib/workspace-session";
import {workspaceSectionHref} from "../../lib/workspace-hubs";
import {brandGuide,type BrandGuide} from "../../lib/brand-core-guide";

const optional=<T,>(p:Promise<T>)=>p.catch(()=>null);
const MARK={DONE:"✓",WARN:"!",MISSING:"○"} as const;
type Profiles=Parameters<typeof brandGuide>;

export default function BrandCore(){
 const tr=usePilotMessages();
 const [guide,setGuide]=useState<BrandGuide|null>(null);
 useEffect(()=>{
  let live=true;
  void Promise.all([optional(apiJson<Profiles[0]>("company/context")),optional(apiJson<Profiles[1]>("brand-voice"))])
   .then(([company,voice])=>{if(live)setGuide(brandGuide(company,voice));});
  return()=>{live=false;};
 },[]);
 if(!guide)return <p role="status">{tr("Loading your brand…")}</p>;
 if(!guide.known)return null;
 return <section className="alpha-card" aria-labelledby="brand-core-heading">
  <div className="alpha-kicker">{tr("Brand core")}</div>
  <h2 id="brand-core-heading">{guide.next?tr("Build your brand"):tr("Your brand is ready")} · {guide.done}/{guide.total}</h2>
  <p className="alpha-subtle">{tr("Everything the AI makes starts from your brand. Fill in each part once and every draft, image and video uses it.")}</p>
  <progress max={guide.total} value={guide.done} aria-label={tr("Brand progress")}/>
  <ol className="ui-steps">
   {guide.items.map(i=><li key={i.key} aria-current={guide.next?.key===i.key?"step":undefined}>
    <div><strong><span aria-hidden="true">{MARK[i.state]} </span>{tr(i.label)}</strong><p>{tr(i.detail)}</p></div>
    {i.state!=="DONE"&&<a className="ui-btn" href={workspaceSectionHref(i.tab)}>{tr("Open")}</a>}
   </li>)}
  </ol>
  {guide.pendingReview&&<p role="status">{tr("Some of this is still waiting for a second person to approve it. Drafts only use approved brand details.")}</p>}
 </section>;
}
