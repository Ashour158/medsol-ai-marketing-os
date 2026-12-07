// Blueprint: WF92
import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Module,Param,Post,Query,Req} from '@nestjs/common';
import {AdsLaunchService} from '../ads-launch.service.js';

const noQuery=(q:Record<string,unknown>)=>{if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');};
/** WF92 paid ads launch and budget rules. Permissions are enforced in AdsLaunchService (and by the route map). */
@Controller()
export class GrowthAdsController{
 constructor(private readonly ads:AdsLaunchService){}
 @Get('marketing/growth/ads') overview(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.ads.overview(r.identity);}
 @Post('marketing/growth/ads/launches') create(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.ads.createLaunch(r.identity,b);}
 @Post('marketing/growth/ads/launches/:id/decide') decide(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.ads.decideLaunch(r.identity,id,b);}
 @Post('marketing/growth/ads/launches/:id/launch') launch(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.ads.launch(r.identity,id,b);}
 @Post('marketing/growth/ads/rules') rule(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.ads.createRule(r.identity,b);}
 @Post('marketing/growth/ads/rules/:id/decide') decideRule(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.ads.decideRule(r.identity,id,b);}
 @Post('marketing/growth/ads/rules/:id/evaluate') evaluate(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.ads.evaluate(r.identity,id,b);}
 @Post('marketing/growth/ads/moves/:id/decide') decideMove(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.ads.decideMove(r.identity,id,b);}
 @Post('marketing/growth/ads/moves/:id/reverse') reverse(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.ads.reverseMove(r.identity,id,b);}
}

/** WF92 module: the lead adds GrowthAdsModule to AppModule imports (PrismaService comes from the global providers module). */
@Module({controllers:[GrowthAdsController],providers:[AdsLaunchService]})
export class GrowthAdsModule{}
