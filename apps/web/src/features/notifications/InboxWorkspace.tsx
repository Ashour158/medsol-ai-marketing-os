"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import NotificationsInbox from "./NotificationsInbox";
import {MySessions} from "../organization";

export default function InboxWorkspace({session}:{session:WorkspaceSession}){
 return <><NotificationsInbox session={session}/><MySessions session={session}/></>;
}
