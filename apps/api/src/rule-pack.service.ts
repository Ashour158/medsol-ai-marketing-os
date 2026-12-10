// Blueprint: E53/WF106
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {createHash,createPublicKey,randomUUID,verify as verifySignature} from 'node:crypto';
import type {Prisma} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assertMarketingPermission} from './marketing-permissions.js';
import {createGovernedApproval} from './approval.service.js';
import {comparePackVersions,packCanonicalPayload,packFloorViolations,packReviewerRoles,rulesForAsset,
 validateRulePack,type PackAssetType,type PackChannel,type RulePack} from '@medsol/contracts';

/**
 * Part XVII XVII.7 (E53/WF106) — the pack substrate's only writer.
 *
 * A pack is signed data. Activation validates it, checks the four platform floors, verifies the signature against the
 * configured public key, appends a version row and supersedes the previous one. Key material is configuration only: this
 * service reads the public key from the environment and never stores, logs or returns it, and the database holds only the
 * key id and the signature the pack carries.
 *
 * The binding is the point: the pack's reviewer roles and its version go into the governed approval's scope and digest
 * through the existing `createGovernedApproval`, so a version change changes the digest and an approval decided under one
 * version can never be read as covering another.
 */

const sha256=(value:string)=>'sha256:'+createHash('sha256').update(value).digest('hex');

/** Canonical JSON (sorted keys, sorted sets) hashed: the digest an approval carries covers the pack AND the asset. */
function bindingDigest(b:PackBinding,asset:{type:string;channel:string;claimTopics:readonly string[]}):string{
 return sha256(JSON.stringify({assetDigest:b.assetDigest,assetType:asset.type,channel:asset.channel,
  claimTopics:[...asset.claimTopics].sort(),packId:b.packId,policyVersion:b.policyVersion,
  requiredRoles:[...b.requiredRoles].sort(),ruleIds:[...b.ruleIds].sort()}));
}

export interface PackBinding{packId:string;policyVersion:string;requiredRoles:string[];ruleIds:string[];assetDigest:string}

export interface ActivationResult{
 packId:string;version:string;supersededVersion:string|null;staleApprovals:number;staleApprovalIds:string[];
}

@Injectable()
export class RulePackService{
 constructor(private readonly db:PrismaService){}

 /** The configured release public key. Configuration, never a secret in the repo or the database. */
 private trustedKey(keyId:string){
  const pem=process.env.MARKETING_RULE_PACK_PUBLIC_KEY_PEM,configuredId=process.env.MARKETING_RULE_PACK_KEY_ID;
  if(!pem||!configuredId)throw new ConflictException('No pack signing key is configured; a pack cannot be activated without one');
  if(configuredId!==keyId)throw new ForbiddenException('Pack signed by an untrusted key id '+keyId);
  try{return createPublicKey(pem);}catch{throw new ConflictException('The configured pack public key is not a usable key');}
 }

 /** Signature check over the canonical payload. The key id must match the configured one, or the pack is not trusted. */
 verifyPackSignature(pack:RulePack):void{
  const key=this.trustedKey(pack.signature.keyId);
  const payload=Buffer.from(packCanonicalPayload(pack));
  const signature=Buffer.from(pack.signature.value,'base64url');
  if(signature.length!==64)throw new BadRequestException('Pack signature is not an ed25519 signature');
  if(!verifySignature(null,payload,key,signature))throw new ForbiddenException('Pack signature does not match its contents');
 }

 /** The binding an approval carries: pack id, version, the roles it adds, and the rules that applied to this asset. */
 bindingFor(pack:RulePack,asset:{type:PackAssetType;channel:PackChannel;claimTopics:readonly string[];digest:string}):PackBinding{
  const rules=rulesForAsset(pack,asset);
  return{packId:pack.id,policyVersion:pack.version,requiredRoles:packReviewerRoles(pack),
   ruleIds:rules.map(r=>r.id).sort(),assetDigest:asset.digest};
 }

