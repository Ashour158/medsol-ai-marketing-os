import {describe,expect,it} from 'vitest';
import {AGENT_ROSTER,AgentRegistry,AgentRuntime,MarketingDomainAgent} from '@medsol/agent-runtime';
import {qualityVerdict,runQualityBenchmark,scoreDecision} from './e23-quality-benchmark.js';
describe('Part XV C9b E23 quality benchmark',()=>{
 it('scores decisions on fixed checks',()=>{
  const good={rationale:'Clear reasoning about the launch plan',approvalRequired:true,riskLevel:'R2',payload:{workPackage:{},domainAssessment:{},note:'launch'}};
  expect(scoreDecision(good,'launch').score).toBe(1);
  expect(scoreDecision({...good,approvalRequired:false,payload:{}},'launch').score).toBe(0.2);
 });
 it('flags regression only below the approved baseline',()=>{
  expect(qualityVerdict(0.8,null).regressed).toBe(false);
  expect(qualityVerdict(0.8,0.8).regressed).toBe(false);
  expect(qualityVerdict(0.79,0.8).regressed).toBe(true);
 });
 it('runs the fixed corpus against a roster agent deterministically',async()=>{
  const m=AGENT_ROSTER[0]!,r=new AgentRegistry();r.register(new MarketingDomainAgent(m));
  const a=await runQualityBenchmark(new AgentRuntime(r),m.id,m.capabilities[0]!,'org-bench');
  const b=await runQualityBenchmark(new AgentRuntime(r),m.id,m.capabilities[0]!,'org-bench');
  expect(a.cases).toHaveLength(3);expect(a.score).toBe(b.score);expect(a.score).toBeGreaterThan(0);
 });
});
