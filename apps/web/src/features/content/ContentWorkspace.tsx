"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ContentStudio from "./ContentStudio";
import CopyVariants from "./CopyVariants";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function ContentWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="teal" ariaLabel="Content views" sections={[
  {id:"drafts",label:"Drafts",render:()=><ContentStudio session={session}/>},
  {id:"variants",label:"Copy variants",render:()=><CopyVariants session={session}/>},
 ]}/>;
}
