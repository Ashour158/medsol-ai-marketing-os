import {takeBffRate} from "../../../../lib/bff-rate-limit";
import {isStepUpDenial,STEP_UP_HEADER} from "../../../../lib/step-up";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, sameOrigin, unseal, type Session } from "../../../../lib/marketing-auth";

const routes = new Set(["annual-plan", "automation", "motion", "renders", "custom-fields", "kpis", "studio", "collateral", "ugc", "work", "plans", "goals", "launches", "company", "brand-voice", "compliance", "trends", "competitors", "quality", "dashboards", "admin", "agents", "requests", "workflows", "approvals", "overview", "campaigns", "objectives", "products", "me", "brain", "operations", "learning", "brand", "command-center", "performance", "architecture", "tenancy", "assets", "publications", "integrations", "media", "audience", "email", "tools", "journeys", "social", "calendar", "workspace", "notifications", "reports", "ai", "brief", "drafts", "events", "field", "engagements", "creators", "internal-comms", "earned-media", "support", "workforce", "knowledge", "connections", "ai-providers", "leads", "web", "ads", "education", "repurposing", "localization", "templates", "copy-variants", "loyalty", "growth", "copilot", "production", "customer", "rule-packs", "source-authority", "launch-spine"]);
/** Build-24 K6 resources: exact method and path shapes only (ids are pre-validated segments). */
const K6_RESOURCES=new Set(["company","brand-voice","compliance","trends","competitors","quality"]);
function k6RouteAllowed(method:string,path:readonly string[]):boolean{
 const [r,a,,c]=path,n=path.length,get=method==="GET",post=method==="POST";
 const one=(v:string|undefined,list:readonly string[])=>v!==undefined&&list.includes(v);
 switch(r){
  case "company":return a==="context"&&((get&&n===2)||(post&&(n===2||(n===4&&one(c,["submit","decide"])))));
  case "brand-voice":return (get&&n===1)||(post&&(n===1||(n===2&&one(a,["score","foundation"]))||(n===3&&one(path[2],["submit","decide"]))));
  case "compliance":
   if(get)return (n===2&&one(a,["rulebooks","rulebook","claims","materials","submissions"]))||(n===3&&a==="rulebooks"&&path[2]==="starters")||(n===4&&a==="materials"&&c==="annotations");
   if(post)return (n===2&&one(a,["rulebooks","claims","check","materials","sweep","submissions"]))||(n===4&&((a==="rulebooks"&&one(c,["submit","decide"]))||(a==="claims"&&c==="retire")||(a==="materials"&&one(c,["submit","decide","withdraw","annotations"]))||(a==="annotations"&&c==="action")||(a==="submissions"&&c==="status")));
   return false;
  case "trends":return (get&&n===1)||(post&&n===2&&one(a,["observations","fast-lane"]));
  case "competitors":return get&&n===1;
  case "quality":return (get&&n===2&&a==="cases")||(post&&((n===2&&one(a,["cases","safety-intake","data-checks"]))||(n===4&&a==="cases"&&c==="transition")));
  default:return false;
 }
}

// Close-out Z6b
function z6bRouteAllowed(method:string,path:readonly string[]){
 const id=/^[A-Za-z0-9_-]{1,128}$/;
 return (
  (method==='GET'&&path.length===2&&path[0]==='localization'&&path[1]==='memory') ||
  (method==='POST'&&path.length===3&&path[0]==='localization'&&path[1]==='memory'&&id.test(path[2]??'')) ||
  (method==='GET'&&path.length===2&&path[0]==='repurposing'&&path[1]==='series') ||
  (method==='POST'&&path.length===2&&path[0]==='repurposing'&&path[1]==='series') ||
  (method==='POST'&&path.length===3&&path[0]==='repurposing'&&path[1]==='series'&&id.test(path[2]??'')) ||
  (method==='GET'&&path.length===2&&path[0]==='ugc'&&path[1]==='advocacy') ||
  (method==='POST'&&path.length===2&&path[0]==='ugc'&&path[1]==='advocacy') ||
  (method==='POST'&&path.length===4&&path[0]==='ugc'&&path[1]==='advocacy'&&id.test(path[2]??'')&&path[3]==='share') ||
  (method==='GET'&&path.length===2&&path[0]==='ugc'&&path[1]==='acquisitions') ||
  (method==='POST'&&path.length===2&&path[0]==='ugc'&&path[1]==='acquisitions') ||
  (method==='POST'&&path.length===4&&path[0]==='ugc'&&path[1]==='acquisitions'&&id.test(path[2]??'')&&path[3]==='decide') ||
  (method==='GET'&&path.length===2&&path[0]==='brand'&&path[1]==='policies') ||
  (method==='POST'&&path.length===3&&path[0]==='brand'&&path[1]==='policies'&&id.test(path[2]??'')) ||
  (method==='POST'&&path.length===4&&path[0]==='brand'&&path[1]==='policies'&&id.test(path[2]??'')&&path[3]==='review') ||
  (method==='POST'&&path.length===3&&path[0]==='compliance'&&path[1]==='branded-claims'&&id.test(path[2]??'')) ||
  (method==='POST'&&path.length===4&&path[0]==='compliance'&&path[1]==='branded-claims'&&id.test(path[2]??'')&&path[3]==='review') ||
  (method==='GET'&&path.length===2&&path[0]==='plans'&&path[1]==='portfolio') ||
  (method==='POST'&&path.length===4&&path[0]==='plans'&&path[1]==='portfolio'&&id.test(path[2]??'')&&path[3]==='revision') ||
  (method==='POST'&&path.length===4&&path[0]==='plans'&&path[1]==='portfolio'&&id.test(path[2]??'')&&path[3]==='review') ||
  (method==='POST'&&path.length===4&&path[0]==='plans'&&path[1]==='portfolio'&&id.test(path[2]??'')&&path[3]==='entitlements') ||
  (method==='POST'&&path.length===4&&path[0]==='plans'&&path[1]==='portfolio'&&id.test(path[2]??'')&&path[3]==='entitlement-review') ||
  (method==='POST'&&path.length===3&&path[0]==='launches'&&id.test(path[1]??'')&&path[2]==='source-sync') ||
  (method==='GET'&&path.length===4&&path[0]==='plans'&&path[1]==='purchases'&&id.test(path[2]??'')&&path[3]==='order-amendments') ||
  (method==='POST'&&path.length===4&&path[0]==='plans'&&path[1]==='purchases'&&id.test(path[2]??'')&&path[3]==='order-amendments') ||
  (method==='GET'&&path.length===4&&path[0]==='plans'&&path[1]==='closeouts'&&id.test(path[2]??'')&&path[3]==='settlement-evidence') ||
  (method==='POST'&&path.length===4&&path[0]==='plans'&&path[1]==='closeouts'&&id.test(path[2]??'')&&path[3]==='settlement-evidence') ||
  (method==='GET'&&path.length===4&&path[0]==='field'&&path[1]==='cofund'&&id.test(path[2]??'')&&path[3]==='invoices') ||
  (method==='POST'&&path.length===4&&path[0]==='field'&&path[1]==='cofund'&&id.test(path[2]??'')&&path[3]==='invoices')
 );}
