import {describe,it,expect} from 'vitest';
import {allocateBudget,CHANNEL_PRIOR} from './budget-allocation.js';
const CH=Object.keys(CHANNEL_PRIOR);
let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
it('property: sum exact, bounds honoured, feasible cases not refused',()=>{
 let refusedFeasible:string[]=[],bad:string[]=[];
 for(let n=0;n<4000;n++){
  const k=1+Math.floor(rnd()*6),chs=[...CH].sort(()=>rnd()-0.5).slice(0,k);
  const total=1+Math.floor(rnd()*(rnd()<0.3?200:5_000_000));
  const cons=chs.flatMap(c=>rnd()<0.35?[{channel:c,...(rnd()<0.6?{minMinor:1+Math.floor(rnd()*total/2)}:{}),...(rnd()<0.6?{maxMinor:1+Math.floor(rnd()*total)}:{})}]:[]);
  const a=allocateBudget({totalMinor:total,currency:'EGP',channels:chs,objective:'Grow awareness',constraints:cons});
  const min=(c:string)=>cons.find(x=>x.channel===c)?.minMinor??0,max=(c:string)=>cons.find(x=>x.channel===c)?.maxMinor;
  const minSum=chs.reduce((t,c)=>t+min(c),0),capsAll=chs.every(c=>max(c)!==undefined),maxSum=chs.reduce((t,c)=>t+(max(c)??Infinity),0);
  const boundsConflict=chs.some(c=>max(c)!==undefined&&min(c)>max(c)!);
  const feasible=!boundsConflict&&minSum<=total&&maxSum>=total;
  if(a.unplannable){ if(feasible)refusedFeasible.push(JSON.stringify({total,chs,cons})); continue; }
  const s=a.allocations.reduce((t,x)=>t+x.amountMinor,0);
  if(s!==total)bad.push('sum '+s+' vs '+total+' '+JSON.stringify({chs,cons}));
  for(const x of a.allocations){ if(x.amountMinor<min(x.channel)||(max(x.channel)!==undefined&&x.amountMinor>max(x.channel)!))bad.push('bound '+x.channel+' '+x.amountMinor+' '+JSON.stringify({total,cons}));
   if(x.kpi.target<1)bad.push('zero target');}
  if(boundsConflict||minSum>total||(capsAll&&maxSum<total))bad.push('should be refused '+JSON.stringify({total,chs,cons}));
 }
 expect(bad).toEqual([]);expect(refusedFeasible).toEqual([]);
});

describe('regressions found by the property run',()=>{
 const run=(total:number,channels:string[],constraints:{channel:string;minMinor?:number;maxMinor?:number}[])=>allocateBudget({totalMinor:total,currency:'EGP',channels,objective:'Grow awareness',constraints});
 it('plans when every channel is pinned to a bound and budget is left over',()=>{
  const a=run(1663287,['OTHER','SOCIAL'],[{channel:'OTHER',minMinor:248456},{channel:'SOCIAL',minMinor:417440,maxMinor:1366575}]);
  expect(a.unplannable).toBe(false);
  expect(a.allocations.reduce((t,x)=>t+x.amountMinor,0)).toBe(1663287);
 });
 it('refuses a channel whose minimum is above its maximum and names it',()=>{
  const a=run(111,['SEARCH','WEB'],[{channel:'SEARCH',minMinor:43,maxMinor:2}]);
  expect(a.unplannable).toBe(true);
  expect(a.reason).toContain('SEARCH');
 });
});
