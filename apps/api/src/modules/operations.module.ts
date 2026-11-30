import {Module} from '@nestjs/common';
import {OperationsHttpController} from '../controllers/operations-http.controller.js';
import {OperationsReadinessController} from '../controllers/r3e-operations.controller.js';

@Module({controllers:[OperationsReadinessController,OperationsHttpController]})
export class OperationsModule {}
