"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import MediaEditor from "./MediaEditor";
import MediaRenders from "../rendering/MediaRenders";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function MediaWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="teal" ariaLabel="Media views" sections={[
  {id:"edits",label:"Edits",render:()=><MediaEditor session={session}/>},
  {id:"renders",label:"Renders",render:()=><MediaRenders session={session}/>},
 ]}/>;
}
