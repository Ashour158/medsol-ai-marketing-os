import {BadRequestException,Body,Controller,Param,Post,Query,Req} from '@nestjs/common';
import {CreativeAssetService} from '../creative-asset.service.js';
import type {VerifiedIdentity} from '../oidc-identity.js';

@Controller()
export class CloseoutMediaController{
 constructor(private readonly creative:CreativeAssetService){}

 @Post('marketing/media/edit-proposals/:id/cancel')
 async cancel(@Req() req:{identity:VerifiedIdentity},@Query() query:Record<string,unknown>,@Param('id') id:string,@Body() body:unknown){
  if(Object.keys(query).length)throw new BadRequestException('Unexpected query fields');
  return this.creative.creativeOperations().cancelEdit(req.identity,id,body);
 }
}
