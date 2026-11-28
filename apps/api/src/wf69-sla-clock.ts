/** WF69 deterministic clock arithmetic. No persistence, timers, authority or
 * external effects here. Canonical owners supply immutable reviewed policy
 * revisions and persist accepted events in their own tenant transactions.
 * Local calendar intervals are minute-aligned; elapsed instants are exact ms.
 */
export type WorkWindow={weekday:number;startMinute:number;endMinute:number};
export type BusinessCalendar={id:string;version:number;timeZone:string;windows:readonly WorkWindow[];holidays:readonly string[]};
export type SlaPolicy={id:string;version:number;mode:'ELAPSED'|'BUSINESS';targetMinutes:number;warningMinutes:number;calendar:BusinessCalendar|null;pauseReasons:readonly string[]};
const MINUTE=60000, DAY=86400000, MAX_HORIZON=90*DAY, MAX_EVENTS=100;
const validKey=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const instant=(v:number)=>{if(!Number.isSafeInteger(v)||!Number.isFinite(new Date(v).getTime()))throw Error('Invalid clock instant');return v;};
const localDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export function validateSlaPolicy(p:SlaPolicy):void{
 if(!p||!validKey(p.id)||!integer(p.version,1,Number.MAX_SAFE_INTEGER)||!['ELAPSED','BUSINESS'].includes(p.mode)||
    !integer(p.targetMinutes,1,90*1440)||!integer(p.warningMinutes,0,p.targetMinutes-1)||
    !Array.isArray(p.pauseReasons)||p.pauseReasons.length>20||p.pauseReasons.some(x=>!validKey(x))||
    new Set(p.pauseReasons).size!==p.pauseReasons.length)throw Error('Invalid SLA policy');
 if(p.mode==='ELAPSED'){if(p.calendar!==null)throw Error('Elapsed policy cannot use business calendar');return;}
 const c=p.calendar;
 if(!c||!validKey(c.id)||!integer(c.version,1,Number.MAX_SAFE_INTEGER)||
    typeof c.timeZone!=='string'||c.timeZone.length>100||!Array.isArray(c.windows)||c.windows.length<1||c.windows.length>35||
    !Array.isArray(c.holidays)||c.holidays.length>366||c.holidays.some(d=>typeof d!=='string'||!localDate(d))||
    new Set(c.holidays).size!==c.holidays.length)throw Error('Invalid business calendar');
 // Intl rejects unknown IANA time zones; no fallback to host local time.
 new Intl.DateTimeFormat('en-US',{timeZone:c.timeZone});
 for(const w of c.windows){
  if(!w||!integer(w.weekday,0,6)||!integer(w.startMinute,0,1439)||!integer(w.endMinute,w.startMinute+1,1440))
   throw Error('Invalid business window');
  if(c.windows.some(other=>other!==w&&other.weekday===w.weekday&&other.startMinute<w.endMinute&&w.startMinute<other.endMinute))
   throw Error('Overlapping business windows');
 }
 if(new Set(c.windows.map(w=>[w.weekday,w.startMinute,w.endMinute].join(':'))).size!==c.windows.length)
  throw Error('Duplicate business windows');
}
function businessPredicate(c:BusinessCalendar){
 const formatter=new Intl.DateTimeFormat('en-US',{timeZone:c.timeZone,calendar:'gregory',numberingSystem:'latn',
  year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const holidays=new Set(c.holidays);
 return (ms:number)=>{
  const parts=formatter.formatToParts(new Date(ms)),get=(type:string)=>parts.find(x=>x.type===type)?.value??'';
  const date=get('year')+'-'+get('month')+'-'+get('day'),day=weekdays.indexOf(get('weekday'));
  const minute=Number(get('hour'))*60+Number(get('minute'));
  return !holidays.has(date)&&c.windows.some(w=>w.weekday===day&&w.startMinute<=minute&&minute<w.endMinute);
 };
}
function boundary(ms:number){return (Math.floor(ms/MINUTE)+1)*MINUTE;}
function range(from:number,to:number){
 instant(from);instant(to);
 if(to<from||to-from>MAX_HORIZON)throw Error('SLA calculation outside bounded 90-day horizon');
}
export function countSlaTime(p:SlaPolicy,from:number,to:number):number{
 validateSlaPolicy(p);range(from,to);
 if(p.mode==='ELAPSED')return to-from;
 const works=businessPredicate(p.calendar!);let sum=0;
 for(let t=from;t<to;){const next=Math.min(to,boundary(t));if(works(t))sum+=next-t;t=next;}
 return sum;
}
export function addSlaTime(p:SlaPolicy,from:number,remainingMs:number):number{
 validateSlaPolicy(p);instant(from);
 if(!integer(remainingMs,0,MAX_HORIZON))throw Error('Invalid remaining SLA time');
 if(remainingMs===0)return from;
 if(p.mode==='ELAPSED')return instant(from+remainingMs);
 const works=businessPredicate(p.calendar!),limit=instant(from+MAX_HORIZON);
 for(let t=from;t<limit;){const next=Math.min(limit,boundary(t));
  if(works(t)){if(remainingMs<=next-t)return t+remainingMs;remainingMs-=next-t;}t=next;
 }
 throw Error('Business SLA deadline exceeds 90-day search horizon');
}
export type SlaEvent={id:string;at:number;type:'PAUSE'|'RESUME'|'SATISFY'|'CANCEL';actorId:string;reason:string;reviewRef:string};
export type SlaProjection={state:'RUNNING'|'WARNING'|'BREACHED'|'PAUSED'|'SATISFIED'|'CANCELLED';policyId:string;policyVersion:number;
 calendarId:string|null;calendarVersion:number|null;originalDueAt:number;dueAt:number|null;warningAt:number|null;breachedAt:number|null;
 elapsedMs:number;pausedMs:number;remainingMs:number;terminalAt:number|null;externalEffectsAuthorized:false};
/** Events are already authorized and immutable; this function is never an
 * authorization boundary. Equal timestamps are processed in ledger order.
 * No extension or clock reset is accepted. A breach cannot be erased by pause.
 */
export function projectSla(p:SlaPolicy,start:number,events:readonly SlaEvent[],asOf:number):SlaProjection{
 validateSlaPolicy(p);range(start,asOf);
 if(!Array.isArray(events)||events.length>MAX_EVENTS||new Set(events.map(e=>e.id)).size!==events.length)throw Error('Invalid SLA ledger');
 const target=p.targetMinutes*MINUTE,warn=p.warningMinutes*MINUTE,originalDueAt=addSlaTime(p,start,target);
 let last=start,elapsed=0,pausedMs=0,paused=false,terminalAt:number|null=null,terminal:'SATISFIED'|'CANCELLED'|null=null,breachedAt:number|null=null;
 const advance=(to:number)=>{
  range(last,to);
  if(paused)pausedMs+=to-last;
  else{
   const worked=countSlaTime(p,last,to);
   if(breachedAt===null&&elapsed+worked>=target)breachedAt=addSlaTime(p,last,target-elapsed);
   elapsed+=worked;
  }
  last=to;
 };
 for(const e of events){
  if(!e||!validKey(e.id)||!validKey(e.actorId)||!validKey(e.reviewRef)||typeof e.reason!=='string'||e.reason.length<1||e.reason.length>200||
     e.at<last||e.at>asOf||terminal!==null)throw Error('Invalid or terminal SLA event');
  advance(e.at);
  switch(e.type){
   case 'PAUSE':
    if(paused||breachedAt!==null||!p.pauseReasons.includes(e.reason))throw Error('SLA pause not allowed');
    paused=true;break;
   case 'RESUME':if(!paused)throw Error('SLA is not paused');paused=false;break;
   case 'SATISFY':terminal='SATISFIED';terminalAt=e.at;break;
   case 'CANCEL':terminal='CANCELLED';terminalAt=e.at;break;
   default:throw Error('Unknown SLA event');
  }
 }
 if(terminal===null)advance(asOf);
 const remainingMs=Math.max(0,target-elapsed),active=terminal===null&&!paused;
 return{state:terminal??(breachedAt!==null?'BREACHED':paused?'PAUSED':warn>0&&remainingMs<=warn?'WARNING':'RUNNING'),
  policyId:p.id,policyVersion:p.version,calendarId:p.calendar?.id??null,calendarVersion:p.calendar?.version??null,
  originalDueAt,dueAt:breachedAt??(active?addSlaTime(p,asOf,remainingMs):null),
  warningAt:active&&warn>0&&remainingMs>warn?addSlaTime(p,asOf,remainingMs-warn):null,
  breachedAt,elapsedMs:elapsed,pausedMs,remainingMs,terminalAt,externalEffectsAuthorized:false};
}
/** Stable candidate keys for the existing outbox owner; caller persists once
 * per tenant clock and policy revision, not once per worker tick. */
export function slaEventCandidates(clockId:string,p:SlaProjection){
 if(!validKey(clockId))throw Error('Invalid clock reference');
 const base='sla:'+clockId+':'+p.policyId+':'+p.policyVersion;
 return p.breachedAt!==null?[{eventKey:base+':breach',type:'SLA_BREACHED' as const,at:p.breachedAt,externalEffectsAuthorized:false as const}]:
  p.state==='WARNING'?[{eventKey:base+':warning',type:'SLA_WARNING' as const,externalEffectsAuthorized:false as const}]:[];
}
export function communityElapsedPolicy(priority:string):SlaPolicy{
 const targetMinutes=priority==='URGENT'?60:priority==='HIGH'?240:priority==='NORMAL'?1440:priority==='LOW'?4320:null;
 if(targetMinutes===null)throw Error('Unknown community SLA priority');
 return{id:'community-'+priority.toLowerCase(),version:1,mode:'ELAPSED',targetMinutes,warningMinutes:0,calendar:null,pauseReasons:[]};
}
