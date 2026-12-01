/** R5b web helpers: organization tree, approval cover input, durations and agent turnaround labels (pure, testable). */
export type OrgUnitView={id:string;name:string;kind:string;parentId:string|null;managerUserId:string|null;status:string;version:number;members:number};
export type OrgPersonView={id:string;email:string;name:string;role:string;orgUnitId:string|null;managerUserId:string|null;disabled:boolean;lineManagerUserId:string|null};
export type DelegationView={id:string;delegatorUserId:string;delegateUserId:string;startsAt:string;endsAt:string;reason:string;status:string;current?:boolean};
export type AgentSlaRow={agentId:string;runs:number;completed:number;failed:number;open:number;stuck:number;withinTarget:number;missedTarget:number;
 onTimeRate:number|null;p50Ms:number|null;p95Ms:number|null;spend:{settledRuns:number;estimatedMicros:string}|null};

/** Active units in tree order (parents before children), with their depth for indentation. Orphans and cycles stay visible at depth 0. */
export function unitTree(units:readonly OrgUnitView[]):{unit:OrgUnitView;depth:number}[]{
 const active=units.filter(u=>u.status==='ACTIVE'),ids=new Set(active.map(u=>u.id)),out:{unit:OrgUnitView;depth:number}[]=[],seen=new Set<string>();
 const walk=(parent:string|null,depth:number)=>{
  for(const u of active.filter(x=>x.parentId===parent||(parent===null&&x.parentId!==null&&!ids.has(x.parentId))).sort((a,b)=>a.name.localeCompare(b.name))){
   if(seen.has(u.id))continue;seen.add(u.id);out.push({unit:u,depth});walk(u.id,depth+1);
  }
 };
 walk(null,0);
 for(const u of active)if(!seen.has(u.id))out.push({unit:u,depth:0});
 return out;
}
/** Validates the approval-cover form; dates come from <input type="date"> (local midnight). */
export function coverPayload(email:string,from:string,until:string,reason:string,now=new Date()){
 const e=email.trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))throw new Error('Enter the work email of the person covering for you.');
 const start=new Date(from+'T00:00:00'),end=new Date(until+'T23:59:59');
 if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime()))throw new Error('Choose the first and last day of the cover.');
 if(end<=start||end<=now)throw new Error('The last day must be after the first day, and in the future.');
 if(end.getTime()-start.getTime()>90*86_400_000)throw new Error('Cover can last at most 90 days.');
 if(reason.trim().length<5)throw new Error('Add a short reason (for example "Annual leave").');
 return{delegateEmail:e,startsAt:start.toISOString(),endsAt:end.toISOString(),reason:reason.trim()};
}
export function formatDuration(ms:number|null){
 if(ms===null)return '—';
 const minutes=Math.round(ms/60_000);
 if(minutes<1)return 'under a minute';
 if(minutes<60)return minutes+' min';
 const h=Math.floor(minutes/60),m=minutes%60;
 return h+' h'+(m?' '+m+' min':'');
}
export function onTimeLabel(row:Pick<AgentSlaRow,'onTimeRate'|'stuck'>){
 if(row.onTimeRate===null)return row.stuck?'Stuck':'No finished runs';
 const pct=Math.round(row.onTimeRate*100);
 return pct+'% on time'+(row.stuck?' · '+row.stuck+' stuck':'');
}
/**
 * R6b: campaign codes are unique per company. Latin letters and digits from the name are kept as a readable prefix; a short
 * random suffix keeps names the slug cannot represent (Arabic and other scripts) from colliding.
 */
export function campaignCode(name:string,random:()=>number=Math.random){
 const base=name.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,20)||'CAMPAIGN';
 let suffix='';for(let i=0;i<6;i++)suffix+='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(random()*32)];
 return base+'-'+suffix;
}
