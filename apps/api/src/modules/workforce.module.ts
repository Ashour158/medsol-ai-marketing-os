import {Z7bAgentLearningController} from '../controllers/z7b-agent-learning.controller.js';
import {Z7WorkforceRuntimeController} from '../controllers/z7-workforce-runtime.controller.js';
import {X5WorkforceController} from '../controllers/x5-workforce.controller.js';
import {K7Controller} from '../controllers/k7.controller.js';
import {Module} from '@nestjs/common';
import {WorkforceHttpController} from '../controllers/workforce-http.controller.js';

@Module({controllers:[WorkforceHttpController,K7Controller,X5WorkforceController,Z7WorkforceRuntimeController,Z7bAgentLearningController]})
export class WorkforceModule {}
