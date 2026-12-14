import {emailIdentity} from './email-membership.js';
import {isBrandAwareRoute} from './brand-access.js';
import {assertRecentSignIn,requiresStepUp,stepUpSignInTime} from './c1-access-guards.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {RequestRateLimiter,limitsFrom,onboardingLimitsFrom} from './request-rate-limit.js';
import {SharedRequestRateLimiter} from './postgres-rate-limit.js';
import {verifiedRequestTenant,verifiedRequestUser} from './request-telemetry.js';
import { CanActivate, ExecutionContext, Injectable, ForbiddenException, HttpException, Optional, UnauthorizedException } from '@nestjs/common';
import {marketingTenantResolutionMode} from '@medsol/contracts';
import { verifyBootstrapRequest } from './bootstrap-auth.js';
import {GROWTH_PUBLIC_ROUTE_PATTERN} from './controllers/growth-leads.controller.js';
import { verifyOidcIdentity, type VerifiedIdentity ,verifyTenantProvisioner} from './oidc-identity.js';
import { assertMarketingPermission, creatorRoutePermission, permissionForMarketingRoute } from './marketing-permissions.js';
import { PrismaService,withMarketingTenant } from './prisma.service.js';
import {holdsFine,resolveEffectivePermissions,markVerifiedSession} from './effective-permissions.js';
import {TenantRolePolicyService,invitationExpiryDaysIn} from './tenant-role-policy.service.js';

export type AuthenticatedRequest = {
  headers: Record<string, unknown>;
  body?: { organizationId?: unknown };
  method?: string;
  url?: string;
  identity?: VerifiedIdentity;
  res?:{setHeader:(name:string,value:string)=>void};
};

