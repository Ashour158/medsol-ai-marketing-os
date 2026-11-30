import {describe,it,expect} from 'vitest';import {executiveSnapshot,scale,reorder,chartRows,sortRows,validLayout} from './dashboards';
describe('dashboard presentation',()=>{it('handles empty and nonfinite series',()=>{expect(scale([])).toEqual([]);expect(scale([0,10,20,NaN])).toEqual([0,.5,1,0]);expect(chartRows([{status:'A',count:3}])).toEqual([{label:'A',value:3}]);});it('reorders without mutation and sorts numeric rows',()=>{const a=['a','b'];expect(reorder(a,1,-1)).toEqual(['b','a']);expect(a).toEqual(['a','b']);expect(sortRows([{x:10},{x:2}],'x')).toEqual([{x:2},{x:10}]);});it('rejects duplicate or invented widgets',()=>{const w={id:'a',source:'executive',field:'runs',type:'bar',title:'Runs'};expect(validLayout([w],[w])).toBe(true);expect(validLayout([w,w],[w])).toBe(false);expect(validLayout([{...w,field:'secret'}],[w])).toBe(false);});});

it("distinguishes zero from unavailable in the executive summary",()=>{
 const widget=(value:unknown)=>({source:"fixture",value});
 expect(executiveSnapshot({
  campaigns:widget([{status:"LIVE",count:2},{status:"PLANNING",count:3}]),
  approvals:widget({pending:4,overdue:0}),notifications:widget({unread:7}),
 })).toEqual({campaigns:5,pending:4,overdue:0,incidents:null,notifications:7});
});
