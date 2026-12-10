import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Controller,Get,Param,Query,Req} from '@nestjs/common';
import {CreativeAssetService} from '../creative-asset.service.js';

const SELECTOR_KEYS=['jurisdiction','productType','audience'];

/** Close-out K8 routes: the regulated-collateral (E40 ↔ X3) check preview. */
@Controller()
export class K8Controller{
 constructor(private readonly creative:CreativeAssetService){}
 @Get('marketing/collateral/:id/compliance')
 async collateralCompliance(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Query() q:Record<string,unknown>){
  const bad=Object.keys(q??{}).filter(k=>!SELECTOR_KEYS.includes(k));
  if(bad.length)throw new BadRequestException('Unexpected query fields: '+bad.join(', '));
  return this.creative.creativeOperations().collateralCompliance(r.identity,id,q??{});
 }
}
