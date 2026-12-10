import {MarketingCommandCenterService} from '../marketing-command-center.service.js';
import {MarketingReadService} from '../marketing-read.service.js';
import {Body,Controller,Get,Post,Param,Req} from '@nestjs/common';
import {MarketingRequestSchema,getBlueprintV2Inventory} from '@medsol/contracts';
import {MarketingWorkflowService} from '../marketing-workflow.service.js';
import type {MarketingHttpRequest,MarketingHttpBody} from '../marketing-http.js';

@Controller()
export class StudioHttpController {
 constructor(
  private readonly workflows:MarketingWorkflowService,
  private readonly reads:MarketingReadService,
  private readonly commandCenter:MarketingCommandCenterService,
 ){}

 @Get('marketing/workflows')
 listWorkflows(@Req() req:MarketingHttpRequest){return this.reads.workflows(req.headers['x-organization-id'])}

 @Get('marketing/architecture/deployments')
 listDagDeployments(@Req() req:MarketingHttpRequest){return this.workflows.dagReleases(req.identity.organizationId,req.identity,req.query?.blueprintId)}

 @Post('marketing/architecture/deployments')
 proposeDagDeployment(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.workflows.dagPropose(req.identity.organizationId,req.identity,b)}

 @Post('marketing/architecture/deployments/:id/approve')
 approveDagDeployment(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.workflows.dagApprove(req.identity.organizationId,req.identity,id,b?.expectedRevision)}

 @Post('marketing/architecture/deployments/:id/activate')
 activateDagDeployment(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.workflows.dagActivate(req.identity.organizationId,req.identity,id,b?.expectedActiveRevision)}

 @Post('marketing/architecture/deployments/:id/revoke')
 revokeDagDeployment(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.workflows.dagRevoke(req.identity.organizationId,req.identity,id,b?.reason)}

 @Get('marketing/architecture/readiness')
 r3Readiness(@Req() req:MarketingHttpRequest){return this.commandCenter.r3ReleaseReadiness(req.identity.organizationId)}

 @Get('marketing/architecture/runs/:id/recovery')
 dagRecoveryEvidence(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.workflows.dagRecoveryEvidence(req.identity.organizationId,req.identity,id)}

 @Post('marketing/architecture/runs')
 launchOfflineDag(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.workflows.dagLaunch(req.identity.organizationId,req.identity,b)}

 @Get('marketing/architecture/series/:id')
 readRecurringDag(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.workflows.dagSeries(req.identity.organizationId,req.identity,id)}

 @Post('marketing/architecture/series/:id/cancel')
 cancelRecurringDag(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.workflows.dagSeries(req.identity.organizationId,req.identity,id,true)}

 @Post('marketing/architecture/runs/:id/tick')
 tickOfflineDag(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.workflows.dagTick(req.identity.organizationId,req.identity,id)}

 @Get('marketing/architecture/blueprint')
 blueprintV2Inventory(){return getBlueprintV2Inventory()}

 @Post('marketing/architecture/blueprint/simulate')
 virtualBlueprint(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.workflows.simulateBlueprint(req.identity.organizationId,req.identity,b)}

 @Post('marketing/workflows')
 startWorkflow(@Body() b:unknown,@Req() req:MarketingHttpRequest){return this.workflows.start(MarketingRequestSchema.parse(b),req.identity?.userId)}

 @Post('marketing/workflows/:id/resume')
 resumeWorkflow(@Param('id') id:string,@Req() req:MarketingHttpRequest){return this.workflows.resume(id,req.headers['x-organization-id'])}

 @Get('marketing/workflows/:id')
 workflow(@Param('id') id:string,@Req() req:MarketingHttpRequest){return this.workflows.get(id,req.headers['x-organization-id'])}
}
