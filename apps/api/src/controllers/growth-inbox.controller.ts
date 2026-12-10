// Blueprint: WF93
import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Module,Param,Post,Query,Req} from '@nestjs/common';
import {SocialInboxService} from '../social-inbox.service.js';

/** WF93 unified social inbox. Permissions are enforced in SocialInboxService (and by the route map). */
@Controller()
export class GrowthInboxController{
 constructor(private readonly inbox:SocialInboxService){}
 @Get('marketing/growth/inbox/threads') threads(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){
  if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
  return this.inbox.list(r.identity);
 }
 @Post('marketing/growth/inbox/sync') sync(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.inbox.sync(r.identity,b);}
 @Post('marketing/growth/inbox/threads/:id/tag') tag(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.inbox.tag(r.identity,id,b);}
 @Post('marketing/growth/inbox/threads/:id/reply') reply(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.inbox.reply(r.identity,id,b);}
 @Post('marketing/growth/inbox/templates') create(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.inbox.createTemplate(r.identity,b);}
 @Post('marketing/growth/inbox/templates/:id/submit') submit(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.inbox.templateAction(r.identity,id,'submit',b);}
 @Post('marketing/growth/inbox/templates/:id/decide') decide(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.inbox.templateAction(r.identity,id,'decide',b);}
 @Post('marketing/growth/inbox/templates/:id/retire') retire(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.inbox.templateAction(r.identity,id,'retire',b);}
}

/** WF93 module: the lead adds GrowthInboxModule to AppModule imports (PrismaService comes from the global providers module). */
@Module({controllers:[GrowthInboxController],providers:[SocialInboxService]})
export class GrowthInboxModule{}
