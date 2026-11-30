import {K8Controller} from '../controllers/k8.controller.js';
import {K9Controller} from '../controllers/k9.controller.js';
import {K10Controller} from '../controllers/k10.controller.js';
import {Module} from '@nestjs/common';
import {StudioHttpController} from '../controllers/studio-http.controller.js';

@Module({controllers:[StudioHttpController,K8Controller,K9Controller,K10Controller]})
export class StudioModule {}
