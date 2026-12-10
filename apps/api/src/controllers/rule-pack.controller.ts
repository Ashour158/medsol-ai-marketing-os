// Blueprint: E53/WF106
import type {MarketingHttpBody,MarketingHttpRequest} from '../marketing-http.js';
import {Body,Controller,Get,Param,Post,Req} from '@nestjs/common';
import {RulePackService} from '../rule-pack.service.js';
import type {PackAssetType,PackChannel} from '@medsol/contracts';

const text=(value:unknown)=>typeof value==='string'?value:'';
const list=(value:unknown):string[]=>Array.isArray(value)?value.filter((x):x is string=>typeof x==='string'):[];

/**
 * Part XVII XVII.7 pack substrate routes. Activation needs tenant administration; a pack approval needs campaign
 * authority and a decision needs approval authority, both re-checked in the service. Nothing here sends or spends.
 * Bodies are untyped at the boundary, so each field is coerced to the shape the service validates rather than cast
 * through: a wrong type becomes an empty value the service refuses with a named reason.
 */
@Controller()
export class RulePackController{
 constructor(private readonly packs:RulePackService){}
 @Get('marketing/rule-packs') list(@Req() r:MarketingHttpRequest){return this.packs.list(r.identity);}
 @Post('marketing/rule-packs/activate') activate(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.packs.activate(r.identity,b);}
 @Post('marketing/rule-packs/approvals') request(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){
  return this.packs.requestApproval(r.identity,{packId:text(b.packId),objectType:text(b.objectType),
   objectId:text(b.objectId),scopeDigest:text(b.scopeDigest),assetType:text(b.assetType) as PackAssetType,
   channel:text(b.channel) as PackChannel,claimTopics:list(b.claimTopics),
   ...(typeof b.version==='string'?{version:b.version}:{}),
   ...(typeof b.reaffirmEveryDays==='number'?{reaffirmEveryDays:b.reaffirmEveryDays}:{})});}
 @Post('marketing/rule-packs/approvals/:id/reviewer') reviewer(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){
  return this.packs.recordReviewer(r.identity,{cycleId:id,reviewerId:text(b.reviewerId)});}
 @Post('marketing/rule-packs/approvals/:id/reaffirm') reaffirm(@Req() r:MarketingHttpRequest,@Param('id') id:string){
  return this.packs.reaffirm(r.identity,{cycleId:id});}
 @Get('marketing/rule-packs/approvals/expired') expired(@Req() r:MarketingHttpRequest){return this.packs.expired(r.identity);}
 @Post('marketing/rule-packs/break-glass') breakGlass(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){
  return this.packs.invokeBreakGlass(r.identity,{approvalId:text(b.approvalId),packId:text(b.packId),
   packVersion:text(b.packVersion),reason:text(b.reason)});}
 @Get('marketing/rule-packs/break-glass/pending') pendingBreakGlass(@Req() r:MarketingHttpRequest){
  return this.packs.pendingBreakGlass(r.identity);}
 @Post('marketing/rule-packs/break-glass/:id/review') reviewBreakGlass(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){
  return this.packs.reviewBreakGlass(r.identity,{breakGlassId:id,outcome:text(b.outcome)});}
 @Get('marketing/rule-packs/stale/:id') stale(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.packs.staleFor(r.identity,{approvalId:id});}
}
