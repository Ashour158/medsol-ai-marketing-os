// Blueprint: WF94
import {BadRequestException,Body,Controller,Get,Headers,HttpCode,Param,Post,Query,Req} from '@nestjs/common';
import type {MarketingHttpRequest} from '../marketing-http.js';
import {PrismaService} from '../prisma.service.js';
import {TrackingLinkOperations} from '../tracking-links.service.js';
import {LeadCaptureOperations} from '../lead-capture.service.js';
import {RevenueBriefOperations} from '../revenue-brief.service.js';
import {SyntheticConversionService} from '../synthetic-conversion.service.js';

/** v2.7 Part XIII WF94/WF95. Authenticated routes under /marketing/growth/*; session-less public routes under
 * /public/links/:code/* (BootstrapAuthGuard must exempt exactly GROWTH_PUBLIC_ROUTE_PATTERN). Public handlers derive the
 * tenant only from the unguessable link code, never from the body, query or headers.
 * WF32 adds the public hosted conversion page and its consent-gated intake on the same unguessable code. */
export const GROWTH_PUBLIC_ROUTE_PATTERN=/^\/public\/links\/[A-Za-z0-9]{12,32}\/(visit|form|form-page|form-submissions|lead)$/;
export const GROWTH_ROUTES=[
 {method:'GET',path:'/marketing/growth/links',permission:'leads:view'},
 {method:'POST',path:'/marketing/growth/links',permission:'leads:manage'},
 {method:'POST',path:'/marketing/growth/links/:id/disable',permission:'leads:manage'},
 {method:'GET',path:'/marketing/growth/leads',permission:'leads:view'},
 {method:'POST',path:'/marketing/growth/leads/:id/erase',permission:'leads:manage'},
 {method:'GET',path:'/marketing/growth/revenue-brief',permission:'analytics:view'},
] as const;
export const GROWTH_PUBLIC_ROUTES=[
 {method:'POST',path:'/public/links/:code/visit'},{method:'GET',path:'/public/links/:code/form'},{method:'POST',path:'/public/links/:code/lead'},
 {method:'GET',path:'/public/links/:code/form-page'},{method:'POST',path:'/public/links/:code/form-submissions'},
] as const;
const noQuery=(q:Record<string,unknown>)=>{if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');};
let sharedLeads:LeadCaptureOperations|undefined;
@Controller()
export class GrowthLeadsController{
 private readonly links:TrackingLinkOperations;private readonly leads:LeadCaptureOperations;private readonly revenue:RevenueBriefOperations;
 private readonly conversion:SyntheticConversionService;
 constructor(db:PrismaService){this.links=new TrackingLinkOperations(db);this.leads=sharedLeads??=new LeadCaptureOperations(db);this.revenue=new RevenueBriefOperations(db);this.conversion=new SyntheticConversionService(db);}
 @Get('marketing/growth/links') a(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.links.list(r.identity);}
 @Post('marketing/growth/links') b(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() body:unknown){noQuery(q);return this.links.create(r.identity,body);}
 @Post('marketing/growth/links/:id/disable') c(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){noQuery(q);return this.links.disable(r.identity,id,body);}
 @Get('marketing/growth/leads') d(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.leads.list(r.identity);}
 @Post('marketing/growth/leads/:id/erase') e(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string){noQuery(q);return this.leads.erase(r.identity,id);}
 @Get('marketing/growth/revenue-brief') f(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){return this.revenue.brief(r.identity,q);}
 @Post('public/links/:code/visit') @HttpCode(200) g(@Param('code') code:string,@Headers('x-lead-user-agent') ua:string|undefined){return this.links.visit(code,ua);}
 @Get('public/links/:code/form') h(@Param('code') code:string){return this.links.form(code);}
 @Post('public/links/:code/lead') @HttpCode(200) i(@Param('code') code:string,@Body() body:unknown,@Headers('x-lead-client') client:string|undefined){
  return this.leads.submit(code,body,typeof client==='string'?client.slice(0,200):'');}
 // WF32: the hosted page for the approved conversion form, and its intake, which refuses without consent.
 @Get('public/links/:code/form-page') j(@Param('code') code:string){return this.conversion.hostedForm(code);}
 @Post('public/links/:code/form-submissions') @HttpCode(200) k(@Param('code') code:string,@Body() body:unknown,@Headers('x-lead-client') client:string|undefined){
  return this.conversion.hostedIntake(code,body,typeof client==='string'?client.slice(0,200):'');}
}
