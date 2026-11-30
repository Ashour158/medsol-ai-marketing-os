import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {MarketingWorkflowService} from '../marketing-workflow.service.js';
import {CampaignService} from '../campaign.service.js';
function noQuery(q:Record<string,unknown>){if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');}
@Controller()
export class X1WorkController{
 constructor(private readonly workflows:MarketingWorkflowService,private readonly campaigns:CampaignService){}
 @Get('marketing/work') async home(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.workflows.workOperations().home(r.identity);}
 @Post('marketing/work/catalog') async saveCatalog(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().catalog(r.identity,b);}
 @Post('marketing/work/requests/intake') async briefIntake(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().intake(r.identity,b);} // Close-out round 2 E32
 @Post('marketing/work/requests') async raiseRequest(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().request(r.identity,b);}
 @Post('marketing/work/requests/:id/triage') async triage(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().triage(r.identity,id,b);}
 @Post('marketing/work/tasks') async createTask(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().create(r.identity,b);}
 @Post('marketing/work/tasks/:id/edit') async editTask(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().edit(r.identity,id,b);}
 @Post('marketing/work/tasks/:id/transition') async transitionTask(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().transition(r.identity,id,b);}
 @Post('marketing/work/tasks/:id/decide') async decideTask(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().decide(r.identity,id,b);}
 @Post('marketing/work/capacity') async setCapacity(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.workflows.workOperations().setCapacity(r.identity,b);}
 @Get('marketing/work/weekly-plan') async weekly(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.workflows.workOperations().weekly(r.identity);}
 @Get('marketing/plans') async plans(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.campaigns.commercialOperations().plans(r.identity);}
 @Post('marketing/plans/lines') async savePlan(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().savePlan(r.identity,b);}
 @Post('marketing/plans/lines/:id/submit') async submitPlan(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().planReview(r.identity,id,b);}
 @Post('marketing/plans/lines/:id/decide') async decidePlan(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().planReview(r.identity,id,b,true);}
 @Post('marketing/plans/purchases') async purchase(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().requestPurchase(r.identity,b);}
 @Post('marketing/plans/purchases/:id/quotes') async purchase_quotes(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().purchaseAction(r.identity,id,'quotes',b);}
 @Post('marketing/plans/purchases/:id/submit') async purchase_submit(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().purchaseAction(r.identity,id,'submit',b);}
 @Post('marketing/plans/purchases/:id/decide') async purchase_decide(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().purchaseAction(r.identity,id,'decide',b);}
 @Post('marketing/plans/purchases/:id/po') async purchase_po(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().purchaseAction(r.identity,id,'po',b);}
 @Post('marketing/plans/purchases/:id/delivery') async purchase_delivery(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().purchaseAction(r.identity,id,'delivery',b);}
 @Post('marketing/plans/purchases/:id/invoice') async purchase_invoice(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().purchaseAction(r.identity,id,'invoice',b);}
 @Get('marketing/goals') async goals(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.campaigns.commercialOperations().goals(r.identity);}
 @Post('marketing/goals/kpis') async saveKpi(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().saveKpi(r.identity,b);}
 @Post('marketing/goals/kpis/:id/observe') async observeKpi(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().observeKpi(r.identity,id,b);}
 @Post('marketing/goals/kpis/:id/corrective') async correctiveKpi(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().acceptCorrective(r.identity,id,b);}
 @Post('marketing/launches') async saveLaunch(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().saveLaunch(r.identity,b);}
 @Post('marketing/launches/:id/submit') async submitLaunch(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().launchReview(r.identity,id,b);}
 @Post('marketing/launches/:id/decide') async decideLaunch(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().launchReview(r.identity,id,b,true);}
 @Post('marketing/plans/closeouts') async saveCloseout(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().saveCloseout(r.identity,b);}
 @Post('marketing/plans/closeouts/:id/submit') async submitCloseout(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().closeoutReview(r.identity,id,b);}
 @Post('marketing/plans/closeouts/:id/decide') async decideCloseout(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.campaigns.commercialOperations().closeoutReview(r.identity,id,b,true);}
}
