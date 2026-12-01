import {Body,Controller,ForbiddenException,Get,Param,Post,Query,Req} from '@nestjs/common';
import type {MarketingHttpRequest} from '../marketing-http.js';
import {OrgStructureService} from '../org-structure.service.js';
import {TenantRolePolicyService} from '../tenant-role-policy.service.js';
import {AuthSessionService} from '../auth-session.service.js';
import {exact} from '../x1-work-planning-domain.js';
import {AgentSlaService} from '../agent-sla.service.js';
import {TenantBrandService} from '../tenant-brand.service.js';

/** R5b (WF01, WF22, E25, E47): organization structure, approval cover, invitation lifecycle and session management. */
@Controller()
export class R5bOrganizationController{
 constructor(private readonly org:OrgStructureService,private readonly roles:TenantRolePolicyService,private readonly sessions:AuthSessionService,
  private readonly agentSla:AgentSlaService,private readonly tenants:TenantBrandService){}
 private who(req:MarketingHttpRequest){if(!req.identity)throw new ForbiddenException('Verified identity required');return req.identity;}

 @Get('marketing/admin/org-structure') structure(@Req() r:MarketingHttpRequest,@Query() q:unknown){exact(q,[]);return this.org.view(this.who(r));}
 @Post('marketing/admin/org-units') saveUnit(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.org.saveUnit(this.who(r),b);}
 @Post('marketing/admin/org-units/:id/archive') archiveUnit(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.org.archiveUnit(this.who(r),id,b);}
 @Post('marketing/admin/users/:id/reporting') reporting(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.org.setReporting(this.who(r),id,b);}
 @Post('marketing/admin/users/:id/invitation/resend') resend(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.roles.resendInvitation(this.who(r),id);}
 @Post('marketing/admin/users/:id/invitation/revoke') revokeInvite(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.roles.revokeInvitation(this.who(r),id);}
 @Post('marketing/admin/users/:id/sessions/revoke') revokeAll(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.sessions.adminRevokeAll(this.who(r),id);}
 @Get('marketing/approvals/delegations') delegations(@Req() r:MarketingHttpRequest,@Query() q:unknown){exact(q,[]);return this.org.myDelegations(this.who(r));}
 @Post('marketing/approvals/delegations') delegate(@Req() r:MarketingHttpRequest,@Body() b:unknown){return this.org.delegate(this.who(r),b);}
 @Post('marketing/approvals/delegations/:id/revoke') revokeDelegation(@Req() r:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.org.revokeDelegation(this.who(r),id,b);}
 @Get('marketing/me/sessions') mySessions(@Req() r:MarketingHttpRequest,@Query() q:unknown){exact(q,[]);const s=r.headers['x-marketing-session-id'];return this.sessions.mine(this.who(r),typeof s==='string'?s:undefined);}
 @Get('marketing/agents/sla') agents(@Req() r:MarketingHttpRequest,@Query() q:unknown){return this.agentSla.view(this.who(r),q);}
 @Get('marketing/tenancy/agency-clients') agencyClients(@Req() r:MarketingHttpRequest,@Query() q:unknown){exact(q,[]);return this.tenants.agencyClients(this.who(r));}
 @Post('marketing/tenancy/agency-clients/:id/accept') acceptGrant(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.tenants.acceptAgencyGrant(this.who(r),id);}
 @Post('marketing/me/sessions/:id/revoke') revokeMine(@Req() r:MarketingHttpRequest,@Param('id') id:string){return this.sessions.revokeMine(this.who(r),id);}
}
