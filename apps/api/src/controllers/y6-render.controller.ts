import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {Y6RenderingService} from '../y6-rendering.service.js';

function noQuery(q:Record<string,unknown>){
 if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
}

/** Close-out Y6: collateral export, media render, rights attachments and the rendered-file store. */
@Controller()
export class Y6RenderController{
 constructor(private readonly svc:Y6RenderingService){}
 @Post('marketing/collateral/:id/render')
 renderCollateral(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.renderCollateral(r.identity,id,b);}
 @Get('marketing/renders')
 renders(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.svc.renders(r.identity);}
 @Get('marketing/renders/:id')
 download(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string){noQuery(q);return this.svc.download(r.identity,id);}
 @Post('marketing/media/edit-proposals/:id/render')
 renderMedia(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.renderMedia(r.identity,id,b);}
 @Post('marketing/ugc/expiry-sweep')
 sweep(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.svc.expirySweep(r.identity,b);}
 @Post('marketing/ugc/:id/attach')
 attach(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.attach(r.identity,id,b);}
 // Close-out Z3: where an asset (all its revisions) is used across owners
 @Get('marketing/assets/:id/where-used')
 assetWhereUsed(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string){noQuery(q);return this.svc.assetWhereUsed(r.identity,id);}
 @Get('marketing/ugc/:id/where-used')
 whereUsed(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string){noQuery(q);return this.svc.whereUsed(r.identity,id);}
}
