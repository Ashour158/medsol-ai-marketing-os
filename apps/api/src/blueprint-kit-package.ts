import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {createPublicKey,randomUUID,verify} from 'node:crypto';
import {AGENT_ROSTER,AgentRegistry,AgentRuntime,MarketingDomainAgent} from '@medsol/agent-runtime';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {offlineDagTrust,SAFE_DAG_CAPABILITY} from './r3g-offline-dag.js';
import {compileStudioDraft} from './workflow-studio-compiler.js';
import {WorkflowStudioService} from './workflow-studio.service.js';
import {agentReleaseDigest,agentReleaseTrustConfig,baselineAgentReleaseManifest,parseAgentReleaseManifest,verifyTrustedAgentReleaseSignature}
 from './agent-manifest-release.js';
import {assertVersion,audit,authorize,choice,exact,hash,identifier,integer,json,list,lock,offline,str} from './x1-work-planning-domain.js';
import {scoreRuntimeResult} from './agent-runtime-evaluation.js';

const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
type Dependency={kind:'KIT'|'AGENT'|'REFERENCE';key:string;version:number;digest:string};
type Manifest={
 format:1;title:string;description:string;graph:unknown;stepSettings:unknown;workflowDigest:string;dependencies:Dependency[];
};
const sha=/^sha256:[a-f0-9]{64}$/;
const zero=/^[a-z0-9][a-z0-9_-]{2,65}$/;
function canonicalDependencies(rows:readonly Dependency[]){
 return [...rows].sort((a,b)=>(a.kind+':'+a.key).localeCompare(b.kind+':'+b.key));
}
function sourceKey(raw:unknown){
 const key=str(raw,160);
 if(!/^[A-Za-z0-9:_-]{8,160}$/.test(key))throw new BadRequestException('Invalid reviewed reference key');
 return key;
}
function signedDigest(raw:unknown){
 const value=str(raw,71);
 if(!sha.test(value))throw new BadRequestException('Canonical SHA-256 digest required');
 return value;
}
function compile(graph:unknown,stepSettings:unknown){
 const compiled=compileStudioDraft(graph,stepSettings);
 if(!compiled.ok||!compiled.manifest||!compiled.digest)throw new ConflictException('The native offline compiler must pass');
 return {manifest:compiled.manifest,digest:compiled.digest,steps:compiled.steps};
}
export function parseKitPackage(raw:unknown):Manifest{
 const b=exact(raw,['format','title','description','graph','stepSettings','workflowDigest','dependencies']);
 if(b.format!==1||JSON.stringify(raw).length>250000)throw new BadRequestException('Unsupported package format or size');
 const dependencies=canonicalDependencies(list(b.dependencies,entry=>{
  const d=exact(entry,['kind','key','version','digest']);
  const kind=choice(d.kind,['KIT','AGENT','REFERENCE'] as const);
  return {kind,key:kind==='REFERENCE'?sourceKey(d.key):identifier(d.key),version:integer(d.version,1),digest:signedDigest(d.digest)};
 },40));
 if(new Set(dependencies.map(d=>d.kind+':'+d.key)).size!==dependencies.length)
  throw new BadRequestException('Duplicate blueprint dependency');
 const result=compile(b.graph,b.stepSettings);
 if(result.digest!==signedDigest(b.workflowDigest))throw new ConflictException('Workflow digest differs from offline compile');
 const agents=[...new Set(result.steps.flatMap(step=>step.agentId?[step.agentId]:[]))].sort();
 if(JSON.stringify(agents)!==JSON.stringify(dependencies.filter(dep=>dep.kind==='AGENT').map(dep=>dep.key).sort()))
  throw new ConflictException('The signed dependency list must bind every graph agent');
 return {format:1,title:str(b.title,120,3),description:str(b.description,2000,0),graph:b.graph,stepSettings:b.stepSettings,
  workflowDigest:result.digest,dependencies};
}

export const kitPackageDigest=(manifest:Manifest)=>'sha256:'+hash(manifest);
export const kitPackageSignaturePayload=(digest:string)=>'medsol-tenant-kit-package-v1\n'+digest;
export function verifyKitSignature(manifest:Manifest,signature:string,keyId:string,trust=offlineDagTrust()){
 if(!trust.keyId||trust.keyId!==keyId||!trust.publicKeyPem||!/^[-_A-Za-z0-9]{86}$/.test(signature))return false;
 try{
  const key=createPublicKey(trust.publicKeyPem);
  const bytes=Buffer.from(signature,'base64url');
  return key.asymmetricKeyType==='ed25519'&&bytes.length===64&&bytes.toString('base64url')===signature&&
   verify(null,Buffer.from(kitPackageSignaturePayload(kitPackageDigest(manifest))),key,bytes);
 }catch{return false;}
}

