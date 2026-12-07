"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import MarketIntelligenceStudio from "../../app/market-intelligence-studio";

export default function MarketIntelligenceWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <MarketIntelligenceStudio identity={identity}/>;
}