 /**
  * Activates a pack version. Append-only: the new row is written, the previous version of the same pack is superseded,
  * and every approval decided under an older version that the new version now fails is marked stale in its own
  * append-only evidence row. Nothing is edited or deleted.
  */
 async activate(identity:VerifiedIdentity,raw:unknown):Promise<ActivationResult>{
  assertMarketingPermission(identity,'MANAGE_TENANT');
  const parsed=validateRulePack(raw);
  if(!parsed.ok)throw new BadRequestException('Pack is not valid: '+parsed.errors.join('; '));
  const pack=parsed.value;
  const floors=packFloorViolations(pack);
  if(floors.length)throw new BadRequestException('Pack tries to relax a platform floor: '+floors.join('; '));
  this.verifyPackSignature(pack);
  const digest=sha256(packCanonicalPayload(pack));
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const existing=await tx.rulePackVersion.findFirst({where:{organizationId,packId:pack.id,version:pack.version},select:{id:true}});
   if(existing)throw new ConflictException('Pack '+pack.id+' version '+pack.version+' is already activated');
   const current=await tx.rulePackVersion.findFirst({where:{organizationId,packId:pack.id,state:'ACTIVE'},
    orderBy:{activatedAt:'desc'},select:{id:true,version:true}});
   if(current&&comparePackVersions(pack.version,current.version)<=0)
    throw new ConflictException('Version '+pack.version+' is not newer than the active '+current.version);
   await tx.rulePackVersion.create({data:{organizationId,packId:pack.id,version:pack.version,
    jurisdiction:pack.jurisdiction,industry:pack.industry,effectiveFrom:new Date(pack.effective_from),
    effectiveTo:pack.effective_to?new Date(pack.effective_to):null,payload:pack as unknown as Prisma.InputJsonValue,
    payloadDigest:digest,signatureKeyId:pack.signature.keyId,signatureValue:pack.signature.value,owner:pack.owner,
    state:'ACTIVE',activatedBy:identity.userId}});
   if(current){
    await tx.rulePackVersion.update({where:{organizationId_id:{organizationId,id:current.id}},
     data:{state:'SUPERSEDED',supersededByVersion:pack.version,supersededAt:new Date()}});
   }
   // Re-evaluate the approvals that were decided under an older version of this pack.
   const cycles=current?await tx.rulePackApprovalCycle.findMany({where:{organizationId,packId:pack.id,
    packVersion:current.version,state:{in:['ACTIVE','REAFFIRMED']}},select:{approvalId:true}}):[];
   const newRuleIds=new Set(pack.rules.map(r=>r.id));
   const staleApprovalIds:string[]=[];
   for(const cycle of cycles){
    const approval=await tx.approval.findFirst({where:{organizationId,id:cycle.approvalId},select:{id:true,scope:true}});
    if(!approval)continue;
    const scope=(approval.scope??{}) as {packRuleIds?:string[]};
    const recorded=new Set(scope.packRuleIds??[]);
    const failed=pack.rules.filter(r=>newRuleIds.has(r.id)&&!recorded.has(r.id)).map(r=>r.id);
    const already=await tx.rulePackStaleMark.findFirst({where:{organizationId,approvalId:approval.id,
     packId:pack.id,toVersion:pack.version},select:{id:true}});
    if(already)continue;
    await tx.rulePackStaleMark.create({data:{organizationId,approvalId:approval.id,packId:pack.id,
     fromVersion:current!.version,toVersion:pack.version,failedRuleIds:failed as Prisma.InputJsonValue,
     markedBy:identity.userId}});
    staleApprovalIds.push(approval.id);
   }
   await this.audit(tx,identity,'RULE_PACK_ACTIVATED','RulePackVersion',pack.id+'@'+pack.version,
    current?{activeVersion:current.version}:null,{version:pack.version,payloadDigest:digest,staleApprovals:staleApprovalIds.length});
   return{packId:pack.id,version:pack.version,supersededVersion:current?.version??null,
    staleApprovals:staleApprovalIds.length,staleApprovalIds};
  });
 }

 private async audit(tx:Prisma.TransactionClient,identity:VerifiedIdentity,action:string,objectType:string,objectId:string,
  before:Record<string,unknown>|null,after:Record<string,unknown>){
  await tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action,
   objectType,objectId,correlationId:randomUUID(),before:(before??{}) as Prisma.InputJsonValue,after:after as Prisma.InputJsonValue}});
 }

 /**
  * Requests an approval bound to a pack version. The approval's `scopeDigest` is computed here, over the asset digest AND
  * the pack id, version, reviewer roles, applicable rule ids and the asset's type, channel and claim topics, so a decision
  * made under one pack version can never be replayed against another: `decideGovernedApproval` compares only that digest.
  * The caller supplies the asset's own digest (`assetDigest`, or `scopeDigest` for older callers); it is never the stored one.
  */
 async requestApproval(identity:VerifiedIdentity,cmd:Record<string,unknown>){
  assertMarketingPermission(identity,'MANAGE_CAMPAIGN');
  const days=cmd.reaffirmEveryDays===undefined?180:Number(cmd.reaffirmEveryDays);
  if(!Number.isInteger(days)||days<1||days>730)throw new BadRequestException('reaffirmEveryDays must be 1 to 730');
  const assetDigest=String(cmd.assetDigest??cmd.scopeDigest??'');
  if(!/^sha256:[a-f0-9]{64}$/.test(assetDigest))throw new BadRequestException('assetDigest must be sha256:<64 hex>');
  const claimTopics=Array.isArray(cmd.claimTopics)?cmd.claimTopics.map(String):[];
  const packId=String(cmd.packId??''),objectType=String(cmd.objectType??''),objectId=String(cmd.objectId??'');
  if(!packId||!objectId)throw new BadRequestException('packId and objectId are required');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const version=cmd.version===undefined?undefined:String(cmd.version);
   const row=await tx.rulePackVersion.findFirst({where:{organizationId,packId,...(version?{version}:{state:'ACTIVE'})},
    orderBy:{activatedAt:'desc'}});
   if(!row)throw new NotFoundException('No active version of pack '+packId);
   const pack=row.payload as unknown as RulePack;
   const asset={type:cmd.assetType as PackAssetType,channel:cmd.channel as PackChannel,claimTopics,digest:assetDigest};
   const binding=this.bindingFor(pack,asset);
   const scopeDigest=bindingDigest(binding,asset);
   const approval=await createGovernedApproval(tx,{organizationId,objectType,objectId,scopeDigest,
    requestedBy:identity.userId,requiredAuthority:'MANAGE_CAMPAIGN',riskLevel:'R2',
    scope:{packId:binding.packId,policyVersion:binding.policyVersion,requiredRoles:binding.requiredRoles,
     packRuleIds:binding.ruleIds,assetDigest,assetType:asset.type,channel:asset.channel,
     claimTopics,reaffirmEveryDays:days}});
   const expiresAt=new Date(Date.now()+days*86400000);
   const cycle=await tx.rulePackApprovalCycle.create({data:{organizationId,approvalId:approval.id,
    packId:binding.packId,packVersion:binding.policyVersion,reviewerId:null,authorId:identity.userId,
    singleApprover:false,reaffirmEveryDays:days,expiresAt}});
   await this.audit(tx,identity,'RULE_PACK_APPROVAL_REQUESTED','RulePackApprovalCycle',cycle.id,null,
    {approvalId:approval.id,packId:binding.packId,policyVersion:binding.policyVersion,scopeDigest,expiresAt:expiresAt.toISOString()});
   return{approvalId:approval.id,cycleId:cycle.id,packId:binding.packId,policyVersion:binding.policyVersion,
    requiredRoles:binding.requiredRoles,ruleIds:binding.ruleIds,scopeDigest,expiresAt};
  });
 }

 /**
  * Records the reviewer against the cycle. The reviewer is always the verified caller, never a name in the body, and
  * never the author: maker is not checker, and nothing here lets a configuration or a request remove that.
  */
 async recordReviewer(identity:VerifiedIdentity,cmd:Record<string,unknown>){
  assertMarketingPermission(identity,'DECIDE_APPROVAL');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const cycle=await tx.rulePackApprovalCycle.findFirst({where:{organizationId,id:String(cmd.cycleId??'')}});
   if(!cycle)throw new NotFoundException('Unknown pack approval cycle');
   if(cycle.authorId===identity.userId)throw new ForbiddenException('Independent reviewer required: you cannot review '+
    'a pack approval you authored');
   if(cycle.reviewerId)throw new ConflictException('This pack approval cycle already has a recorded reviewer');
   const updated=await tx.rulePackApprovalCycle.update({where:{organizationId_id:{organizationId,id:cycle.id}},
    data:{reviewerId:identity.userId,singleApprover:false}});
   await this.audit(tx,identity,'RULE_PACK_REVIEWER_RECORDED','RulePackApprovalCycle',cycle.id,{reviewerId:null},
    {reviewerId:identity.userId,authorId:cycle.authorId});
   return{cycleId:updated.id,reviewerId:identity.userId,singleApprover:false,note:'The reviewer is a second identity.'};
  });
 }

 /**
  * Re-affirms a cycle that is still inside its period. An expired cycle, whether it was never re-affirmed or already had
  * been, needs a fresh review and cannot be re-affirmed. The author cannot re-affirm their own approval.
  */
 async reaffirm(identity:VerifiedIdentity,cmd:Record<string,unknown>){
  assertMarketingPermission(identity,'DECIDE_APPROVAL');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const cycle=await tx.rulePackApprovalCycle.findFirst({where:{organizationId,id:String(cmd.cycleId??'')}});
   if(!cycle)throw new NotFoundException('Unknown pack approval cycle');
   if(cycle.authorId===identity.userId)throw new ForbiddenException('Independent reviewer required: you cannot '+
    're-affirm a pack approval you authored');
   if(cycle.state!=='ACTIVE'&&cycle.state!=='REAFFIRMED')throw new ConflictException('This pack approval is '+
    cycle.state+' and cannot be re-affirmed');
   if(cycle.expiresAt.getTime()<Date.now())
    throw new ConflictException('This pack approval expired on '+cycle.expiresAt.toISOString()+
     ' and needs a fresh review of pack '+cycle.packId+' version '+cycle.packVersion);
   const updated=await tx.rulePackApprovalCycle.update({where:{organizationId_id:{organizationId,id:cycle.id}},
    data:{state:'REAFFIRMED',reaffirmedAt:new Date(),expiresAt:new Date(Date.now()+cycle.reaffirmEveryDays*86400000)}});
   await this.audit(tx,identity,'RULE_PACK_APPROVAL_REAFFIRMED','RulePackApprovalCycle',cycle.id,
    {state:cycle.state,expiresAt:cycle.expiresAt.toISOString()},{state:'REAFFIRMED',expiresAt:updated.expiresAt.toISOString()});
   return{cycleId:updated.id,state:updated.state,expiresAt:updated.expiresAt,reaffirmEveryDays:updated.reaffirmEveryDays};
  });
 }

 /** Every cycle whose period has run out (first approval or any later re-affirmation), with what is missing. */
 async expired(identity:VerifiedIdentity){
  assertMarketingPermission(identity,'READ_PORTFOLIO');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const rows=await tx.rulePackApprovalCycle.findMany({where:{organizationId,state:{in:['ACTIVE','REAFFIRMED']},expiresAt:{lt:new Date()}},
    select:{id:true,approvalId:true,packId:true,packVersion:true,expiresAt:true,reaffirmEveryDays:true},orderBy:{expiresAt:'asc'}});
   return rows.map(row=>({...row,missing:'a fresh review of pack '+row.packId+' version '+row.packVersion,
    clearedBy:'a reviewer with approval authority (DECIDE_APPROVAL)'}));
  });
 }

 /**
  * Break-glass. One campaign may proceed past a pack blocker, and the retrospective review is forced inside a fixed
  * window: 72 hours, a constant here rather than a setting, so no configuration can widen it silently. The reason is
  * required and stored. While any review in the organization is overdue, a new break-glass is refused, so a missed
  * review cannot be outrun by invoking again.
  */
 static readonly BREAK_GLASS_REVIEW_HOURS=72;

 async invokeBreakGlass(identity:VerifiedIdentity,cmd:Record<string,unknown>){
  assertMarketingPermission(identity,'MANAGE_TENANT');
  const reason=String(cmd.reason??'').trim();
  if(reason.length<20)throw new BadRequestException('A break-glass invocation needs a stated reason of at least 20 '+
   'characters, so the retrospective review has a cause to assess. Missing: the reason. Cleared by: the person invoking '+
   'break-glass, who must write it.');
  const organizationId=identity.organizationId;
  const approvalId=String(cmd.approvalId??''),packId=String(cmd.packId??''),packVersion=String(cmd.packVersion??'');
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const cycle=await tx.rulePackApprovalCycle.findFirst({where:{organizationId,approvalId,packId,packVersion},
    select:{id:true,approvalId:true}});
   if(!cycle)throw new NotFoundException('No pack approval cycle ties approval '+approvalId+' to pack '+packId+
    ' version '+packVersion+'. Missing: an approval bound to that pack version. '+
    'Cleared by: a request through POST /marketing/rule-packs/approvals with MANAGE_CAMPAIGN.');
   const overdue=await tx.rulePackBreakGlass.findFirst({where:{organizationId,reviewState:'PENDING',reviewDueAt:{lt:new Date()}},
    select:{id:true,approvalId:true,reviewDueAt:true}});
   if(overdue)throw new ConflictException('Break-glass is refused while review '+overdue.id+' of approval '+overdue.approvalId+
    ' is overdue since '+overdue.reviewDueAt.toISOString()+'. Missing: that review. Cleared by: a reviewer with approval '+
    'authority (DECIDE_APPROVAL) other than the person who invoked it.');
   const open=await tx.rulePackBreakGlass.findFirst({where:{organizationId,approvalId:cycle.approvalId,reviewState:'PENDING'},
    select:{id:true,reviewDueAt:true}});
   if(open)throw new ConflictException('Approval '+cycle.approvalId+' already has an open break-glass review due '+
    open.reviewDueAt.toISOString()+'. Missing: that review. Cleared by: a reviewer with approval authority '+
    '(DECIDE_APPROVAL) recording its outcome.');
   const reviewDueAt=new Date(Date.now()+RulePackService.BREAK_GLASS_REVIEW_HOURS*3600000);
   const row=await tx.rulePackBreakGlass.create({data:{organizationId,approvalId:cycle.approvalId,
    packId,packVersion,reason,invokedBy:identity.userId,reviewDueAt}});
   await this.audit(tx,identity,'RULE_PACK_BREAK_GLASS_INVOKED','RulePackBreakGlass',row.id,null,
    {approvalId:row.approvalId,packId,packVersion,reviewDueAt:reviewDueAt.toISOString()});
   return{breakGlassId:row.id,approvalId:row.approvalId,packId:row.packId,packVersion:row.packVersion,
    reviewDueAt:row.reviewDueAt,reviewWindowHours:RulePackService.BREAK_GLASS_REVIEW_HOURS,
    missing:'a retrospective review by '+row.reviewDueAt.toISOString(),
    clearedBy:'a reviewer with approval authority (DECIDE_APPROVAL) other than the person who invoked it'};
  });
 }

 /** Open break-glass reviews, each with what is missing, who clears it and whether the window has already run out. */
 async pendingBreakGlass(identity:VerifiedIdentity){
  assertMarketingPermission(identity,'READ_PORTFOLIO');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const rows=await tx.rulePackBreakGlass.findMany({where:{organizationId,reviewState:'PENDING'},
    orderBy:{reviewDueAt:'asc'},select:{id:true,approvalId:true,packId:true,packVersion:true,reason:true,invokedBy:true,
     invokedAt:true,reviewDueAt:true}});
   const now=Date.now();
   return rows.map(row=>({...row,overdue:row.reviewDueAt.getTime()<now,
    missing:'a retrospective review of the break-glass taken on approval '+row.approvalId+' under pack '+row.packId+
     ' version '+row.packVersion,
    clearedBy:'a reviewer with approval authority (DECIDE_APPROVAL) other than the person who invoked it'}));
  });
 }

 /** Records the retrospective review. The person who took the break-glass can never review it. */
 async reviewBreakGlass(identity:VerifiedIdentity,cmd:Record<string,unknown>){
  assertMarketingPermission(identity,'DECIDE_APPROVAL');
  const outcome=String(cmd.outcome??'').trim();
  if(outcome.length<10)throw new BadRequestException('A retrospective review needs a recorded outcome of at least 10 '+
   'characters. Missing: the outcome. Cleared by: the reviewer recording it.');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const row=await tx.rulePackBreakGlass.findFirst({where:{organizationId,id:String(cmd.breakGlassId??'')}});
   if(!row)throw new NotFoundException('Unknown break-glass record');
   if(row.invokedBy===identity.userId)throw new ForbiddenException('Independent reviewer required: you cannot review '+
    'a break-glass you invoked');
   if(row.reviewState!=='PENDING')throw new ConflictException('Break-glass record '+row.id+' was already reviewed on '+
    (row.reviewedAt?.toISOString()??'an earlier date'));
   const updated=await tx.rulePackBreakGlass.update({where:{organizationId_id:{organizationId,id:row.id}},
    data:{reviewState:'REVIEWED',reviewedBy:identity.userId,reviewedAt:new Date(),selfReviewed:false,outcome}});
   await this.audit(tx,identity,'RULE_PACK_BREAK_GLASS_REVIEWED','RulePackBreakGlass',row.id,{reviewState:'PENDING'},
    {reviewState:'REVIEWED',invokedBy:row.invokedBy,reviewedBy:identity.userId});
   return{breakGlassId:updated.id,reviewState:updated.reviewState,selfReviewed:false,reviewedAt:updated.reviewedAt,
    note:'The review was recorded by a second identity.'};
  });
 }

 async list(identity:VerifiedIdentity){
  assertMarketingPermission(identity,'READ_PORTFOLIO');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const rows=await tx.rulePackVersion.findMany({where:{organizationId},
    select:{id:true,packId:true,version:true,jurisdiction:true,industry:true,state:true,owner:true,
     payloadDigest:true,signatureKeyId:true,activatedAt:true,supersededByVersion:true},
    orderBy:[{packId:'asc'},{activatedAt:'desc'}]});
   return rows;
  });
 }

 /** The staleness evidence for one approval, so a reviewer can see which rules a newer pack added. */
 async staleFor(identity:VerifiedIdentity,cmd:{approvalId:string}){
  assertMarketingPermission(identity,'READ_PORTFOLIO');
  const organizationId=identity.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>tx.rulePackStaleMark.findMany({
   where:{organizationId,approvalId:String(cmd.approvalId??'')},orderBy:{markedAt:'desc'},
   select:{id:true,packId:true,fromVersion:true,toVersion:true,failedRuleIds:true,markedAt:true}}));
 }
}