const X1_RESOURCES=new Set(['work','plans','goals','launches']);
function x1RouteAllowed(method:string,path:readonly string[]){return (
 (method==="GET"&&path.length===1&&path[0]==="work")||
 (method==="POST"&&path.length===2&&path[0]==="work"&&path[1]==="catalog")||
 (method==="POST"&&path.length===2&&path[0]==="work"&&path[1]==="requests")||
 (method==="POST"&&path.length===3&&path[0]==="work"&&path[1]==="requests"&&path[2]==="intake")||
 (method==="POST"&&path.length===4&&path[0]==="work"&&path[1]==="requests"&&!!path[2]&&path[3]==="triage")||
 (method==="POST"&&path.length===2&&path[0]==="work"&&path[1]==="tasks")||
 (method==="POST"&&path.length===4&&path[0]==="work"&&path[1]==="tasks"&&!!path[2]&&path[3]==="edit")||
 (method==="POST"&&path.length===4&&path[0]==="work"&&path[1]==="tasks"&&!!path[2]&&path[3]==="transition")||
 (method==="POST"&&path.length===4&&path[0]==="work"&&path[1]==="tasks"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===2&&path[0]==="work"&&path[1]==="capacity")||
 (method==="GET"&&path.length===2&&path[0]==="work"&&path[1]==="weekly-plan")||
 (method==="GET"&&path.length===1&&path[0]==="plans")||
 (method==="POST"&&path.length===2&&path[0]==="plans"&&path[1]==="lines")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="lines"&&!!path[2]&&path[3]==="submit")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="lines"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===2&&path[0]==="plans"&&path[1]==="purchases")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="purchases"&&!!path[2]&&path[3]==="quotes")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="purchases"&&!!path[2]&&path[3]==="submit")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="purchases"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="purchases"&&!!path[2]&&path[3]==="po")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="purchases"&&!!path[2]&&path[3]==="delivery")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="purchases"&&!!path[2]&&path[3]==="invoice")||
 (method==="GET"&&path.length===1&&path[0]==="goals")||
 (method==="POST"&&path.length===2&&path[0]==="goals"&&path[1]==="kpis")||
 (method==="POST"&&path.length===4&&path[0]==="goals"&&path[1]==="kpis"&&!!path[2]&&path[3]==="observe")||
 (method==="POST"&&path.length===4&&path[0]==="goals"&&path[1]==="kpis"&&!!path[2]&&path[3]==="corrective")||
 (method==="POST"&&path.length===1&&path[0]==="launches")||
 (method==="POST"&&path.length===3&&path[0]==="launches"&&!!path[1]&&path[2]==="submit")||
 (method==="POST"&&path.length===3&&path[0]==="launches"&&!!path[1]&&path[2]==="decide")||
 (method==="POST"&&path.length===2&&path[0]==="plans"&&path[1]==="closeouts")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="closeouts"&&!!path[2]&&path[3]==="submit")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="closeouts"&&!!path[2]&&path[3]==="decide")
);}
const X2_RESOURCES=new Set(['events','field','engagements','creators','internal-comms','earned-media']);
function x2RouteAllowed(method:string,path:readonly string[]){return (
 (method==="GET"&&path.length===2&&path[0]==="events"&&path[1]==="handoffs")||
 (method==="POST"&&path.length===2&&path[0]==="events"&&path[1]==="handoffs")||
 (method==="POST"&&path.length===4&&path[0]==="events"&&path[1]==="handoffs"&&!!path[2]&&path[3]==="accept")||
 (method==="GET"&&path.length===4&&path[0]==="events"&&path[1]==="handoffs"&&!!path[2]&&path[3]==="budget")||
 (method==="GET"&&path.length===2&&path[0]==="field"&&path[1]==="handoffs")||
 (method==="POST"&&path.length===2&&path[0]==="field"&&path[1]==="handoffs")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="handoffs"&&!!path[2]&&path[3]==="accept")||
 (method==="GET"&&path.length===4&&path[0]==="field"&&path[1]==="handoffs"&&!!path[2]&&path[3]==="budget")||
 (method==="GET"&&path.length===2&&path[0]==="engagements"&&path[1]==="handoffs")||
 (method==="POST"&&path.length===2&&path[0]==="engagements"&&path[1]==="handoffs")||
 (method==="POST"&&path.length===4&&path[0]==="engagements"&&path[1]==="handoffs"&&!!path[2]&&path[3]==="accept")||
 (method==="GET"&&path.length===4&&path[0]==="engagements"&&path[1]==="handoffs"&&!!path[2]&&path[3]==="budget")||
 (method==="GET"&&path.length===2&&path[0]==="engagements"&&path[1]==="transparency-summary")||
 (method==="GET"&&path.length===1&&path[0]==="events")||
 (method==="POST"&&path.length===1&&path[0]==="events")||
 (method==="POST"&&path.length===3&&path[0]==="events"&&!!path[1]&&path[2]==="schedule")||
 (method==="POST"&&path.length===3&&path[0]==="events"&&!!path[1]&&path[2]==="transition")||
 (method==="POST"&&path.length===3&&path[0]==="events"&&!!path[1]&&path[2]==="vendors")||
 (method==="POST"&&path.length===3&&path[0]==="events"&&!!path[1]&&path[2]==="registrations")||
 (method==="POST"&&path.length===3&&path[0]==="events"&&!!path[1]&&path[2]==="outcomes")||
 (method==="POST"&&path.length===4&&path[0]==="events"&&path[1]==="vendors"&&!!path[2]&&path[3]==="submit")||
 (method==="POST"&&path.length===4&&path[0]==="events"&&path[1]==="vendors"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===4&&path[0]==="events"&&path[1]==="registrations"&&!!path[2]&&path[3]==="action")||
 (method==="GET"&&path.length===1&&path[0]==="field")||
 (method==="POST"&&path.length===2&&path[0]==="field"&&path[1]==="placements")||
 (method==="POST"&&path.length===2&&path[0]==="field"&&path[1]==="stock")||
 (method==="POST"&&path.length===2&&path[0]==="field"&&path[1]==="trade")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="placements"&&!!path[2]&&path[3]==="evidence")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="stock"&&!!path[2]&&path[3]==="move")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="stock"&&!!path[2]&&path[3]==="recall")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="recalls"&&!!path[2]&&path[3]==="acknowledge")||
 (method==="GET"&&path.length===1&&path[0]==="engagements")||
 (method==="POST"&&path.length===1&&path[0]==="engagements")||
 (method==="POST"&&path.length===3&&path[0]==="engagements"&&!!path[1]&&path[2]==="submit")||
 (method==="POST"&&path.length===3&&path[0]==="engagements"&&!!path[1]&&path[2]==="decide")||
 (method==="POST"&&path.length===3&&path[0]==="engagements"&&!!path[1]&&path[2]==="contract")||
 (method==="POST"&&path.length===3&&path[0]==="engagements"&&!!path[1]&&path[2]==="delivery")||
 (method==="POST"&&path.length===2&&path[0]==="engagements"&&path[1]==="disclosure")||
 (method==="POST"&&path.length===1&&path[0]==="creators")||
 (method==="POST"&&path.length===3&&path[0]==="creators"&&!!path[1]&&path[2]==="submit")||
 (method==="POST"&&path.length===3&&path[0]==="creators"&&!!path[1]&&path[2]==="decide")||
 (method==="POST"&&path.length===3&&path[0]==="creators"&&!!path[1]&&path[2]==="content")||
 (method==="GET"&&path.length===1&&path[0]==="earned-media")||
 (method==="POST"&&path.length===1&&path[0]==="earned-media")||
 (method==="POST"&&path.length===3&&path[0]==="earned-media"&&!!path[1]&&path[2]==="review")||
 (method==="POST"&&path.length===1&&path[0]==="internal-comms")||
 (method==="POST"&&path.length===3&&path[0]==="internal-comms"&&!!path[1]&&path[2]==="submit")||
 (method==="POST"&&path.length===3&&path[0]==="internal-comms"&&!!path[1]&&path[2]==="decide")||
 (method==="POST"&&path.length===3&&path[0]==="internal-comms"&&!!path[1]&&path[2]==="feedback")||
 (method==="POST"&&path.length===2&&path[0]==="field"&&path[1]==="cofund")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="cofund"&&!!path[2]&&path[3]==="submit")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="cofund"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="cofund"&&!!path[2]&&path[3]==="settlement")||
 (method==="POST"&&path.length===4&&path[0]==="field"&&path[1]==="cofund"&&!!path[2]&&path[3]==="dispute")
);}
/** Close-out Z1: the only route whose last segment may contain a dot:
 * GET motion/projects/:id/captions/<locale>.<srt|vtt>. Anchored and exact. */
