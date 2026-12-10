import {Body,Controller,Get,Post,Query,Req} from '@nestjs/common';
import {ReconciliationSchedules} from '../metric-reconciliation.js';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService} from '../prisma.service.js';
import {exact} from '../x1-work-planning-domain.js';
import {TrendReviews} from '../trend-review.js';

@Controller()
export class Z4bCadenceController{
 private readonly schedules:ReconciliationSchedules;
 private readonly trendReviews:TrendReviews;

 constructor(db:PrismaService){
  this.schedules=new ReconciliationSchedules(db);
  this.trendReviews=new TrendReviews(db);
 }

 @Get('marketing/work/trend-reviews')
 reviews(@Req() request:{identity:VerifiedIdentity},@Query() query:unknown){
  exact(query??{},[]);
  return this.trendReviews.list(request.identity);
 }

 @Post('marketing/work/trend-reviews')
 submitReview(@Req() request:{identity:VerifiedIdentity},@Query() query:unknown,@Body() body:unknown){
  exact(query??{},[]);
  return this.trendReviews.submit(request.identity,body);
 }

 @Post('marketing/work/trend-reviews/decide')
 decideReview(@Req() request:{identity:VerifiedIdentity},@Query() query:unknown,@Body() body:unknown){
  exact(query??{},[]);
  return this.trendReviews.decide(request.identity,body);
 }

 @Get('marketing/work/reconciliation-schedules')
 list(@Req() request:{identity:VerifiedIdentity},@Query() query:unknown){
  exact(query??{},[]);
  return this.schedules.list(request.identity);
 }

 @Post('marketing/work/reconciliation-schedules')
 save(@Req() request:{identity:VerifiedIdentity},@Query() query:unknown,@Body() body:unknown){
  exact(query??{},[]);
  return this.schedules.save(request.identity,body);
 }
}
