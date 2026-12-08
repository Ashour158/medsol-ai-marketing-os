// Blueprint: WF96
/** v2.8 Part XIV WF96 — marketing co-pilot web helpers (pure, tested). The API re-checks everything. */
export type CopilotSkill="STRATEGY"|"BRIEF"|"STORYBOARD"|"COPY"|"REVIEW";
export type CopilotObjectType="STRATEGY"|"BRIEF"|"STORYBOARD"|"COPY"|"CAMPAIGN"|"AD_LAUNCH";
export type Severity="BLOCKER"|"WARNING"|"INFO";
export type ReviewComment={code:string;severity:Severity;field:string;message:string;source:"RULE"|"AI_MODEL";fix?:string};
export type CopilotDraft=
 |{kind:"STRATEGY";objectives:string[];audience:string;messages:string[];currency:string;budgetMinor:number;startDate:string;endDate:string;
   tactics:{name:string;channel:string;objective:string;budgetMinor:number}[];budgetSplit:{channel:string;percent:number;amountMinor:number}[]}
 |{kind:"BRIEF";title:string;fields:Record<string,string>}
 |{kind:"STORYBOARD";title:string;locale:string;scenes:{id:string;template:string;seconds:number;fields:Record<string,unknown>}[];totalSeconds:number}
 |{kind:"COPY";channel:string;headline:string;body:string;cta:string;link:string|null};
export type CopilotMessage={id:string;role:"USER"|"ASSISTANT"|"SYSTEM";skill:CopilotSkill|null;content:string;source:string;createdAt:string;
 payload?:{draft?:CopilotDraft|null;comments?:ReviewComment[]|null;question?:{key:string;question:string}|null;saved?:{objectType:string;id:string;owner:string}}|null};
export type CopilotConversation={id:string;title:string;skill:CopilotSkill|null;campaignId:string|null;objectType:CopilotObjectType|null;objectId:string|null;version:number;updatedAt:string};
export type CopilotStatus={mode:"GUIDED"|"SIMULATED_MODEL"|"AI_MODEL";label:string;messagesPerMinute:number;externalEffectsAuthorized:false};

export const SKILL_OPTIONS:readonly {skill:CopilotSkill;label:string}[]=[
 {skill:"STRATEGY",label:"Build strategy"},{skill:"BRIEF",label:"Write brief"},{skill:"STORYBOARD",label:"Build storyboard"},
 {skill:"COPY",label:"Draft copy"},{skill:"REVIEW",label:"Review for mistakes"},
];
export const OBJECT_TYPE_OPTIONS:readonly {value:CopilotObjectType;label:string}[]=[
 {value:"STRATEGY",label:"Strategy plan (campaign id)"},{value:"BRIEF",label:"Brief (work request)"},{value:"STORYBOARD",label:"Motion storyboard"},
 {value:"COPY",label:"Copy variant"},{value:"CAMPAIGN",label:"Campaign"},{value:"AD_LAUNCH",label:"Ad launch"},
];

export const severityTone=(s:Severity)=>s==="BLOCKER"?"danger" as const:s==="WARNING"?"warn" as const:"neutral" as const;
export function sortComments(c:readonly ReviewComment[]){
 const rank={BLOCKER:0,WARNING:1,INFO:2} as const;
 return [...c].sort((a,b)=>rank[a.severity]-rank[b.severity]||a.field.localeCompare(b.field));
}
export function commentCounts(c:readonly ReviewComment[]){
 return{blockers:c.filter(x=>x.severity==="BLOCKER").length,warnings:c.filter(x=>x.severity==="WARNING").length,info:c.filter(x=>x.severity==="INFO").length};
}
/** DOM id for a draft field so review comments can link to it. */
export const fieldAnchor=(messageId:string,field:string)=>"copilot-"+messageId.replace(/[^A-Za-z0-9_-]/g,"")+"-"+field.replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"");

const money=(minor:number,cur:string)=>(minor/100).toLocaleString("en-US",{maximumFractionDigits:2})+" "+cur;
/** Flattens a draft into labelled rows (field key, label, value) for the preview. */
export function draftRows(d:CopilotDraft):{field:string;label:string;value:string}[]{
 if(d.kind==="STRATEGY")return[
  {field:"objectives",label:"Objectives",value:d.objectives.join("; ")},{field:"audience",label:"Audience",value:d.audience},
  {field:"messages",label:"Key messages",value:d.messages.join("; ")},{field:"startDate",label:"Start",value:d.startDate},{field:"endDate",label:"End",value:d.endDate},
  {field:"budgetMinor",label:"Budget",value:money(d.budgetMinor,d.currency)},
  ...d.budgetSplit.map((s,i)=>({field:"tactics["+i+"]",label:"Split: "+s.channel,value:money(s.amountMinor,d.currency)+" ("+s.percent+"%)"}))];
 if(d.kind==="BRIEF")return[{field:"title",label:"Title",value:d.title},...Object.entries(d.fields).map(([k,v])=>({field:k,label:k,value:v}))];
 if(d.kind==="STORYBOARD")return[{field:"title",label:"Title",value:d.title},{field:"locale",label:"Language",value:d.locale},
  ...d.scenes.map((s,i)=>({field:"shots["+i+"]",label:"Scene "+(i+1)+" · "+s.template+" · "+s.seconds+"s",value:Object.values(s.fields).map(v=>Array.isArray(v)?v.join(", "):String(v)).join(" — ")})),
  {field:"totalSeconds",label:"Total",value:d.totalSeconds+"s"}];
 return[{field:"channel",label:"Channel",value:d.channel},{field:"headline",label:"Headline",value:d.headline},{field:"body",label:"Body",value:d.body},
  {field:"cta",label:"Call to action",value:d.cta},{field:"link",label:"Link",value:d.link??""}];
}
/** Which extra input saving needs (the owner service enforces it again). */
export function saveRequirement(d:CopilotDraft,conv:Pick<CopilotConversation,"campaignId">):"NONE"|"CAMPAIGN"|"BRAND"|"SERVICE"{
 if(d.kind==="BRIEF")return"SERVICE";
 if(d.kind==="STORYBOARD")return conv.campaignId?"NONE":"BRAND";
 return conv.campaignId?"NONE":"CAMPAIGN";
}
export const ownerLabel:Record<CopilotDraft["kind"],string>={STRATEGY:"Campaign strategy draft",BRIEF:"Work request brief",STORYBOARD:"Motion storyboard draft",COPY:"Copy variant draft"};
/** Strips the server's mode prefix (shown separately as a badge). */
export function splitModePrefix(content:string):{prefix:string|null;text:string}{
 const m=content.match(/^\[([^\]]{3,80})\]\s*/);
 return m?{prefix:m[1]!,text:content.slice(m[0].length)}:{prefix:null,text:content};
}
export const latestDraftMessage=(m:readonly CopilotMessage[])=>[...m].reverse().find(x=>x.role==="ASSISTANT"&&x.payload?.draft)??null;
