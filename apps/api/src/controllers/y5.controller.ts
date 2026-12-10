import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {Y5IntelligenceOperations} from '../y5-intelligence-operations.js';
function noQuery(q:Record<string,unknown>){
 if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
}
@Controller()
export class Y5Controller{
 constructor(private readonly y5:Y5IntelligenceOperations){}
 @Post('marketing/company/context/import/preview')
 route1(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() b:unknown){
  noQuery(q);
  return this.y5.importContext(r.identity,b,false);
 }
 @Post('marketing/company/context/import/save')
 route2(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() b:unknown){
  noQuery(q);
  return this.y5.importContext(r.identity,b,true);
 }
 @Get('marketing/company/context/review-dates')
 route3(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.y5.contextReview(r.identity);
 }
 @Get('marketing/brand-voice/guidelines')
 route4(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.y5.voice(r.identity,null);
 }
 @Get('marketing/brand-voice/guidelines/:id')
 route5(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string){
  noQuery(q);
  return this.y5.voice(r.identity,id);
 }
 @Get('marketing/brand-voice/examples')
 route6(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.y5.voiceExamples(r.identity);
 }
 @Post('marketing/brand-voice/examples/:id/submit')
 route7(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.voiceReview(r.identity,id,b,false);
 }
 @Post('marketing/brand-voice/examples/:id/decide')
 route8(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.voiceReview(r.identity,id,b,true);
 }
 @Post('marketing/brand-voice/term-proposal')
 route9(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() b:unknown){
  noQuery(q);
  return this.y5.voiceTerm(r.identity,b);
 }
 @Get('marketing/trends/baselines')
 route10(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.y5.baselines(r.identity);
 }
 @Post('marketing/quality/reconciliation')
 route11(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() b:unknown){
  noQuery(q);
  return this.y5.reconcile(r.identity,b);
 }
 @Get('marketing/knowledge/conflicts')
 route12(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.y5.conflicts(r.identity);
 }
 @Post('marketing/knowledge/conflicts')
 route13(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() b:unknown){
  noQuery(q);
  return this.y5.conflictProposal(r.identity,b);
 }
 @Post('marketing/knowledge/conflicts/:id/review')
 route14(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.conflictReview(r.identity,id,b);
 }
 // Close-out Z3 (WF84): governed resolution of a reviewed conflict
 @Post('marketing/knowledge/conflicts/:id/resolve')
 conflictResolve(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.conflictResolve(r.identity,id,b);
 }
 @Post('marketing/knowledge/conflicts/:id/decide')
 conflictDecide(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.conflictDecide(r.identity,id,b);
 }
 @Get('marketing/quality/operations')
 route15(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.y5.quality(r.identity);
 }
 @Post('marketing/quality/cases/:id/root-cause')
 route16(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.rootCause(r.identity,id,b);
 }
 @Post('marketing/quality/cases/:id/effectiveness')
 route17(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.effectiveness(r.identity,id,b);
 }
 @Post('marketing/quality/safety-procedure')
 route18(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() b:unknown){
  noQuery(q);
  return this.y5.safetyProcedure(r.identity,b);
 }
 @Post('marketing/quality/safety-procedure/:id/decide')
 route19(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.safetyDecide(r.identity,id,b);
 }
 @Post('marketing/quality/community/:id/safety')
 route20(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.communitySafety(r.identity,id,b);
 }
 @Get('marketing/loyalty/ledger')
 route21(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.y5.ledger(r.identity);
 }
 @Post('marketing/loyalty/rewards')
 route22(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() b:unknown){
  noQuery(q);
  return this.y5.reward(r.identity,b);
 }
 @Post('marketing/loyalty/rewards/:id/decide')
 route23(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){
  noQuery(q);
  return this.y5.rewardDecision(r.identity,id,b);
 }
}
