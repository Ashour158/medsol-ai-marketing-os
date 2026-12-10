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
    rules:[{id:'T-1',severity:'BLOCKER' as const,applies_to:{assetTypes:['COPY' as const],channels:['EMAIL' as const],claimTopics:['promotion']},
     check:{kind:'REQUIRE_SECTION' as const,params:{section:'disclaimer'}},required_evidence:['disclaimer text'],
     required_reviewer_role:'regulatory_reviewer',remediation:'Add the disclaimer.'},
     ...(extra?[{id:'T-2',severity:'BLOCKER' as const,applies_to:{assetTypes:['COPY' as const],channels:['EMAIL' as const],claimTopics:['promotion']},
      check:{kind:'REQUIRE_SECTION' as const,params:{section:'references'}},required_evidence:['references list'],
      required_reviewer_role:'regulatory_reviewer',remediation:'Add references.'}]:[])],
    vocabulary:[],kpi_defaults:[],disclaimers:[],
    sources:[{title:'Integration fixture source',publisher:'Fixture publisher',url:'https://example.invalid/pack',retrievedOn:'2026-12-10'}]};
   const payload=packCanonicalPayload(unsigned as unknown as RulePack);
   const value=sign(null,Buffer.from(payload),privateKey).toString('base64url');
   return{...unsigned,signature:{alg:'ed25519',keyId:'integration-key',value}};
  };
  try{
   await db.organization.create({data:{id:org,name:'E53 tenant'}});
   const seeded=await withMarketingTenant(db,org,async tx=>{
    const author=await tx.user.create({data:{organizationId:org,name:'Author',email:'author-'+org+'@example.invalid',role:'ADMIN',oidcSubject:'author'+org}});
    const reviewer=await tx.user.create({data:{organizationId:org,name:'Reviewer',email:'reviewer-'+org+'@example.invalid',role:'ADMIN',oidcSubject:'reviewer'+org}});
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
   const requested=await svc.requestApproval(me,{packId:'eg.integration.pack',objectType:'CampaignCopy',
    objectId:seeded.campaign.id,scopeDigest:assetDigest,assetType:'COPY',channel:'EMAIL',claimTopics:['promotion'],
    reaffirmEveryDays:180});
   expect(requested.policyVersion).toBe('1.0.0');
   expect(requested.requiredRoles).toContain('regulatory_reviewer');
   // Probe 4: the approval's scopeDigest is computed server-side over the asset AND the pack binding, so it is not the
   // caller's asset digest, and the asset digest is kept in scope for reading.
   const bound=await withMarketingTenant(db,org,tx=>tx.approval.findFirst({where:{organizationId:org,id:requested.approvalId},
    select:{scope:true,scopeDigest:true}}));
   expect(bound?.scopeDigest).toBe(requested.scopeDigest);
   expect(bound?.scopeDigest).not.toBe(assetDigest);
   expect(bound?.scope).toMatchObject({packId:'eg.integration.pack',policyVersion:'1.0.0',assetDigest});
   // The same asset under another pack version binds to a different digest, so a decision cannot cross versions.
   await svc.activate(me,pack('1.0.5',false));
   const sameAssetNewVersion=await svc.requestApproval(me,{packId:'eg.integration.pack',objectType:'CampaignCopy',
    objectId:'other-object',assetDigest,assetType:'COPY',channel:'EMAIL',claimTopics:['promotion']});
   expect(sameAssetNewVersion.policyVersion).toBe('1.0.5');
   expect(sameAssetNewVersion.scopeDigest).not.toBe(requested.scopeDigest);
   // The same asset, pack version and context bind to the same digest every time.
   const again=await svc.requestApproval(me,{packId:'eg.integration.pack',version:'1.0.0',objectType:'CampaignCopy',
    objectId:'another-object',assetDigest,assetType:'COPY',channel:'EMAIL',claimTopics:['promotion']});
   expect(again.scopeDigest).toBe(requested.scopeDigest);
   await expect(svc.requestApproval(me,{packId:'eg.integration.pack',objectType:'CampaignCopy',objectId:'x',
    assetDigest:'not-a-digest',assetType:'COPY',channel:'EMAIL'})).rejects.toThrow(/sha256/);

   // Probe 5a: author is not approver. The reviewer is the verified caller, and never the author.
   await expect(svc.recordReviewer(me,{cycleId:requested.cycleId})).rejects.toThrow(/cannot review a pack approval you authored/);
   const second=await svc.recordReviewer(peer,{cycleId:requested.cycleId,reviewerId:me.userId});
   expect(second).toMatchObject({reviewerId:peer.userId,singleApprover:false});
   await expect(svc.recordReviewer(peer,{cycleId:requested.cycleId})).rejects.toThrow(/already has a recorded reviewer/);
   // The database refuses it too, whatever the service does.
   await expect(withMarketingTenant(db,org,tx=>tx.rulePackApprovalCycle.update({where:{organizationId_id:{organizationId:org,id:requested.cycleId}},
    data:{reviewerId:me.userId}}))).rejects.toThrow();

   // Probe 5b: expiry binds first approvals and every re-affirmation. The author cannot re-affirm either.
   await expect(svc.reaffirm(me,{cycleId:requested.cycleId})).rejects.toThrow(/cannot re-affirm a pack approval you authored/);
   const first=await svc.reaffirm(peer,{cycleId:requested.cycleId});
   expect(first.state).toBe('REAFFIRMED');
   await db.rulePackApprovalCycle.update({where:{organizationId_id:{organizationId:org,id:requested.cycleId}},
    data:{expiresAt:new Date(Date.now()-86400000)}});
   expect((await svc.expired(peer)).map(r=>r.id)).toContain(requested.cycleId);
   await expect(svc.reaffirm(peer,{cycleId:requested.cycleId})).rejects.toThrow(/expired on .* needs a fresh review/);
   await db.rulePackApprovalCycle.update({where:{organizationId_id:{organizationId:org,id:requested.cycleId}},
    data:{expiresAt:new Date(Date.now()+86400000)}});

   // A newer version that adds a rule makes the earlier approval stale, in append-only evidence naming the rule.
   const v2=await svc.activate(me,pack('1.1.0',true));
   expect(v2.supersededVersion).toBe('1.0.5');
   const stale=await svc.staleFor(peer,{approvalId:sameAssetNewVersion.approvalId});
   expect(stale.length).toBe(1);
   expect(stale[0]).toMatchObject({packId:'eg.integration.pack',fromVersion:'1.0.5',toVersion:'1.1.0'});
   expect(JSON.stringify(stale[0]!.failedRuleIds)).toContain('T-2');
   const stillThere=await withMarketingTenant(db,org,tx=>tx.approval.findFirst({where:{organizationId:org,id:requested.approvalId},select:{id:true}}));
   expect(stillThere?.id).toBe(requested.approvalId);
   // Append-only: version history and staleness evidence cannot be rewritten or deleted, even by the table owner.
   await expect(db.rulePackVersion.delete({where:{organizationId_packId_version:{organizationId:org,packId:'eg.integration.pack',version:'1.0.0'}}})).rejects.toThrow(/append-only/);
   await expect(db.rulePackVersion.update({where:{organizationId_packId_version:{organizationId:org,packId:'eg.integration.pack',version:'1.0.0'}},
    data:{payloadDigest:digest('forged')}})).rejects.toThrow(/immutable/);
   await expect(db.rulePackStaleMark.deleteMany({where:{organizationId:org}})).rejects.toThrow(/append-only/);

   // Probe 5c: break-glass needs a stated reason, forces a review window, and the invoker can never review it.
   const glassTarget={approvalId:sameAssetNewVersion.approvalId,packId:'eg.integration.pack',packVersion:'1.0.5'};
   await expect(svc.invokeBreakGlass(me,{...glassTarget,reason:'too short'})).rejects.toThrow(/at least 20 characters/);
   const glass=await svc.invokeBreakGlass(me,{...glassTarget,
    reason:'A live tender deadline cannot wait for the new references rule to be reviewed.'});
   expect(glass.reviewWindowHours).toBe(72);
   expect(glass.missing).toMatch(/retrospective review/);
   await expect(svc.invokeBreakGlass(me,{...glassTarget,
    reason:'A second attempt while the first review is still open.'})).rejects.toThrow(/already has an open break-glass review/);
   const pending=await svc.pendingBreakGlass(peer);
   expect(pending.length).toBe(1);
   expect(pending[0]!.overdue).toBe(false);
   await expect(svc.reviewBreakGlass(me,{breakGlassId:glass.breakGlassId,outcome:'Self review attempt of my own invocation.'}))
    .rejects.toThrow(/cannot review a break-glass you invoked/);
   // An overdue review blocks every new break-glass in the tenant until someone else reviews it.
   await db.$executeRaw`ALTER TABLE "RulePackBreakGlass" DISABLE TRIGGER "RulePackBreakGlass_guard"`;
   await db.rulePackBreakGlass.update({where:{organizationId_id:{organizationId:org,id:glass.breakGlassId}},data:{reviewDueAt:new Date(Date.now()-3600000)}});
   await db.$executeRaw`ALTER TABLE "RulePackBreakGlass" ENABLE TRIGGER "RulePackBreakGlass_guard"`;
   expect((await svc.pendingBreakGlass(peer))[0]!.overdue).toBe(true);
   await expect(svc.invokeBreakGlass(me,{approvalId:requested.approvalId,packId:'eg.integration.pack',packVersion:'1.0.0',
    reason:'Trying to outrun the overdue review by invoking again.'})).rejects.toThrow(/refused while review .* is overdue/);
   const reviewed=await svc.reviewBreakGlass(peer,{breakGlassId:glass.breakGlassId,outcome:'Campaign ran; references were added before publication.'});
   expect(reviewed).toMatchObject({selfReviewed:false,reviewState:'REVIEWED'});
   expect(await svc.pendingBreakGlass(peer)).toEqual([]);
   // The reviewed record is history: no change, no delete, and a self-review row cannot exist at all.
   await expect(db.rulePackBreakGlass.update({where:{organizationId_id:{organizationId:org,id:glass.breakGlassId}},data:{outcome:'rewritten later on'}})).rejects.toThrow(/cannot be changed/);
   await expect(db.rulePackBreakGlass.delete({where:{organizationId_id:{organizationId:org,id:glass.breakGlassId}}})).rejects.toThrow(/append-only/);
   // Every mutation above is audited in its own transaction.
   const audits=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({where:{organizationId:org,action:{startsWith:'RULE_PACK_'}},select:{action:true}}));
   const kinds=new Set(audits.map(a=>a.action));
   for(const k of ['RULE_PACK_ACTIVATED','RULE_PACK_APPROVAL_REQUESTED','RULE_PACK_REVIEWER_RECORDED','RULE_PACK_APPROVAL_REAFFIRMED',
    'RULE_PACK_BREAK_GLASS_INVOKED','RULE_PACK_BREAK_GLASS_REVIEWED'])expect(kinds.has(k)).toBe(true);
   // Tenancy: another organization sees nothing of this one.
   const other='e53-other-'+randomUUID();
   await db.organization.create({data:{id:other,name:'Other'}});
   const outsider=await withMarketingTenant(db,other,tx=>tx.user.create({data:{organizationId:other,name:'Outsider',
    email:'outsider-'+other+'@example.invalid',role:'ADMIN',oidcSubject:'outsider'+other}}));
   const foreign=identity({...outsider,oidcSubject:outsider.oidcSubject}) as VerifiedIdentity;
   foreign.organizationId=other;
   await withMarketingTenant(db,other,tx=>resolveEffectivePermissions(tx,foreign));
   // Under the restricted runtime role, RLS hides this tenant's break-glass, versions and cycles from the other tenant.
   expect(await svc.expired(foreign)).toEqual([]);
   await expect(svc.reviewBreakGlass(foreign,{breakGlassId:glass.breakGlassId,outcome:'Cross-tenant review attempt.'})).rejects.toThrow(/Unknown break-glass/);
   await expect(svc.reaffirm(foreign,{cycleId:requested.cycleId})).rejects.toThrow(/Unknown pack approval cycle/);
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
