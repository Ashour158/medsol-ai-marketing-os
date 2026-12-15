import {describe,expect,it} from 'vitest';
import {brandGuide} from './brand-core-guide';
const voice={personality:'warm',preferredWords:[],bannedWords:[],foundation:{positioning:'p',values:[],palette:[{name:'T',hex:'#0E7490',use:'Primary'},{name:'P',hex:'#FFFFFF',use:'Background'},{name:'I',hex:'#111111',use:'Text'}],typography:{heading:'Inter',body:'Inter'},logoBrief:'x'}};
const company={companyName:'A',industries:['RETAIL'],products:[{name:'Shoes'}],audiences:[]};
describe('WF110 brand guide',()=>{
 it('sends a new tenant to the company step first',()=>{
  const g=brandGuide({approved:null,working:null},{approved:null,working:null});
  expect(g.done).toBe(0);expect(g.next?.key).toBe('industry');expect(g.next?.tab).toBe('company');expect(g.items.some(i=>i.key==='claims')).toBe(false);
 });
 it('moves on to the brand tab once the company is described',()=>{
  const g=brandGuide({approved:{content:company},working:null},{approved:null,working:null});
  expect(g.next?.key).toBe('voice');expect(g.next?.tab).toBe('brand');
 });
 it('is finished when everything but the optional logo is done, and flags unapproved drafts',()=>{
  const g=brandGuide({approved:null,working:{content:company,status:'DRAFT'}},{approved:{content:voice},working:null});
  expect(g.next).toBeNull();expect(g.pendingReview).toBe(true);expect(g.done).toBe(g.total);
 });
 it('is unknown when neither owner can be read',()=>expect(brandGuide(null,null).known).toBe(false));
});
