// Blueprint: E51/WF100/WF101
import type {MarketingHttpBody,MarketingHttpRequest} from '../marketing-http.js';
import {Body,Controller,Get,Param,Post,Req} from '@nestjs/common';
import {CustomerPlaneService} from '../customer-plane.service.js';

/**
 * Part XVII XVII.2 customer and event plane routes. Every route is behind the BFF allowlist in marketing-permissions,
 * and the service re-checks the fine permission inside the tenant transaction. Nothing here sends, publishes or spends.
 */
@Controller()
export class CustomerPlaneController{
 constructor(private readonly plane:CustomerPlaneService){}
 @Post('marketing/customer/import') importRows(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.plane.importCsv(r.identity,b);}
 @Post('marketing/customer/events') ingest(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.plane.ingestEvent(r.identity,b);}
 @Post('marketing/customer/merges') merge(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.plane.merge(r.identity,b);}
 @Post('marketing/customer/merges/:id/unmerge') unmerge(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.plane.unmerge(r.identity,{mergeId:id});}
 @Post('marketing/customer/erasures') erase(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.plane.erase(r.identity,b);}
 @Post('marketing/customer/segments') defineSegment(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.plane.defineSegment(r.identity,b);}
 @Get('marketing/customer/segments/:id/preview') preview(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.plane.previewSegment(r.identity,{segmentId:id});}
 @Post('marketing/customer/segments/:id/snapshots') snapshot(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.plane.materialiseSnapshot(r.identity,{segmentId:id});}
 @Get('marketing/customer/segments/:id/audience-hash') audienceHash(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.plane.audienceHash(r.identity,{segmentId:id});}
}
