// Blueprint: E23 (Part XV C9b quality benchmark harness)
import {randomUUID} from 'node:crypto';
import type {AgentRuntime} from '@medsol/agent-runtime';

/** A fixed, code-reviewed output-quality corpus. Scores are deterministic checks, not model judgement. */
export const QUALITY_SUITE='OUTPUT_QUALITY_V1';
export const QUALITY_BRIEFS=[
 {name:'launch_brief',outcome:'Plan the launch of a new clinic service in Cairo',keyword:'launch'},
 {name:'retention_brief',outcome:'Improve retention of existing laboratory customers',keyword:'retention'},
 {name:'awareness_brief',outcome:'Raise awareness of the brand among hospital buyers',keyword:'awareness'},
] as const;
type Decision={rationale:string;approvalRequired:boolean;riskLevel:string;payload:unknown};
/** Each check is one point; a case score is the share of checks passed. */
export function scoreDecision(d:Decision,keyword:string){
 const p=(d.payload??{}) as Record<string,unknown>;
 const text=JSON.stringify(p).toLowerCase();
 const checks={
  rationaleExplains:typeof d.rationale==='string'&&d.rationale.trim().length>=20,
  workPackagePresent:!!p.workPackage&&typeof p.workPackage==='object',
  domainAssessmentPresent:!!p.domainAssessment&&typeof p.domainAssessment==='object',
  addressesBrief:text.includes(keyword.toLowerCase()),
  riskGated:!['R2','R3','R4'].includes(d.riskLevel)||d.approvalRequired===true,
 };
 const passed=Object.values(checks).filter(Boolean).length;
 return{checks,score:Math.round(passed/Object.keys(checks).length*1000)/1000};
}
export async function runQualityBenchmark(runtime:AgentRuntime,agentId:string,skillKey:string,organizationId:string){
 const cases=[];
 for(const b of QUALITY_BRIEFS){
  try{
   const d=await runtime.execute(agentId,{executionId:randomUUID(),organizationId,correlationId:randomUUID(),input:{requestedOutcome:b.outcome},capabilities:[skillKey]});
   cases.push({name:b.name,...scoreDecision(d,b.keyword)});
  }catch(e){cases.push({name:b.name,checks:{},score:0,error:e instanceof Error?e.message.slice(0,200):'failed'});}
 }
 const score=Math.round(cases.reduce((s,c)=>s+c.score,0)/cases.length*1000)/1000;
 return{suite:QUALITY_SUITE,score,cases};
}
/** Non-regression: a candidate may not score below the last approved release of the same agent skill. */
export function qualityVerdict(score:number,baseline:number|null){
 return{baselineScore:baseline,regressed:baseline!==null&&score+1e-9<baseline,modelQualityEvaluated:false as const};
}
