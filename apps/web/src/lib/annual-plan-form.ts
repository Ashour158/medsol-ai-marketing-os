// Blueprint: E54 annual plan (Part XVIII). Pure form logic for the CMO's yearly plan screen.
import {PLAN_CHANNELS,PLAN_ROLE_KEYS,targetsPerYear,type PlanCadence,type PlanChannel,type PlanRoleKey,type PlanTarget} from "@medsol/contracts";
import {parseMoneyToMinor} from "./ui-format";
export {PLAN_CHANNELS,PLAN_ROLE_KEYS,targetsPerYear};
export type {PlanChannel,PlanRoleKey,PlanTarget};
export interface PlanForm{year:string;budget:string;currency:string;goals:string;strategies:string;channels:PlanChannel[]}
export const ROLE_LABEL:Record<PlanRoleKey,string>={"marketing-manager":"Marketing manager","content-creator":"Content creator","media-buyer":"Media buyer",
 "social-manager":"Social manager","community-manager":"Community manager","event-planner":"Event planner"};
export const CADENCE_LABEL:Record<PlanCadence,string>={DAY:"per day",WEEK:"per week",MONTH:"per month",QUARTER:"per quarter",YEAR:"per year"};
export const nextPlanYear=(now=new Date())=>String(now.getUTCFullYear()+1);
export const emptyPlanForm=(now=new Date()):PlanForm=>({year:nextPlanYear(now),budget:"",currency:"EGP",goals:"",strategies:"",channels:["FACEBOOK","LINKEDIN","EMAIL"]});
/** One goal per line: "statement | metric | target". A line with only a statement is not enough, so the owner is told which line to fix. */
export function parseGoals(text:string):{ok:true;goals:{text:string;metric:string;target:string}[]}|{ok:false;error:string}{
 const lines=text.split("\n").map(l=>l.trim()).filter(Boolean),goals=[];
 for(const [i,l] of lines.entries()){const [t,m,g]=l.split("|").map(x=>x?.trim()??"");if(!t||!m||!g)return{ok:false,error:"Goal line "+(i+1)+" needs three parts: goal | metric | target"};goals.push({text:t,metric:m,target:g});}
 return goals.length?{ok:true,goals}:{ok:false,error:"Add at least one goal"};
}
/** One strategy per line: "title | detail". */
export function parseStrategies(text:string){
 return text.split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{const [title,...rest]=l.split("|");return{title:(title??"").trim(),detail:rest.join("|").trim()||(title??"").trim()};}).filter(s=>s.title);
}
/** The request body for the draft route, or the first thing the person must fix. */
export function planRequest(f:PlanForm,targets?:PlanTarget[]):{ok:true;body:Record<string,unknown>}|{ok:false;error:string}{
 const year=Number(f.year);if(!Number.isInteger(year)||year<2020||year>2100)return{ok:false,error:"Enter a year such as 2027"};
 const budget=parseMoneyToMinor(f.budget,f.currency);if(budget===null||budget<=0)return{ok:false,error:"Enter the yearly budget as a number"};
 const goals=parseGoals(f.goals);if(!goals.ok)return goals;
 if(!f.channels.length)return{ok:false,error:"Choose at least one channel"};
 return{ok:true,body:{year,budgetMinor:budget,currency:f.currency.toUpperCase(),goals:goals.goals,strategies:parseStrategies(f.strategies),channels:f.channels,...(targets?{targets}:{})}};
}
/** Plain sentence for one target: who does what, how often, and the yearly total. */
export const describeTarget=(t:PlanTarget)=>t.count+" "+t.deliverable.toLowerCase().replace(/_/g," ")+(t.count===1?"":"s")+" "+CADENCE_LABEL[t.cadence]+" · "+targetsPerYear(t)+" a year";
export const setTargetCount=(targets:readonly PlanTarget[],i:number,count:number):PlanTarget[]=>
 targets.map((t,j)=>j===i?{...t,count:Math.min(1000,Math.max(1,Math.round(Number.isFinite(count)?count:1)))}:t);
