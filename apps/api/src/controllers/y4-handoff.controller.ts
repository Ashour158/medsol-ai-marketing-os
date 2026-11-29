import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService} from '../prisma.service.js';
import {Y4HandoffOperations} from '../y4-handoff-operations.js';
function noQuery(q:Record<string,unknown>){if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');}
@Controller()
export class Y4HandoffController{
 private readonly ops:Y4HandoffOperations;
 constructor(db:PrismaService){this.ops=new Y4HandoffOperations(db);}
 @Get('marketing/events/handoffs')
 EventsRead(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);return this.ops.list(r.identity,'events');
 }
 @Post('marketing/events/handoffs')
 EventsWrite(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  noQuery(q);return this.ops.create(r.identity,'events',body);
 }
 @Post('marketing/events/handoffs/:id/accept')
 EventsWriteidaccept(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  noQuery(q);return this.ops.accept(r.identity,'events',id,body);
 }
 @Get('marketing/events/handoffs/:id/budget')
 EventsReadidbudget(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string){
  noQuery(q);return this.ops.budget(r.identity,'events',id);
 }
 @Get('marketing/field/handoffs')
 FieldRead(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);return this.ops.list(r.identity,'field');
 }
 @Post('marketing/field/handoffs')
 FieldWrite(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  noQuery(q);return this.ops.create(r.identity,'field',body);
 }
 @Post('marketing/field/handoffs/:id/accept')
 FieldWriteidaccept(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  noQuery(q);return this.ops.accept(r.identity,'field',id,body);
 }
 @Get('marketing/field/handoffs/:id/budget')
 FieldReadidbudget(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string){
  noQuery(q);return this.ops.budget(r.identity,'field',id);
 }
 @Get('marketing/engagements/handoffs')
 EngagementsRead(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);return this.ops.list(r.identity,'engagements');
 }
 @Post('marketing/engagements/handoffs')
 EngagementsWrite(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  noQuery(q);return this.ops.create(r.identity,'engagements',body);
 }
 @Post('marketing/engagements/handoffs/:id/accept')
 EngagementsWriteidaccept(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  noQuery(q);return this.ops.accept(r.identity,'engagements',id,body);
 }
 @Get('marketing/engagements/handoffs/:id/budget')
 EngagementsReadidbudget(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string){
  noQuery(q);return this.ops.budget(r.identity,'engagements',id);
 }
 @Get('marketing/engagements/transparency-summary')
 transparency(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){noQuery(q);return this.ops.transparency(r.identity);}
}
