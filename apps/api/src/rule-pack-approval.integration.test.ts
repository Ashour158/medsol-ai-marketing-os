// Blueprint: E53/WF106
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {describe,expect,it} from 'vitest';
import {RulePackService} from './rule-pack.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {withMarketingTenant} from './prisma.service.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import {packCanonicalPayload,type RulePack} from '@medsol/contracts';

const digest=(value:string)=>'sha256:'+createHash('sha256').update(value).digest('hex');

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('PostgreSQL E53 pack approval binding, staleness and break-glass',()=>{
 it('binds the pack version into the approval, marks stale approvals on a new version, and forces a break-glass review',async()=>{
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const priorPem=process.env.MARKETING_RULE_PACK_PUBLIC_KEY_PEM,priorKey=process.env.MARKETING_RULE_PACK_KEY_ID;
  process.env.MARKETING_RULE_PACK_PUBLIC_KEY_PEM=publicKey.export({type:'spki',format:'pem'}).toString();
  process.env.MARKETING_RULE_PACK_KEY_ID='integration-key';
  const db=new PrismaClient(),org='e53-'+randomUUID();
  const svc=new RulePackService(integrationRuntime);
  const pack=(version:string,extra:boolean):RulePack=>{
   const unsigned={formatVersion:1 as const,id:'eg.integration.pack',version,jurisdiction:'EG' as const,
    industry:'LIFE_SCIENCES' as const,effective_from:'2026-12-10',effective_to:null,owner:'Ahmed Zayed',
    channels:['EMAIL' as const],
    rules:[{id:'T-1',severity:'BLOCKER' as const,applies_to:{assetTypes:['COPY' as const],channels:['EMAIL' as const],claimTopics:[]},
     check:{kind:'REQUIRE_SECTION' as const,params:{section:'disclaimer'}},required_evidence:['disclaimer text'],
     required_reviewer_role:'regulatory_reviewer',remediation:'Add the disclaimer.'},
     ...(extra?[{id:'T-2',severity:'BLOCKER' as const,applies_to:{assetTypes:['COPY' as const],channels:['EMAIL' as const],claimTopics:[]},
      check:{kind:'REQUIRE_SECTION' as const,params:{section:'references'}},required_evidence:['references list'],
      required_reviewer_role:'regulatory_reviewer',remediation:'Add references.'}]:[])],
    vocabulary:[],kpi_defaults:[],disclaimers:[],
    sources:[{title:'Guidelines regulating advertising and promotion of non-prescription medicines in Egypt',
     publisher:'Egyptian Drug Authority',url:'https://edaegypt.gov.eg/media/ybhevubo/guidelines-regulating-advertising-and-promotion-of-non-prescription-medicines-in-egypt.pdf',
     retrievedOn:'2026-12-10'}]};
   const payload=packCanonicalPayload(unsigned as unknown as RulePack);
   const value=sign(null,Buffer.from(payload),privateKey).toString('base64');
   return{...unsigned,signature:{alg:'ed25519',keyId:'integration-key',value}};
  };
  try{
   await db.organization.create({data:{id:org,name:'E53 tenant'}});
   const seeded=await withMarketingTenant(db,org,async tx=>{
    const author=await tx.user.create({data:{organizationId:org,name:'Author',email:'author-'+org+'@example.invalid',role:'CMO',oidcSubject:'author'+org}});
    const reviewer=await tx.user.create({data:{organizationId:org,name:'Reviewer',email:'reviewer-'+org+'@example.invalid',role:'CMO',oidcSubject:'reviewer'+org}});
    const brand=await tx.brand.create({data:{organizationId:org,name:'Brand',slug:'brand-'+randomUUID(),createdBy:author.id}});
    const objective=await tx.marketingObjective.create({data:{organizationId:org,name:'Leads',description:'Q',period:'2026-Q4',createdBy:author.id,ownerUserId:author.id,target:'+20%',status:'ACTIVE'}});
    const campaign=await tx.campaign.create({data:{organizationId:org,objectiveId:objective.id,name:'Launch',code:'CP-'+randomUUID().slice(0,8),brandId:brand.id,status:'APPROVED',riskLevel:'R1'}});
    return{author,reviewer,campaign};
   });
   const identity=(u:{id:string;email:string;role:string;oidcSubject:string|null}):VerifiedIdentity=>({organizationId:org,userId:u.id,email:u.email,role:u.role,subject:u.oidcSubject!});
   const me=identity(seeded.author),peer=identity(seeded.reviewer);
   for(const who of [me,peer])await withMarketingTenant(db,org,tx=>resolveEffectivePermissions(tx,who));

   const v1=await svc.activate(me,pack('1.0.0',false));
   expect(v1).toMatchObject({packId:'eg.integration.pack',version:'1.0.0',supersededVersion:null});
   const assetDigest=digest('copy body v1');
   const requested=await svc.requestApproval(me,{packId:'eg.integration.pack',objectType:'CAMPAIGN_COPY',
    objectId:seeded.campaign.id,scopeDigest:assetDigest,assetType:'COPY',channel:'EMAIL',claimTopics:['promotion'],
    reaffirmEveryDays:180});
   expect(requested.policyVersion).toBe('1.0.0');
   expect(requested.requiredRoles).toContain('regulatory_reviewer');
   // The pack version is inside the digested scope, so a reader of the approval sees which version it covered.
   const bound=await withMarketingTenant(db,org,tx=>tx.approval.findFirst({where:{organizationId:org,id:requested.approvalId},
    select:{scope:true,scopeDigest:true}}));
   expect(bound?.scopeDigest).toBe(assetDigest);
   expect(bound?.scope).toMatchObject({packId:'eg.integration.pack',policyVersion:'1.0.0'});
   const rerequest=await svc.requestApproval(peer,{packId:'eg.integration.pack',objectType:'CAMPAIGN_COPY',
    objectId:seeded.campaign.id,scopeDigest:assetDigest,assetType:'COPY',channel:'EMAIL',claimTopics:['promotion']});
   expect(rerequest.policyVersion).toBe('1.0.0');
   // Recording the author as the reviewer states the single-approver fact instead of implying a second person.
   const single=await svc.recordReviewer(me,{cycleId:requested.cycleId,reviewerId:me.userId});
   expect(single.singleApprover).toBe(true);
   expect(single.note).toMatch(/single approver/);

   // A newer version that adds a rule makes the earlier approval stale, in append-only evidence naming the rule.
   const v2=await svc.activate(me,pack('1.1.0',true));
   expect(v2.supersededVersion).toBe('1.0.0');
   const stale=await svc.staleFor(peer,{approvalId:requested.approvalId});
   expect(stale.length).toBe(1);
   expect(stale[0]).toMatchObject({packId:'eg.integration.pack',fromVersion:'1.0.0',toVersion:'1.1.0'});
   expect(JSON.stringify(stale[0]!.failedRuleIds)).toContain('T-2');
   // The old approval is untouched: staleness is evidence beside it, never an edit to it.
   const stillThere=await withMarketingTenant(db,org,tx=>tx.approval.findFirst({where:{organizationId:org,id:requested.approvalId},select:{id:true}}));
   expect(stillThere?.id).toBe(requested.approvalId);

   // Break-glass: no stated reason is refused with the cause named, a stated reason opens a forced review window.
   await expect(svc.invokeBreakGlass(me,{approvalId:requested.approvalId,packId:'eg.integration.pack',packVersion:'1.1.0',reason:'too short'}))
    .rejects.toThrow(/at least 20 characters/);
   const glass=await svc.invokeBreakGlass(me,{approvalId:requested.approvalId,packId:'eg.integration.pack',packVersion:'1.1.0',
    reason:'A live tender deadline cannot wait for the new references rule to be reviewed.'});
   expect(glass.reviewWindowHours).toBe(72);
   expect(glass.missing).toMatch(/retrospective review/);
   await expect(svc.invokeBreakGlass(me,{approvalId:requested.approvalId,packId:'eg.integration.pack',packVersion:'1.1.0',
    reason:'A second attempt while the first review is still open.'})).rejects.toThrow(/already has an open break-glass review/);
   const pending=await svc.pendingBreakGlass(peer);
   expect(pending.length).toBe(1);
   expect(pending[0]!.overdue).toBe(false);
   const reviewed=await svc.reviewBreakGlass(me,{breakGlassId:glass.breakGlassId,outcome:'Campaign ran; references were added before publication.'});
   expect(reviewed.selfReviewed).toBe(true);
   expect(await svc.pendingBreakGlass(peer)).toEqual([]);
   // Tenancy: another organization sees nothing of this one.
   const other='e53-other-'+randomUUID();
   await db.organization.create({data:{id:other,name:'Other'}});
   const foreign={...me,organizationId:other};
   await withMarketingTenant(db,other,tx=>resolveEffectivePermissions(tx,foreign));
   expect(await svc.pendingBreakGlass(foreign)).toEqual([]);
   expect(await svc.list(foreign)).toEqual([]);
  }finally{
   if(priorPem===undefined)delete process.env.MARKETING_RULE_PACK_PUBLIC_KEY_PEM;else process.env.MARKETING_RULE_PACK_PUBLIC_KEY_PEM=priorPem;
   if(priorKey===undefined)delete process.env.MARKETING_RULE_PACK_KEY_ID;else process.env.MARKETING_RULE_PACK_KEY_ID=priorKey;
   await db.organization.deleteMany({where:{id:org}}).catch(()=>null);
   await db.$disconnect();
  }
 });
});
