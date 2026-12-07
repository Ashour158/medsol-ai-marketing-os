import {Y5Controller} from '../controllers/y5.controller.js';
import {GrowthLeadsController} from '../controllers/growth-leads.controller.js';
import {Module} from '@nestjs/common';
import {PerformanceHttpController} from '../controllers/performance-http.controller.js';

@Module({controllers:[PerformanceHttpController,Y5Controller,GrowthLeadsController]})
export class PerformanceModule {}
