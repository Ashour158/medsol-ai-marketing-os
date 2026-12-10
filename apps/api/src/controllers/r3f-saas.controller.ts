import {Body,Controller,ForbiddenException,Get,Post,Query,Req} from '@nestjs/common';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {verifyTenantProvisioner} from '../oidc-identity.js';
import {TenantBrandService} from '../tenant-brand.service.js';
import {WorkspaceUsageService} from '../workspace-usage.service.js';
import {SettingsService} from '../settings.service.js';
import {exact} from '../x1-work-planning-domain.js';

@Controller()
export class R3fSaasController {
 constructor(private readonly tenants:TenantBrandService,private readonly usage:WorkspaceUsageService,private readonly settings:SettingsService){}

 @Post('marketing/tenancy/onboarding')
 async onboard(@Req() req:{headers:{authorization?:string}},@Body() raw:unknown,@Query() query:unknown){
  if(process.env.MARKETING_AUTH_MODE!=='oidc'||process.env.MARKETING_SELF_SERVE_ONBOARDING_ENABLED!=='true'||
     process.env.MARKETING_TENANT_RESOLUTION_MODE!=='SIGNED_OIDC_CLAIM')throw new ForbiddenException('Self-service onboarding is unavailable');
  exact(query,[]);
  const b=exact(raw,['companyName']);
  const authority=await verifyTenantProvisioner(req.headers.authorization,{
   issuer:process.env.MARKETING_OIDC_ISSUER??'',audience:process.env.MARKETING_OIDC_AUDIENCE??'',
   jwksUrl:process.env.MARKETING_OIDC_JWKS_URL??'',
  });
  return this.tenants.provisionFirstAdministrator(authority,b.companyName);
 }

 @Get('marketing/workspace/preferences')
 preferences(@Req() req:{identity:VerifiedIdentity},@Query() query:unknown){
  exact(query,[]);
  if(!req.identity)throw new ForbiddenException('Verified identity required');
  return this.settings.workspacePreferences(req.identity);
 }

 @Get('marketing/workspace/usage')
 history(@Req() req:{identity:VerifiedIdentity},@Query() query:unknown){return this.usage.list(req.identity,query);}

 @Post('marketing/workspace/usage')
 record(@Req() req:{identity:VerifiedIdentity},@Body() body:unknown){return this.usage.record(req.identity,body);}
}
