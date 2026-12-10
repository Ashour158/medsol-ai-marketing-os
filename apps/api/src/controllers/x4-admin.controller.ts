import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {SettingsService} from '../settings.service.js';
import {MarketingIncidentResponseService} from '../marketing-incident-response.service.js';
function noQuery(q:Record<string,unknown>){if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');}
@Controller()
export class X4AdminController{
 constructor(private readonly settings:SettingsService,private readonly incident:MarketingIncidentResponseService){}
 @Get('marketing/admin/kits') async route1(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.settings.configurationOperations().configuration(r.identity);}
 @Post('marketing/admin/kits/preview') async route2(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.settings.configurationOperations().kitPreview(r.identity,b);}
 @Post('marketing/admin/fields') async route3(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.settings.configurationOperations().saveField(r.identity,b);}
 @Post('marketing/admin/forms/preview') async route4(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.settings.configurationOperations().formPreview(r.identity,b);}
 @Post('marketing/admin/releases') async route5(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.settings.configurationOperations().package(r.identity,b);}
 @Post('marketing/admin/releases/:id/submit') async route6(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.settings.configurationOperations().packageReview(r.identity,id,b,false);}
 @Post('marketing/admin/releases/:id/decide') async route7(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.settings.configurationOperations().packageReview(r.identity,id,b,true);}
 @Post('marketing/admin/imports/preview') async route8(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.settings.configurationOperations().imports(r.identity,b);}
 @Get('marketing/support') async route9(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.incident.supportOperations().support(r.identity);}
 @Post('marketing/support') async route10(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.incident.supportOperations().raise(r.identity,b);}
 @Post('marketing/support/:id/action') async route11(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.incident.supportOperations().ticketAction(r.identity,id,b);}
}
