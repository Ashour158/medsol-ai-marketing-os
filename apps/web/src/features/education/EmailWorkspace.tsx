"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SyntheticEmailStudio from "../../app/synthetic-email-studio";
import EducationJourneys from "./EducationJourneys";
import LoyaltyLedger from "../loyalty/LoyaltyLedger";

export default function EmailWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><SyntheticEmailStudio identity={identity}/><EducationJourneys session={session}/><LoyaltyLedger session={session}/></div>;
}