async function dependency(tx:Prisma.TransactionClient,actor:VerifiedIdentity,kind:Dependency['kind'],key:string):Promise<Dependency>{
 const organizationId=actor.organizationId;
 if(kind==='AGENT'){
  const installed=await tx.agent.findFirst({where:{organizationId,id:key}});
  if(installed&&installed.status!=='ACTIVE')throw new ConflictException('Agent dependency is inactive: '+key);
  const version=installed?.version??1;
  if(version===1){
   const baseline=baselineAgentReleaseManifest(key);
   if(installed&&(!Array.isArray(installed.capabilities)||hash([...installed.capabilities].sort())!==hash([...baseline.capabilities].sort())))
    throw new ConflictException('Installed agent capability record disagrees with its release: '+key);
   return {kind,key,version,digest:agentReleaseDigest(baseline)};
  }
  const row=await tx.agentManifestRevision.findFirst({where:{organizationId,agentId:key,revision:version,status:'APPROVED'}});
  if(!row)throw new ConflictException('Signed agent dependency unavailable: '+key);
  const manifest=parseAgentReleaseManifest(row.manifest);
  if(!SAFE_DAG_CAPABILITY[key]||!manifest.capabilities.includes(SAFE_DAG_CAPABILITY[key])||
   !Array.isArray(installed?.capabilities)||hash([...installed.capabilities].sort())!==hash([...manifest.capabilities].sort())||
   row.digest!==agentReleaseDigest(manifest)||!verifyTrustedAgentReleaseSignature(manifest,row.signature,row.signerKeyId,agentReleaseTrustConfig()))
   throw new ConflictException('Agent dependency signature is untrusted: '+key);
  return {kind,key,version,digest:row.digest};
 }
 if(kind==='KIT'){
  await authorize(tx,actor,'config:view');
  const installed=await tx.managementKitInstallation.findFirst({where:{organizationId,kitId:key,state:'INSTALLED'}});
  if(!installed||installed.kitVersion<1)throw new ConflictException('Installed kit dependency required: '+key);
  const saved=(installed.manifest as {services?:{id:string;version:number;name:string}[]}|null)?.services??[];
  if(saved.length>100)throw new ConflictException('Kit service dependency limit exceeded');
  const native=await tx.workServiceCatalog.findMany({
   where:{organizationId,id:{in:saved.map(service=>service.id)}},
   select:{id:true,version:true,name:true,policy:true,requiredFields:true,defaultAssigneeRole:true,enabled:true},
  });
  if(saved.some(service=>!native.some(row=>row.id===service.id&&row.version===service.version&&row.name===service.name)))
   throw new ConflictException('Installed kit service dependency changed: '+key);
  const services=native.sort((a,b)=>a.name.localeCompare(b.name)).map(({id:_,...row})=>row);
  return {kind,key,version:installed.kitVersion,digest:'sha256:'+hash([key,installed.kitVersion,services])};
 }
 await authorize(tx,actor,'knowledge:view');
 const row=await tx.knowledgeDocument.findFirst({where:{
  organizationId,sourceKey:key,status:'REVIEWED',OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}],
 },select:{contentDigest:true,accessMode:true}});
 if(!row)throw new ConflictException('Current reviewed reference required: '+key);
 if(row.accessMode==='REVIEWERS_ONLY')await authorize(tx,actor,'knowledge:manage');
 const digest=row.contentDigest.startsWith('sha256:')?row.contentDigest:'sha256:'+row.contentDigest;
 return {kind,key,version:1,digest:signedDigest(digest)};
}

async function requirePins(tx:Prisma.TransactionClient,actor:VerifiedIdentity,manifest:Manifest){
 for(const pin of manifest.dependencies){
  const current=await dependency(tx,actor,pin.kind,pin.key);
  if(current.version!==pin.version||current.digest!==pin.digest)
   throw new ConflictException('Dependency changed: '+pin.kind.toLowerCase()+' '+pin.key);
 }
}