const CAPTION_FILE=/^[A-Za-z-]{2,16}\.(srt|vtt)$/;
function isCaptionDownload(method:string,path:readonly string[]){return method==="GET"&&path.length===5&&path[0]==="motion"&&path[1]==="projects"&&/^[A-Za-z0-9_-]{1,128}$/.test(path[2]??"")&&path[3]==="captions"&&CAPTION_FILE.test(path[4]??"");}
/** Close-out M1: in-house Motion Studio. */
function m1RouteAllowed(method:string,path:readonly string[]){const ok=(v:string|undefined)=>/^[A-Za-z0-9_-]{1,128}$/.test(v??'');return (
 (method==="GET"&&path.length===1&&path[0]==="motion")||
 (method==="POST"&&path.length===2&&path[0]==="motion"&&(path[1]==="projects"||path[1]==="tracks"))||
 (method==="POST"&&path.length===4&&path[0]==="motion"&&path[1]==="projects"&&ok(path[2])&&["compile","submit","decide","render"].includes(path[3]??""))||
 (method==="GET"&&path.length===3&&path[0]==="motion"&&path[1]==="jobs"&&ok(path[2]))||
 // Close-out Z1: captions as <locale>.<srt|vtt>
 isCaptionDownload(method,path)
);}
/** Close-out Y6: collateral export, media render, rights attachments and rendered files. */
function y6RouteAllowed(method:string,path:readonly string[]){return (
 (method==="POST"&&path.length===3&&path[0]==="collateral"&&!!path[1]&&path[2]==="render")||
 (method==="GET"&&path[0]==="renders"&&(path.length===1||(path.length===2&&!!path[1])))||
 (method==="POST"&&path.length===4&&path[0]==="media"&&path[1]==="edit-proposals"&&!!path[2]&&path[3]==="render")||
 (method==="POST"&&path.length===2&&path[0]==="ugc"&&path[1]==="expiry-sweep")||
 (method==="POST"&&path.length===3&&path[0]==="ugc"&&!!path[1]&&path[2]==="attach")||
 (method==="GET"&&path.length===3&&path[0]==="ugc"&&!!path[1]&&path[2]==="where-used")
);}
/** Close-out K10: configuration release apply/rollback, custom field values and custom KPIs. */
function k10RouteAllowed(method:string,path:readonly string[]){return (
 // Close-out Z5b
 (method==='GET'&&path.length===4&&path[0]==='kpis'&&path[1]==='custom'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[2]??'')&&path[3]==='history') ||
 (path[0]==="admin"&&path[1]==="releases"&&!!path[2]&&(
  (method==="GET"&&path.length===3)||(method==="POST"&&path.length===4&&(path[3]==="apply"||path[3]==="rollback"))))||
 (path[0]==="custom-fields"&&!!path[1]&&((method==="GET"&&path.length===2)||(method==="POST"&&path.length===3&&!!path[2])))||
 (path[0]==="kpis"&&path[1]==="custom"&&((path.length===2&&(method==="GET"||method==="POST"))||
  (method==="POST"&&path.length===4&&!!path[2]&&["submit","decide","retire"].includes(path[3]??""))))
);}
/** Close-out K9: Workflow/Blueprint Studio, agent teams and run supervision. */
function k9RouteAllowed(method:string,path:readonly string[]){return (
 (method==="GET"&&path.length===1)||
 (method==="POST"&&path.length===2&&(path[1]==="compile"||path[1]==="drafts"))||
 (method==="POST"&&path.length===3&&path[1]==="teams"&&path[2]==="from-conversation")||
 (method==="POST"&&path.length===4&&path[1]==="drafts"&&!!path[2]&&path[3]==="compile")||
 (method==="GET"&&path.length===2&&path[1]==="runs")||
 (method==="POST"&&path.length===4&&path[1]==="runs"&&!!path[2]&&["control","steps","migrate"].includes(path[3]??""))
);}
const X3_RESOURCES=new Set(['collateral','ugc']);
function x3RouteAllowed(method:string,path:readonly string[]){return (
 (method==="GET"&&path.length===1&&path[0]==="collateral")||
 (method==="POST"&&path.length===1&&path[0]==="collateral")||
 (method==="GET"&&path.length===3&&path[0]==="collateral"&&!!path[1]&&path[2]==="preview")||
 (method==="GET"&&path.length===3&&path[0]==="collateral"&&!!path[1]&&path[2]==="compliance")||
 (method==="POST"&&path.length===3&&path[0]==="collateral"&&!!path[1]&&path[2]==="submit")||
 (method==="POST"&&path.length===3&&path[0]==="collateral"&&!!path[1]&&path[2]==="decide")||
 (method==="GET"&&path.length===1&&path[0]==="ugc")||
 (method==="POST"&&path.length===1&&path[0]==="ugc")||
 (method==="POST"&&path.length===3&&path[0]==="ugc"&&!!path[1]&&path[2]==="grant")||
 (method==="POST"&&path.length===3&&path[0]==="ugc"&&!!path[1]&&path[2]==="decide")||
 (method==="POST"&&path.length===3&&path[0]==="ugc"&&!!path[1]&&path[2]==="withdraw")||
 (method==="GET"&&path.length===2&&path[0]==="media"&&path[1]==="edit-proposals")||
 (method==="POST"&&path.length===2&&path[0]==="media"&&path[1]==="edit-proposals")||
 // Close-out Y6
 (method==="POST"&&path.length===4&&path[0]==="media"&&path[1]==="edit-proposals"&&!!path[2]&&path[3]==="cancel")
);}
// Part XVI C11b (WF99): automation rules.
function automationRouteAllowed(method:string,path:readonly string[]){
 if(path[1]!=="rules")return false;
 if(path.length===2)return method==="GET"||method==="POST";
 if(path.length!==4||!/^[A-Za-z0-9_-]{1,128}$/.test(path[2]??""))return false;
 return method==="GET"?path[3]==="dry-run":method==="POST"&&(path[3]==="update"||path[3]==="action");
}
// Close-out Y2
function y2RouteAllowed(method:string,path:readonly string[]){return (
 (method==='GET'&&path.length===3&&path[0]==='admin'&&path[1]==='kits'&&path[2]==='installations') ||
 (method==='POST'&&path.length===3&&path[0]==='admin'&&path[1]==='kits'&&path[2]==='installations') ||
 (method==='POST'&&path.length===5&&path[0]==='admin'&&path[1]==='kits'&&path[2]==='installations'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[3]??'')&&path[4]==='decide') ||
 (method==='GET'&&path.length===2&&path[0]==='admin'&&path[1]==='imports') ||
 (method==='POST'&&path.length===2&&path[0]==='admin'&&path[1]==='imports') ||
 (method==='POST'&&path.length===4&&path[0]==='admin'&&path[1]==='imports'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[2]??'')&&path[3]==='action') ||
 // Close-out Z5b
 (method==='GET'&&path.length===4&&path[0]==='admin'&&path[1]==='imports'&&path[3]==='preview'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[2]??'')) ||
 ((method==='GET'||method==='POST')&&path.length===3&&path[0]==='admin'&&path[1]==='subscription'&&path[2]==='invoices') ||
 (method==='GET'&&path.length===2&&path[0]==='admin'&&path[1]==='subscription') ||
 (method==='POST'&&path.length===2&&path[0]==='admin'&&path[1]==='subscription') ||
 (method==='GET'&&path.length===3&&path[0]==='admin'&&path[1]==='subscription'&&path[2]==='deletion') ||
 (method==='POST'&&path.length===3&&path[0]==='admin'&&path[1]==='subscription'&&path[2]==='deletion') ||
 (method==='POST'&&path.length===5&&path[0]==='admin'&&path[1]==='subscription'&&path[2]==='deletion'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[3]??'')&&path[4]==='decide') ||
 // Close-out Z6b
 ((method==='GET'||method==='POST')&&path.length===3&&path[0]==='admin'&&path[1]==='subscription'&&path[2]==='portable-export') ||
 (method==='GET'&&path.length===4&&path[0]==='admin'&&path[1]==='subscription'&&path[2]==='portable-export'&&
  /^[A-Za-z0-9_-]{1,128}$/.test(path[3]??'')) ||
 (method==='POST'&&path.length===3&&path[0]==='admin'&&path[1]==='subscription'&&path[2]==='export') ||
 (method==='GET'&&path.length===3&&path[0]==='admin'&&path[1]==='sla'&&path[2]==='calendar') ||
 (method==='POST'&&path.length===3&&path[0]==='admin'&&path[1]==='sla'&&path[2]==='calendar') ||
 (method==='POST'&&path.length===3&&path[0]==='support'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[1]??'')&&path[2]==='sla-exception') ||
 (method==='GET'&&path.length===3&&path[0]==='support'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[1]??'')&&path[2]==='diagnostics') ||
 // Close-out Z5b
 (method==='GET'&&path.length===2&&path[0]==='knowledge'&&path[1]==='studio') ||
 (method==='GET'&&path.length===3&&path[0]==='knowledge'&&path[1]==='documents'&&path[2]==='vault') ||
 (method==='POST'&&path.length===3&&path[0]==='knowledge'&&path[1]==='documents'&&path[2]==='vault') ||
 (method==='GET'&&path.length===5&&path[0]==='knowledge'&&path[1]==='documents'&&path[2]==='vault'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[3]??'')&&path[4]==='download') ||
 (method==='POST'&&path.length===5&&path[0]==='knowledge'&&path[1]==='documents'&&path[2]==='vault'&&/^[A-Za-z0-9_-]{1,128}$/.test(path[3]??'')&&path[4]==='ingest')
);}
const X4_RESOURCES=new Set(['support']);
/** R5b (WF01, WF22, E25, E47, WF85): organization structure, approval cover, invitations, sessions, agent SLA, agency clients. */
/** Part XIII growth loop (WF92 ads launch and budget rules, WF93 social inbox, WF94 links and leads, WF95 revenue brief). */
/** E09/E20: list the source authority records, request or withdraw one. The decision itself is an approval. */
function sourceAuthorityRouteAllowed(method:string,path:readonly string[]){
 if(path[0]!=="source-authority")return false;
 if(method==="GET")return path.length===1;
 // Segment shape only; the service owns the exact provider:<key> / finance:<key> rule.
 return method==="POST"&&path.length===3&&/^[A-Za-z0-9:_-]{1,128}$/.test(path[1]??"")&&
  (path[2]==="request"||path[2]==="withdraw");
}
function copilotRouteAllowed(method:string,path:readonly string[]){
 const [,a,b,c]=path;
 if(method==="GET")return (path.length===2&&(a==="status"||a==="conversations"))||(path.length===3&&a==="conversations"&&!!b);
 if(method==="POST")return (path.length===2&&(a==="conversations"||a==="review"))||(path.length===4&&a==="conversations"&&!!b&&(c==="messages"||c==="save-draft"));
 return false;
}
function growthRouteAllowed(method:string,path:readonly string[]){
 const ok=(x:string|undefined)=>/^[A-Za-z0-9_-]{1,128}$/.test(x??'');
 const [g,a,b,c,d]=path;
 if(g!=="growth")return false;
 if(method==="GET")return path.length===2&&["ads","links","leads","revenue-brief"].includes(a??"")||(path.length===3&&a==="inbox"&&b==="threads");
 if(method!=="POST")return false;
 return (path.length===3&&((a==="ads"&&(b==="launches"||b==="rules"))||(a==="inbox"&&(b==="sync"||b==="templates"))))||
  (path.length===2&&a==="links")||
  (path.length===4&&a==="links"&&ok(b)&&c==="disable")||(path.length===4&&a==="leads"&&ok(b)&&c==="erase")||
  (path.length===5&&a==="ads"&&ok(c)&&((b==="launches"&&(d==="decide"||d==="launch"))||(b==="rules"&&(d==="decide"||d==="evaluate"))||(b==="moves"&&(d==="decide"||d==="reverse"))))||
  (path.length===5&&a==="inbox"&&ok(c)&&((b==="threads"&&(d==="tag"||d==="reply"))||(b==="templates"&&(d==="submit"||d==="decide"||d==="retire"))));
}
function r5bRouteAllowed(method:string,path:readonly string[]){
 const ok=(x:string|undefined)=>/^[A-Za-z0-9_-]{1,128}$/.test(x??'');
 const [a,b,c,d,e]=path;
 if(method==='GET')return (path.length===2&&a==='admin'&&b==='org-structure')||(path.length===2&&a==='approvals'&&b==='delegations')||
  (path.length===2&&a==='me'&&(b==='sessions'||b==='email-access'))||(path.length===2&&a==='agents'&&b==='sla')||(path.length===2&&a==='tenancy'&&b==='agency-clients')||
  (path.length===2&&a==='integrations'&&b==='live-connectors');
 if(method!=='POST')return false;
 return (path.length===2&&a==='admin'&&b==='org-units')||(path.length===4&&a==='admin'&&b==='org-units'&&ok(c)&&d==='archive')||
  (path.length===4&&a==='admin'&&b==='users'&&ok(c)&&d==='reporting')||
  (path.length===5&&a==='admin'&&b==='users'&&ok(c)&&((d==='invitation'&&(e==='resend'||e==='revoke'))||(d==='sessions'&&e==='revoke')))||
  (path.length===2&&a==='approvals'&&b==='delegations')||(path.length===4&&a==='approvals'&&b==='delegations'&&ok(c)&&d==='revoke')||
  (path.length===2&&a==='me'&&b==='email-access')||
  (path.length===4&&a==='me'&&b==='sessions'&&ok(c)&&d==='revoke')||
  (path.length===4&&a==='tenancy'&&b==='agency-clients'&&ok(c)&&d==='accept')||
  // E16 live connectors (off by default)
  (path.length===2&&a==='performance'&&b==='connector-sync')||
  (path.length===3&&a==='publications'&&ok(b)&&(c==='live-dispatch'||c==='live-readback'));
}
function x4RouteAllowed(method:string,path:readonly string[]){return (
 (method==="GET"&&path.length===2&&path[0]==="admin"&&path[1]==="kits")||
 (method==="POST"&&path.length===3&&path[0]==="admin"&&path[1]==="kits"&&path[2]==="preview")||
 (method==="POST"&&path.length===2&&path[0]==="admin"&&path[1]==="fields")||
 (method==="POST"&&path.length===3&&path[0]==="admin"&&path[1]==="forms"&&path[2]==="preview")||
 (method==="POST"&&path.length===2&&path[0]==="admin"&&path[1]==="releases")||
 (method==="POST"&&path.length===4&&path[0]==="admin"&&path[1]==="releases"&&!!path[2]&&path[3]==="submit")||
 (method==="POST"&&path.length===4&&path[0]==="admin"&&path[1]==="releases"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===3&&path[0]==="admin"&&path[1]==="imports"&&path[2]==="preview")||
 (method==="GET"&&path.length===1&&path[0]==="support")||
 (method==="POST"&&path.length===1&&path[0]==="support")||
 (method==="POST"&&path.length===3&&path[0]==="support"&&!!path[1]&&path[2]==="action")
);}
const X5_RESOURCES=new Set(['workforce','knowledge']);
function x5RouteAllowed(method:string,path:readonly string[]){return (
 (method==="GET"&&path.length===1&&path[0]==="workforce")||
 (method==="POST"&&path.length===2&&path[0]==="workforce"&&path[1]==="profiles")||
 (method==="POST"&&path.length===4&&path[0]==="workforce"&&path[1]==="profiles"&&!!path[2]&&path[3]==="submit")||
 (method==="POST"&&path.length===4&&path[0]==="workforce"&&path[1]==="profiles"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===4&&path[0]==="workforce"&&path[1]==="profiles"&&!!path[2]&&path[3]==="pause")||
 (method==="POST"&&path.length===2&&path[0]==="workforce"&&path[1]==="examples")||
 (method==="POST"&&path.length===4&&path[0]==="workforce"&&path[1]==="examples"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===2&&path[0]==="workforce"&&path[1]==="threads")||
 (method==="POST"&&path.length===4&&path[0]==="workforce"&&path[1]==="threads"&&!!path[2]&&(path[3]==="messages"||path[3]==="participants"))||
 (method==="POST"&&path.length===4&&path[0]==="workforce"&&path[1]==="messages"&&!!path[2]&&path[3]==="confirm")||
 (method==="GET"&&path.length===2&&path[0]==="workforce"&&path[1]==="performance")||
 (method==="POST"&&path.length===4&&path[0]==="workforce"&&path[1]==="runs"&&!!path[2]&&path[3]==="cancel")||
 (method==="POST"&&path.length===4&&path[0]==="workforce"&&path[1]==="runs"&&!!path[2]&&path[3]==="control")||
 (method==="GET"&&path.length===2&&path[0]==="knowledge"&&path[1]==="documents")||
 (method==="POST"&&path.length===2&&path[0]==="knowledge"&&path[1]==="documents")||
 (method==="POST"&&path.length===4&&path[0]==="knowledge"&&path[1]==="documents"&&!!path[2]&&path[3]==="review")||
 (method==="POST"&&path.length===4&&path[0]==="knowledge"&&path[1]==="documents"&&!!path[2]&&path[3]==="revoke")
);}
const X6_RESOURCES=new Set(['connections','ai-providers','leads','web','ads','education']);
function x6RouteAllowed(method:string,path:readonly string[]){return (
 (method==="GET"&&path.length===1&&path[0]==="connections")||
 (method==="POST"&&path.length===3&&path[0]==="connections"&&!!path[1]&&path[2]==="submit")||
 (method==="POST"&&path.length===3&&path[0]==="connections"&&!!path[1]&&path[2]==="decide")||
 (method==="POST"&&path.length===3&&path[0]==="connections"&&!!path[1]&&path[2]==="revoke")||
 (method==="GET"&&path.length===1&&path[0]==="ai-providers")||
 (method==="POST"&&path.length===2&&path[0]==="ai-providers"&&path[1]==="benchmark")||
 (method==="GET"&&path.length===1&&path[0]==="leads")||
 (method==="POST"&&path.length===1&&path[0]==="leads")||
 (method==="POST"&&path.length===3&&path[0]==="leads"&&!!path[1]&&path[2]==="action")||
 (method==="GET"&&path.length===1&&path[0]==="web")||
 (method==="POST"&&path.length===2&&path[0]==="web"&&path[1]==="snapshots")||
 (method==="POST"&&path.length===4&&path[0]==="web"&&path[1]==="snapshots"&&!!path[2]&&path[3]==="task")||
 (method==="GET"&&path.length===1&&path[0]==="ads")||
 (method==="POST"&&path.length===2&&path[0]==="ads"&&path[1]==="proposals")||
 (method==="POST"&&path.length===4&&path[0]==="ads"&&path[1]==="proposals"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===2&&path[0]==="education"&&path[1]==="preview")||
 (method==="GET"&&path.length===2&&path[0]==="education"&&path[1]==="journeys")||
 (method==="POST"&&path.length===2&&path[0]==="education"&&path[1]==="journeys")||
 (method==="POST"&&path.length===4&&path[0]==="education"&&path[1]==="journeys"&&!!path[2]&&path[3]==="action")
);}
// Close-out Y3
function y3RouteAllowed(method:string,path:readonly string[]){return (
 (method==='POST'&&path.length===4&&path[0]==='plans'&&path[1]==='closeouts'&&!!path[2]&&path[3]==='lessons')||
 (method==='POST'&&path.length===4&&path[0]==='work'&&path[1]==='gates'&&!!path[2]&&path[3]==='reassign')||
 (method==="GET"&&path.length===2&&path[0]==="work"&&path[1]==="recurrence")||
 (method==="POST"&&path.length===2&&path[0]==="work"&&path[1]==="recurrence")||
 (method==="POST"&&path.length===4&&path[0]==="work"&&path[1]==="recurrence"&&!!path[2]&&path[3]==="action")||
 (method==="POST"&&path.length===4&&path[0]==="work"&&path[1]==="requests"&&!!path[2]&&path[3]==="delivery")||
 (method==="GET"&&path.length===2&&path[0]==="plans"&&path[1]==="finance-depth")||
 (method==="POST"&&path.length===2&&path[0]==="plans"&&path[1]==="amendments")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="amendments"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===2&&path[0]==="plans"&&path[1]==="scenarios")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="scenarios"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===2&&path[0]==="plans"&&path[1]==="fx-preview")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="purchases"&&!!path[2]&&path[3]==="reconcile")||
 (method==="GET"&&path.length===2&&path[0]==="goals"&&path[1]==="history")||
 (method==="POST"&&path.length===2&&path[0]==="goals"&&path[1]==="rollup")||
 (method==="POST"&&path.length===2&&path[0]==="goals"&&path[1]==="monthly-review")||
 (method==="GET"&&path.length===2&&path[0]==="launches"&&path[1]==="readiness")||
 (method==="POST"&&path.length===3&&path[0]==="launches"&&!!path[1]&&path[2]==="territory-action")||
 (method==="POST"&&path.length===4&&path[0]==="plans"&&path[1]==="closeouts"&&!!path[2]&&path[3]==="archive")
);}
// Close-out Y1
const Y1_RESOURCES=new Set(['repurposing','localization','templates','copy-variants']);
// Close-out Z6
// Close-out Z4b
function z4bRouteAllowed(method:string,path:readonly string[]){return (
 (method==='GET'||method==='POST')&&path.length===2&&path[0]==='work'&&
  (path[1]==='reconciliation-schedules'||path[1]==='trend-reviews')||
 (method==='POST'&&path.length===3&&path[0]==='work'&&path[1]==='trend-reviews'&&path[2]==='decide')
);}
function z6RouteAllowed(method:string,path:readonly string[]){return (
 (path.length===2&&path[0]==="plans"&&path[1]==="exchange-rates"&&(method==="GET"||method==="POST"))||
 (path.length===4&&path[0]==="plans"&&path[1]==="exchange-rates"&&/^[A-Za-z0-9_-]+$/.test(path[2]??"")&&
  path[3]==="decide"&&method==="POST")
);}
function y1RouteAllowed(method:string,path:readonly string[]){return (
 (method==="GET"&&path.length===1&&path[0]==="repurposing")||
 (method==="POST"&&path.length===1&&path[0]==="repurposing")||
 (method==="POST"&&path.length===3&&path[0]==="repurposing"&&!!path[1]&&path[2]==="action")||
 (method==="POST"&&path.length===4&&path[0]==="repurposing"&&path[1]==="source"&&!!path[2]&&path[3]==="withdraw")||
 (method==="GET"&&path.length===1&&path[0]==="localization")||
 (method==="POST"&&path.length===1&&path[0]==="localization")||
 (method==="POST"&&path.length===3&&path[0]==="localization"&&!!path[1]&&path[2]==="action")||
 (method==="GET"&&path.length===1&&path[0]==="templates")||
 (method==="POST"&&path.length===1&&path[0]==="templates")||
 (method==="POST"&&path.length===3&&path[0]==="templates"&&!!path[1]&&path[2]==="action")||
 (method==="GET"&&path.length===1&&path[0]==="copy-variants")||
 (method==="POST"&&path.length===1&&path[0]==="copy-variants")||
 (method==="POST"&&path.length===3&&path[0]==="copy-variants"&&!!path[1]&&path[2]==="action")
);}
// Close-out Y5
function y5RouteAllowed(method:string,path:readonly string[]){return (
 (method==="POST"&&path.length===4&&path[0]==="company"&&path[1]==="context"&&path[2]==="import"&&path[3]==="preview")||
 (method==="POST"&&path.length===4&&path[0]==="company"&&path[1]==="context"&&path[2]==="import"&&path[3]==="save")||
 (method==="GET"&&path.length===3&&path[0]==="company"&&path[1]==="context"&&path[2]==="review-dates")||
 (method==="GET"&&path.length===2&&path[0]==="brand-voice"&&path[1]==="guidelines")||
 (method==="GET"&&path.length===3&&path[0]==="brand-voice"&&path[1]==="guidelines"&&!!path[2])||
 (method==="GET"&&path.length===2&&path[0]==="brand-voice"&&path[1]==="examples")||
 (method==="POST"&&path.length===4&&path[0]==="brand-voice"&&path[1]==="examples"&&!!path[2]&&path[3]==="submit")||
 (method==="POST"&&path.length===4&&path[0]==="brand-voice"&&path[1]==="examples"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===2&&path[0]==="brand-voice"&&path[1]==="term-proposal")||
 (method==="GET"&&path.length===2&&path[0]==="trends"&&path[1]==="baselines")||
 (method==="POST"&&path.length===2&&path[0]==="quality"&&path[1]==="reconciliation")||
 (method==="GET"&&path.length===2&&path[0]==="knowledge"&&path[1]==="conflicts")||
 (method==="POST"&&path.length===2&&path[0]==="knowledge"&&path[1]==="conflicts")||
 (method==="POST"&&path.length===4&&path[0]==="knowledge"&&path[1]==="conflicts"&&!!path[2]&&["review","resolve","decide"].includes(path[3]??""))||
 (method==="GET"&&path.length===2&&path[0]==="quality"&&path[1]==="operations")||
 (method==="POST"&&path.length===4&&path[0]==="quality"&&path[1]==="cases"&&!!path[2]&&path[3]==="root-cause")||
 (method==="POST"&&path.length===4&&path[0]==="quality"&&path[1]==="cases"&&!!path[2]&&path[3]==="effectiveness")||
 (method==="POST"&&path.length===2&&path[0]==="quality"&&path[1]==="safety-procedure")||
 (method==="POST"&&path.length===4&&path[0]==="quality"&&path[1]==="safety-procedure"&&!!path[2]&&path[3]==="decide")||
 (method==="POST"&&path.length===4&&path[0]==="quality"&&path[1]==="community"&&!!path[2]&&path[3]==="safety")||
 (method==="GET"&&path.length===2&&path[0]==="loyalty"&&path[1]==="ledger")||
 (method==="POST"&&path.length===2&&path[0]==="loyalty"&&path[1]==="rewards")||
 (method==="POST"&&path.length===4&&path[0]==="loyalty"&&path[1]==="rewards"&&!!path[2]&&path[3]==="decide")
);}
// Close-out Z7b
function z7bRouteAllowed(method:string,path:readonly string[]){
 const [resource,section,action,id]=path;
 return (
  resource==="agents"&&section==="runtime-studio"&&(
   method==="GET"&&path.length===2||method==="POST"&&(
    path.length===3&&action==="rollouts"||
    path.length===4&&!!action&&!!id&&(id==="policy"||action==="rollouts"||action==="teaching")
   )
  )||
  resource==="studio"&&section==="kit-packages"&&(
   path.length===2&&(method==="GET"||method==="POST")||
   method==="POST"&&path.length===4&&!!action&&!!id&&(action==="compile"||id==="sandbox"||id==="draft")
  )
 );}