@Injectable()
export class BootstrapAuthGuard implements CanActivate {
  private readonly rateLimiter=new RequestRateLimiter(limitsFrom(process.env));
  // Self-serve onboarding is unauthenticated: one shared bucket caps provisioning attempts per process.
  private readonly onboardingLimiter=new RequestRateLimiter(onboardingLimitsFrom(process.env));
  private async limit(req:AuthenticatedRequest,limiter:RequestRateLimiter|SharedRequestRateLimiter,tenant:string,user:string){
    const rate=await limiter.take(tenant,user);
    if(!rate.allowed){
      req.res?.setHeader('Retry-After',String(rate.retryAfter));
      throw new HttpException('Too many requests. Try again shortly.',429);
    }
  }
  constructor(private readonly db: PrismaService,private readonly roles:TenantRolePolicyService,
   @Optional() private readonly sharedLimiter?:SharedRequestRateLimiter) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (req.method === 'GET' && ['/health','/readyz','/health/ready'].includes(req.url?.split('?')[0] ?? '')) return true;
    // E31: provider delivery webhooks carry no session; the handler verifies the provider signature and maps the tenant server-side.
    if(req.method==='POST'&&/^\/webhooks\/email\/(sendgrid|mailgun)\/[A-Za-z0-9_-]{24,128}$/.test(req.url?.split('?')[0]??''))return true;
    // WF94: public tracking-link visit and lead form; the handler derives the tenant from the unguessable link code only.
    if((req.method==='GET'||req.method==='POST')&&GROWTH_PUBLIC_ROUTE_PATTERN.test(req.url?.split('?')[0]??''))return true;
    // Prospective users have no membership or session. The handler verifies signed provisioning authority itself.
    if(req.method==='POST'&&req.url?.split('?')[0]==='/marketing/tenancy/onboarding'){
      // Verify the signed provisioning token first, so anonymous traffic is refused without draining the shared signup
      // bucket; then limit per verified person, under a per-process cap. The handler re-verifies authority itself.
      if(process.env.MARKETING_AUTH_MODE!=='oidc')throw new ForbiddenException('Self-service onboarding is unavailable');
      const who=await verifyTenantProvisioner(req.headers.authorization,{issuer:process.env.MARKETING_OIDC_ISSUER??'',
       audience:process.env.MARKETING_OIDC_AUDIENCE??'',jwksUrl:process.env.MARKETING_OIDC_JWKS_URL??''});
      await this.limit(req,this.onboardingLimiter,'onboarding',who.subject);return true;}
    const authMode=process.env.MARKETING_AUTH_MODE??'bootstrap';
    const tenantMode=marketingTenantResolutionMode(process.env.MARKETING_TENANT_RESOLUTION_MODE);
    const fixedOrganizationId=process.env.MARKETING_BOOTSTRAP_ORGANIZATION_ID;
    if(tenantMode==='SIGNED_OIDC_CLAIM'&&authMode!=='oidc')
      throw new UnauthorizedException('Signed organization mode requires verified OIDC');
    if(tenantMode==='FIXED'&&!fixedOrganizationId)
      throw new Error('MARKETING_BOOTSTRAP_ORGANIZATION_ID must be configured');
    if(tenantMode==='SIGNED_OIDC_CLAIM'&&fixedOrganizationId)
      throw new Error('Signed organization mode cannot use a fixed organization');
    const path=req.url?.split('?')[0];
    // Dedicated public credential exchange. Only the controller can issue a session.
    if(req.method==='POST'&&path==='/marketing/sessions/email'){
      if(authMode!=='oidc')throw new UnauthorizedException();
      return true;
    }
    const bodyTenant=req.body?.organizationId;
    const headerTenant=req.headers['x-organization-id'];
    const requested=bodyTenant??headerTenant;
    // In signed mode the actual tenant is extracted AFTER JWT verification,
    // never from the request header/body. Both are optional consistency checks.
    let organizationId=fixedOrganizationId??'';
    if (authMode === 'oidc') {
      const auth=req.headers.authorization;
      const local=typeof auth==='string'&&auth.startsWith('Bearer local:');
      if(local&&req.method==='POST'&&path==='/marketing/sessions')throw new UnauthorizedException();
      const identity = local?await emailIdentity(this.db,auth.slice(7),req.headers['x-marketing-session-id']):await verifyOidcIdentity(req.headers.authorization, organizationId, {
        issuer: process.env.MARKETING_OIDC_ISSUER ?? '',
        audience: process.env.MARKETING_OIDC_AUDIENCE ?? '',
        jwksUrl: process.env.MARKETING_OIDC_JWKS_URL ?? ''
      }, async (subject, tenant, verifiedEmail) => withMarketingTenant(this.db,tenant,async tx=>{
        const select={id:true,email:true,role:true,oidcSubject:true,disabledAt:true} as const;
        const existing=await tx.user.findFirst({where:{oidcSubject:subject,organizationId:tenant},select});
        if(existing||!verifiedEmail||req.method!=='POST'||req.url?.split('?')[0]!=='/marketing/sessions')return existing;
        if((bodyTenant!==undefined&&bodyTenant!==tenant)||(headerTenant!==undefined&&headerTenant!==tenant))throw new ForbiddenException('Cross-tenant access denied');
        // Invitations lapse after security.invitationExpiryDays; an administrator can resend to renew them.
        const since=new Date(Date.now()-(await invitationExpiryDaysIn(tx,tenant))*86_400_000);
        const invited=await tx.user.findMany({where:{organizationId:tenant,email:{equals:verifiedEmail,mode:'insensitive'},oidcSubject:null,invitedAt:{gte:since},disabledAt:null},take:2,select:{id:true}});
        if(invited.length!==1)return null;
        const id=invited[0]!.id;
        const bound=await tx.user.updateMany({where:{organizationId:tenant,id,oidcSubject:null,disabledAt:null,invitedAt:{gte:since}},data:{oidcSubject:subject}});
        if(bound.count!==1)throw new ForbiddenException('Invitation changed; retry sign-in');
        await tx.auditEvent.create({data:{organizationId:tenant,actorType:'HUMAN',actorId:id,action:'INVITATION_OIDC_BOUND',objectType:'User',objectId:id,correlationId:id,after:{verifiedEmailBound:true}}});
        return tx.user.findFirst({where:{organizationId:tenant,id,oidcSubject:subject,disabledAt:null},select});
      }));
      organizationId=identity.organizationId;
      if((bodyTenant!==undefined&&bodyTenant!==organizationId)||
         (headerTenant!==undefined&&headerTenant!==organizationId))
       throw new ForbiddenException('Cross-tenant access denied');
      req.identity = identity;
      verifiedRequestTenant(identity.organizationId);
      verifiedRequestUser(identity.userId);
      // Rate limit as soon as the caller is known, before session and permission lookups cost database work.
      await this.limit(req,this.sharedLimiter??this.rateLimiter,organizationId,identity.userId);
      const route = req.url?.split('?')[0];
      if (route !== '/marketing/sessions' || req.method !== 'POST') {
        const sessionId = req.headers['x-marketing-session-id'];
        if (typeof sessionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(sessionId)) throw new UnauthorizedException('Active server session required');
        const session = await withMarketingTenant(this.db,organizationId,tx=>
          tx.authSession.findFirst({where:{id:sessionId,organizationId,
           userId:identity.userId,...(local?{}:{passwordTokenDigest:null}),revokedAt:null,expiresAt:{gt:new Date()}}}));
        if (!session) throw new UnauthorizedException('Session expired or revoked');
        markVerifiedSession(identity,session.createdAt);
        // WF22 step-up: administrative changes need a recent sign-in (security.stepUpMinutes, default 30).
        // Includes organization/brand settings changes (security keys live there) and arranging approval cover,
        // but never a user's own USER-scope settings update (see requiresStepUp).
        // permissionForMarketingRoute throws for routes it doesn't own (their authorization lives elsewhere);
        // that just means this lookup has nothing to say about step-up, not that the request is forbidden.
        let routePermission:string|null=null;
        try{routePermission=permissionForMarketingRoute('POST',route??'');}catch{/* not this registry's route */}
        if(requiresStepUp(req.method??'',route??'',routePermission,req.body)){
          // The older of the session and the actual sign-in: a new session from an old token is not a fresh sign-in.
          assertRecentSignIn(stepUpSignInTime(identity,session),(await withMarketingTenant(this.db,organizationId,tx=>effectiveSettingsInTransaction(tx,organizationId)))['security.stepUpMinutes']);
        }
      }
      const effective=await withMarketingTenant(this.db,organizationId,tx=>resolveEffectivePermissions(tx,identity));
      // Routes remain closed until their owners enforce a brand scope.
      if(effective.brandScope!=='ALL'&&!['/marketing/me','/marketing/me/permissions','/marketing/sessions','/marketing/sessions/revoke','/marketing/me/sessions','/marketing/me/email-access'].includes(route??'')&&!/^\/marketing\/me\/sessions\/[A-Za-z0-9_-]{1,128}\/revoke$/.test(route??'')&&!isBrandAwareRoute(req.method??'',route??''))throw new ForbiddenException('Brand-scoped access requires a brand-aware route');
    } else if (authMode === 'bootstrap') {
      // Shared bootstrap tokens remain restricted to one explicitly configured org.
      if ((bodyTenant!==undefined&&bodyTenant!==organizationId)||
          (headerTenant!==undefined&&headerTenant!==organizationId))
        throw new ForbiddenException('Cross-tenant access denied');
      const token = process.env.MARKETING_BOOTSTRAP_TOKEN;
      if (!token) throw new Error('MARKETING_BOOTSTRAP_TOKEN must be configured');
      verifyBootstrapRequest(req.headers.authorization, requested, token, organizationId);
      await this.limit(req,this.sharedLimiter??this.rateLimiter,organizationId,'bootstrap');
      if (req.url?.split('?')[0] === '/marketing/approvals/decide') throw new ForbiddenException('Human approval requires OIDC user authentication');
      if (req.url?.split('?')[0]?.startsWith('/marketing/social/cases')) throw new ForbiddenException('Community cases require verified OIDC identity');
      if (req.url?.split('?')[0]?.startsWith('/marketing/assets')) throw new ForbiddenException('Creative assets require verified OIDC identity');
      if (req.url?.split('?')[0]?.startsWith('/marketing/publications')) throw new ForbiddenException('Publication intents require verified OIDC identity');
      if (req.url?.split('?')[0]?.startsWith('/marketing/integrations')) throw new ForbiddenException('Platform integrations require verified OIDC identity');
      if (req.url?.split('?')[0]?.startsWith('/marketing/media/evidence')) throw new ForbiddenException('Media evidence APIs require verified OIDC identity');
    } else {
      throw new UnauthorizedException('Unsupported authentication mode');
    }
    const permission = permissionForMarketingRoute(req.method ?? '', req.url?.split('?')[0] ?? '');
    if (permission && authMode === 'bootstrap') {
      if (permission !== 'READ_PORTFOLIO' && permission !== 'ASSESS') throw new ForbiddenException('Bootstrap pilot access is limited to portfolio reads and assessment');
    } else if (permission) {
      const fine=creatorRoutePermission(req.method??'',req.url?.split('?')[0]??'');
      if(fine){
        if(!req.identity||!holdsFine(req.identity,fine))throw new ForbiddenException('Marketing permission denied: '+fine);
      }else{
      assertMarketingPermission(req.identity, permission);
      const standalone=req.method==='POST'&&req.url?.split('?')[0]==='/marketing/objectives'&&
       req.body&&typeof req.body==='object'&&!Array.isArray(req.body)&&
       !('period' in req.body||'target' in req.body||'ownerUserId' in req.body);
      if(standalone)await this.roles.assertActorPermission(req.identity!,permission,'createCampaignObjective');
      else await this.roles.assertActorPermission(req.identity!,permission);
      }
    }
    if (req.body && 'organizationId' in req.body) req.body.organizationId = organizationId;
    req.headers['x-organization-id'] = organizationId;
    return true;
  }
}