function samePackage(manifest:Manifest,row:{digest:string;signature:string;signerKeyId:string}){
 if(kitPackageDigest(manifest)!==row.digest||!verifyKitSignature(manifest,row.signature,row.signerKeyId))
  throw new ForbiddenException('Trusted kit package signature required');
}

async function runSandbox(manifest:Manifest,requestedOutcome:string){
 const compiled=compile(manifest.graph,manifest.stepSettings);
 const registry=new AgentRegistry();
 const relevant=new Set(compiled.steps.flatMap(step=>step.agentId?[step.agentId]:[]));
 for(const agent of AGENT_ROSTER.filter(row=>relevant.has(row.id)))registry.register(new MarketingDomainAgent(agent));
 const runtime=new AgentRuntime(registry);
 const checks=[];
 for(const step of compiled.steps){
  if(!step.agentId){
   checks.push({nodeId:step.nodeId,kind:step.type,status:'SIMULATED_NO_EFFECT'});
   continue;
  }
  const capability=SAFE_DAG_CAPABILITY[step.agentId]!;
  const agent=AGENT_ROSTER.find(row=>row.id===step.agentId)!;
  const input={requestedOutcome};
  const decision=await runtime.execute(agent.id,{
   executionId:randomUUID(),organizationId:'isolated-blueprint-sandbox',correlationId:randomUUID(),input,capabilities:[capability],
  });
  const evaluation=scoreRuntimeResult(decision,input,[]);
  checks.push({nodeId:step.nodeId,kind:step.type,agentId:agent.id,status:evaluation.status,score:evaluation.score});
 }
 const passed=checks.every(check=>check.status==='PASSED'||check.status==='SIMULATED_NO_EFFECT');
 return {passed,checks,executionMode:'ISOLATED_DETERMINISTIC_SIMULATION',modelCalls:0,toolCalls:0,domainWrites:0,...offline};
}

export class BlueprintKitPackages{
 constructor(private readonly db:PrismaService,private readonly studio:WorkflowStudioService){}

