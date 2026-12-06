"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CompanySetup from "./CompanySetup";
import {AgencyClients,AgencyGrants} from "../organization";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function CompanyWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="ochre" ariaLabel="Company views" sections={[
  {id:"profile",label:"Profile",render:()=><CompanySetup session={session}/>},
  {id:"clients",label:"Agency clients",render:()=><AgencyClients session={session}/>},
  {id:"agency-access",label:"Agency access",render:()=><AgencyGrants session={session}/>},
 ]}/>;
}
