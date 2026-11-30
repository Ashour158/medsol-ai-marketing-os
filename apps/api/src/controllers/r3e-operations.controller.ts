import {Controller,Get} from '@nestjs/common';
import {OperationsReadiness} from '../operations-readiness.js';

@Controller()
export class OperationsReadinessController{
 constructor(private readonly readiness:OperationsReadiness){}

 @Get('health/ready')
 ready(){return this.readiness.ready();}

 @Get('marketing/operations/readiness')
 diagnostics(){return this.readiness.ready();}
}
