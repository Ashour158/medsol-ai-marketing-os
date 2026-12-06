"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import UsersAdmin from "./UsersAdmin";
import RolesAdmin from "./RolesAdmin";
import {OrgStructure} from "../organization";

export default function UsersWorkspace({session}:{session:WorkspaceSession}){
 return <div className="ui-page"><UsersAdmin session={session}/><OrgStructure session={session}/><RolesAdmin session={session}/></div>;
}
