/** K2 web logic (pure, tested): inbox grouping, safe links and report URL handling. */
export type InboxItem={id:string;type:string;severity:"INFO"|"ACTION"|"WARNING"|"CRITICAL";title:string;body:string;link:string|null;readAt:string|null;createdAt:string};
export type Prefs=Record<string,("IN_APP"|"EMAIL"|"WEBHOOK")[]>;
/** Only same-app links are followed; anything else is dropped. */
export function safeAppLink(link:string|null|undefined):string|null{
 return typeof link==="string"&&/^\/app\/[a-z0-9/?=&_.:,%-]*$/i.test(link)&&!link.includes("//")?link:null;
}
export function groupByDay(items:readonly InboxItem[],now=new Date()):{label:string;items:InboxItem[]}[]{
 const day=(d:Date)=>d.toISOString().slice(0,10);
 const today=day(now),yesterday=day(new Date(now.getTime()-86400000));
 const out=new Map<string,InboxItem[]>();
 for(const i of items){const d=i.createdAt.slice(0,10);const label=d===today?"Today":d===yesterday?"Yesterday":d;out.set(label,[...(out.get(label)??[]),i]);}
 return [...out.entries()].map(([label,items])=>({label,items}));
}
export const SEVERITY_STYLE:Record<InboxItem["severity"],{bg:string;fg:string;label:string}>={
 INFO:{bg:"#e0f2fe",fg:"#075985",label:"Info"},ACTION:{bg:"#ede9fe",fg:"#5b21b6",label:"Action needed"},
 WARNING:{bg:"#fef3c7",fg:"#92400e",label:"Warning"},CRITICAL:{bg:"#fee2e2",fg:"#991b1b",label:"Critical"}};
/** Toggling in-app for an event; critical (non-mutable) events always keep IN_APP. */
export function toggleInApp(prefs:Prefs,type:string,on:boolean,mutable:boolean,defaults:readonly string[]):Prefs{
 if(!mutable&&!on)return prefs;
 const current=prefs[type]??(defaults as Prefs[string]);
 const next=on?[...new Set([...current,"IN_APP" as const])]:current.filter(c=>c!=="IN_APP");
 return{...prefs,[type]:next};
}
export function inAppEnabled(prefs:Prefs,type:string,defaults:readonly string[]):boolean{
 return (prefs[type]??defaults).includes("IN_APP");
}
export type ReportQuery={report:string;from:string;to:string;countries:string;industries:string;status:string};
const DATE=/^\d{4}-\d{2}-\d{2}$/;
/** Reads ?report=&from=&to=… from a notification link, ignoring anything malformed. */
export function reportQueryFromSearch(search:string,defaults:{from:string;to:string}):ReportQuery|null{
 const p=new URLSearchParams(search);
 const report=p.get("report")??"";
 if(!/^[a-z0-9-]{3,64}$/.test(report))return null;
 const date=(k:"from"|"to")=>{const v=p.get(k)??"";return DATE.test(v)?v:defaults[k];};
 const clean=(k:string,re:RegExp)=>{const v=p.get(k)??"";return re.test(v)?v:"";};
 return{report,from:date("from"),to:date("to"),countries:clean("countries",/^[A-Z]{2}(,[A-Z]{2})*$/),industries:clean("industries",/^[A-Z_]+(,[A-Z_]+)*$/),status:clean("status",/^[A-Z_]{2,40}$/)};
}
export function reportApiPath(q:ReportQuery,csv=false):string{
 const params=new URLSearchParams({from:q.from,to:q.to});
 if(q.countries)params.set("countries",q.countries);
 if(q.industries)params.set("industries",q.industries);
 if(q.status)params.set("status",q.status);
 return "reports/"+q.report+(csv?"/csv":"")+"?"+params.toString();
}
