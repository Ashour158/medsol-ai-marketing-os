import {GrowthAdsModule} from './controllers/growth-ads.controller.js';
import {GrowthInboxModule} from './controllers/growth-inbox.controller.js';
import {Module} from '@nestjs/common';
import {APP_FILTER,APP_GUARD} from '@nestjs/core';
import {HttpExceptionMappingFilter} from './http-exception-mapping.filter.js';
import {SharedRequestRateLimiter} from './postgres-rate-limit.js';
import {BootstrapAuthGuard} from './bootstrap-auth.guard.js';
import {MarketingProvidersModule} from './modules/marketing-providers.module.js';
import {OperationsModule} from './modules/operations.module.js';
import {GovernanceModule} from './modules/governance.module.js';
import {ChannelsModule} from './modules/channels.module.js';
import {WorkforceModule} from './modules/workforce.module.js';
import {PerformanceModule} from './modules/performance.module.js';
import {PlanningModule} from './modules/planning.module.js';
import {StudioModule} from './modules/studio.module.js';
import {CopilotModule} from './modules/copilot.module.js';
import {CustomerPlaneModule} from './modules/customer-plane.module.js';
import {RulePackModule} from './modules/rule-pack.module.js';
import {LaunchSpineModule} from './modules/launch-spine.module.js';

@Module({
 imports:[MarketingProvidersModule,OperationsModule,GovernanceModule,ChannelsModule,WorkforceModule,PerformanceModule,PlanningModule,StudioModule,GrowthAdsModule,GrowthInboxModule,CopilotModule,CustomerPlaneModule,RulePackModule,LaunchSpineModule],
 providers:[SharedRequestRateLimiter,{provide:APP_GUARD,useClass:BootstrapAuthGuard},{provide:APP_FILTER,useClass:HttpExceptionMappingFilter}],
})
export class AppModule {}
