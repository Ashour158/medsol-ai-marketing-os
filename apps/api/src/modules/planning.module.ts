import {Y3WorkFinanceController} from '../controllers/y3-work-finance.controller.js';
import {Z4bCadenceController} from '../controllers/z4b-cadence.controller.js';
import {Z6bPlanningController} from '../controllers/z6b-planning.controller.js';
import {Z6PlanningController} from '../controllers/z6-planning.controller.js';
import {X1WorkController} from '../controllers/x1-work.controller.js';
import {Y4HandoffController} from '../controllers/y4-handoff.controller.js';
import {X2EventsFieldController} from '../controllers/x2-events-field.controller.js';
import {K6Controller} from '../controllers/k6.controller.js';
import {C2StrategyController} from '../controllers/c2-strategy.controller.js';
import {ProductionPipelineController} from '../controllers/production-pipeline.controller.js';
import {Module} from '@nestjs/common';
import {R3bCalendarController} from '../controllers/r3b-calendar.controller.js';
import {PlanningHttpController} from '../controllers/planning-http.controller.js';

@Module({controllers:[R3bCalendarController,PlanningHttpController,K6Controller,X1WorkController,X2EventsFieldController,Y3WorkFinanceController,Y4HandoffController,Z6PlanningController,C2StrategyController,ProductionPipelineController,Z4bCadenceController,Z6bPlanningController]})
export class PlanningModule {}
