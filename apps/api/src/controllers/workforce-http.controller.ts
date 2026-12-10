import {ContentDraftingService} from '../content-drafting.service.js';
import {AgentManifestReleaseService} from '../agent-manifest-release.service.js';
import {SkillReleaseService} from '../skill-release.service.js';
import {ScientificLiteratureConnector} from '../scientific-literature.connector.js';
import {BrainRunExecutorService} from '../brain-run-executor.service.js';
import {BrainRunLedgerService} from '../brain-run-ledger.service.js';
import {MarketingLearningService} from '../marketing-learning.service.js';
import {randomUUID} from 'node:crypto';
import {MarketingBrainService} from '../marketing-brain.service.js';
import {ModelBudgetService} from '../model-budget.service.js';
import {MarketingReadService} from '../marketing-read.service.js';
import {Body,Controller,Get,Post,Param,Req,ForbiddenException} from '@nestjs/common';
import {MarketingRequestSchema} from '@medsol/contracts';
import {MarketingOrchestratorService} from '../marketing-orchestrator.service.js';
import {AgentService} from '../agent.service.js';
import type {MarketingHttpRequest,MarketingHttpBody} from '../marketing-http.js';

@Controller()
export class WorkforceHttpController {
 constructor(
  private readonly orchestrator:MarketingOrchestratorService,
  private readonly agents:AgentService,
  private readonly reads:MarketingReadService,
  private readonly modelBudgets:ModelBudgetService,
  private readonly brain:MarketingBrainService,
  private readonly learning:MarketingLearningService,
  private readonly literature:ScientificLiteratureConnector,
  private readonly skillRelease:SkillReleaseService,
  private readonly brainRuns:BrainRunLedgerService,
  private readonly brainExecutor:BrainRunExecutorService,
  private readonly agentManifests:AgentManifestReleaseService,
  private readonly drafting:ContentDraftingService,
 ){}

 @Get('marketing/learning/watches')
 reviewedWatchList(@Req() req:MarketingHttpRequest){
  return this.learning.listReviewedWatches(req.identity.organizationId,req.identity);
 }

 @Post('marketing/learning/watches')
 reviewedWatchCreate(@Req() req:MarketingHttpRequest,@Body() b:unknown){
  return this.learning.createReviewedWatch(req.identity.organizationId,req.identity,b);
 }

 @Post('marketing/learning/watches/:id/transition')
 reviewedWatchTransition(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){
  return this.learning.transitionReviewedWatch(req.identity.organizationId,req.identity,id,b);
 }

 @Get('marketing/agents/manifests/baseline/:id')
 agentManifestBaseline(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.agentManifests.baseline(req.identity.organizationId,req.identity,id)}

 @Get('marketing/agents/manifests')
 agentManifestsList(@Req() req:MarketingHttpRequest){return this.agentManifests.list(req.identity.organizationId,req.identity,req.query?.agentId)}

 @Post('marketing/agents/specialists/rehearse')
 requestSpecialistRehearsal(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.agents.requestSpecialistRehearsal(req.identity,b)}

 @Post('marketing/agents/specialists/disclosure')
 specialistDisclosure(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.agents.specialistDisclosure(req.identity,b)}

 @Post('marketing/agents/specialists/allocation-request')
 requestAllocatedSpecialist(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.agents.requestAllocatedSpecialistRehearsal(req.identity,b)}

 @Post('marketing/agents/specialists/allocation-preview')
 previewSpecialistAllocation(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.agents.previewSpecialistAllocation(req.identity,b)}

 @Post('marketing/agents/specialists/execute-batch')
 executeSpecialistBatch(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.agents.executeSpecialistBatch(req.identity,b)}

 @Post('marketing/agents/specialists/execute-rehearsal')
 executeSpecialistRehearsal(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.agents.executeSpecialistRehearsal(req.identity,b)}

 @Get('marketing/agents/specialists')
 specialistRegistry(@Req() req:MarketingHttpRequest){return this.agentManifests.specialistRegistry(req.identity.organizationId,req.identity)}

 @Post('marketing/agents/specialists')
 requestSpecialist(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.agentManifests.requestSpecialist(req.identity.organizationId,req.identity,b)}

 @Post('marketing/agents/team-preview')
 teamPreview(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.agentManifests.teamPreview(req.identity.organizationId,req.identity,b)}

 @Post('marketing/agents/manifests/preview')
 agentManifestPreview(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.agentManifests.preview(req.identity.organizationId,req.identity,b?.manifest)}

 @Post('marketing/agents/manifests')
 agentManifestPropose(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.agentManifests.propose(req.identity.organizationId,req.identity,b)}

