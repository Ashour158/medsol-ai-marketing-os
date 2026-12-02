import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Controller,Get,Query,Req} from '@nestjs/common';
import {LiveConnectorStatusService} from '../connectors/live-connector-status.service.js';
import {PrismaService} from '../prisma.service.js';

/** E16 live connector status (read-only). Registered before ChannelsHttpController so `integrations/:id` does not shadow it. */
@Controller()
export class LiveConnectorsController{
 private readonly status:LiveConnectorStatusService;
 constructor(db:PrismaService){this.status=new LiveConnectorStatusService(db);}
 @Get('marketing/integrations/live-connectors') async list(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.status.list(r.identity);
 }
}
