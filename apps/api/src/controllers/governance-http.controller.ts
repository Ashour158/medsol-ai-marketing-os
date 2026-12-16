import {assertEnabled,sign} from '../email-access.js';
import {SettingsService} from '../settings.service.js';
import {requestBrandScope} from '../effective-permissions.js';
import {AutomationRulesService} from '../automation-rules.service.js';
import {AppManagementService} from '../app-management.service.js';
import {WorkspaceLayoutService} from '../workspace-layout.service.js';
import {NotificationService} from '../notification.service.js';
import {TenantBrandService} from '../tenant-brand.service.js';
import {TenantRolePolicyService} from '../tenant-role-policy.service.js';
import {AuthSessionService} from '../auth-session.service.js';
import {idTokenSignInTime} from '../oidc-identity.js';
import {Body,Controller,Get,Post,Param,Query,Req,ForbiddenException} from '@nestjs/common';
import {ApproveObjectCommandSchema} from '@medsol/contracts';
import {ApprovalService} from '../approval.service.js';
import type {MarketingHttpRequest,MarketingHttpBody} from '../marketing-http.js';

@Controller()
export class GovernanceHttpController {
 constructor(
  private readonly approvals:ApprovalService,
  private readonly sessions:AuthSessionService,
  private readonly tenantBrands:TenantBrandService,
  private readonly tenantRoles:TenantRolePolicyService,
  private readonly workspaceLayouts:WorkspaceLayoutService,
  private readonly notificationsService:NotificationService,
  private readonly settings:SettingsService,
  private readonly appManagement:AppManagementService,
  private readonly automation:AutomationRulesService,
 ){}

 @Post('marketing/sessions/email')
 exchange(@Body() body:unknown,@Req() req:MarketingHttpRequest){
  req.res.setHeader('Cache-Control','no-store');
  return this.sessions.exchange(this.tenantBrands,body);
 }
 @Get('marketing/me/email-access')
 emailWorkspace(@Req() req:MarketingHttpRequest){
  if(!req.identity)throw new ForbiddenException();
  assertEnabled(req.identity.organizationId);
  return {workspace:sign('workspace',req.identity.organizationId)};
 }
 @Post('marketing/me/email-access')
 enroll(@Body() body:{password?:unknown},@Req() req:MarketingHttpRequest){
  if(!req.identity)throw new ForbiddenException();
  return this.sessions.enroll(req.identity,body?.password,req.headers['x-marketing-session-id']);
 }
 @Post('marketing/sessions')
 async createSession(@Body() b:{expiresAt:number},@Req() req:MarketingHttpRequest){if(!req.identity)throw new ForbiddenException('OIDC required');const idTime=req.identity.authTime?undefined:await idTokenSignInTime(req.headers['x-marketing-id-token'],req.identity.subject);return this.sessions.register(req.identity.organizationId,req.identity.userId,b?.expiresAt,req.identity.mfa,{authTime:req.identity.authTime??idTime,issuedAt:req.identity.issuedAt})}

 @Post('marketing/sessions/revoke')
 revokeSession(@Req() req:MarketingHttpRequest){if(!req.identity)throw new ForbiddenException('OIDC required');return this.sessions.revoke(req.identity.organizationId,req.identity.userId,req.headers['x-marketing-session-id']!)}

 @Get('marketing/me')
 me(@Req() req:MarketingHttpRequest){if(!req.identity)throw new ForbiddenException('Verified OIDC identity required');return {userId:req.identity.userId,organizationId:req.identity.organizationId,email:req.identity.email,role:req.identity.role}}

 @Get('marketing/workspace/layout')
 workspaceLayout(@Req() req:MarketingHttpRequest){return this.workspaceLayouts.get(req.identity.organizationId)}

 @Post('marketing/workspace/layout')
 saveWorkspaceLayout(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.workspaceLayouts.save(req.identity.organizationId,req.identity,b)}

 @Get('marketing/notifications')
 notifications(@Req() req:MarketingHttpRequest){return this.notificationsService.list(req.identity,req.query)}

 @Get('marketing/notifications/unread-count')
 notificationUnread(@Req() req:MarketingHttpRequest){return this.notificationsService.unreadCount(req.identity)}

 @Post('marketing/notifications/read')
 notificationRead(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.notificationsService.markRead(req.identity,b)}

 @Get('marketing/notifications/preferences')
 notificationPrefs(@Req() req:MarketingHttpRequest){return this.notificationsService.preferences(req.identity)}

