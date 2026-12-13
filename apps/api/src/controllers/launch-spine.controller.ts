// Lane C: the launch loop's hand-off read. One server call answers where a campaign is and what comes next.
import {Body,Controller,Get,Param,Post,Req} from '@nestjs/common';
import {PrismaService} from '../prisma.service.js';
import {CampaignService} from '../campaign.service.js';
import {LaunchSpineOperations} from '../launch-spine/launch-spine.js';
import type {MarketingHttpRequest} from '../marketing-http.js';

@Controller()
export class LaunchSpineController{
 private readonly spine:LaunchSpineOperations;
 constructor(db:PrismaService,campaigns:CampaignService){this.spine=new LaunchSpineOperations(db,campaigns);}
 @Get('marketing/launch-spine/:campaignId/next')
 next(@Req() req:MarketingHttpRequest,@Param('campaignId') campaignId:string){return this.spine.next(req.identity,campaignId);}
 @Post('marketing/launch-spine/:campaignId/advance')
 advance(@Req() req:MarketingHttpRequest,@Param('campaignId') campaignId:string,@Body() b:unknown){return this.spine.advance(req.identity,campaignId,b);}
 @Post('marketing/launch-spine/:campaignId/production')
 startProduction(@Req() req:MarketingHttpRequest,@Param('campaignId') campaignId:string,@Body() b:unknown){return this.spine.startProduction(req.identity,campaignId,b);}
 @Post('marketing/launch-spine/:campaignId/review')
 submitForReview(@Req() req:MarketingHttpRequest,@Param('campaignId') campaignId:string,@Body() b:unknown){return this.spine.submitForReview(req.identity,campaignId,b);}
 @Post('marketing/launch-spine/:campaignId/schedule')
 schedule(@Req() req:MarketingHttpRequest,@Param('campaignId') campaignId:string,@Body() b:unknown){return this.spine.schedule(req.identity,campaignId,b);}
 @Post('marketing/launch-spine/:campaignId/report')
 report(@Req() req:MarketingHttpRequest,@Param('campaignId') campaignId:string,@Body() b:unknown){return this.spine.report(req.identity,campaignId,b);}
}
