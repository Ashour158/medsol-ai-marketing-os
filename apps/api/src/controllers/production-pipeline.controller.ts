// Blueprint: E24/WF96/WF97
import type {MarketingHttpRequest} from '../marketing-http.js';
import {Body,Controller,Get,Param,Post,Req} from '@nestjs/common';
import {ProductionPipelineService} from '../production-pipeline.service.js';

/** Blueprint v2.8 Part XIV brain pipeline: per-campaign production pipeline. */
@Controller()
export class ProductionPipelineController{
 constructor(private readonly pipeline:ProductionPipelineService){}
 @Get('marketing/production/coordination') coordination(@Req() r:MarketingHttpRequest){return this.pipeline.coordination(r.identity);}
 @Get('marketing/campaigns/:id/production-pipeline') view(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.pipeline.view(r.identity,id);}
 @Post('marketing/campaigns/:id/production-pipeline/handoffs') handoff(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.pipeline.handoff(r.identity,id,b);}
}
