import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {CreativeAssetService} from '../creative-asset.service.js';
import {ComplianceService} from '../k6.service.js';
import type {VerifiedIdentity} from '../oidc-identity.js';
function noQuery(q:Record<string,unknown>){
 if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
}
@Controller()
export class Y1ContentController{
 constructor(private readonly assets:CreativeAssetService,private readonly compliance:ComplianceService){}
 @Get('marketing/repurposing')
 route1(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).listDerivatives(r.identity,'REPURPOSING');
 }
 @Post('marketing/repurposing')
 route2(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).saveDerivative(r.identity,'REPURPOSING',body);
 }
 @Post('marketing/repurposing/:id/action')
 route3(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).derivativeAction(r.identity,'REPURPOSING',id,body);
 }
 @Post('marketing/repurposing/source/:id/withdraw')
 route4(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).withdrawSource(r.identity,id,body);
 }
 @Get('marketing/localization')
 route5(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).listDerivatives(r.identity,'LOCALIZATION');
 }
 @Post('marketing/localization')
 route6(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).saveDerivative(r.identity,'LOCALIZATION',body);
 }
 @Post('marketing/localization/:id/action')
 route7(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).derivativeAction(r.identity,'LOCALIZATION',id,body);
 }
 @Get('marketing/templates')
 route8(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).templates(r.identity);
 }
 @Post('marketing/templates')
 route9(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).saveTemplate(r.identity,body);
 }
 @Post('marketing/templates/:id/action')
 route10(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).templateAction(r.identity,id,body);
 }
 @Get('marketing/copy-variants')
 route11(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).copies(r.identity);
 }
 @Post('marketing/copy-variants')
 route12(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).saveCopy(r.identity,body);
 }
 @Post('marketing/copy-variants/:id/action')
 route13(@Req() r:{identity:VerifiedIdentity},@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  noQuery(q);
  return this.assets.contentLifecycle(this.compliance).copyAction(r.identity,id,body);
 }
}
