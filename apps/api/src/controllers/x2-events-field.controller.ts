import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {CampaignService} from '../campaign.service.js';
import {MarketingCatalogService} from '../marketing-catalog.service.js';
function noQuery(q:Record<string,unknown>){if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');}
@Controller()
export class X2EventsFieldController{
 constructor(private readonly campaigns:CampaignService,private readonly catalog:MarketingCatalogService){}
 @Get('marketing/events') async events(@Req() r:any,@Query() q:Record<string,unknown>){noQuery(q);return this.campaigns.eventOperations().home(r.identity);}
 @Post('marketing/events') async saveEvent(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().save(r.identity,b);}
 @Post('marketing/events/:id/schedule') async event_schedule(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().schedule(r.identity,id,b);}
 @Post('marketing/events/:id/transition') async event_transition(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().transition(r.identity,id,b);}
 @Post('marketing/events/:id/vendors') async event_vendors(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().addVendor(r.identity,id,b);}
 @Post('marketing/events/:id/registrations') async event_registrations(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().register(r.identity,id,b);}
 @Post('marketing/events/:id/outcomes') async event_outcomes(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().outcomes(r.identity,id,b);}
 @Post('marketing/events/vendors/:id/submit') async vendor_submit(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().vendorReview(r.identity,id,b,false);}
 @Post('marketing/events/vendors/:id/decide') async vendor_decide(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().vendorReview(r.identity,id,b,true);}
 @Post('marketing/events/registrations/:id/action') async registrationAction(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.eventOperations().registrationAction(r.identity,id,b);}
 @Get('marketing/field') async field(@Req() r:any,@Query() q:Record<string,unknown>){noQuery(q);return this.campaigns.fieldOperations().home(r.identity);}
 @Post('marketing/field/placements') async savePlacement(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.fieldOperations().placement(r.identity,b);}
 @Post('marketing/field/stock') async createStock(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.fieldOperations().createStock(r.identity,b);}
 @Post('marketing/field/trade') async trade(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.fieldOperations().trade(r.identity,b);}
 @Post('marketing/field/placements/:id/evidence') async placementEvidence(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.fieldOperations().placementEvidence(r.identity,id,b);}
 @Post('marketing/field/stock/:id/move') async moveStock(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.fieldOperations().move(r.identity,id,b);}
 @Post('marketing/field/stock/:id/recall') async recallStock(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.fieldOperations().recall(r.identity,id,b);}
 @Post('marketing/field/recalls/:id/acknowledge') async acknowledgeRecall(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.fieldOperations().acknowledge(r.identity,id,b);}
 @Get('marketing/engagements') async engagements(@Req() r:any,@Query() q:Record<string,unknown>){noQuery(q);return this.campaigns.engagementOperations().list(r.identity);}
 @Post('marketing/engagements') async createEngagement(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.engagementOperations().create(r.identity,b);}
 @Post('marketing/engagements/:id/submit') async engagement_submit(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.engagementOperations().action(r.identity,id,'submit',b);}
 @Post('marketing/engagements/:id/decide') async engagement_decide(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.engagementOperations().action(r.identity,id,'decide',b);}
 @Post('marketing/engagements/:id/contract') async engagement_contract(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.engagementOperations().action(r.identity,id,'contract',b);}
 @Post('marketing/engagements/:id/delivery') async engagement_delivery(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.engagementOperations().action(r.identity,id,'delivery',b);}
 @Post('marketing/engagements/disclosure') async disclosure(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.engagementOperations().disclosure(r.identity,b);}
 @Post('marketing/creators') async createCreator(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.agreementOperations().creator(r.identity,b);}
 @Post('marketing/creators/:id/submit') async creator_submit(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.agreementOperations().creatorAction(r.identity,id,'submit',b);}
 @Post('marketing/creators/:id/decide') async creator_decide(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.agreementOperations().creatorAction(r.identity,id,'decide',b);}
 @Post('marketing/creators/:id/content') async creator_content(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.agreementOperations().creatorAction(r.identity,id,'content',b);}
 @Post('marketing/internal-comms') async createCommunication(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.agreementOperations().communication(r.identity,b);}
 @Post('marketing/internal-comms/:id/submit') async communication_submit(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.agreementOperations().communicationAction(r.identity,id,'submit',b);}
 @Post('marketing/internal-comms/:id/decide') async communication_decide(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.agreementOperations().communicationAction(r.identity,id,'decide',b);}
 @Post('marketing/internal-comms/:id/feedback') async communication_feedback(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.agreementOperations().communicationAction(r.identity,id,'feedback',b);}
 @Post('marketing/field/cofund') async createCoop(@Req() r:any,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.catalog.coopOperations().create(r.identity,b);}
 @Post('marketing/field/cofund/:id/submit') async cofund_submit(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.catalog.coopOperations().action(r.identity,id,'submit',b);}
 @Post('marketing/field/cofund/:id/decide') async cofund_decide(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.catalog.coopOperations().action(r.identity,id,'decide',b);}
 @Post('marketing/field/cofund/:id/settlement') async cofund_settlement(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.catalog.coopOperations().action(r.identity,id,'settlement',b);}
 @Post('marketing/field/cofund/:id/dispute') async cofund_dispute(@Req() r:any,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.catalog.coopOperations().action(r.identity,id,'dispute',b);}
}
