import {Module} from '@nestjs/common';
import {LaunchSpineController} from '../controllers/launch-spine.controller.js';

@Module({controllers:[LaunchSpineController]})
export class LaunchSpineModule {}
