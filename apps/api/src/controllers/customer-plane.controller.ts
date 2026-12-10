// Blueprint: E51/WF100/WF101
import type {MarketingHttpBody,MarketingHttpRequest} from '../marketing-http.js';
import {Body,Controller,Get,Param,Post,Req} from '@nestjs/common';
import {CustomerPlaneService,type ImportRow} from '../customer-plane.service.js';

/**
 * Part XVII XVII.2 customer and event plane routes. Every route is behind the BFF allowlist in marketing-permissions,
 * and the service re-checks the fine permission inside the tenant transaction. Nothing here sends, publishes or spends.
 */
const text=(value:unknown)=>typeof value==='string'?value:'';

@Controller()
export class CustomerPlaneController{
 constructor(private readonly plane:CustomerPlaneService){}
 @Post('marketing/customer/import') importRows(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){
  return this.plane.importCsv(r.identity,{brandId:text(b.brandId),batchRef:text(b.batchRef),
   rows:Array.isArray(b.rows)?(b.rows as ImportRow[]):[]});}
 @Post('marketing/customer/events') ingest(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.plane.ingestEvent(r.identity,b);}
 @Post('marketing/customer/merges') merge(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){
  return this.plane.merge(r.identity,{winnerRef:text(b.winnerRef),loserRef:text(b.loserRef),reason:text(b.reason)});}
 @Post('marketing/customer/merges/:id/unmerge') unmerge(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.plane.unmerge(r.identity,{mergeId:id});}
 @Post('marketing/customer/erasures') erase(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){
  return this.plane.erase(r.identity,{personRef:text(b.personRef),reason:text(b.reason)});}
 @Post('marketing/customer/segments') defineSegment(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){
  return this.plane.defineSegment(r.identity,{brandId:text(b.brandId),name:text(b.name),definition:b.definition});}
 @Get('marketing/customer/segments/:id/preview') preview(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.plane.previewSegment(r.identity,{segmentId:id});}
 @Post('marketing/customer/segments/:id/snapshots') snapshot(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.plane.materialiseSnapshot(r.identity,{segmentId:id});}
 @Get('marketing/customer/segments/:id/audience-hash') audienceHash(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.plane.audienceHash(r.identity,{segmentId:id});}
}
