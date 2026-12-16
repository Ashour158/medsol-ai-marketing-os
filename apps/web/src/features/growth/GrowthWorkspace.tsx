// Blueprint: WF92/WF93/WF94/WF95
"use client";
import {useEffect,useState,type FormEvent} from "react";
import {PageHero,SanctuaryCard,DataTable,CompactForm,StatusPill,ErrorBanner,InlineNotice} from "../../components/sanctuary";
import {tableState} from "../../components/sanctuary/screen-state";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {linkRequest,shareUrl,sourceLabel,type CapturedLead,type LinksResponse,type TrackingLinkView} from "../../lib/tracking-links";
import RevenueBriefCard from "./RevenueBriefCard";

/** v2.7 Part XIII WF94 Growth workspace: tracking links per publication/ad, captured leads with source, revenue brief. */
export default function GrowthWorkspace({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),view=can(session,"leads:view"),manage=can(session,"leads:manage");
 const [links,setLinks]=useState<LinksResponse|null>(null),[leads,setLeads]=useState<CapturedLead[]|null>(null);
 const [error,setError]=useState<string|null>(null),[busy,setBusy]=useState(false),[copied,setCopied]=useState<string|null>(null);
 const [campaigns,setCampaigns]=useState<{id:string;name:string}[]>([]);
 useEffect(()=>{if(manage)void apiJson<{id:string;name:string}[]>("campaigns").then(c=>setCampaigns(c),()=>setCampaigns([]));},[manage]);
 /** Two fetches, two failures: one error for both would mark leads failed when only the links call failed. */
 const [linksError,setLinksError]=useState<unknown>(null),[leadsError,setLeadsError]=useState<unknown>(null);
 const load=()=>{setLinksError(null);setLeadsError(null);
  apiJson<LinksResponse>("growth/links").then(setLinks,setLinksError);
  apiJson<{leads:CapturedLead[]}>("growth/leads").then(r=>setLeads(r.leads),setLeadsError);};
 useEffect(()=>{if(view)load();},[view]);
 if(!view)return <p role="note">{tr("Lead access required.")}</p>;
 const origin=typeof window==="undefined"?"":window.location.origin;
 async function act(fn:()=>Promise<unknown>){setBusy(true);setError(null);try{await fn();load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 function create(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),v=(k:string)=>String(f.get(k)??"");
  void act(()=>apiJson("growth/links",{method:"POST",body:linkRequest({campaignId:v("campaignId"),channel:v("channel"),target:v("target")==="ad"?"ad":"publication",targetId:v("targetId"),variant:v("variant"),destinationUrl:v("destinationUrl")})}));
 }
 function copy(text:string){void navigator.clipboard?.writeText(text).then(()=>setCopied(text));}
 return <section className="ws-panel">
  <PageHero title={tr("Growth")} subtitle={tr("Tracking links, captured leads and the revenue brief.")} honestStatus="EXTERNAL_OFF"/>
  {error&&<ErrorBanner message={error} onRetry={load}/>}
  <RevenueBriefCard session={session}/>
  <SanctuaryCard title={tr("Tracking links")}>
   {links&&!links.allowedDomains.length&&<InlineNotice tone="warn" message={tr("No approved link domains yet. An owner must add them in Settings before links can be created.")}/>}
   {links&&!links.consentTextConfigured&&<InlineNotice tone="warn" message={tr("No lead consent text is set, so lead forms are closed.")}/>}
   {manage&&<CompactForm onSubmit={create} submitLabel={tr("Create link")} busy={busy}>
    <label><span>{tr("Campaign")}</span>{campaigns.length?<select name="campaignId" required defaultValue=""><option value="" disabled>{tr("Choose a campaign…")}</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>:<input name="campaignId" required/>}</label>
    <label>{tr("Channel")}<input name="channel" required placeholder="instagram"/></label>
    <label>{tr("Link for")}<select name="target"><option value="publication">{tr("Publication")}</option><option value="ad">{tr("Ad")}</option></select></label>
    <label>{tr("Publication or ad ID")}<input name="targetId"/></label>
    <label>{tr("Variant")}<input name="variant"/></label>
    <label>{tr("Destination (HTTPS)")}<input name="destinationUrl" type="url" required placeholder="https://"/></label>
   </CompactForm>}
   <DataTable<TrackingLinkView> {...tableState({loading:!links&&!linksError,error:linksError,data:links,retry:load})} rows={links?.links??[]} rowKey={l=>l.id} emptyTitle={tr("No tracking links yet")} columns={[
    {key:"source",header:tr("Source"),render:l=>sourceLabel({linkId:l.id,campaignId:l.campaignId,channel:l.channel,publicationId:l.publicationId,adRef:l.adRef,variant:l.variant})},
    {key:"campaign",header:tr("Campaign"),render:l=>campaigns.find(c=>c.id===l.campaignId)?.name??l.campaignId},
    {key:"visits",header:tr("Visits"),align:"end",render:l=>l.visits},
    {key:"status",header:tr("Status"),render:l=><StatusPill label={l.status==="ACTIVE"?tr("Active"):tr("Disabled")} tone={l.status==="ACTIVE"?"ok":"neutral"}/>},
    {key:"actions",header:tr("Actions"),render:l=><span style={{display:"flex",gap:6,flexWrap:"wrap"}}>
     <button type="button" onClick={()=>copy(shareUrl(origin,l.url))}>{copied===shareUrl(origin,l.url)?tr("Copied"):tr("Copy link")}</button>
     <button type="button" onClick={()=>copy(shareUrl(origin,l.leadFormUrl))}>{tr("Copy lead form link")}</button>
     {manage&&l.status==="ACTIVE"&&<button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("growth/links/"+l.id+"/disable",{method:"POST",body:{expectedVersion:l.version}}))}>{tr("Disable")}</button>}
    </span>},
   ]}/>
  </SanctuaryCard>
  <SanctuaryCard title={tr("Captured leads")} subtitle={tr("Real submissions from the hosted lead page, with purpose-bound consent.")}>
   <DataTable<CapturedLead> {...tableState({loading:!leads&&!leadsError,error:leadsError,data:leads,retry:load})} rows={leads??[]} rowKey={l=>l.id} emptyTitle={tr("No leads captured yet")} columns={[
    {key:"name",header:tr("Name"),render:l=>l.erased?tr("Erased"):l.name},
    {key:"contact",header:tr("Contact"),render:l=>[l.phone,l.email].filter(Boolean).join(" · ")||"—"},
    {key:"source",header:tr("Source"),render:l=>sourceLabel(l.source)},
    {key:"stage",header:tr("Stage"),render:l=>l.stage??"—"},
    {key:"origin",header:tr("Origin"),render:l=><StatusPill label={l.simulated?tr("Simulated"):tr("Real")} tone={l.simulated?"sim":"ok"}/>},
    {key:"at",header:tr("Received"),render:l=>l.createdAt.slice(0,16).replace("T"," ")},
    {key:"erase",header:tr("Actions"),render:l=>manage&&!l.erased?<button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("growth/leads/"+l.id+"/erase",{method:"POST"}))}>{tr("Erase personal data")}</button>:null},
   ]}/>
  </SanctuaryCard>
 </section>;
}
