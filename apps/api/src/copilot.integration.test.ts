import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {describe,expect,it} from 'vitest';
import {CopilotService} from './copilot.service.js';
import {CampaignStrategyService} from './campaign-strategy.service.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {MotionStudioService} from './motion-studio.service.js';
import {ComplianceService} from './k6.service.js';
import type {GovernedModelService} from './governed-model.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {resolveEffectivePermissions} from './effective-permissions.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('PostgreSQL WF96 marketing co-pilot',()=>{
 it('guides a strategy, saves it only as a draft, reviews, audits, rate-limits and isolates tenants and users',async()=>{
  const prior=process.env.MARKETING_MODEL_PROVIDER;process.env.MARKETING_MODEL_PROVIDER='disabled';
  process.env.MARKETING_COPILOT_MESSAGES_PER_MINUTE='12';
  const db=new PrismaClient(),org='wf96-'+randomUUID(),other='wf96-other-'+randomUUID();
  const p=db as unknown as PrismaService,profiles=new GovernedProfileService(p);
  const models={complete:async()=>{throw new Error('model must not be called in guided mode');}} as unknown as GovernedModelService;
  const svc=new CopilotService(p,models,new CampaignStrategyService(p,profiles),new MotionStudioService(p),new ComplianceService(p,profiles));
  try{
   await db.organization.createMany({data:[{id:org,name:'WF96 tenant'},{id:other,name:'Other'}]});
   const f=await withMarketingTenant(db,org,async tx=>{
    const person=(name:string)=>tx.user.create({data:{organizationId:org,name,email:name.toLowerCase()+'-'+org+'@example.invalid',role:'CMO',oidcSubject:name+org}});
    const a=await person('Planner'),b=await person('Peer');
    const brand=await tx.brand.create({data:{organizationId:org,name:'Brand',slug:'brand',createdBy:a.id}});
    const objective=await tx.marketingObjective.create({data:{organizationId:org,name:'Leads',description:'Q',period:'2026-Q4',createdBy:a.id,ownerUserId:a.id,target:'+20%',status:'ACTIVE'}});
    const campaign=await tx.campaign.create({data:{organizationId:org,objectiveId:objective.id,name:'Launch',code:'CP-1',brandId:brand.id,status:'APPROVED',riskLevel:'R1'}});
    const copy=await tx.copyVariant.create({data:{organizationId:org,campaignId:campaign.id,channel:'EMAIL',createdBy:a.id,content:{headline:'The best clinic',body:'Visit us',cta:''}}});
    return{a,b,campaign,copy};
   });
   const id=(u:{id:string;email:string;role:string;oidcSubject:string|null},o=org):VerifiedIdentity=>({organizationId:o,userId:u.id,email:u.email,role:u.role,subject:u.oidcSubject!});
   const me=id(f.a),peer=id(f.b),foreign={...id(f.a),organizationId:other};
   // As the request guard does: resolve fine permissions for each verified identity.
   for(const x of [me,peer])await withMarketingTenant(db,org,tx=>resolveEffectivePermissions(tx,x));
   await withMarketingTenant(db,other,tx=>resolveEffectivePermissions(tx,foreign)).catch(()=>null);
   expect(svc.status(me)).toMatchObject({mode:'GUIDED',label:'Guided mode (no AI provider)',externalEffectsAuthorized:false,canApprove:false});
   await expect(svc.start(me,{organizationId:other})).rejects.toThrow(/sign-in/);
   const started=await svc.start(me,{title:'Plan',skill:'STRATEGY',campaignId:f.campaign.id});
   const cid=started.conversation.id;
   let last=await svc.post(me,cid,{text:'Let us build the strategy'});
   expect(last.messages[1]!.content).toMatch(/^\[Guided mode \(no AI provider\)\] What are the campaign objectives/);
   for(const t of ['Grow awareness; Book consultations','Women 30-50 in Cairo','Expert care close to home','SOCIAL; SEARCH','1000','EGP','2027-01-01','2027-01-31'])
    last=await svc.post(me,cid,{text:t});
   const draftMsg=last.messages[1]!;
   expect((draftMsg.payload as {draft:{kind:string}}).draft.kind).toBe('STRATEGY');
   // Another user cannot read or use this conversation; another tenant cannot either.
   await expect(svc.get(peer,cid)).rejects.toThrow(/not found/);
   await expect(svc.saveDraft(peer,cid,{messageId:draftMsg.id})).rejects.toThrow(/not found/);
   await expect(svc.get(foreign,cid)).rejects.toThrow(/not found|permission denied/);
   // Part XV: the save is one transaction. If the co-pilot's own record fails, the owner's draft is rolled back too.
   const failing=db.$extends({query:{copilotMessage:{async create({args,query}){if((args.data as {role?:string}).role==='SYSTEM')throw new Error('injected co-pilot write failure');return query(args);}}}}) as unknown as PrismaService;
   const failingSvc=new CopilotService(failing,models,new CampaignStrategyService(failing,new GovernedProfileService(failing)),new MotionStudioService(failing),new ComplianceService(failing,new GovernedProfileService(failing)));
   const plans=()=>withMarketingTenant(db,org,tx=>tx.governedProfile.count({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',scopeKey:f.campaign.id}}));
   const before=await plans();
   await expect(failingSvc.saveDraft(me,cid,{messageId:draftMsg.id})).rejects.toThrow(/injected/);
   expect(await plans()).toBe(before);
   const saved=await svc.saveDraft(me,cid,{messageId:draftMsg.id});
   expect(saved).toMatchObject({submitted:false,saved:{objectType:'CAMPAIGN_STRATEGY'}});
   const plan=await withMarketingTenant(db,org,tx=>tx.governedProfile.findFirstOrThrow({where:{organizationId:org,id:saved.saved.id}}));
   expect(plan).toMatchObject({status:'DRAFT',approvalId:null,kind:'CAMPAIGN_STRATEGY',scopeKey:f.campaign.id});
   // Review of stored copy: rule-based comments, recorded in the conversation.
   const r=await svc.review(me,{objectType:'COPY',objectId:f.copy.id,conversationId:cid});
   expect(r.comments.map(c=>c.code)).toEqual(expect.arrayContaining(['UNAPPROVED_CLAIM','MISSING_CTA','MISSING_LINK','MISSING_CONSENT','STRATEGY_NOT_APPROVED']));
   expect(r).toMatchObject({source:'RULES',advisoryOnly:true});
   // Audit in the same transaction as every message and save.
   const audits=await withMarketingTenant(db,org,tx=>tx.auditEvent.groupBy({by:['action'],where:{organizationId:org,action:{startsWith:'COPILOT_'}},_count:true}));
   expect(Object.fromEntries(audits.map(a=>[a.action,a._count]))).toEqual({COPILOT_CONVERSATION_STARTED:1,COPILOT_MESSAGE_POSTED:9,COPILOT_DRAFT_SAVED:1,COPILOT_REVIEW_RUN:1});
   // Per-user rate limit (12/minute): 9 used, so the 13th message is refused.
   for(let i=0;i<3;i++)await svc.post(me,cid,{text:'budget: '+(2000+i)});
   await expect(svc.post(me,cid,{text:'budget: 9'})).rejects.toThrow(/Too many/);
   // RLS: another tenant context sees nothing; messages are append-only.
   const bypass=(await db.$queryRaw<{bypass:boolean}[]>`SELECT (rolsuper OR rolbypassrls) AS bypass FROM pg_roles WHERE rolname=current_user`)[0]?.bypass??false;
   // A superuser bypasses RLS even with FORCE, so the cross-tenant check only proves isolation under the non-owner runtime role (as in CI).
   if(!bypass)expect(await withMarketingTenant(db,other,tx=>tx.copilotMessage.count())).toBe(0);
   expect(await withMarketingTenant(db,other,tx=>tx.copilotMessage.count({where:{organizationId:other}}))).toBe(0);
   // No UPDATE policy (runtime role changes 0 rows) and an append-only trigger (owner role is refused).
   expect(await withMarketingTenant(db,org,tx=>tx.copilotMessage.updateMany({where:{organizationId:org},data:{content:'x'}})).then(r=>r.count,()=>0)).toBe(0);
  }finally{
   if(prior===undefined)delete process.env.MARKETING_MODEL_PROVIDER;else process.env.MARKETING_MODEL_PROVIDER=prior;
   delete process.env.MARKETING_COPILOT_MESSAGES_PER_MINUTE;
   await db.$disconnect();
  }
 },60000);
});
