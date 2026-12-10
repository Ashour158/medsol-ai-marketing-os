import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {CreativeAssetService} from '../creative-asset.service.js';
function noQuery(q:Record<string,unknown>){if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');}
@Controller()
export class X3CreativeController{
 constructor(private readonly creative:CreativeAssetService){}
 @Get('marketing/collateral') async route1(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.creative.creativeOperations().collateral(r.identity);}
 @Post('marketing/collateral') async route2(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.creative.creativeOperations().save(r.identity,b);}
 @Get('marketing/collateral/:id/preview') async route3(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string){noQuery(q);return this.creative.creativeOperations().preview(r.identity,id);}
 @Post('marketing/collateral/:id/submit') async route4(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.creative.creativeOperations().collateralReview(r.identity,id,b,false);}
 @Post('marketing/collateral/:id/decide') async route5(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.creative.creativeOperations().collateralReview(r.identity,id,b,true);}
 @Get('marketing/ugc') async route6(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.creative.creativeOperations().rights(r.identity);}
 @Post('marketing/ugc') async route7(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.creative.creativeOperations().discover(r.identity,b);}
 @Post('marketing/ugc/:id/grant') async route8(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.creative.creativeOperations().grant(r.identity,id,b);}
 @Post('marketing/ugc/:id/decide') async route9(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.creative.creativeOperations().rightsDecision(r.identity,id,b);}
 @Post('marketing/ugc/:id/withdraw') async route10(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.creative.creativeOperations().withdraw(r.identity,id,b);}
 @Get('marketing/media/edit-proposals') async route11(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.creative.creativeOperations().media(r.identity);}
 @Post('marketing/media/edit-proposals') async route12(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.creative.creativeOperations().proposeEdit(r.identity,b);}
}
