import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService} from '../prisma.service.js';
import {Y3WorkOperations} from '../y3-work-operations.js';
import {Y3FinanceOperations} from '../y3-finance-operations.js';
import {reassignPendingGate} from '../y3-gate-reassignment.js';
import {exact} from '../x1-work-planning-domain.js';
@Controller()
export class Y3WorkFinanceController{
 private readonly work:Y3WorkOperations;
 private readonly finance:Y3FinanceOperations;
 constructor(private readonly db:PrismaService){
  this.work=new Y3WorkOperations(db);
  this.finance=new Y3FinanceOperations(db);
 }
 @Get('marketing/work/recurrence')
 route0(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.work.list(r.identity);
 }
 @Post('marketing/work/recurrence')
 route1(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.work.saveRule(r.identity,body);
 }
 @Post('marketing/work/recurrence/:id/action')
 route2(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.work.generate(r.identity,id,body);
 }
 @Post('marketing/work/requests/:id/delivery')
 route3(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.work.requestAction(r.identity,id,body);
 }
 @Get('marketing/plans/finance-depth')
 route4(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.plans(r.identity);
 }
 @Post('marketing/plans/amendments')
 route5(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.amendment(r.identity,body);
 }
 @Post('marketing/plans/amendments/:id/decide')
 route6(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.amendmentDecision(r.identity,id,body);
 }
 @Post('marketing/plans/scenarios')
 route7(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.scenario(r.identity,body);
 }
 @Post('marketing/plans/scenarios/:id/decide')
 route8(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.scenarioDecision(r.identity,id,body);
 }
 @Post('marketing/plans/fx-preview')
 route9(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.fx(r.identity,body);
 }
 @Post('marketing/plans/purchases/:id/reconcile')
 route10(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.purchaseEntry(r.identity,id,body);
 }
 @Get('marketing/goals/history')
 route11(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.kpis(r.identity);
 }
 @Post('marketing/goals/rollup')
 route12(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.kpiRollup(r.identity,body);
 }
 @Post('marketing/goals/monthly-review')
 route13(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.monthlyReview(r.identity,body);
 }
 @Get('marketing/launches/readiness')
 route14(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.launches(r.identity);
 }
 @Post('marketing/launches/:id/territory-action')
 route15(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.launchAction(r.identity,id,body);
 }
 @Post('marketing/plans/closeouts/:id/archive')
 route16(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  exact(body,[]);
  return this.finance.archive(r.identity,id);
 }
 @Post('marketing/work/gates/:id/reassign')
 reassign(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return reassignPendingGate(this.db,r.identity,id,body);
 }
 @Post('marketing/plans/closeouts/:id/lessons')
 lessons(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.finance.lessons(r.identity,id,body);
 }
}
