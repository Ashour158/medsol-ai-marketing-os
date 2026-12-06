"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SettingsCenter from "./SettingsCenter";
import BusinessCalendar from "./BusinessCalendar";
import SubscriptionSeats from "./SubscriptionSeats";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function SettingsWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="plum" ariaLabel="Settings views" sections={[
  {id:"general",label:"General",render:()=><SettingsCenter session={session}/>},
  {id:"calendar",label:"Business calendar",render:()=><BusinessCalendar session={session}/>},
  {id:"seats",label:"Seats",render:()=><SubscriptionSeats session={session}/>},
 ]}/>;
}
