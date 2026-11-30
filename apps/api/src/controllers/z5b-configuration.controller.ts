import {Controller,Get,Param,Query,Req} from '@nestjs/common';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService} from '../prisma.service.js';
import {SyntheticAudienceEmailService} from '../synthetic-audience-email.service.js';
import {ConfigReportingService} from '../config-reporting.service.js';
import {readKnowledgeStudio} from '../knowledge-studio.js';
import {Y2ImportOperations} from '../y2-import-operations.js';

@Controller()
export class Z5bConfigurationController {
 private readonly imports:Y2ImportOperations;

 constructor(private readonly db:PrismaService,audience:SyntheticAudienceEmailService,private readonly reports:ConfigReportingService){
  this.imports=new Y2ImportOperations(db,audience);
 }

 @Get('marketing/admin/imports/:id/preview')
 preview(@Req() req:{identity:VerifiedIdentity},@Param('id') id:string,@Query() query:unknown){
  return this.imports.preview(req.identity,id,query);
 }

 @Get('marketing/knowledge/studio')
 studio(@Req() req:{identity:VerifiedIdentity},@Query() query:unknown){
  return readKnowledgeStudio(this.db,req.identity,query);
 }

 @Get('marketing/kpis/custom/:id/history')
 history(@Req() req:{identity:VerifiedIdentity},@Param('id') id:string,@Query() query:unknown){
  return this.reports.kpiHistory(req.identity,id,query);
 }
}
