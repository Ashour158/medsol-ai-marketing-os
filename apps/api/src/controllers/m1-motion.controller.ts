import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {MotionStudioService} from '../motion-studio.service.js';

function noQuery(q:Record<string,unknown>){
 if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
}

/** Close-out M1: the in-house Motion Studio (storyboards, review, offline rendering, licensed music). */
@Controller()
export class M1MotionController{
 constructor(private readonly svc:MotionStudioService){}
 @Get('marketing/motion')
 overview(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.svc.overview(r.identity);}
 @Post('marketing/motion/projects')
 save(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.svc.saveProject(r.identity,b);}
 @Post('marketing/motion/projects/:id/compile')
 compile(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string){noQuery(q);return this.svc.compile(r.identity,id);}
 @Post('marketing/motion/projects/:id/submit')
 submit(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.submit(r.identity,id,b);}
 @Post('marketing/motion/projects/:id/decide')
 decide(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.decide(r.identity,id,b);}
 @Post('marketing/motion/projects/:id/render')
 render(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.render(r.identity,id,b);}
 @Get('marketing/motion/projects/:id/captions/:file')
 captions(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Param('file') file:string){
  noQuery(q);const m=/^([a-z]{2}(?:-[A-Z]{2})?)\.(srt|vtt)$/.exec(file);return this.svc.captions(r.identity,id,m?.[1],m?.[2]);}
 @Get('marketing/motion/jobs/:id')
 job(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string){noQuery(q);return this.svc.job(r.identity,id);}
 @Post('marketing/motion/tracks')
 track(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.svc.uploadTrack(r.identity,b);}
}