const apiBase = process.env.MARKETING_API_INTERNAL_URL ?? "http://localhost:3001";

async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const rate=takeBffRate(request.headers);
  if(!rate.allowed)return NextResponse.json({error:"Too many requests. Try again shortly."},
   {status:429,headers:{"Retry-After":String(rate.retryAfter)}});
  const { path } = await context.params;
  const [resource, id, action, operation] = path;
  // URL normalization can turn untrusted "..", separators or encoded
  // slashes into another endpoint after allowlisting. Reject them first.
  if (!Array.isArray(path) || path.some((segment,index) =>
       typeof segment !== "string" || (!/^[A-Za-z0-9_-]{1,128}$/.test(segment) &&
        !(index===4&&isCaptionDownload(request.method,path)))))
    return NextResponse.json({ error: "Invalid route segment" }, { status: 404 });
  if (request.nextUrl.search.length > 2048)
    return NextResponse.json({ error: "Query too long" }, { status: 414 });
  if (!resource || !routes.has(resource) || (!r5bRouteAllowed(request.method,path) && ((path.length > 5 && !(resource==="tenancy" && request.method==="GET" &&
       [6,7].includes(path.length))) ||
      (resource === "me" && !(request.method==="GET"&&(path.length===1||(path.length===2&&path[1]==="permissions")))) ||
(resource==="growth"&&!growthRouteAllowed(request.method,path)) ||
(resource==="copilot"&&!copilotRouteAllowed(request.method,path)) ||
(resource==="production"&&!(request.method==="GET"&&path.length===2&&path[1]==="coordination")) ||
// E09/E20 source authority: one record per provider or finance source, decided in the approvals inbox.
(resource==="source-authority"&&!sourceAuthorityRouteAllowed(request.method,path)) ||
 (resource==="launch-spine"&&!((request.method==="GET"&&path.length===3&&path[2]==="next")||(request.method==="POST"&&path.length===3&&(path[2]==="advance"||path[2]==="production"||path[2]==="review"||path[2]==="schedule"||path[2]==="report")))) ||
(resource==="studio"&&!k9RouteAllowed(request.method,path)&&!z7bRouteAllowed(request.method,path)) ||
((resource==="custom-fields"||resource==="kpis")&&!k10RouteAllowed(request.method,path)) ||
(X3_RESOURCES.has(resource)&&!x3RouteAllowed(request.method,path)&&!y6RouteAllowed(request.method,path)&&!z6bRouteAllowed(request.method,path)) ||
(resource==="renders"&&!y6RouteAllowed(request.method,path)) ||
(resource==="motion"&&!m1RouteAllowed(request.method,path)) ||
(X4_RESOURCES.has(resource)&&!x4RouteAllowed(request.method,path)&&!y2RouteAllowed(request.method,path)) ||
(X5_RESOURCES.has(resource)&&!x5RouteAllowed(request.method,path)&&!y2RouteAllowed(request.method,path)&&!y5RouteAllowed(request.method,path)) ||
(X6_RESOURCES.has(resource)&&!x6RouteAllowed(request.method,path)) ||
(X1_RESOURCES.has(resource)&&!x1RouteAllowed(request.method,path)&&!y3RouteAllowed(request.method,path)&&!z6RouteAllowed(request.method,path)&&!z6bRouteAllowed(request.method,path)&&!z4bRouteAllowed(request.method,path)) ||
(Y1_RESOURCES.has(resource)&&!y1RouteAllowed(request.method,path)&&!z6bRouteAllowed(request.method,path)) ||
(X2_RESOURCES.has(resource)&&!x2RouteAllowed(request.method,path)&&!z6bRouteAllowed(request.method,path)) ||
(K6_RESOURCES.has(resource) && !k6RouteAllowed(request.method,path) && !y5RouteAllowed(request.method,path)&&!z6bRouteAllowed(request.method,path)) ||
(resource === "dashboards" && !((request.method==="GET"&&path.length===2&&["executive","campaigns","approvals","workload","ai-usage","layouts","custom-kpis","cmo"].includes(path[1]??""))||(request.method==="POST"&&path[1]==="layouts"&&(path.length===2||path.length===3&&path[2]==="shared")))) ||
// Part XVI C11b (WF99)
(resource === "automation" && !automationRouteAllowed(request.method,path)) ||
(resource === "admin" && !x4RouteAllowed(request.method,path) && !y2RouteAllowed(request.method,path) && !k10RouteAllowed(request.method,path) && !((request.method==="GET"&&((path.length===2&&["settings","audit","integrations-overview"].includes(path[1]??""))||(path.length===3&&path[1]==="settings"&&["schema","claims-review"].includes(path[2]??""))||(path.length===3&&path[1]==="audit"&&path[2]==="export")))||(request.method==="POST"&&path.length===3&&path[1]==="settings"&&path[2]==="update")||(request.method==="GET"&&path.length===2&&["users","roles","rules"].includes(path[1]??""))||(request.method==="POST"&&((path.length===2&&["roles","rules"].includes(path[1]??""))||(path.length===3&&path[1]==="users"&&path[2]==="invite")||(path.length===4&&/^[A-Za-z0-9_-]{1,128}$/.test(path[2]??"")&&((path[1]==="users"&&["role","disable","enable","brands"].includes(path[3]??""))||(path[1]==="roles"&&["update","disable"].includes(path[3]??""))||(path[1]==="rules"&&path[3]==="update"))))))) ||
(resource==='loyalty'&&!y5RouteAllowed(request.method,path)) ||
      (resource === "journeys" && !((path.length === 2 || (path.length === 3 && action === "dossier")) &&
        !!id && /^[A-Za-z0-9_-]{1,128}$/.test(id) && request.method === "GET")) ||
      (resource === "architecture" && !(
        (path.length===2&&id==="readiness"&&request.method==="GET")||
        (path.length===4&&id==="runs"&&!!action&&operation==="recovery"&&request.method==="GET")||
        (path.length===2&&id==="blueprint"&&request.method==="GET")||
        (path.length===3&&id==="blueprint"&&action==="simulate"&&request.method==="POST")||
        (path.length===2&&id==="deployments"&&["GET","POST"].includes(request.method))||
        (path.length===4&&id==="deployments"&&!!action&&
         ["approve","activate","revoke"].includes(operation??"")&&request.method==="POST")||
        (path.length===3&&id==="series"&&!!action&&request.method==="GET")||
        (path.length===4&&id==="series"&&!!action&&operation==="cancel"&&request.method==="POST")||
        (path.length===2&&id==="runs"&&request.method==="POST")||
        (path.length===4&&id==="runs"&&!!action&&operation==="tick"&&request.method==="POST")
      )) ||
      (resource === "audience" && !(
        (path.length===2&&id==="loyalty"&&request.method==="POST")||
        (path.length===3&&id==="loyalty"&&!!action&&request.method==="GET")||
        (path.length===2&&id==="message-rehearsals"&&["GET","POST"].includes(request.method))||
        (path.length===2&&id==="synthetic-contacts"&&
          (request.method==="GET"||request.method==="POST")) ||
        (path.length===4&&id==="synthetic-contacts"&&!!action&&
          operation==="consent"&&request.method==="POST")
      )) ||
      (resource === "social" && !(
        (path.length===3&&id==="discussions"&&action==="triage-preview"&&request.method==="POST")||
        (path.length===2&&id==="cases"&&["GET","POST"].includes(request.method))||
        (path.length===4&&id==="cases"&&!!action&&operation==="transition"&&request.method==="POST")
      )) ||
      (resource === "email" && !(
        path.length===2&&id==="simulations"&&
        (request.method==="GET"||request.method==="POST")
      )) ||
      (resource === "tools" && !(
        (path.length===2&&id==="registrations"&&
          (request.method==="GET"||request.method==="POST")) ||
        (path.length===4&&id==="registrations"&&!!action&&
          ["approve","revoke","inspect"].includes(operation??"")&&
          request.method==="POST")
      )) ||
      (resource === "integrations" && !(
        (path.length===3&&id==="trials"&&(
          (["catalog","history"].includes(action??"")&&request.method==="GET")||
          (action==="run"&&request.method==="POST"))) ||
        (path.length===1&&(request.method==="GET"||request.method==="POST")) ||
        (path.length===2&&request.method==="GET"&&!!id) ||
        (path.length===3&&request.method==="GET"&&!!id&&action==="health") ||
        (path.length===3&&request.method==="POST"&&!!id&&
          (action==="suspend"||action==="revoke"))
      )) ||
      (resource === "media" && !x3RouteAllowed(request.method,path) && !y6RouteAllowed(request.method,path) && !(
        (path.length===2&&id==="evidence"&&request.method==="GET") ||
        (path.length===3&&id==="evidence"&&!!action&&request.method==="GET") ||
        (path.length===4&&id==="evidence"&&!!action&&
          ["revoke","verify-offline","verify-motion-video"].includes(operation??"")&&
          request.method==="POST")
      )) ||
      (resource === "notifications" && !(
       (request.method==="GET" && (path.length===1 || (path.length===2 && (id==="unread-count"||id==="preferences")))) ||
       (request.method==="POST" && path.length===2 && (id==="read"||id==="preferences"))
      )) ||
      (resource === "reports" && !(
       (request.method==="GET" && (path.length===1 || (path.length===2 && !!id && /^[a-z0-9-]{3,64}$/.test(id)) || (path.length===3 && !!id && /^[a-z0-9-]{3,64}$/.test(id) && action==="csv"))) ||
       (request.method==="GET" && path.length===4 && id==="templates" && !!action && operation==="run") ||
       (request.method==="POST" && ((path.length===2 && (id==="schedules"||id==="templates")) || (path.length===4 && id==="schedules" && !!action && operation==="disable") || (path.length===4 && id==="templates" && !!action && operation==="action")))
      )) ||
      (resource === "workspace" && !(path.length===2&&(
       (id==="layout"||id==="usage")&&(request.method==="GET"||request.method==="POST")||
       id==="preferences"&&request.method==="GET"
      ))) ||
      (resource === "calendar" && !((request.method==="GET" && (
       (path.length===2 && (id==="observances"||id==="industry-packs")) ||
       (path.length===3 && id==="observances" && action==="ics")
      )) || (request.method==="POST" && path.length===2 && id==="plan-proposals"))) ||
      (resource === "ai" && !(request.method==="GET" && path.length===2 && id==="status")) ||
      (resource === "brief" && !(request.method==="GET" && path.length===2 && id==="daily")) ||
      (resource === "drafts" && !(
       (request.method==="GET" && (path.length===1 || (path.length===2 && !!id && /^[A-Za-z0-9_-]{1,128}$/.test(id)))) ||
       (request.method==="POST" && ((path.length===2 && id==="generate") || (path.length===3 && !!id && (action==="revise"||action==="archive"))))
      )) ||
      (resource === "publications" && !(
       (path.length===3&&id==="editorial-calendar"&&action==="brands"&&request.method==="GET") ||
       (path.length===1&&(request.method==="GET"||request.method==="POST")) ||
       (path.length===2&&id==="reschedules"&&request.method==="POST") ||
       (path.length===3&&id==="reschedules"&&action==="propose"&&request.method==="POST") ||
       (path.length===2&&id==="creative-choices"&&request.method==="GET") ||
       (path.length===2&&id!=="creative-choices"&&!!id&&request.method==="GET") ||
       (path.length===3&&!!id&&request.method==="GET"&&
          (action==="preflight"||action==="performance"||action==="reconciliation"||action==="release-readiness"||action==="dispatch-reservation")) ||
       (path.length===3&&!!id&&request.method==="POST"&&
          (action==="simulate"||action==="cancel"||action==="dispatch-hold"||action==="dispatch-reservation")) ||
       (path.length===4&&!!id&&request.method==="POST"&&
          action==="dispatch-reservation"&&operation==="expire")
      )) ||
      (resource === "assets" && !(
        (request.method==="GET" && (path.length===1 ||
          (path.length===2 && !!id) ||
          (path.length===3 && id==="approvals" && !!action) ||
          (path.length===3 && !!id && id!=="approvals" && action==="where-used") ||
          (path.length===4 && id==="revisions" && !!action &&
            ["offline-preview","layered-preview","motion-video-preview"].includes(operation??"")))) ||
        (request.method==="POST" && (
          path.length===1 ||
          (path.length===2 && id==="offline-raster") ||
          (path.length===3 && !!id && id!=="revisions" &&
            (action==="revisions"||action==="offline-revisions"||action==="offline-layered-revisions"||action==="offline-motion-video")) ||
          (path.length===4 && id==="revisions" && !!action &&
             (operation==="rights-review" || operation==="submit-approval"))
        ))
      )) ||
      (resource === "tenancy" && !(
       (path.length===2 && (id==="brands"||id==="agency-grants"||id==="roles"||id==="activation-reviews"||id==="offline-subscription") &&
        (request.method==="GET"||request.method==="POST")) ||
       (path.length===3 && id==="roles" && action==="assign" && request.method==="POST") ||
       (path.length===4 && id==="roles" && !!action && operation==="disable" &&
        request.method==="POST") ||
       (path.length===4 && id==="agency-grants" && !!action &&
        operation==="revoke" && request.method==="POST") ||
       (request.method==="GET"&&[6,7].includes(path.length)&&
        id==="clients"&&/^[A-Za-z0-9_-]+$/.test(action??"")&&
        operation==="brands"&&/^[A-Za-z0-9_-]+$/.test(path[4]??"")&&
        path[5]==="campaigns"&&
        (path.length===6||/^[A-Za-z0-9_-]+$/.test(path[6]??"")))
      )) ||
      (resource === "performance" && !(
        (path.length===2&&id==="forms"&&["GET","POST"].includes(request.method))||
        (path.length===2&&id==="experiments"&&request.method==="POST")||
        (path.length===3&&id==="experiments"&&!!action&&request.method==="GET")||
        (path.length===4&&id==="submissions"&&!!action&&operation==="qualification"&&request.method==="POST")||
        (path.length===4&&id==="forms"&&!!action&&operation==="submit"&&request.method==="POST")||(path.length===2&&request.method==="GET"&&id==="observations")||
        (path.length===3&&request.method==="GET"&&id==="campaigns"&&!!action)||
        (path.length===2&&request.method==="POST"&&(id==="ingest"||id==="review")))) ||
      (resource === "command-center" && !(
        (request.method === "GET" && (path.length === 1 || (path.length === 3 && id === "incidents" && ["BRAIN_NEEDS_INTERVENTION","BRAIN_STALE","OUTBOX_DEAD_LETTER"].includes(action??"")))) ||
        (request.method === "POST" && path.length === 5 && id === "incidents" && ["BRAIN_NEEDS_INTERVENTION","BRAIN_STALE","OUTBOX_DEAD_LETTER"].includes(action??"") && !!operation && (path[4] === "acknowledge" || (path[4] === "replay" && action === "OUTBOX_DEAD_LETTER")))
      )) ||
      (resource === "overview" && (path.length !== 1 || request.method !== "GET")) ||
      (resource === "objectives" && !((path.length===1&&["GET","POST"].includes(request.method))||
       (path.length===2&&id==="quarterly"&&request.method==="GET")||
       (path.length===3&&request.method==="POST"&&((id==="quarterly"&&path[2]==="rollover")||path[2]==="review")))) ||
      // Part XVIII E54 annual plan: read a year, save a draft, submit and decide
      (resource === "annual-plan" && !((path.length===1&&request.method==="GET")||(path.length===2&&path[1]==="draft"&&request.method==="POST")||(path.length===2&&path[1]==="my-targets"&&request.method==="GET")||
       (path.length===3&&path[2]==="review"&&request.method==="POST")||(path.length===4&&path[1]==="targets"&&path[3]==="produce"&&request.method==="POST"))) ||
      (resource === "products" && !((path.length===1&&request.method==="GET")||(path.length===2&&id==="synthetic-price-proposals"&&["GET","POST"].includes(request.method)))) ||
      (resource === "campaigns" && !(
        // Part XIV production pipeline
        (path.length===3&&!!id&&action==="production-pipeline"&&request.method==="GET")||
        (path.length===4&&!!id&&action==="production-pipeline"&&path[3]==="handoffs"&&request.method==="POST")||
        // Close-out round 2 (E06): campaign strategy plans
        (path.length===3&&!!id&&action==="strategy"&&["GET","POST"].includes(request.method))||
        (path.length===4&&!!id&&action==="strategy"&&path[3]==="results-proposal"&&["GET","POST"].includes(request.method))||
        (path.length===5&&!!id&&action==="strategy"&&!!operation&&["submit","decide"].includes(path[4]??"")&&request.method==="POST")||
        (path.length===5&&!!id&&action==="channel-plans"&&!!operation&&path[4]==="rehearse"&&request.method==="POST")||
        (path.length===3&&!!id&&action==="channel-plans"&&["GET","POST"].includes(request.method))||
        (path.length===3&&!!id&&action==="phase"&&request.method==="GET")||
        (request.method === "GET" && (path.length === 1 || (path.length === 2 && !!id))) ||
        (request.method === "POST" && (path.length === 1 ||
          (path.length === 2 && id === "transition")))
      )) ||
      (resource === "brand" && !z6bRouteAllowed(request.method,path) && !(path.length===2 && ((request.method==="GET"&&(id==="active"||id==="revisions"))||(request.method==="POST"&&(id==="propose"||id==="decide"))))) ||
      (resource === "learning" && !(
        (path.length===2&&id==="watches"&&["GET","POST"].includes(request.method))||
        (path.length===4&&id==="watches"&&!!action&&operation==="transition"&&request.method==="POST")||
        (path.length===2&&id==="graph"&&request.method==="POST")||
        (path.length===3&&id==="graph"&&!!action&&request.method==="GET")||
        (path.length===4&&id==="graph"&&!!action&&
         ["review","revoke"].includes(operation??"")&&request.method==="POST")||
        (path.length===2&&id==="memories"&&["GET","POST"].includes(request.method))||
        (path.length===4&&id==="memories"&&!!action&&
         ["review","revoke"].includes(operation??"")&&request.method==="POST")||
        (path.length===3&&id==="knowledge"&&action==="feedback"&&["GET","POST"].includes(request.method))||
        (path.length===3&&id==="knowledge"&&action==="evaluate"&&request.method==="POST")||
        (path.length===2&&id==="knowledge"&&["GET","POST"].includes(request.method))||
        (path.length===3&&id==="knowledge"&&
         ["search","agent-context-preview"].includes(action??"")&&request.method==="POST")||
        (path.length===4&&id==="knowledge"&&!!action&&
         ["review","revoke","promote"].includes(operation??"")&&request.method==="POST")||
        (path.length === 3 && id === "skills" && (action === "evaluate" || action === "decide") && request.method === "POST") ||
        (path.length === 2 && (
         (request.method === "GET" && (id === "signals" || id === "proposals" || id === "trends")) ||
         (request.method === "POST" && (id === "signals" || id === "verify" || id === "proposals" || id === "discover"))
        ))
      )) ||
      (resource === "brain" && !(
        (path.length === 2 && ((id === "plan" && request.method === "GET") || (id === "wiring" && request.method === "GET") || (id === "assess" && request.method === "POST") || (id === "runs" && (request.method === "GET" || request.method === "POST")))) ||
        (path.length === 3 && id === "runs" && request.method === "GET") ||
        (path.length === 4 && id === "runs" && !!action && ((operation === "recovery" && request.method === "GET") || ((operation === "execute" || operation === "quarantine" || operation === "cancel") && request.method === "POST")))
      )) ||
      (resource === "operations" && !(path.length === 2 && id === "readiness" && request.method === "GET")) ||
      (resource === "agents" && !(
        z7bRouteAllowed(request.method,path) ||
        (request.method === "GET" && (
          // Close-out Z7
          (path.length === 2 && id === "workforce-runtime") ||
          path.length === 1 ||
          (path.length === 2 && ["executions","operations","budget","manifests","specialists"].includes(id??"")) ||
          (path.length === 3 && id === "executions" && !!action) ||
          (path.length === 4 && id === "manifests" && action === "baseline" && !!operation)
        )) ||
        (request.method === "POST" && (
          (path.length === 2 && (id === "manifests"||id === "team-preview"||id === "specialists")) ||
          (path.length === 3 && id === "manifests" && action === "preview") ||
          (path.length === 3 && id === "specialists" && ["rehearse","execute-rehearsal","execute-batch","allocation-preview","allocation-request","disclosure"].includes(action??"")) ||
          (path.length === 4 && id === "manifests" && !!action &&
           ["approve","activate","revoke","rollback"].includes(operation??""))
        ))
      )) ||
      (resource === "approvals" && !((path.length === 2 && (id === "pending" || id === "my-workflow-requests") && request.method === "GET") || (path.length === 2 && id === "decide" && request.method === "POST") || (path.length === 3 && !!id && path[2] === "uncertain" && request.method === "POST"))) ||
      (resource === "requests" && (path.length !== 1 || request.method !== "POST")) ||
      (resource === "workflows" && !(
        (path.length === 1 && (request.method === "POST" || request.method === "GET")) ||
        (path.length === 2 && request.method === "GET" && !!id) ||
        (path.length === 3 && request.method === "POST" && action === "resume" && !!id)
      ))))) return NextResponse.json({ error: "Route not supported" }, { status: 404 });
  const session = await unseal<Session>(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session || !session.accessToken || !session.organizationId || !session.sessionId || session.expiresAt <= Date.now()) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (request.method !== "GET" && !sameOrigin(request)) return NextResponse.json({ error: "Origin validation failed" }, { status: 403 });
  const authorization = "Bearer " + session.accessToken;
  const organizationId = session.organizationId;
  // The offline raster owner accepts at most 1 MiB raw PNG (~1.4 MiB
  // encoded). Bound the *actual* incoming body, not the spoofable header.
  // Larger requests must never reach upstream or consume the API quota.
  const postBody = request.method === "POST" ? await request.text() : undefined;
  // Close-out Y2
  const maxBody=path.join('/')==='knowledge/documents/vault'||path.join('/')==='motion/tracks'||path.join('/')==='work/requests/intake'?14_000_000:path.join('/')==='admin/imports'?6_000_000:1_500_000;
  if (postBody !== undefined && new TextEncoder().encode(postBody).byteLength > maxBody)
    return NextResponse.json({ error: "Marketing request too large" }, { status: 413 });
  try {
    const response = await fetch(new URL("/marketing/" + path.map(encodeURIComponent).join("/") + (request.nextUrl.searchParams.toString()?"?"+request.nextUrl.searchParams.toString():""), apiBase), {
      method: request.method,
      headers: { authorization, "x-organization-id": organizationId, "x-marketing-session-id": session.sessionId, ...(request.method === "POST" ? { "content-type": "application/json" } : {}) },
      ...(postBody !== undefined ? { body: postBody } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(15000)
    });
    const body = await response.text();
    return new NextResponse(body, { status: response.status, headers: { "content-type": response.headers.get("content-type") ?? "application/json", "cache-control": "no-store",
      ...(isStepUpDenial(response.status,body)?{[STEP_UP_HEADER]:"1"}:{}),
      // Busy answers keep the API's Retry-After so the shell waits the right time.
      ...(response.headers.get("retry-after") ? { "retry-after": response.headers.get("retry-after")! } : {}) } });
  } catch {
    return NextResponse.json({ error: "Marketing API unavailable" }, { status: 502 });
  }
}
export const GET = forward;
export const POST = forward;