 @Post('marketing/agents/manifests/:id/approve')
 agentManifestApprove(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.agentManifests.approve(req.identity.organizationId,req.identity,id,b?.expectedRevision)}

 @Post('marketing/agents/manifests/:id/activate')
 agentManifestActivate(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.agentManifests.activate(req.identity.organizationId,req.identity,id,b?.expectedAgentVersion)}

 @Post('marketing/agents/manifests/:id/revoke')
 agentManifestRevoke(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.agentManifests.revoke(req.identity.organizationId,req.identity,id,b?.reason)}

 @Post('marketing/agents/manifests/:id/rollback')
 agentManifestRollback(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.agentManifests.rollback(req.identity.organizationId,req.identity,id,b?.expectedAgentVersion,b?.reason)}

 @Get('marketing/ai/status')
 aiStatus(@Req() req:MarketingHttpRequest){return this.drafting.status(req.identity)}

 @Post('marketing/learning/discover')
 discoverLiterature(@Body() b:MarketingHttpBody,@Req() req:MarketingHttpRequest){return this.literature.discover(req.identity.organizationId,b)}

 @Post('marketing/learning/skills/evaluate')
 evaluateSkill(@Body() b:{proposalId:string},@Req() req:MarketingHttpRequest){return this.skillRelease.evaluate(req.identity.organizationId,req.identity.userId,b?.proposalId)}

 @Post('marketing/learning/skills/decide')
 decideSkill(@Body() b:{proposalId:string;decision:'APPROVE'|'REJECT';reason:string},@Req() req:MarketingHttpRequest){return this.skillRelease.decide(req.identity.organizationId,req.identity.userId,b?.proposalId,b?.decision,b?.reason)}

 @Get('marketing/learning/knowledge')
 listKnowledge(@Req() req:MarketingHttpRequest){return this.learning.knowledgeDocuments(req.identity.organizationId,req.identity)}

 @Post('marketing/learning/knowledge')
 ingestKnowledge(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){const lesson=b?.closeoutLesson;return lesson!==undefined?this.learning.ingestCloseoutLesson(req.identity.organizationId,req.identity,lesson):this.learning.ingestKnowledge(req.identity.organizationId,req.identity,b)}

 @Post('marketing/learning/knowledge/search')
 searchKnowledge(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.searchKnowledge(req.identity.organizationId,req.identity,b?.query,b?.limit)}

 @Post('marketing/learning/knowledge/agent-context-preview')
 agentContextPreview(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.previewAgentContext(req.identity.organizationId,req.identity,b)}

 @Post('marketing/learning/knowledge/:id/review')
 reviewKnowledge(@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.reviewKnowledge(req.identity.organizationId,req.identity,id,b?.decision,b?.reason)}

 @Post('marketing/learning/knowledge/:id/revoke')
 revokeKnowledge(@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.revokeKnowledge(req.identity.organizationId,req.identity,id,b?.reason)}

 @Post('marketing/learning/knowledge/:id/promote')
 promoteKnowledge(@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.promoteKnowledgeSignal(req.identity.organizationId,req.identity,id,b)}

 @Post('marketing/learning/graph')
 proposeKnowledgeRelation(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.proposeKnowledgeRelation(req.identity.organizationId,req.identity,b)}

 @Get('marketing/learning/graph/:id')
 knowledgeGraph(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.learning.graphForReviewer(req.identity.organizationId,req.identity,id)}

 @Post('marketing/learning/graph/:id/review')
 reviewKnowledgeRelation(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.learning.reviewKnowledgeRelation(req.identity.organizationId,req.identity,id,b?.decision,b?.reason)}

 @Post('marketing/learning/graph/:id/revoke')
 revokeKnowledgeRelation(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.learning.revokeKnowledgeRelation(req.identity.organizationId,req.identity,id,b?.reason)}

 @Get('marketing/learning/memories')
 listAgentMemories(@Req() req:MarketingHttpRequest){return this.learning.memoriesForReviewer(req.identity.organizationId,req.identity,req.query?.agentId)}

 @Post('marketing/learning/memories')
 proposeAgentMemory(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.proposeAgentMemory(req.identity.organizationId,req.identity,b)}

 @Post('marketing/learning/memories/:id/review')
 reviewAgentMemory(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.learning.reviewAgentMemory(req.identity.organizationId,req.identity,id,b?.decision,b?.reason)}

 @Post('marketing/learning/memories/:id/revoke')
 revokeAgentMemory(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.learning.revokeAgentMemory(req.identity.organizationId,req.identity,id,b?.reason)}

 @Post('marketing/learning/knowledge/feedback')
 knowledgeFeedback(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.recordKnowledgeFeedback(req.identity.organizationId,req.identity,b)}

