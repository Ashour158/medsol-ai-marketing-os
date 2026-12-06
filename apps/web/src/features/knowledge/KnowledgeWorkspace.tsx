"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import KnowledgeDocuments from "../knowledge-docs/KnowledgeDocuments";
import DocumentVault from "./DocumentVault";
import KnowledgeConflicts from "../knowledge-docs/KnowledgeConflicts";
import KnowledgeFabricStudio from "../../app/knowledge-fabric-studio";
import MemoryGraphStudio from "../../app/memory-graph-studio";

export default function KnowledgeWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><KnowledgeDocuments session={session}/><DocumentVault session={session}/><KnowledgeConflicts session={session}/><KnowledgeFabricStudio identity={identity}/><MemoryGraphStudio identity={identity}/></div>;
}
