// Blueprint: E15/E18/WF09/S05
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SocialDiscussionTriageLab from "../../app/social-discussion-triage-lab";

/** Community: triage social comments and messages, with safety cases routed to the right people. */
export default function CommunityWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <section className="ui-page">
  <header className="ui-page-head"><div><h2>Community <span className="ui-badge ui-badge-sim">Simulation</span></h2>
   <p className="ui-lead">Sort incoming comments and messages, reply through review, and route possible safety reports. Until a channel is connected, items are entered here.</p></div></header>
  <SocialDiscussionTriageLab identity={identity}/>
 </section>;
}
