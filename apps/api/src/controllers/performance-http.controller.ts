import {DashboardService} from '../dashboard.service.js';
import {SyntheticConversionService} from '../synthetic-conversion.service.js';
import {ReportingService} from '../reporting.service.js';
import {reportCsv} from '../report-catalog.js';
import {MarketingPerformanceService} from '../marketing-performance.service.js';
import {MeasurementSyncService} from '../connectors/measurement-sync.service.js';
import {Body,Controller,Get,Post,Param,Req} from '@nestjs/common';
import type {MarketingHttpRequest,MarketingHttpBody} from '../marketing-http.js';

@Controller()
export class PerformanceHttpController {
 constructor(
  private readonly performance:MarketingPerformanceService,
  private readonly conversion:SyntheticConversionService,
  private readonly reporting:ReportingService,
  private readonly dashboards:DashboardService,
  private readonly measurementSync:MeasurementSyncService,
 ){}

 @Post('marketing/performance/experiments')
 proposeExperiment(@Req() req:MarketingHttpRequest,@Body() b:unknown){
  return this.performance.proposeExperiment(req.identity.organizationId,req.identity,b);
 }

 @Get('marketing/performance/experiments/:id')
 experimentReport(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  return this.performance.experimentReport(req.identity.organizationId,req.identity,id);
 }

 @Get('marketing/performance/forms')
 conversionForms(@Req() req:MarketingHttpRequest){
  return this.conversion.list(req.identity.organizationId,req.identity,req.query?.campaignId);
 }

 @Post('marketing/performance/forms')
 conversionFormCreate(@Req() req:MarketingHttpRequest,@Body() b:unknown){
  return this.conversion.create(req.identity.organizationId,req.identity,b);
 }

 @Post('marketing/performance/forms/:id/submit')
 conversionSubmit(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){
  return this.conversion.submit(req.identity.organizationId,req.identity,id,b);
 }

 @Post('marketing/performance/submissions/:id/qualification')
 conversionQualification(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){
  return this.conversion.qualify(req.identity.organizationId,req.identity,id,b);
 }

 @Get('marketing/dashboards/executive')
 dashboard0(@Req() req:MarketingHttpRequest){return this.dashboards.read(req.identity,'executive',req.query)}

 @Get('marketing/dashboards/campaigns')
 dashboard1(@Req() req:MarketingHttpRequest){return this.dashboards.read(req.identity,'campaigns',req.query)}

 @Get('marketing/dashboards/approvals')
 dashboard2(@Req() req:MarketingHttpRequest){return this.dashboards.read(req.identity,'approvals',req.query)}

 @Get('marketing/dashboards/workload')
 dashboard3(@Req() req:MarketingHttpRequest){return this.dashboards.read(req.identity,'workload',req.query)}

 @Get('marketing/dashboards/ai-usage')
 dashboard4(@Req() req:MarketingHttpRequest){return this.dashboards.read(req.identity,'ai-usage',req.query)}

 @Get('marketing/dashboards/layouts')
 dashboardLayouts(@Req() req:MarketingHttpRequest){return this.dashboards.layouts(req.identity)}

 @Post('marketing/dashboards/layouts')
 saveDashboard(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.dashboards.save(req.identity,b)}

 @Post('marketing/dashboards/layouts/shared')
 shareDashboard(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.dashboards.save(req.identity,b,true)}

 @Get('marketing/reports')
 reportCatalog(@Req() req:MarketingHttpRequest){return this.reporting.catalog(req.identity)}

 @Get('marketing/reports/schedules')
 reportSchedules(@Req() req:MarketingHttpRequest){return this.reporting.listSchedules(req.identity)}

 @Post('marketing/reports/schedules')
 createReportSchedule(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.reporting.createSchedule(req.identity,b)}

 @Post('marketing/reports/schedules/:id/disable')
 disableReportSchedule(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.reporting.disableSchedule(req.identity,id)}

 // Part XV C9c (WF75): report templates (declared before the :id report routes).
 @Get('marketing/reports/templates')
 reportTemplates(@Req() req:MarketingHttpRequest){return this.reporting.listTemplates(req.identity)}

 @Post('marketing/reports/templates')
 createReportTemplate(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.reporting.createTemplate(req.identity,b)}

 @Post('marketing/reports/templates/:id/action')
 reportTemplateAction(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.reporting.templateAction(req.identity,id,b)}

 @Get('marketing/reports/templates/:id/run')
 runReportTemplate(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.reporting.runTemplate(req.identity,id,req.query)}

 @Get('marketing/reports/:id/csv')
 async reportCsvExport(@Req() req:MarketingHttpRequest,@Param('id') id:string){
  const r=await this.reporting.run(req.identity,id,req.query);
  return{organizationId:r.organizationId,filename:r.reportId+'-'+r.from+'-to-'+r.to+'.csv',contentType:'text/csv',csv:reportCsv(r),mutatesState:false};
 }

 @Get('marketing/reports/:id')
 runReport(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.reporting.run(req.identity,id,req.query)}

 @Get('marketing/performance/observations')
 performanceObservations(@Req() req:MarketingHttpRequest){return this.performance.list(req.identity.organizationId)}

 @Get('marketing/performance/campaigns/:id')
 performanceCampaign(@Param('id') id:string,@Req() req:MarketingHttpRequest){return this.performance.summary(req.identity.organizationId,id)}

 @Post('marketing/performance/ingest')
 ingestPerformance(@Body() b:MarketingHttpBody,@Req() req:MarketingHttpRequest){return this.performance.ingest(req.identity.organizationId,req.identity.userId,b)}

 @Post('marketing/performance/review')
 reviewPerformance(@Body() b:{observationId:string;rationale:string},@Req() req:MarketingHttpRequest){return this.performance.review(req.identity.organizationId,req.identity.userId,b?.observationId,b?.rationale)}

 @Post('marketing/performance/connector-sync')
 measurementConnectorSync(@Body() b:unknown,@Req() req:MarketingHttpRequest){return this.measurementSync.sync(req.identity,b)}
}
