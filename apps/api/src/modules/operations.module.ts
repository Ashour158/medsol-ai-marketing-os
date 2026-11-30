import {Module} from '@nestjs/common';
import {OperationsHttpController} from '../controllers/operations-http.controller.js';

@Module({controllers:[OperationsHttpController]})
export class OperationsModule {}
