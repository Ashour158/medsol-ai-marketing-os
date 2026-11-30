/** K3 web logic (pure, tested): draft text export, plan links and form payloads. */
export type Flag={code:string;severity:"BLOCKER"|"WARNING"|"INFO";message:string};
export type Social={headline:string;body:string;cta:string;hashtags:string[]};
export type Email={subject:string;preheader:string;body:string;cta:string};
export type Ad={headlines:string[];descriptions:string[]};
export type Blog={title:string;sections:{heading:string;points:string[]}[]};
export type Plan={moment:{id:string;name:string;startDate:string;endDate:string;sensitivity:string;dateCertainty:string};guidance:string;timeline:{date:string;task:string}[];posts:(Social&{channel:string})[]};
export type Draft={id:string;kind:string;channel:string|null;language:string;title:string;status:string;source:"AI_MODEL"|"SIMULATED_MODEL"|"TEMPLATE";
 brandId?:string|null;brandPolicyPin?:{brandName:string;masterVersion:number;voiceVersion:number}|null;
 content:Social|Email|Ad|Blog|Plan;qualityFlags:Flag[];blockers:number;brief:string;version:number;updatedAt:string;requiresHumanReview:true;published:false};
export const SOURCE_LABEL:Record<Draft["source"],string>={AI_MODEL:"AI draft",SIMULATED_MODEL:"Template (simulated AI)",TEMPLATE:"Template draft"};
const social=(c:Social)=>[c.headline,c.body,c.cta,c.hashtags.join(" ")].filter(s=>s&&s.trim()).join("\n\n");
/** Plain text for copy/paste into a scheduler or email tool. */
export function draftToText(d:Pick<Draft,"kind"|"content">):string{
 const c=d.content as never as Record<string,unknown>;
 if(d.kind==="MOMENT_PLAN"){const p=c as never as Plan;
  return [p.moment.name+" ("+p.moment.startDate+")",p.guidance,"Timeline:",...p.timeline.map(t=>"- "+t.date+": "+t.task),"",...p.posts.map(x=>"["+x.channel+"]\n"+social(x))].join("\n");}
 if("subject" in c){const e=c as never as Email;return ["Subject: "+e.subject,"Preheader: "+e.preheader,"",e.body,"",e.cta].join("\n").trim();}
 if("headlines" in c){const a=c as never as Ad;return ["Headlines:",...a.headlines.map(h=>"- "+h),"Descriptions:",...a.descriptions.map(x=>"- "+x)].join("\n");}
 if("sections" in c){const b=c as never as Blog;return [b.title,...b.sections.flatMap(s=>["","## "+s.heading,...s.points.map(p=>"- "+p)])].join("\n");}
 return social(c as never as Social);
}
export function sortFlags(flags:readonly Flag[]):Flag[]{
 const rank={BLOCKER:0,WARNING:1,INFO:2};
 return [...flags].sort((a,b)=>rank[a.severity]-rank[b.severity]);
}
/** Reads ?plan=<observanceId>&date=YYYY-MM-DD from a calendar or brief link. */
export function planFromSearch(search:string):{observanceId:string;observanceDate:string}|null{
 const p=new URLSearchParams(search);
 const id=p.get("plan")??"",date=p.get("date")??"";
 return /^[a-z0-9-]{3,64}$/.test(id)&&/^\d{4}-\d{2}-\d{2}$/.test(date)?{observanceId:id,observanceDate:date}:null;
}
export function planLink(observanceId:string,startDate:string):string{
 return "/app/content?plan="+encodeURIComponent(observanceId)+"&date="+encodeURIComponent(startDate);
}
export const hashtagsFromText=(s:string)=>s.split(/[\s,]+/).map(x=>x.trim()).filter(Boolean).slice(0,10).map(x=>x.startsWith("#")?x:"#"+x);
