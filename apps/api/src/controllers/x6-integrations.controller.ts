import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {PlatformIntegrationHubService} from '../platform-integration-hub.service.js';
import {SyntheticConversionService} from '../synthetic-conversion.service.js';
import {MarketingLearningService} from '../marketing-learning.service.js';
import {MarketingPerformanceService} from '../marketing-performance.service.js';
import {SyntheticAudienceEmailService} from '../synthetic-audience-email.service.js';
import {PrismaService,withMarketingTenant} from '../prisma.service.js';
import {EducationJourneyOperations} from '../wf68-education-journeys.js';
import {SourceAuthorityService} from '../source-authority.service.js';
import {authorize,exact,str,integer,identifier,choice,offline} from '../x1-work-planning-domain.js';
function noQuery(q:Record<string,unknown>){if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');}
@Controller()
export class X6IntegrationsController{
 constructor(private readonly hub:PlatformIntegrationHubService,private readonly conversion:SyntheticConversionService,private readonly learning:MarketingLearningService,private readonly performance:MarketingPerformanceService,private readonly email:SyntheticAudienceEmailService,private readonly db:PrismaService){}
 @Get('marketing/connections') async route1(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.hub.channelOperations().connections(r.identity);}
 @Post('marketing/connections/:id/submit') async route2(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.hub.channelOperations().connectionReview(r.identity,id,b,false);}
 @Post('marketing/connections/:id/decide') async route3(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.hub.channelOperations().connectionReview(r.identity,id,b,true);}
 @Post('marketing/connections/:id/revoke') async route4(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);const v=exact(b,['expectedVersion','reason']);await withMarketingTenant(this.db,r.identity.organizationId,tx=>authorize(tx,r.identity,'integrations:manage'));return this.hub.change(r.identity.organizationId,r.identity.userId,id,v.expectedVersion,'REVOKE',v.reason);}
 @Get('marketing/ai-providers') async route5(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.hub.channelOperations().providers(r.identity);}
 @Post('marketing/ai-providers/benchmark') async route6(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.hub.channelOperations().benchmark(r.identity,b);}
 @Get('marketing/leads') async route7(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.conversion.channelOperations().leads(r.identity);}
 @Post('marketing/leads') async route8(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.conversion.channelOperations().lead(r.identity,b);}
 @Post('marketing/leads/:id/action') async route9(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.conversion.channelOperations().leadAction(r.identity,id,b);}
 @Get('marketing/web') async route10(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.learning.channelOperations().web(r.identity);}
 @Post('marketing/web/snapshots') async route11(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.learning.channelOperations().snapshot(r.identity,b);}
 @Post('marketing/web/snapshots/:id/task') async route12(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.learning.channelOperations().webTask(r.identity,id,b);}
 @Get('marketing/ads') async route13(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.performance.channelOperations().ads(r.identity);}
 @Post('marketing/ads/proposals') async route14(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.performance.channelOperations().adProposal(r.identity,b);}
 @Post('marketing/ads/proposals/:id/decide') async route15(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.performance.channelOperations().adDecision(r.identity,id,b);}
 @Post('marketing/education/preview') async route16(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.email.channelOperations().education(r.identity,b);}
 // Part XV WF68 persisted education journeys (simulated delivery)
 @Get('marketing/education/journeys') async route17(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return new EducationJourneyOperations(this.db).list(r.identity);}
 @Post('marketing/education/journeys') async route18(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return new EducationJourneyOperations(this.db).create(r.identity,b);}
 @Post('marketing/education/journeys/:id/action') async route19(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return new EducationJourneyOperations(this.db).act(r.identity,id,b);}
 // E09/E20 source authority: one record per provider or finance source, decided in the approvals inbox.
 // The list returns each source's state through the same read the engines use, never the raw rows.
 @Get('marketing/source-authority') async route20(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return new SourceAuthorityService(this.db).list(r.identity);}
 @Post('marketing/source-authority/:sourceId/request') async route21(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('sourceId') sourceId:string,@Body() b:unknown){noQuery(q);return new SourceAuthorityService(this.db).request(r.identity,sourceId,b);}
 @Post('marketing/source-authority/:sourceId/withdraw') async route22(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('sourceId') sourceId:string,@Body() b:unknown){noQuery(q);return new SourceAuthorityService(this.db).withdraw(r.identity,sourceId,b);}
}
