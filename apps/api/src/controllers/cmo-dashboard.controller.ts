// Blueprint: WF97
import {Controller,Get,Req} from '@nestjs/common';
import {PrismaService} from '../prisma.service.js';
import {DashboardService} from '../dashboard.service.js';
import {ModelBudgetService} from '../model-budget.service.js';
import {MarketingCommandCenterService} from '../marketing-command-center.service.js';
import {CmoDashboardOperations} from '../cmo-dashboard.service.js';
import type {MarketingHttpRequest} from '../marketing-http.js';

/** v2.8 Part XIV WF97 CMO command dashboard (read-only). */
@Controller()
export class CmoDashboardController{
 private readonly cmo:CmoDashboardOperations;
 constructor(db:PrismaService,dashboards:DashboardService,budgets:ModelBudgetService,command:MarketingCommandCenterService){this.cmo=new CmoDashboardOperations(db,dashboards,budgets,command);}
 @Get('marketing/dashboards/cmo')
 read(@Req() req:MarketingHttpRequest){return this.cmo.read(req.identity,req.query as Record<string,unknown>);}
}
