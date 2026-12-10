import type {MarketingHttpRequest} from '../marketing-http.js';
import {Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {CompanyBrandService,ComplianceService,MarketIntelService,QualityService} from '../k6.service.js';

/** Build-24 K6 routes. Fine permissions are enforced in the services; coarse floors in marketing-permissions.ts. */
@Controller()
export class K6Controller{
 constructor(private readonly company:CompanyBrandService,private readonly compliance:ComplianceService,
  private readonly intel:MarketIntelService,private readonly quality:QualityService){}
 // WF44 company setup / marketing context
 @Get('marketing/company/context') context(@Req() r:MarketingHttpRequest){return this.company.context(r.identity)}
 @Post('marketing/company/context') saveContext(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.company.saveContext(r.identity,b)}
 @Post('marketing/company/context/:id/submit') submitContext(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.company.submitContext(r.identity,id)}
 @Post('marketing/company/context/:id/decide') decideContext(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.company.decideContext(r.identity,id,b)}
 // WF50 brand voice and builder
 @Get('marketing/brand-voice') voice(@Req() r:MarketingHttpRequest,@Query('scope') scope:unknown){return this.company.voice(r.identity,scope)}
 @Post('marketing/brand-voice') saveVoice(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.company.saveVoice(r.identity,b)}
 @Post('marketing/brand-voice/:id/submit') submitVoice(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.company.submitVoice(r.identity,id)}
 @Post('marketing/brand-voice/:id/decide') decideVoice(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.company.decideVoice(r.identity,id,b)}
 @Post('marketing/brand-voice/score') scoreVoice(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.company.score(r.identity,b)}
 @Post('marketing/brand-voice/foundation') foundation(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.company.proposeFoundation(r.identity,b)}
 // E40 / WF45 regulated review
 @Get('marketing/compliance/rulebooks') rulebooks(@Req() r:MarketingHttpRequest){return this.compliance.rulebooks(r.identity)}
 @Get('marketing/compliance/rulebooks/starters') starters(@Req() r:MarketingHttpRequest){return this.compliance.starterRulebooks(r.identity)}
 @Get('marketing/compliance/rulebook') rulebook(@Req() r:MarketingHttpRequest,@Query('scope') scope:unknown){return this.compliance.rulebook(r.identity,scope)}
 @Post('marketing/compliance/rulebooks') saveRulebook(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.compliance.saveRulebook(r.identity,b)}
 @Post('marketing/compliance/rulebooks/:id/submit') submitRulebook(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.compliance.submitRulebook(r.identity,id)}
 @Post('marketing/compliance/rulebooks/:id/decide') decideRulebook(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.compliance.decideRulebook(r.identity,id,b)}
 @Get('marketing/compliance/claims') claims(@Req() r:MarketingHttpRequest){return this.compliance.claimRefs(r.identity)}
 @Post('marketing/compliance/claims') addClaim(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.compliance.addClaimRef(r.identity,b)}
 @Post('marketing/compliance/claims/:id/retire') retireClaim(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.compliance.retireClaimRef(r.identity,id,b)}
 @Post('marketing/compliance/check') check(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.compliance.check(r.identity,b)}
 @Get('marketing/compliance/materials') materials(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){return this.compliance.materials(r.identity,q)}
 @Post('marketing/compliance/materials') saveMaterial(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.compliance.saveMaterial(r.identity,b)}
 @Post('marketing/compliance/materials/:id/submit') submitMaterial(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.compliance.submitMaterial(r.identity,id)}
 @Post('marketing/compliance/materials/:id/decide') decideMaterial(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.compliance.decideMaterial(r.identity,id,b)}
 @Post('marketing/compliance/materials/:id/withdraw') withdrawMaterial(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.compliance.withdrawMaterial(r.identity,id,b)}
 @Get('marketing/compliance/materials/:id/annotations') annotations(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.compliance.annotations(r.identity,id)}
 @Post('marketing/compliance/materials/:id/annotations') annotate(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.compliance.annotate(r.identity,id,b)}
 @Post('marketing/compliance/annotations/:id/action') annotationAction(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.compliance.annotationAction(r.identity,id,b)}
 @Get('marketing/compliance/submissions') submissions(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){return this.compliance.submissions(r.identity,q)}
 @Post('marketing/compliance/submissions') recordSubmission(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.compliance.recordSubmission(r.identity,b)}
 @Post('marketing/compliance/submissions/:id/status') submissionStatus(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.compliance.submissionStatus(r.identity,id,b)}
 @Post('marketing/compliance/sweep') sweep(@Req() r:MarketingHttpRequest){return this.compliance.sweep(r.identity)}
 // E44 / WF47 / WF77 trends and competitors
 @Get('marketing/trends') trends(@Req() r:MarketingHttpRequest){return this.intel.trends(r.identity)}
 @Post('marketing/trends/observations') observe(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.intel.record(r.identity,b)}
 @Post('marketing/trends/fast-lane') fastLane(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.intel.fastLane(r.identity,b)}
 @Get('marketing/competitors') competitors(@Req() r:MarketingHttpRequest){return this.intel.competitors(r.identity)}
 // WF63 / WF64 / WF66 quality and safety
 @Get('marketing/quality/cases') cases(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){return this.quality.list(r.identity,q)}
 @Post('marketing/quality/cases') openCase(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.quality.open(r.identity,b)}
 @Post('marketing/quality/cases/:id/transition') moveCase(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.quality.transition(r.identity,id,b)}
 @Post('marketing/quality/safety-intake') safetyIntake(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.quality.safetyIntake(r.identity,b)}
 @Post('marketing/quality/data-checks') dataChecks(@Req() r:MarketingHttpRequest){return this.quality.runDataChecks(r.identity)}
}
