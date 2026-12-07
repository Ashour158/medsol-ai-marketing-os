"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import KnowledgeDocuments from "../knowledge-docs/KnowledgeDocuments";
import DocumentVault from "./DocumentVault";
import KnowledgeConflicts from "../knowledge-docs/KnowledgeConflicts";
import KnowledgeFabricStudio from "../../app/knowledge-fabric-studio";
import MemoryGraphStudio from "../../app/memory-graph-studio";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function KnowledgeWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><h2>Knowledge</h2><SectionTabs tone="slate" ariaLabel="Knowledge views" sections={[
  {id:"documents",label:"Documents",render:()=><KnowledgeDocuments session={session}/>},
  {id:"vault",label:"Vault",render:()=><DocumentVault session={session}/>},
  {id:"conflicts",label:"Conflicts",render:()=><KnowledgeConflicts session={session}/>},
  {id:"fabric",label:"Learning fabric",render:()=><KnowledgeFabricStudio identity={identity}/>},
  {id:"memory",label:"Memory graph",render:()=><MemoryGraphStudio identity={identity}/>},
 ]}/></div>;
}
