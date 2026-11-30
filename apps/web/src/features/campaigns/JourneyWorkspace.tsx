"use client";
import {useEffect,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import OfflineCampaignJourneyStudio from "../../app/offline-campaign-journey-studio";

/** Campaign journey, mounted natively (previously only in the classic Command Center). Simulation: nothing leaves the system. */
export default function JourneyWorkspace({session}:{session:WorkspaceSession}){
 const [campaignId,setCampaignId]=useState("");
 useEffect(()=>{setCampaignId(new URLSearchParams(window.location.search).get("campaign")??"");},[]);
 const [data,setData]=useState<{campaigns:unknown[];products:unknown[]}|null>(null);
 useEffect(()=>{void Promise.all([apiJson<unknown[]>("campaigns").catch(()=>[]),apiJson<unknown[]>("products").catch(()=>[])]).then(([campaigns,products])=>setData({campaigns,products}));},[]);
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <section className="ui-page">
  <header className="ui-page-head"><div><h2>Campaign journey <span className="ui-badge ui-badge-sim">Simulation</span></h2>
   <p className="ui-lead">Walk one campaign through every stage, from objective to learning. Channels are simulated: nothing is sent or posted.</p></div></header>
  {data?<OfflineCampaignJourneyStudio identity={identity} campaigns={data.campaigns as never} products={data.products as never} campaignHandoff={campaignId?{...identity,campaignId,revision:1}:null}/>:<div className="ui-skeleton-list" aria-busy="true"><div/><div/></div>}
 </section>;
}
