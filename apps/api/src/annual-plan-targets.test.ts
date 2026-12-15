import {beforeEach,describe,expect,it,vi} from 'vitest';
let perms:{roleKey:string|null;permissions:string[]}={roleKey:'social-manager',permissions:['tasks:view']};
vi.mock('./effective-permissions.js',async(orig)=>({...await orig<typeof import('./effective-permissions.js')>(),
 resolveEffectivePermissions:vi.fn(async()=>({userId:'u',organizationId:'org-1',role:'MARKETING_SPECIALIST',brandScope:'ALL',...perms}))}));
import {annualPlanMyTargets} from './annual-planning.js';
import type {VerifiedIdentity} from './oidc-identity.js';
const who={organizationId:'org-1',userId:'u',email:'x@y.z',role:'MARKETING_SPECIALIST',subject:'s'} as VerifiedIdentity;
const now=new Date('2027-03-17T12:00:00Z');
const T=(o:Record<string,unknown>)=>({roleKey:'social-manager',channel:'FACEBOOK',deliverable:'POST',cadence:'DAY',count:10,budgetMinor:0,...o});
function fakeTx(status:string|null,targets:Record<string,unknown>[],drafts={drafted:6,approved:2}){
 const counts=vi.fn(async({where}:{where:Record<string,any>})=>where.status==='APPROVED'?drafts.approved:drafts.drafted);
 return{tx:{annualPlan:{findFirst:vi.fn(async()=>status?{id:'p',year:2027,status,budgetMinor:0,currency:'EGP',goals:[],strategies:[],version:1,targets}:null)},contentDraft:{count:counts}} as never,counts};
}
beforeEach(()=>{perms={roleKey:'social-manager',permissions:['tasks:view']};});
describe('WF114 role targets',()=>{
 it('shows a role holder only their own role, with pace from approved plan and real draft counts',async()=>{
  const {tx,counts}=fakeTx('APPROVED',[T({}),T({roleKey:'media-buyer',channel:'PAID_ADS'})]);
  const r=await annualPlanMyTargets(tx,who,2027,now);
  expect(r.targets).toHaveLength(1);
  expect(r.targets[0]).toMatchObject({measured:true,required:10,drafted:6,approved:2,remaining:8,paceNeeded:5,onTrack:true});
  expect(r).toMatchObject({seesAll:false,modelCall:false,externalEffectsAuthorized:false});
  const where=counts.mock.calls[0]![0].where as Record<string,any>;
  expect(where).toMatchObject({organizationId:'org-1'});
  expect(where.createdAt.gte.toISOString()).toBe('2027-03-17T00:00:00.000Z');
 });
 it('shows nothing until the plan is approved',async()=>{
  for(const status of ['DRAFT','IN_REVIEW']){
   const {tx}=fakeTx(status,[T({})]);
   expect((await annualPlanMyTargets(tx,who,2027,now)).targets).toEqual([]);
  }
  expect((await annualPlanMyTargets(fakeTx(null,[]).tx,who,2027,now)).planStatus).toBeNull();
 });
 it('lets someone who sees the budget see every role, and a role with no plan share sees none',async()=>{
  perms={roleKey:'marketing-manager',permissions:['tasks:view','budget:view']};
  const all=[T({}),T({roleKey:'media-buyer',channel:'PAID_ADS'})];
  expect((await annualPlanMyTargets(fakeTx('APPROVED',all).tx,who,2027,now)).targets).toHaveLength(2);
  perms={roleKey:'viewer',permissions:['tasks:view']};
  expect((await annualPlanMyTargets(fakeTx('APPROVED',all).tx,who,2027,now)).targets).toEqual([]);
 });
 it('does not invent progress for channels with no draft output, and counts nothing for them',async()=>{
  perms={roleKey:'media-buyer',permissions:['tasks:view']};
  const {tx,counts}=fakeTx('APPROVED',[T({roleKey:'media-buyer',channel:'PAID_ADS',cadence:'MONTH',count:4})]);
  const r=await annualPlanMyTargets(tx,who,2027,now);
  expect(r.targets[0]).toMatchObject({measured:false,drafted:null,approved:null,onTrack:null});
  expect(counts).not.toHaveBeenCalled();
 });
 it('refuses someone without tasks:view and rejects a bad year',async()=>{
  perms={roleKey:'viewer',permissions:[]};
  await expect(annualPlanMyTargets(fakeTx('APPROVED',[]).tx,who,2027,now)).rejects.toThrow('tasks:view');
  perms={roleKey:'viewer',permissions:['tasks:view']};
  await expect(annualPlanMyTargets(fakeTx('APPROVED',[]).tx,who,'abc',now)).rejects.toThrow('plan year');
 });
});