 async list(actor:VerifiedIdentity,query:unknown){
  exact(query,[]);
  const org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'workflow:view');
   const packages=await tx.blueprintKitPackage.findMany({
    where:{organizationId:org},orderBy:{createdAt:'desc'},take:100,select:{
     id:true,title:true,digest:true,status:true,version:true,sandboxResult:true,draftId:true,createdAt:true,
    },
   });
   const signer=offlineDagTrust();
   return {packages,signerConfigured:!!(signer.keyId&&signer.publicKeyPem),signerKeyId:signer.keyId??null,...offline};
  });
 }

 async compilePackage(actor:VerifiedIdentity,idInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','kitKeys','referenceKeys']),org=actor.organizationId,id=identifier(idInput);
  const kitKeys=[...new Set(list(b.kitKeys,identifier,10))];
  const referenceKeys=[...new Set(list(b.referenceKeys,sourceKey,15))];
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'workflow:manage');
   const draft=await tx.workflowStudioDraft.findFirst({where:{organizationId:org,id,kind:'WORKFLOW'}});
   if(!draft)throw new NotFoundException('Tenant workflow draft not found');
   assertVersion(draft,b.expectedVersion);
   const compiled=compile(draft.graph,draft.stepSettings);
   const ids=[...new Set(compiled.steps.flatMap(step=>step.agentId?[step.agentId]:[]))];
   const dependencies:Dependency[]=[];
   for(const kit of kitKeys)dependencies.push(await dependency(tx,actor,'KIT',kit));
   for(const key of referenceKeys)dependencies.push(await dependency(tx,actor,'REFERENCE',key));
   for(const agent of ids)dependencies.push(await dependency(tx,actor,'AGENT',agent));
   const manifest=parseKitPackage({
    format:1,title:draft.title,description:draft.description,graph:draft.graph,stepSettings:draft.stepSettings,
    workflowDigest:compiled.digest,dependencies,
   });
   const digest=kitPackageDigest(manifest);
   return {manifest,digest,signaturePayload:kitPackageSignaturePayload(digest),signatureAlgorithm:'Ed25519',signed:false,...offline};
  });
 }

 async importPackage(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['manifest','signature','signerKeyId']),organizationId=actor.organizationId;
  const manifest=parseKitPackage(b.manifest),signature=str(b.signature,120),signerKeyId=identifier(b.signerKeyId);
  const digest=kitPackageDigest(manifest);
  if(!verifyKitSignature(manifest,signature,signerKeyId))throw new ForbiddenException('Trusted kit package signature required');
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,actor,'workflow:manage');
   await lock(tx,organizationId,'blueprint-kit');
   await requirePins(tx,actor,manifest);
   if(await tx.blueprintKitPackage.findFirst({where:{organizationId,digest}}))throw new ConflictException('Package already imported');
   const row=await tx.blueprintKitPackage.create({data:{
    organizationId,digest,title:manifest.title,manifest:json(manifest),signature,signerKeyId,createdBy:actor.userId,
   }});
   await audit(tx,actor,'BLUEPRINT_KIT_IMPORTED','BlueprintKitPackage',row.id,{digest,signerKeyId,approvalInherited:false});
   return {id:row.id,title:row.title,status:row.status,version:row.version,digest,approvalInherited:false,...offline};
  },serial);
 }

 async sandbox(actor:VerifiedIdentity,idInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','requestedOutcome']),org=actor.organizationId,id=identifier(idInput);
  const requestedOutcome=str(b.requestedOutcome,400,6),expected=integer(b.expectedVersion,1);
  const manifest=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'workflow:manage');
   const row=await tx.blueprintKitPackage.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Tenant kit package not found');
   assertVersion(row,expected);
   if(row.draftId)throw new ConflictException('The package is already materialized in the studio');
   const packageManifest=parseKitPackage(row.manifest);
   samePackage(packageManifest,row);
   await requirePins(tx,actor,packageManifest);
   return packageManifest;
  });
  const result=await runSandbox(manifest,requestedOutcome);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'workflow:manage');
   await lock(tx,org,'blueprint-kit');
   const row=await tx.blueprintKitPackage.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Tenant kit package not found');
   assertVersion(row,expected);
   samePackage(manifest,row);
   await requirePins(tx,actor,manifest);
   const saved=await tx.blueprintKitPackage.update({where:{id},data:{
    status:result.passed?'SANDBOX_PASSED':'SANDBOX_FAILED',sandboxResult:json(result),version:{increment:1},
   }});
   await audit(tx,actor,'BLUEPRINT_KIT_SANDBOX','BlueprintKitPackage',id,{status:saved.status,checks:result.checks.length});
   return {id,status:saved.status,version:saved.version,result,activationAuthorized:false,...offline};
  },serial);
 }

 async materialize(actor:VerifiedIdentity,idInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','blueprintId']),org=actor.organizationId,id=identifier(idInput);
  const blueprintId=str(b.blueprintId,66),expected=integer(b.expectedVersion,1);
  if(!zero.test(blueprintId))throw new BadRequestException('Use a lowercase blueprint identifier');
  const manifest=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'workflow:manage');
   const row=await tx.blueprintKitPackage.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Tenant kit package not found');
   assertVersion(row,expected);
   if(row.status!=='SANDBOX_PASSED'||row.draftId)throw new ConflictException('A passed, unmaterialized sandbox package is required');
   const current=parseKitPackage(row.manifest);
   samePackage(current,row);
   await requirePins(tx,actor,current);
   return current;
  });
  const graph={...manifest.graph as Record<string,unknown>,id:blueprintId,version:1};
  compile(graph,manifest.stepSettings);
  const draft=await this.studio.saveDraft(actor,{
   expectedVersion:0,kind:'WORKFLOW',blueprintId,definitionVersion:1,title:manifest.title,description:manifest.description,
   graph,stepSettings:manifest.stepSettings,
  },async(tx,draftId)=>{
   await authorize(tx,actor,'workflow:manage');
   await lock(tx,org,'blueprint-kit');
   const row=await tx.blueprintKitPackage.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Tenant kit package not found');
   assertVersion(row,expected);
   samePackage(manifest,row);
   await requirePins(tx,actor,manifest);
   await tx.blueprintKitPackage.update({where:{id},data:{status:'DRAFT_CREATED',draftId,version:{increment:1}}});
   await audit(tx,actor,'BLUEPRINT_KIT_DRAFT_CREATED','BlueprintKitPackage',id,{draftId,approvalInherited:false});
  });
  return {draft,approvalInherited:false,activationAuthorized:false,...offline};
 }
}
