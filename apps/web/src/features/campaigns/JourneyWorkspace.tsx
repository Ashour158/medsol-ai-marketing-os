"use client";
import {useEffect,useState} from "react";
import type {WorkspaceSession} from "../../lib/workspace-session";
import {searchItem} from "../../lib/daily-loop";
import {usePilotMessages} from "../../lib/pilot-messages";
import ProductionPipelinePanel from "../pipeline/ProductionPipelinePanel";

export default function JourneyWorkspace({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),[campaign,setCampaign]=useState("");
 useEffect(()=>setCampaign(searchItem()),[]);
 return <section className="ui-card">
  <h2>{tr("Campaign journey")} <span className="ui-badge ui-badge-sim">{tr("Simulation")}</span></h2>
  <p>{tr("Open the campaign pipeline to check approvals and blockers. Scheduling is simulated.")}</p>
  {campaign&&/^[\w-]+$/.test(campaign)?<ProductionPipelinePanel session={session} campaignId={campaign}/>:<p>{tr("Select a campaign to see progress.")}</p>}
 </section>;
}
