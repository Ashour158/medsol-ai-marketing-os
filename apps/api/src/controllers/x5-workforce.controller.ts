import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {AgentService} from '../agent.service.js';
import {BrainRunLedgerService} from '../brain-run-ledger.service.js';
import {MarketingLearningService} from '../marketing-learning.service.js';
import {PrismaService,withMarketingTenant} from '../prisma.service.js';
import {authorize,exact,str,integer,identifier,choice,offline,list,canonicalAgent,date} from '../x1-work-planning-domain.js';
import {randomUUID} from 'node:crypto';
function noQuery(q:Record<string,unknown>){if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');}
@Controller()
export class X5WorkforceController{
 constructor(private readonly agents:AgentService,private readonly runs:BrainRunLedgerService,private readonly learning:MarketingLearningService,private readonly db:PrismaService){}
 @Get('marketing/workforce') async route1(@Req() r:any,@Query() q:Record<string,unknown>){noQuery(q);return this.runs.workforceOperations().home(r.identity);}
 @Post('marketing/workforce/profiles') async route2(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.agents.workforceOperations().saveProfile(r.identity,b);}
 @Post('marketing/workforce/profiles/:id/submit') async route3(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.agents.workforceOperations().qualification(r.identity,id,b,false);}
 @Post('marketing/workforce/profiles/:id/decide') async route4(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.agents.workforceOperations().qualification(r.identity,id,b,true);}
 @Post('marketing/workforce/profiles/:id/pause') async route5(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.agents.workforceOperations().pause(r.identity,id,b);}
 @Post('marketing/workforce/examples') async route6(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.learning.workforceOperations().teach(r.identity,b);}
 @Post('marketing/workforce/examples/:id/decide') async route7(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.learning.workforceOperations().exampleReview(r.identity,id,b);}
 @Post('marketing/workforce/threads') async route8(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.runs.workforceOperations().thread(r.identity,b);}
 @Post('marketing/workforce/threads/:id/messages') async route9(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.runs.workforceOperations().message(r.identity,id,b);}
 // Close-out Z2 (WF79): group conversation participants
 @Post('marketing/workforce/threads/:id/participants') async threadParticipants(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.runs.workforceOperations().participants(r.identity,id,b);}
 @Post('marketing/workforce/messages/:id/confirm') async route10(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.runs.workforceOperations().confirmTask(r.identity,id,b);}
 @Get('marketing/workforce/performance') async route11(@Req() r:any,@Query() q:Record<string,unknown>){noQuery(q);return this.agents.workforceOperations().performance(r.identity);}
 @Post('marketing/workforce/runs/:id/cancel') async route12(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);const v=exact(b,['reason']);await withMarketingTenant(this.db,r.identity.organizationId,tx=>authorize(tx,r.identity,'workforce:manage'));return this.runs.cancelPending(r.identity.organizationId,id,r.identity.userId,v.reason);}
 @Get('marketing/knowledge/documents') async route13(@Req() r:any,@Query() q:Record<string,unknown>){noQuery(q);await withMarketingTenant(this.db,r.identity.organizationId,tx=>authorize(tx,r.identity,'knowledge:view'));return {documents:await this.learning.knowledgeDocuments(r.identity.organizationId,r.identity),...offline};}
 @Post('marketing/knowledge/documents') async route14(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);const v=exact(b,['fileName','mediaType','text','agentScope','expiresAt']);choice(v.mediaType,['text/plain','text/markdown','text/csv'] as const);const scope=list(v.agentScope,x=>{const a=identifier(x);if(!canonicalAgent(a))throw new BadRequestException('Canonical agent scope required');return a;},13);if(new Set(scope).size!==scope.length)throw new BadRequestException('Duplicate agent scope');await withMarketingTenant(this.db,r.identity.organizationId,tx=>authorize(tx,r.identity,'knowledge:manage'));return this.learning.ingestKnowledge(r.identity.organizationId,r.identity,{sourceKey:'document-'+randomUUID(),title:str(v.fileName,200),text:str(v.text,24000),accessMode:scope.length?'AGENT_SCOPED':'REVIEWERS_ONLY',agentScope:scope,expiresAt:date(v.expiresAt).toISOString()});}
 @Post('marketing/knowledge/documents/:id/review') async route15(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);const v=exact(b,['decision','reason']);await withMarketingTenant(this.db,r.identity.organizationId,tx=>authorize(tx,r.identity,'knowledge:manage'));return this.learning.reviewKnowledge(r.identity.organizationId,r.identity,id,v.decision,v.reason);}
 @Post('marketing/knowledge/documents/:id/revoke') async route16(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);const v=exact(b,['reason']);await withMarketingTenant(this.db,r.identity.organizationId,tx=>authorize(tx,r.identity,'knowledge:manage'));return this.learning.revokeKnowledge(r.identity.organizationId,r.identity,id,v.reason);}
}