 @Post('marketing/notifications/preferences')
 saveNotificationPrefs(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.notificationsService.savePreferences(req.identity,b)}

 @Get('marketing/admin/settings')
 adminSettings(@Req() req:MarketingHttpRequest){return this.settings.get(req.identity,req.query?.scope,req.query?.ref)}

 @Post('marketing/admin/settings/update')
 updateSettings(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.settings.update(req.identity,b)}

 @Get('marketing/admin/settings/schema')
 settingsSchema(@Req() req:MarketingHttpRequest){return this.settings.schema(req.identity)}

 @Get('marketing/admin/settings/claims-review')
 settingsClaims(@Req() req:MarketingHttpRequest){return this.settings.claimsReview(req.identity)}

 @Get('marketing/admin/integrations-overview')
 appIntegrations(@Req() req:MarketingHttpRequest){return this.appManagement.integrations(req.identity)}

 @Get('marketing/admin/audit')
 adminAudit(@Req() req:MarketingHttpRequest){return this.appManagement.audit(req.identity,req.query)}

 @Get('marketing/admin/audit/export')
 exportAudit(@Req() req:MarketingHttpRequest){return this.appManagement.exportAudit(req.identity,req.query)}

 @Get('marketing/me/permissions')
 myPermissions(@Req() req:MarketingHttpRequest){if(!req.identity)throw new ForbiddenException('OIDC required');return this.tenantRoles.effective(req.identity)}

 @Get('marketing/admin/users')
 adminUsers(@Req() req:MarketingHttpRequest){return this.tenantRoles.adminUsers(req.identity)}

 @Post('marketing/admin/users/invite')
 adminInvite(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantRoles.inviteUser(req.identity,b)}

 @Post('marketing/admin/users/:id/brands')
 adminSetUserBrands(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.tenantRoles.setUserBrands(req.identity,id,b?.brandIds)}

 @Post('marketing/admin/users/:id/role')
 adminAssign(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.tenantRoles.adminAssign(req.identity,id,b)}

 @Post('marketing/admin/users/:id/disable')
 adminDisableUser(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.tenantRoles.adminUserStatus(req.identity,id,true)}

 @Post('marketing/admin/users/:id/enable')
 adminEnableUser(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.tenantRoles.adminUserStatus(req.identity,id,false)}

 @Get('marketing/admin/roles')
 adminRoles(@Req() req:MarketingHttpRequest){return this.tenantRoles.adminRoles(req.identity)}

 @Post('marketing/admin/roles')
 adminCreateRole(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantRoles.adminCreateRole(req.identity,b)}

 @Post('marketing/admin/roles/:id/update')
 adminUpdateRole(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:MarketingHttpBody){return this.tenantRoles.adminUpdateRole(req.identity,id,b)}

 @Post('marketing/admin/roles/:id/disable')
 adminDisableRole(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.tenantRoles.disable(req.identity,id,'Disabled by tenant administrator')}

 // Part XVI C11b (WF99): automation rules (internal notifications only; maker ≠ checker).
 @Get('marketing/automation/rules')
 automationRules(@Req() req:MarketingHttpRequest){return this.automation.list(req.identity)}

 @Post('marketing/automation/rules')
 createAutomationRule(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.automation.create(req.identity,b)}

 @Post('marketing/automation/rules/:id/update')
 updateAutomationRule(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.automation.update(req.identity,id,b)}

 @Post('marketing/automation/rules/:id/action')
 automationRuleAction(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.automation.action(req.identity,id,b)}

 @Get('marketing/automation/rules/:id/dry-run')
 automationRuleDryRun(@Req() req:MarketingHttpRequest,@Param('id') id:string){return this.automation.dryRun(req.identity,id)}

 @Get('marketing/admin/rules')
 adminRules(@Req() req:MarketingHttpRequest){return this.tenantRoles.adminRules(req.identity)}

 @Post('marketing/admin/rules')
 adminCreateRule(@Req() req:MarketingHttpRequest,@Body() b:unknown){return this.tenantRoles.saveRule(req.identity,b)}

 @Post('marketing/admin/rules/:id/update')
 adminUpdateRule(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){return this.tenantRoles.saveRule(req.identity,b,id)}

 @Get('marketing/tenancy/roles')
 listTenantRoles(@Req() req:MarketingHttpRequest){return this.tenantRoles.list(req.identity.organizationId,req.identity)}

