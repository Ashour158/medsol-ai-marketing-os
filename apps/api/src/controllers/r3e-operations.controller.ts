import {Controller,Get,Req} from '@nestjs/common';
import {requestMetrics} from '../request-metrics.js';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {OperationsReadiness} from '../operations-readiness.js';

@Controller()
export class OperationsReadinessController{
 constructor(private readonly readiness:OperationsReadiness){}

 @Get('health/ready')
 ready(){return this.readiness.ready();}

 @Get('health/metrics')
 metrics(@Req() req:{identity:VerifiedIdentity}){return requestMetrics.read(req.identity.organizationId);}

 @Get('marketing/operations/metrics')
 diagnosticsMetrics(@Req() req:{identity:VerifiedIdentity}){return this.metrics(req);}

 @Get('marketing/operations/readiness')
 diagnostics(){return this.readiness.ready();}
}
