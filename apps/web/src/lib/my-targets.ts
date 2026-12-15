// Blueprint: WF114 (Part XVIII). Display logic for "my targets": what a role must deliver this period, from the approved yearly plan.
import {type PlanCadence,type PlanChannel,type TargetProgress} from "@medsol/contracts";
export type {TargetProgress};
export const PERIOD_LABEL:Record<PlanCadence,string>={DAY:"today",WEEK:"this week",MONTH:"this month",QUARTER:"this quarter",YEAR:"this year"};
export const CHANNEL_LABEL:Partial<Record<PlanChannel,string>>={FACEBOOK:"Facebook",INSTAGRAM:"Instagram",LINKEDIN:"LinkedIn",X:"X",TIKTOK:"TikTok",YOUTUBE:"YouTube",EMAIL:"Email",BLOG:"Blog",PAID_ADS:"Paid ads",EVENTS:"Events",COMMUNITY:"Community"};
/** Share of the period's requirement already approved, 0–100. Unmeasured targets have none. */
export const approvedPercent=(p:TargetProgress):number|null=>p.measured&&p.approved!==null&&p.required>0?Math.min(100,Math.round(p.approved/p.required*100)):null;
/** One of four plain states the card shows; "unmeasured" is never presented as progress. */
export function targetState(p:TargetProgress):"unmeasured"|"done"|"on-track"|"behind"{
 if(!p.measured||p.onTrack===null)return"unmeasured";
 if(p.remaining===0)return"done";
 return p.onTrack?"on-track":"behind";
}
export const STATE_LABEL={unmeasured:"Not measured yet",done:"Done for the period","on-track":"On track",behind:"Behind"} as const;
/** Targets most in need of attention first: behind, then on track, then done, then unmeasured. */
export function byAttention(list:readonly TargetProgress[]):TargetProgress[]{
 const rank={behind:0,"on-track":1,done:2,unmeasured:3} as const;
 return [...list].sort((a,b)=>rank[targetState(a)]-rank[targetState(b)]||a.target.channel.localeCompare(b.target.channel));
}
