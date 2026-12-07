import {ensureRuntimeReady,type RuntimeRole} from '../deployment-readiness.js';
import {MarketingWorkerHealthService} from '../marketing-worker-health.service.js';
import {MarketingIncidentResponseService} from '../marketing-incident-response.service.js';
import {MarketingCommandCenterService} from '../marketing-command-center.service.js';
import {DeliveryOperationsService} from '../delivery-operations.service.js';
import {Body,Controller,ForbiddenException,Get,Post,Param,Req,ServiceUnavailableException} from '@nestjs/common';
import {holdsFine} from '../effective-permissions.js';
import {PrismaService} from '../prisma.service.js';
import type {MarketingHttpRequest,MarketingHttpBody} from '../marketing-http.js';

@Controller()
export class OperationsHttpController {
 constructor(
  private readonly deliveries:DeliveryOperationsService,
  private readonly commandCenter:MarketingCommandCenterService,
  private readonly incidentResponses:MarketingIncidentResponseService,
  private readonly workerHealth:MarketingWorkerHealthService,
  private readonly prisma:PrismaService,
 ){}

 @Get('health')
 health(){return{status:'ok',service:'medsol-ai-marketing-api',version:'0.3.0'}}

 @Get('readyz')
 async readyz(){try{
  const rows=await this.prisma.$queryRaw<RuntimeRole[]>`SELECT r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb FROM pg_roles r WHERE r.rolname=current_user`;
  return ensureRuntimeReady(rows,process.env.NODE_ENV==='production');
 }catch{throw new ServiceUnavailableException('Application not ready')}}

 @Get('marketing/command-center')
 commandCenterSnapshot(@Req() req:MarketingHttpRequest){return this.commandCenter.snapshot(req.identity.organizationId)}

 @Get('marketing/command-center/incidents/:kind')
 incidentInventory(@Param('kind') kind:string,@Req() req:MarketingHttpRequest){const query=req.query??{};return this.commandCenter.incidentInventory(req.identity.organizationId,kind,query.cursor,query.limit)}

 @Post('marketing/command-center/incidents/:kind/:id/acknowledge')
 acknowledgeIncident(@Param('kind') kind:string,@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() body:MarketingHttpBody){return this.incidentResponses.acknowledge(req.identity.organizationId,kind,id,req.identity.userId,body?.reason)}

 @Post('marketing/command-center/incidents/OUTBOX_DEAD_LETTER/:id/replay')
 replayDeadLetter(@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() body:MarketingHttpBody){
  if(!holdsFine(req.identity,'operations:manage'))throw new ForbiddenException('Replaying a failed hand-off needs operations:manage');
  return this.incidentResponses.replayDeadLetter(req.identity.organizationId,id,req.identity.userId,body?.reason)}

 @Get('marketing/operations/delivery')
 deliveryOperations(@Req() req:MarketingHttpRequest){return this.deliveries.summary(req.headers['x-organization-id'])}

 @Get('marketing/operations/workers')
 workerOperations(){return this.workerHealth.summary()}
}