 @Post('marketing/tenancy/roles')
 createTenantRole(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantRoles.create(req.identity,b)}

 @Post('marketing/tenancy/roles/assign')
 assignTenantRole(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantRoles.assign(req.identity,b?.userId,b?.roleId)}

 @Post('marketing/tenancy/roles/:id/disable')
 disableTenantRole(@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantRoles.disable(req.identity,id,b?.reason)}

 @Get('marketing/tenancy/offline-subscription')
 offlineSubscription(@Req() req:MarketingHttpRequest){return this.tenantBrands.subscription(req.identity.organizationId,req.identity)}

 @Post('marketing/tenancy/offline-subscription')
 requestOfflineSubscription(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantBrands.requestSubscription(req.identity.organizationId,req.identity,b)}

 @Get('marketing/tenancy/activation-reviews')
 activationReviews(@Req() req:MarketingHttpRequest){return this.tenantBrands.activationReviews(req.identity.organizationId,req.identity)}

 @Post('marketing/tenancy/activation-reviews')
 requestActivationReview(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantBrands.requestActivationReview(req.identity.organizationId,req.identity,b)}

 @Get('marketing/tenancy/brands')
 async listTenantBrands(@Req() req:MarketingHttpRequest){
  // G1-002: administrators see every brand; everyone else sees only the brands their grants allow.
  const brands=await this.tenantBrands.listBrands(req.identity.organizationId),scope=requestBrandScope(req.identity);
  return scope==='ALL'?brands:brands.filter(b=>scope.includes(b.id));
 }

 @Post('marketing/tenancy/brands')
 createTenantBrand(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantBrands.createBrand(req.identity.organizationId,req.identity.userId,b)}

 @Get('marketing/tenancy/clients/:clientId/brands/:brandId/campaigns')
 delegatedCampaignList(@Req() req:MarketingHttpRequest,@Param('clientId') clientId:string,@Param('brandId') brandId:string){
  return this.tenantBrands.delegatedCampaigns(req.identity,clientId,brandId);
 }

 @Get('marketing/tenancy/clients/:clientId/brands/:brandId/campaigns/:campaignId')
 delegatedCampaignDetail(@Req() req:MarketingHttpRequest,@Param('clientId') clientId:string,@Param('brandId') brandId:string,@Param('campaignId') campaignId:string){
  return this.tenantBrands.delegatedCampaigns(req.identity,clientId,brandId,campaignId);
 }

 @Get('marketing/tenancy/agency-grants')
 listAgencyGrants(@Req() req:MarketingHttpRequest){return this.tenantBrands.listClientGrants(req.identity.organizationId)}

 @Post('marketing/tenancy/agency-grants')
 createAgencyGrant(@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantBrands.grantAgency(req.identity.organizationId,req.identity.userId,b)}

 @Post('marketing/tenancy/agency-grants/:id/revoke')
 revokeAgencyGrant(@Param('id') id:string,@Req() req:MarketingHttpRequest,@Body() b:MarketingHttpBody){return this.tenantBrands.revokeAgency(req.identity.organizationId,req.identity.userId,id,b?.reason)}

 @Get('marketing/approvals/my-workflow-requests')
 myWorkflowRequests(@Req() req:MarketingHttpRequest){if(!req.identity)throw new ForbiddenException("Verified user identity required");return this.approvals.workflowRequests(req.identity);}

 @Get('marketing/approvals/pending')
 pendingApprovals(@Req() req:MarketingHttpRequest,@Query() query:Record<string,unknown>){
  return Object.keys(query).length?this.approvals.inbox(req.identity,query):this.approvals.listPending(req.identity.organizationId,req.identity);
 }

 @Post('marketing/approvals/:id/uncertain')
 approvalUncertain(@Req() req:MarketingHttpRequest,@Param('id') id:string,@Body() b:unknown){if(!req.identity)throw new ForbiddenException('Verified user identity required');return this.approvals.recordUncertainty(req.identity,id,b)}

 @Post('marketing/approvals/decide')
 approve(@Body() b:unknown,@Req() req:MarketingHttpRequest){if(!req.identity)throw new ForbiddenException('Verified user identity required');const cmd=ApproveObjectCommandSchema.parse(b);if(cmd.approverUserId!==req.identity.userId || cmd.organizationId!==req.identity.organizationId)throw new ForbiddenException('Approval actor and tenant must match authenticated user');return this.approvals.approve(cmd,req.identity)}
}
