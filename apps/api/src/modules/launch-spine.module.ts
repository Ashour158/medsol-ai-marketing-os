import {Module} from '@nestjs/common';
import {MarketingProvidersModule} from './marketing-providers.module.js';
import {LaunchSpineController} from '../controllers/launch-spine.controller.js';

@Module({imports:[MarketingProvidersModule],controllers:[LaunchSpineController]})
export class LaunchSpineModule {}
