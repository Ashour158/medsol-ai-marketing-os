"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import UsersAdmin from "./UsersAdmin";
import RolesAdmin from "./RolesAdmin";
import {OrgStructure} from "../organization";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function UsersWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="plum" ariaLabel="User views" sections={[
  {id:"people",label:"People",render:()=><UsersAdmin session={session}/>},
  {id:"roles",label:"Roles",render:()=><RolesAdmin session={session}/>},
  {id:"structure",label:"Org structure",render:()=><OrgStructure session={session}/>},
 ]}/>;
}
