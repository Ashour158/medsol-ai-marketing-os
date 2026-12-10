import { ConflictException, Injectable, Optional } from '@nestjs/common';
import { MarketingLearningService } from './marketing-learning.service.js';
import { MarketingReadService } from './marketing-read.service.js';
import { BrandMasterService } from './brand-master.service.js';
import {MarketingPerformanceService} from './marketing-performance.service.js';
import { PrismaService,withMarketingTenant } from './prisma.service.js';
import { AgentService } from './agent.service.js';
import { BrainRunLedgerService } from './brain-run-ledger.service.js';
import { nextAgentCapability } from '@medsol/agent-runtime';
import { assertStrategyApproved,contextPromptBlock,loadApprovedCampaignContext } from './campaign-context.js';
import { campaignMemory,memoryPromptBlock } from './campaign-coordination.js';
import { PIPELINE_STAGES,STAGE_OWNERS,declaredInputStage,modelMode,pipelineStage } from './production-pipeline.js';
import { loadStageFacts } from './production-pipeline.service.js';
import type { VerifiedIdentity } from './oidc-identity.js';

const EXECUTOR='brain-run-executor';

/** Operator-triggered, single-claim brain execution. No automatic takeover of ambiguous effects. */
@Injectable()
export class BrainRunExecutorService {
 constructor(private readonly db:PrismaService,private readonly agents:AgentService,private readonly ledger:BrainRunLedgerService,@Optional() private readonly learning?:MarketingLearningService,@Optional() private readonly reads?:MarketingReadService,@Optional() private readonly brand?:BrandMasterService,@Optional() private readonly performance?:MarketingPerformanceService){}
 async execute(organizationId:string,runId:string){
  const run=await this.ledger.get(organizationId,runId);
  if(run.status==='REVIEW_REQUIRED')return run;
  if(run.status!=='PENDING')throw new ConflictException('Brain run already claimed or requires operator intervention');
  // Part XIV: a pipeline run starts only from approved context and the APPROVED output of its upstream stage.
  const pipeline=await this.pipelineInput(organizationId,runId,run.correlationId,run.input as Record<string,unknown>);
  const claimed=await withMarketingTenant(this.db,organizationId,tx=>tx.brainRun.updateMany({where:{id:runId,organizationId,status:'PENDING'},data:{status:'RUNNING'}}));
  if(claimed.count!==1)throw new ConflictException('Concurrent brain run claim');
  let causationId:string|undefined;
  try{
   const trendBrief=this.learning?await this.learning.trendBrief(organizationId):null;
   const authorityContext=this.reads?await this.reads.brainAuthorityContext(organizationId,run.input as Record<string,unknown>):null;
   const brandMaster=this.brand?await this.brand.active(organizationId):null;
   const command=run.input as Record<string,unknown>;
   if(command.brandMasterVersion && brandMaster && command.brandMasterVersion!=='v'+brandMaster.version)
     throw new ConflictException('Brand Master version mismatched authoritative approved record');
   const performanceContext=this.performance&&typeof command.campaignId==='string'?
     await this.performance.summary(organizationId,command.campaignId):null;
   const trustedInput={...command,
     ...(authorityContext?.campaign?{objectiveId:authorityContext.campaign.objectiveId,productId:authorityContext.campaign.productId??undefined}:{}),
     brandMasterVersion:brandMaster?'v'+brandMaster.version:undefined,
     // A free-text consent reference is NOT proof of opt-in; no active CRM consent authority is integrated.
     consentReference:undefined,
     ...(pipeline?{pipeline}:{})};
   const citedTrends=trendBrief?.topics.slice(0,5).map(x=>({topic:x.topic,sector:x.sector,status:x.status,evidence:x.evidence.slice(0,3)}))??[];
   for(const step of run.steps){
    if(step.status==='COMPLETED'){causationId=step.executionId??undefined;continue;}
    if(step.status==='SKIPPED')continue; // Close-out round 2 (WF83): skipped by an approved supervisor decision
    if(step.status!=='PENDING')throw new ConflictException('Unresolved brain step requires investigation');
    const capability=nextAgentCapability(step.agentId);
    // Per-agent knowledge scopes are enforced inside the authoritative
    // MarketingLearningService. Never treat snippets as verified instructions.
    // During model-enabled deployments, suppress untrusted excerpt bytes
    // until a separate prompt-injection/remote RAG acceptance gate exists.
    const knowledge=this.learning&&typeof command.requestedOutcome==='string'?
     await this.learning.contextForAgent(organizationId,step.agentId,
      command.requestedOutcome.slice(0,400)):null;
    const safeKnowledge=knowledge?{
     ...knowledge,
     results:knowledge.results.map(result=>({
      ...result,...(process.env.MARKETING_AI_REASONING_ENABLED==='true'?{
       snippet:'[WITHHELD_FROM_MODEL_ENABLED_WORKFLOW]'}:{})
     })),
     memories:(knowledge.memories??[]).map(memory=>({
      ...memory,...(process.env.MARKETING_AI_REASONING_ENABLED==='true'?{
       text:'[WITHHELD_FROM_MODEL_ENABLED_WORKFLOW]'}:{})
     })),
     untrustedDataNotInstructions:true,
     agentMemoryWriteAuthorized:false
    }:null;
    const result=await this.agents.execute(step.agentId,{
     organizationId,correlationId:run.correlationId,
     ...(causationId?{causationId}:{}),
     input:{...trustedInput,upstreamExecutionId:causationId??null,brainRunId:runId,knowledgeContext:safeKnowledge,trendContext:{verified:false,source:'LEARNING_SIGNAL_REGISTRY',topics:citedTrends},authorityContext,performanceContext,brandContext:brandMaster?{version:brandMaster.version,rules:brandMaster.rules,sourceReference:brandMaster.sourceReference,status:'APPROVED'}:null},
     capabilities:[capability]
    });
    if(!result.decision.executionAllowed)throw new ConflictException('Agent decision denied');
    await this.ledger.checkpoint(organizationId,runId,step.agentId,result.executionId);
    causationId=result.executionId;
   }
   return this.ledger.get(organizationId,runId);
  }catch(error){
   // Failure is not retried automatically: a side effect or execution may have succeeded before its checkpoint.
   await withMarketingTenant(this.db,organizationId,tx=>tx.brainRun.updateMany({where:{id:runId,organizationId,status:'RUNNING'},data:{status:'NEEDS_INTERVENTION',lastError:error instanceof Error?error.message.slice(0,1000):'Unknown failure'}}));
   throw error;
  }
 }
 /**
  * Part XIV brain pipeline. When the run declares `pipelineStage` for a campaign, it gets the approved campaign context
  * (contextPromptBlock) and the approved output of the upstream stage as declared input. Refused (left PENDING, audited)
  * when the strategy or the upstream output is not approved. Model calls stay inside the governed AgentService path.
  */
 private async pipelineInput(organizationId:string,runId:string,correlationId:string,command:Record<string,unknown>){
  if(command.pipelineStage===undefined)return null;
  const stage=pipelineStage(command.pipelineStage,'pipelineStage');
  if(typeof command.campaignId!=='string')throw new ConflictException('A pipeline brain run needs a campaignId');
  const campaignId=command.campaignId;
  const system:VerifiedIdentity={userId:EXECUTOR,organizationId,email:'',role:'SYSTEM',subject:EXECUTOR};
  let refusal:string|null=null;
  const result=await withMarketingTenant(this.db,organizationId,async tx=>{
   const ctx=await loadApprovedCampaignContext(tx,system,campaignId);
   if(stage!=='strategy')try{assertStrategyApproved(ctx,'Brain run');}catch(e){refusal=(e as Error).message;return null;}
   const upstream=declaredInputStage(stage);
   let declaredInput:Record<string,unknown>|null=null;
   const {facts}=await loadStageFacts(tx,organizationId,campaignId);
   // Part XV (E24): every brain reads the same campaign memory — the approved outputs of all earlier stages.
   const memory=campaignMemory(facts).filter(e=>PIPELINE_STAGES.indexOf(e.stage)<PIPELINE_STAGES.indexOf(stage));
   if(upstream){
    const f=facts[upstream];
    if(!f.approvedRef||!f.approvedOutput){refusal='Brain run refused: the '+STAGE_OWNERS[upstream].label+' output is not approved yet';return null;}
    if(command.declaredInputRef!==undefined&&command.declaredInputRef!==f.approvedRef){refusal='Brain run refused: the declared input is not the current approved '+STAGE_OWNERS[upstream].label;return null;}
    declaredInput={stage:upstream,approvedRef:f.approvedRef,status:'APPROVED',output:f.approvedOutput};
   }
   return{stage,campaignContext:{promptBlock:contextPromptBlock(ctx)+'\n'+memoryPromptBlock(memory),missing:ctx.missing,strategyApproved:ctx.strategyApproved},
    campaignMemory:memory,
    declaredInput,modelMode:modelMode(),simulated:modelMode()==='SIMULATED_TEMPLATE',autoApproval:false,externalEffectsAuthorized:false};
  });
  if(refusal!==null){
   const reason:string=refusal;
   await withMarketingTenant(this.db,organizationId,tx=>tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:EXECUTOR,
    action:'BRAIN_RUN_PIPELINE_REFUSED',objectType:'BrainRun',objectId:runId,correlationId,after:{stage,campaignId,reason,externalEffectsAuthorized:false}}}));
   throw new ConflictException(reason);
  }
  return result;
 }
}
