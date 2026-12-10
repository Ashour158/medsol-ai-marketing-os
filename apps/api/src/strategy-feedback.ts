// Blueprint: E23 Learning & Optimization, WF11 (Part XV): results flow back to the strategy as a proposal a person approves.
import {STRATEGY_CHANNELS,type CampaignStrategy} from './campaign-strategy.js';

type Channel=typeof STRATEGY_CHANNELS[number];
const ALIASES:Record<string,Channel>={facebook:'SOCIAL',instagram:'SOCIAL',linkedin:'SOCIAL',tiktok:'SOCIAL',x:'SOCIAL',twitter:'SOCIAL',snapchat:'SOCIAL',social:'SOCIAL',
 whatsapp:'SOCIAL',email:'EMAIL',newsletter:'EMAIL',google:'SEARCH',search:'SEARCH',sem:'SEARCH',seo:'SEARCH',ppc:'SEARCH',display:'DISPLAY',banner:'DISPLAY',
 youtube:'VIDEO',video:'VIDEO',web:'WEB',website:'WEB',landing:'WEB',event:'EVENTS',events:'EVENTS',webinar:'EVENTS',field:'FIELD',pr:'PR',partner:'PARTNER',print:'PRINT'};
/** Maps a free-form tracking-link channel (e.g. "linkedin") to a strategy channel. Pure. */
export function strategyChannel(linkChannel:string|null):Channel{
 const c=(linkChannel??'').trim().toLowerCase();
 if(ALIASES[c])return ALIASES[c];
 const up=c.toUpperCase();
 return (STRATEGY_CHANNELS as readonly string[]).includes(up)?up as Channel:'OTHER';
}

export interface ChannelResult{linkChannel:string|null;/** real leads only */leads:number;simulatedLeads:number;qualified:number}
export interface ChannelEvidence{channel:Channel;budgetMinor:number;realLeads:number;qualified:number;leadsPerMillionMinor:number|null}
export interface BudgetChange{tacticId:string;tacticName:string;channel:Channel;fromMinor:number;toMinor:number}
export interface StrategyFeedback{status:'PROPOSED'|'INSUFFICIENT_EVIDENCE'|'NO_CHANGE';reason:string;evidence:ChannelEvidence[];changes:BudgetChange[];
 proposed:CampaignStrategy|null;aiGenerated:false;autoApplied:false;requiresHumanApproval:true;externalEffectsAuthorized:false}
export const FEEDBACK_RULES={minRealLeads:10,minChannelLeads:3,shiftShare:0.2,weakRatio:0.5} as const;

/**
 * Deterministic results → strategy proposal. Only real (non-simulated) leads from the revenue brief count. Moves at most
 * 20% of the weakest channel's planned budget to the strongest channel when the weakest converts at under half the rate.
 * The total never changes, so the budget cap still holds. Output is a proposed DRAFT; nothing is applied.
 */
export function proposeFromResults(strategy:CampaignStrategy,results:readonly ChannelResult[],today:string):StrategyFeedback{
 const base={aiGenerated:false as const,autoApplied:false as const,requiresHumanApproval:true as const,externalEffectsAuthorized:false as const};
 const agg=new Map<Channel,{real:number;qualified:number}>();
 for(const r of results){const ch=strategyChannel(r.linkChannel),a=agg.get(ch)??{real:0,qualified:0};
  a.real+=r.leads;/* revenue brief `leads` already excludes simulated captures */a.qualified+=r.qualified;agg.set(ch,a);}
 const budgets=new Map<Channel,number>();
 for(const t of strategy.tactics)budgets.set(t.channel,(budgets.get(t.channel)??0)+t.budgetMinor);
 const evidence:ChannelEvidence[]=[...budgets.entries()].map(([channel,budgetMinor])=>{const a=agg.get(channel)??{real:0,qualified:0};
  return{channel,budgetMinor,realLeads:a.real,qualified:a.qualified,leadsPerMillionMinor:budgetMinor>0?Math.round(a.real/budgetMinor*1e6*100)/100:null};});
 const total=evidence.reduce((t,e)=>t+e.realLeads,0);
 if(total<FEEDBACK_RULES.minRealLeads)return{...base,status:'INSUFFICIENT_EVIDENCE',reason:'Only '+total+' real lead(s) so far; at least '+FEEDBACK_RULES.minRealLeads+' are needed before results can change the plan.',evidence,changes:[],proposed:null};
 const rated=evidence.filter(e=>e.leadsPerMillionMinor!==null&&e.budgetMinor>0).sort((a,b)=>b.leadsPerMillionMinor!-a.leadsPerMillionMinor!||a.channel.localeCompare(b.channel));
 const best=rated[0],worst=rated.at(-1);
 if(!best||!worst||best===worst||best.realLeads<FEEDBACK_RULES.minChannelLeads||worst.leadsPerMillionMinor!>=best.leadsPerMillionMinor!*FEEDBACK_RULES.weakRatio)
  return{...base,status:'NO_CHANGE',reason:'No channel is converting at under half the rate of the best one; the approved plan stands.',evidence,changes:[],proposed:null};
 const pick=(ch:Channel)=>strategy.tactics.filter(t=>t.channel===ch).sort((a,b)=>b.budgetMinor-a.budgetMinor||a.id.localeCompare(b.id))[0]!;
 const from=pick(worst.channel),to=pick(best.channel);
 const committed=(from.mediaFlights??[]).reduce((t,f)=>t+f.budgetMinor,0);
 const shift=Math.min(from.budgetMinor-committed,Math.floor(worst.budgetMinor*FEEDBACK_RULES.shiftShare));
 if(shift<=0)return{...base,status:'NO_CHANGE',reason:'The weakest channel has no unplanned budget left to move (its media flights use it).',evidence,changes:[],proposed:null};
 const changes:BudgetChange[]=[{tacticId:from.id,tacticName:from.name,channel:worst.channel,fromMinor:from.budgetMinor,toMinor:from.budgetMinor-shift},
  {tacticId:to.id,tacticName:to.name,channel:best.channel,fromMinor:to.budgetMinor,toMinor:to.budgetMinor+shift}];
 const reason=best.channel+' brings '+best.leadsPerMillionMinor+' real leads per million planned minor units; '+worst.channel+' brings '+worst.leadsPerMillionMinor+
  '. Move '+shift+' '+strategy.currency+' minor units from "'+from.name+'" to "'+to.name+'". Total budget unchanged.';
 const id='results-'+today.replace(/-/g,'');
 const decision={id,question:'Rebalance budget from results ('+today+')?',options:['Rebalance as proposed','Keep the approved plan'],chosen:'Rebalance as proposed',
  rationale:reason.slice(0,1000),decidedOn:today};
 const proposed:CampaignStrategy={...strategy,tactics:strategy.tactics.map(t=>t.id===from.id?{...t,budgetMinor:t.budgetMinor-shift}:t.id===to.id?{...t,budgetMinor:t.budgetMinor+shift}:t),
  decisions:[...strategy.decisions.filter(d=>d.id!==id),decision].slice(-30)};
 return{...base,status:'PROPOSED',reason,evidence,changes,proposed};
}
