"use client";
import {useEffect,useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import CampaignStrategy from "../planning/CampaignStrategy";

/** Strategy & briefs: the governed strategy plan for any campaign, in the new workspace. */
export default function StrategyWorkspace({session}:{session:WorkspaceSession}){
 const [campaigns,setCampaigns]=useState<{id:string;name:string}[]>([]);
 useEffect(()=>{void apiJson<{id:string;name:string}[]>("campaigns").then(setCampaigns).catch(()=>setCampaigns([]));},[]);
 return <section className="ui-page">
  <header className="ui-page-head"><div><h2>Strategy & briefs</h2>
   <p className="ui-lead">Write the plan behind each campaign: audiences, messages, tactics, budget, scenarios and the decisions you made. Someone else approves it.</p></div></header>
  <CampaignStrategy session={session} campaigns={campaigns}/>
 </section>;
}
