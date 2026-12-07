"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import NotificationsInbox from "./NotificationsInbox";
import {MySessions} from "../organization";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function InboxWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="emerald" ariaLabel="Inbox views" sections={[
  {id:"notifications",label:"Notifications",render:()=><NotificationsInbox session={session}/>},
  {id:"sessions",label:"Sessions",render:()=><MySessions session={session}/>},
 ]}/>;
}
