import type {MarketingHttpRequest} from '../marketing-http.js';
import {Body,Controller,Get,Param,Post,Req} from '@nestjs/common';
import {CampaignStrategyService} from '../campaign-strategy.service.js';

/** Close-out round 2 (E06): campaign strategy plans. */
@Controller()
export class C2StrategyController{
 constructor(private readonly strategy:CampaignStrategyService){}
 @Get('marketing/campaigns/:id/strategy') state(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.strategy.state(r.identity,id);}
 @Post('marketing/campaigns/:id/strategy') save(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.strategy.save(r.identity,id,b);}
 @Get('marketing/campaigns/:id/strategy/results-proposal') results(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.strategy.resultsProposal(r.identity,id);}
 @Post('marketing/campaigns/:id/strategy/results-proposal') draftResults(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.strategy.draftFromResults(r.identity,id);}
 @Post('marketing/campaigns/:id/strategy/:pid/submit') submit(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Param('pid') pid:string){return this.strategy.submit(r.identity,id,pid);}
 @Post('marketing/campaigns/:id/strategy/:pid/decide') decide(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Param('pid') pid:string,@Body() b:unknown){return this.strategy.decide(r.identity,id,pid,b);}
}
