import {Module} from '@nestjs/common';
import {APP_GUARD} from '@nestjs/core';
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

@Module({
 imports:[MarketingProvidersModule,OperationsModule,GovernanceModule,ChannelsModule,WorkforceModule,PerformanceModule,PlanningModule,StudioModule],
 providers:[SharedRequestRateLimiter,{provide:APP_GUARD,useClass:BootstrapAuthGuard}],
})
export class AppModule {}
