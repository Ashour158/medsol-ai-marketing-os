"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SyntheticEmailStudio from "../../app/synthetic-email-studio";
import EducationJourneys from "./EducationJourneys";
import LoyaltyLedger from "../loyalty/LoyaltyLedger";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function EmailWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><h2>Email</h2><SectionTabs tone="coral" ariaLabel="Email views" sections={[
  {id:"studio",label:"Email studio",render:()=><SyntheticEmailStudio identity={identity}/>},
  {id:"journeys",label:"Education journeys",render:()=><EducationJourneys session={session}/>},
  {id:"loyalty",label:"Loyalty",render:()=><LoyaltyLedger session={session}/>},
 ]}/></div>;
}
