import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {WorkflowStudioService} from '../workflow-studio.service.js';

function noQuery(q:Record<string,unknown>){
 if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
}

/** Close-out K9: Workflow Studio, Blueprint Studio, agent teams and run supervision. */
@Controller()
export class K9Controller{
 constructor(private readonly studio:WorkflowStudioService){}
 @Get('marketing/studio')
 overview(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.studio.overview(r.identity);}
 @Post('marketing/studio/compile')
 compile(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.studio.compile(r.identity,b);}
 @Post('marketing/studio/drafts')
 save(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.studio.saveDraft(r.identity,b);}
 @Post('marketing/studio/drafts/:id/compile')
 compileDraft(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.studio.compileDraft(r.identity,id,b);}
 // Close-out round 2 (WF28): chat-to-team assembly from a WF79 conversation.
 @Post('marketing/studio/teams/from-conversation')
 teamFromConversation(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.studio.teamFromConversation(r.identity,b);}
 @Get('marketing/studio/runs')
 runs(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.studio.runs(r.identity);}
 @Post('marketing/studio/runs/:id/control')
 control(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.studio.control(r.identity,id,b);}
 // Close-out Z2: per-step supervision and moving a run to a newer release.
 @Post('marketing/studio/runs/:id/steps')
 steps(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.studio.stepControl(r.identity,id,b);}
 @Post('marketing/studio/runs/:id/migrate')
 migrate(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.studio.migrateRun(r.identity,id,b);}
}
