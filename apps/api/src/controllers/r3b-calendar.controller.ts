import {Controller,Get,Query,Req} from '@nestjs/common';
import {CampaignPublicationService} from '../campaign-publication.service.js';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {exact} from '../x1-work-planning-domain.js';

@Controller()
export class R3bCalendarController {
 constructor(private readonly publications:CampaignPublicationService){}

 @Get('marketing/publications/editorial-calendar/brands')
 brands(@Req() req:{identity:VerifiedIdentity},@Query() query:unknown){
  exact(query,[]);
  return this.publications.editorialCalendarBrands(req.identity);
 }
}
