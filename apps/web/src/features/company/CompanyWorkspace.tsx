"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CompanySetup from "./CompanySetup";
import {AgencyClients} from "../organization";

export default function CompanyWorkspace({session}:{session:WorkspaceSession}){
 return <><CompanySetup session={session}/><AgencyClients session={session}/></>;
}
