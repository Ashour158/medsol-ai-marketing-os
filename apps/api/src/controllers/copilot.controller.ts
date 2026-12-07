// Blueprint: WF96
import type {MarketingHttpBody,MarketingHttpRequest} from '../marketing-http.js';
import {Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {CopilotService} from '../copilot.service.js';

/** v2.8 Part XIV WF96 marketing co-pilot. Drafts and advisory review only; nothing is approved, published, sent or spent. */
@Controller()
export class CopilotController{
 constructor(private readonly copilot:CopilotService){}
 @Get('marketing/copilot/status') status(@Req() r:MarketingHttpRequest){return this.copilot.status(r.identity);}
 @Get('marketing/copilot/conversations') list(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){return this.copilot.list(r.identity,q);}
 @Post('marketing/copilot/conversations') start(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.copilot.start(r.identity,b);}
 @Get('marketing/copilot/conversations/:id') get(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.copilot.get(r.identity,id);}
 @Post('marketing/copilot/conversations/:id/messages') post(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.copilot.post(r.identity,id,b);}
 @Post('marketing/copilot/conversations/:id/save-draft') save(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.copilot.saveDraft(r.identity,id,b);}
 @Post('marketing/copilot/review') review(@Req() r:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.copilot.review(r.identity,b);}
}
