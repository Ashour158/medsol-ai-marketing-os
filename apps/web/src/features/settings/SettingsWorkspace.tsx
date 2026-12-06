"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SettingsCenter from "./SettingsCenter";
import BusinessCalendar from "./BusinessCalendar";
import SubscriptionSeats from "./SubscriptionSeats";

export default function SettingsWorkspace({session}:{session:WorkspaceSession}){
 return <><SettingsCenter session={session}/><BusinessCalendar session={session}/><SubscriptionSeats session={session}/></>;
}