 @Get('marketing/learning/knowledge/feedback')
 knowledgeFeedbackSummary(@Req() req:MarketingHttpRequest){return this.learning.feedbackSummary(req.identity.organizationId,req.identity)}

 @Post('marketing/learning/knowledge/evaluate')
 evaluateKnowledge(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.learning.evaluateKnowledgeRetrieval(req.identity.organizationId,req.identity,b)}

 @Get('marketing/learning/trends')
 trendBrief(@Req() req:MarketingHttpRequest){return this.learning.trendBrief(req.identity.organizationId)}

 @Get('marketing/learning/signals')
 learningSignals(@Req() req:MarketingHttpRequest){return this.learning.signals(req.identity.organizationId)}

 @Get('marketing/learning/proposals')
 learningProposals(@Req() req:MarketingHttpRequest){return this.learning.proposals(req.identity.organizationId)}

 @Post('marketing/learning/signals')
 ingestLearning(@Body() b:Parameters<MarketingLearningService['ingest']>[1],@Req() req:MarketingHttpRequest){return this.learning.ingest(req.identity.organizationId,b)}

 @Post('marketing/learning/verify')
 verifyLearning(@Body() b:{signalId:string},@Req() req:MarketingHttpRequest){return this.learning.verify(req.identity.organizationId,req.identity.userId,b?.signalId)}

 @Post('marketing/learning/proposals')
 proposeSkill(@Body() b:Parameters<MarketingLearningService['propose']>[2],@Req() req:MarketingHttpRequest){return this.learning.propose(req.identity.organizationId,req.identity.userId,b)}

 @Get('marketing/brain/runs')
 listBrainRuns(@Req() req:MarketingHttpRequest){return this.brainRuns.list(req.identity.organizationId)}

 @Get('marketing/brain/runs/:id')
 getBrainRun(@Param('id') id:string,@Req() req:MarketingHttpRequest){return this.brainRuns.get(req.identity.organizationId,id)}

 @Get('marketing/brain/runs/:id/recovery')
 recoveryEvidence(@Param('id') id:string,@Req() req:MarketingHttpRequest){return this.brainRuns.recoveryEvidence(req.identity.organizationId,id)}

 @Post('marketing/brain/runs')
 createBrainRun(@Body() b:MarketingHttpBody & {commandKey:string},@Req() req:MarketingHttpRequest){return this.brainRuns.create(req.identity.organizationId,{...b,organizationId:req.identity.organizationId,correlationId:b?.correlationId||randomUUID()},b?.commandKey)}

 @Post('marketing/brain/runs/:id/cancel')
 cancelPendingBrainRun(@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){if(!req.identity)throw new ForbiddenException('Verified operator required');return this.brainRuns.cancelPending(req.identity.organizationId,id,req.identity.userId,b?.reason)}

 @Post('marketing/brain/runs/:id/quarantine')
 quarantineBrainRun(@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody & {reason:string}){if(!req.identity)throw new ForbiddenException('Verified operator required');return this.brainRuns.quarantineAbandoned(req.identity.organizationId,id,req.identity.userId,b?.reason)}

 @Post('marketing/brain/runs/:id/execute')
 executeBrainRun(@Param('id') id:string,@Req() req:MarketingHttpRequest){return this.brainExecutor.execute(req.identity.organizationId,id)}

 @Get('marketing/brain/plan')
 brainPlan(){return this.brain.plan()}

 @Post('marketing/brain/assess')
 brainAssess(@Body() body:MarketingHttpBody,@Req() req:MarketingHttpRequest){return this.brain.assess({...body,organizationId:req.identity.organizationId,correlationId:body?.correlationId||randomUUID()})}

 @Get('marketing/agents/budget')
 agentBudget(@Req() req:MarketingHttpRequest){return this.modelBudgets.summary(req.headers['x-organization-id'])}

 @Get('marketing/agents/operations')
 agentOperations(@Req() req:MarketingHttpRequest){return this.reads.agentOperations(req.headers['x-organization-id'])}

 @Get('marketing/agents/executions/:id')
 agentExecution(@Param('id') id:string,@Req() req:MarketingHttpRequest){return this.reads.agentExecution(req.headers['x-organization-id'],id)}

 @Get('marketing/agents/executions')
 agentExecutions(@Req() req:MarketingHttpRequest){return this.reads.agentExecutions(req.headers['x-organization-id'])}

 @Get('marketing/agents')
 agentsList(){return this.agents.list()}

 @Post('marketing/requests')
 assess(@Body() b:unknown){return this.orchestrator.assess(MarketingRequestSchema.parse(b))}
}
