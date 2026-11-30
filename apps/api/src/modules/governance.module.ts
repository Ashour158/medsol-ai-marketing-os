import {Z5bConfigurationController} from '../controllers/z5b-configuration.controller.js';
import {Y2AdminController} from '../controllers/y2-admin.controller.js';
import {X4AdminController} from '../controllers/x4-admin.controller.js';
import {Module} from '@nestjs/common';
import {R3fSaasController} from '../controllers/r3f-saas.controller.js';
import {GovernanceHttpController} from '../controllers/governance-http.controller.js';

@Module({controllers:[GovernanceHttpController,R3fSaasController,X4AdminController,Y2AdminController,Z5bConfigurationController]})
export class GovernanceModule {}
