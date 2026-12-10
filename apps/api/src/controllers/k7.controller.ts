import type {MarketingHttpRequest} from '../marketing-http.js';
import {Controller,ForbiddenException,Get,Req} from '@nestjs/common';
import {holdsFine} from '../effective-permissions.js';
import {brainWiring} from '../agent-wiring.js';

/** Build-24 K7: read-only view of how the new engines are wired into the 10 brains and 13 agents. */
@Controller()
export class K7Controller{
 @Get('marketing/brain/wiring') wiring(@Req() r:MarketingHttpRequest){
  if(!holdsFine(r.identity,'agents:view'))throw new ForbiddenException('Marketing permission denied: agents:view');
  return{organizationId:r.identity.organizationId,...brainWiring()};
 }
}
