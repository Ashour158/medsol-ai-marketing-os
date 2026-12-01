import {Z5bConfigurationController} from '../controllers/z5b-configuration.controller.js';
import {Y2AdminController} from '../controllers/y2-admin.controller.js';
import {X4AdminController} from '../controllers/x4-admin.controller.js';
import {Module} from '@nestjs/common';
import {R3fSaasController} from '../controllers/r3f-saas.controller.js';
import {GovernanceHttpController} from '../controllers/governance-http.controller.js';
import {R5bOrganizationController} from '../controllers/r5b-organization.controller.js';

@Module({controllers:[GovernanceHttpController,R5bOrganizationController,R3fSaasController,X4AdminController,Y2AdminController,Z5bConfigurationController]})
export class GovernanceModule {}
