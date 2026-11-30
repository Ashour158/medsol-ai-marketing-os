import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService} from '../prisma.service.js';
import {MarketingLearningService} from '../marketing-learning.service.js';
import {SyntheticAudienceEmailService} from '../synthetic-audience-email.service.js';
import {Y2AdminOperations} from '../y2-admin-operations.js';
import {Y2KitOperations} from '../y2-kit-operations.js';
import {Y2ImportOperations} from '../y2-import-operations.js';
@Controller()
export class Y2AdminController{
 private readonly admin:Y2AdminOperations;
 private readonly kits:Y2KitOperations;
 private readonly imports:Y2ImportOperations;
 constructor(db:PrismaService,learning:MarketingLearningService,audience:SyntheticAudienceEmailService){
  this.admin=new Y2AdminOperations(db,learning);
  this.kits=new Y2KitOperations(db);
  this.imports=new Y2ImportOperations(db,audience);
 }
 @Get('marketing/admin/kits/installations')
 route0(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.kits(r.identity);
 }
 @Post('marketing/admin/kits/installations')
 route1(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.kits.propose(r.identity,body);
 }
 @Post('marketing/admin/kits/installations/:id/decide')
 route2(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.kits.decide(r.identity,id,body);
 }
 @Get('marketing/admin/imports')
 route3(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.imports.list(r.identity);
 }
 @Post('marketing/admin/imports')
 route4(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.imports.stage(r.identity,body);
 }
 @Post('marketing/admin/imports/:id/action')
 route5(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.imports.action(r.identity,id,body);
 }
 @Get('marketing/admin/subscription')
 route6(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.entitlement(r.identity);
 }
 @Post('marketing/admin/subscription')
 route7(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.entitlement(r.identity,body);
 }
 @Get('marketing/admin/subscription/invoices')
 manualInvoices(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.manualInvoices(r.identity);
 }
 @Post('marketing/admin/subscription/invoices')
 recordManualInvoice(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.manualInvoices(r.identity,body);
 }
 @Get('marketing/admin/subscription/deletion')
 route8(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.deletion(r.identity);
 }
 @Post('marketing/admin/subscription/deletion')
 route9(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.deletion(r.identity,body);
 }
 @Post('marketing/admin/subscription/deletion/:id/decide')
 route10(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.decideDeletion(r.identity,id,body);
 }
 @Post('marketing/admin/subscription/export')
 route11(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.exportData(r.identity,body);
 }
 @Get('marketing/admin/sla/calendar')
 route12(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.calendar(r.identity);
 }
 @Post('marketing/admin/sla/calendar')
 route13(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.calendar(r.identity,body);
 }
 @Post('marketing/support/:id/sla-exception')
 route14(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.exception(r.identity,id,body);
 }
 @Get('marketing/support/:id/diagnostics')
 route15(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.diagnostics(r.identity,id);
 }
 @Get('marketing/knowledge/documents/vault')
 route16(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.vault(r.identity);
 }
 @Post('marketing/knowledge/documents/vault')
 route17(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.upload(r.identity,body);
 }
 @Get('marketing/knowledge/documents/vault/:id/download')
 route18(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.download(r.identity,id);
 }
 @Post('marketing/knowledge/documents/vault/:id/ingest')
 route19(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.admin.ingest(r.identity,id,body);
 }
}
