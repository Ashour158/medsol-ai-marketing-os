// Lane C: the launch loop's hand-off read. One server call answers where a campaign is and what comes next.
import {Controller,Get,Param,Req} from '@nestjs/common';
import {PrismaService} from '../prisma.service.js';
import {LaunchSpineOperations} from '../launch-spine/launch-spine.js';
import type {MarketingHttpRequest} from '../marketing-http.js';

@Controller()
export class LaunchSpineController{
 private readonly spine:LaunchSpineOperations;
 constructor(db:PrismaService){this.spine=new LaunchSpineOperations(db);}
 @Get('marketing/launch-spine/:campaignId/next')
 next(@Req() req:MarketingHttpRequest,@Param('campaignId') campaignId:string){return this.spine.next(req.identity,campaignId);}
}
