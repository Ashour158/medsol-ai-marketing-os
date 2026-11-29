import {Controller,Get,Query,Req} from '@nestjs/common';
import {AgentService} from '../agent.service.js';
import type {VerifiedIdentity} from '../oidc-identity.js';

@Controller()
export class Z7WorkforceRuntimeController{
 constructor(private readonly agents:AgentService){}

 @Get('marketing/agents/workforce-runtime')
 runtime(@Req() req:{identity:VerifiedIdentity},@Query() query:Record<string,unknown>){
  return this.agents.workforceOperations().runtimeTelemetry(req.identity,query);
 }
}
