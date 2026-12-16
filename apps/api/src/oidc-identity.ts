import { createRemoteJWKSet, jwtVerify } from 'jose';
import { ForbiddenException, Logger, UnauthorizedException } from '@nestjs/common';
const signInLog=new Logger('SignInEvidence');
import {marketingTenantResolutionMode,resolveMarketingOrganizationId,
 disposableOidcCiAllowed,marketingIdentityProvider,pinnedStagingIssuer,
 stagingOidcSubject,hasOidcScope} from '@medsol/contracts';
import { entraSubject, entraTenantId, entraIssuer } from './entra-identity.js';

export type VerifiedIdentity = { userId: string; organizationId: string; email: string; role: string; subject: string; mfa?: boolean; authTime?: Date; issuedAt?: Date };
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

type OidcConfig={issuer:string;audience:string;jwksUrl:string};

async function verifiedClaims(authorization:unknown,organizationId:string,config:OidcConfig){
  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) throw new UnauthorizedException('Bearer authentication required');
  if (!config.issuer || !config.audience || !config.jwksUrl) throw new Error('Incomplete OIDC configuration');
  const identityProvider=marketingIdentityProvider(process.env.MARKETING_IDENTITY_PROVIDER);
  // Validate the independently pinned trust anchor BEFORE any network JWKS access.
  if(identityProvider==='STAGING_OIDC'&&
     (pinnedStagingIssuer(process.env)!==config.issuer||
      process.env.MARKETING_OIDC_JWKS_URL!==config.jwksUrl))
    throw new Error('Staging OIDC issuer/JWKS trust mismatch');
  let url: URL;
  try { url = new URL(config.jwksUrl); } catch { throw new Error('Invalid JWKS URL'); }
  if (url.protocol !== 'https:') throw new Error('OIDC JWKS must use HTTPS');
  let keys = keySets.get(url.href);
  if (!keys) { keys = createRemoteJWKSet(url); keySets.set(url.href, keys); }
  let payload;
  try {
    ({ payload } = await jwtVerify(authorization.slice(7), keys, { issuer: config.issuer, audience: config.audience, algorithms: ['RS256', 'ES256'] }));
  } catch { throw new UnauthorizedException('Invalid or expired OIDC token'); }
  let subject:string;
  let requiredScope:string|undefined;
  if(identityProvider==='STAGING_OIDC'){
   if(pinnedStagingIssuer(process.env)!==config.issuer ||
      process.env.MARKETING_OIDC_JWKS_URL!==config.jwksUrl)
    throw new Error('Staging OIDC issuer/JWKS trust mismatch');
   try{subject=stagingOidcSubject(config.issuer,payload.sub);}
   catch{throw new UnauthorizedException('Verified staging OIDC subject required');}
   requiredScope='marketing';
  }else{
   const tenant=entraTenantId();
   if(config.issuer!==entraIssuer(tenant) &&
      !disposableOidcCiAllowed(config.issuer,process.env))
    throw new Error('Microsoft Entra issuer mismatch');
   subject=entraSubject(payload,tenant);
   requiredScope=process.env.MARKETING_ENTRA_API_SCOPE?.split('/').at(-1);
  }
  if(!requiredScope||!hasOidcScope(payload,requiredScope))
   throw new ForbiddenException('Delegated Marketing API scope required');
  // Signed tenant claim is considered only AFTER jose validates issuer/audience,
  // token signature, expiry and delegated scope. The DB membership remains decisive.
  let verifiedOrganizationId:string;
  try{verifiedOrganizationId=resolveMarketingOrganizationId(payload,organizationId,
   marketingTenantResolutionMode(process.env.MARKETING_TENANT_RESOLUTION_MODE));}
  catch{throw new UnauthorizedException('Verified OIDC organization context required');}
  // Standard OIDC marks a verified address with email_verified; Microsoft Entra never sends it and instead offers the optional
 // xms_edov claim (email domain owner verified). Either must be present: an unverified email never binds an invitation.
 const emailVerified=payload.email_verified===true||(identityProvider!=='STAGING_OIDC'&&(payload.xms_edov===true||payload.xms_edov==='1'||payload.xms_edov==='true'));
 const verifiedEmail=emailVerified&&typeof payload.email==='string'&&payload.email.length<=254?payload.email.trim().toLowerCase():undefined;
  const provisioningAuthorized=payload.marketing_org_owner===true&&
   marketingTenantResolutionMode(process.env.MARKETING_TENANT_RESOLUTION_MODE)==='SIGNED_OIDC_CLAIM';
  // RFC 8176 authentication method references: the identity provider asserts a multi-factor sign-in.
  const amr=Array.isArray(payload.amr)?payload.amr.filter((x):x is string=>typeof x==='string'):[];
  const mfa=amr.includes('mfa')||(amr.includes('pwd')&&amr.some(x=>['otp','hwk','swk','fido','sms','tel'].includes(x)))||amr.includes('fido')||amr.includes('hwk');
  // When the person last actually signed in: auth_time ONLY. iat is when the token was minted (a silent refresh
  // re-mints it), so it is kept separately and is never treated as a sign-in time for step-up.
  const time=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>0?new Date(v*1000):undefined;
  const authTime=time(payload.auth_time),issuedAt=time(payload.iat);
  return {subject,organizationId:verifiedOrganizationId,verifiedEmail,provisioningAuthorized,mfa,...(authTime?{authTime}:{}),...(issuedAt?{issuedAt}:{})};
}

export async function verifyTenantProvisioner(authorization:unknown,config:OidcConfig){
 const claims=await verifiedClaims(authorization,'',config);
 if(!claims.provisioningAuthorized||!claims.verifiedEmail||!/^\S+@\S+\.\S+$/.test(claims.verifiedEmail))
  throw new ForbiddenException('Verified tenant provisioning authority required');
 return {subject:claims.subject,organizationId:claims.organizationId,email:claims.verifiedEmail};
}
export type TenantProvisioner=Awaited<ReturnType<typeof verifyTenantProvisioner>>;

export async function verifyOidcIdentity(
  authorization: unknown,
  organizationId: string,
  config: { issuer: string; audience: string; jwksUrl: string },
  lookup: (subject: string, organizationId: string, verifiedEmail?:string) => Promise<{ id: string; email: string; role: string; oidcSubject: string | null; disabledAt: Date | null } | null>
): Promise<VerifiedIdentity> {
  const claims=await verifiedClaims(authorization,organizationId,config);
  const {verifiedEmail,subject}=claims;
  organizationId=claims.organizationId;
  const user = verifiedEmail?await lookup(subject, organizationId,verifiedEmail):await lookup(subject, organizationId);
  if (!user || user.disabledAt) throw new ForbiddenException('User is not active in this organization');
  if (!user.oidcSubject || user.oidcSubject !== subject) throw new ForbiddenException('OIDC subject is not bound to the provisioned user');
  return { userId: user.id, organizationId:organizationId, email: user.email, role: user.role, subject, mfa:claims.mfa, ...(claims.authTime?{authTime:claims.authTime}:{}), ...(claims.issuedAt?{issuedAt:claims.issuedAt}:{}) };
}

/** The time of a sign-in that an ID token proves: its auth_time, else its issue time, only while recent. */
/** Entra back-dates iat by about five minutes, so the live log showed an ID token exactly 300s old at registration. */
export const ID_TOKEN_SIGN_IN_WINDOW_MS=10*60_000;
export function freshSignInFromClaims(payload:{auth_time?:unknown;iat?:unknown},now=Date.now(),windowMs=ID_TOKEN_SIGN_IN_WINDOW_MS):Date|undefined{
 const at=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>0?v*1000:undefined;
 const t=at(payload.auth_time)??at(payload.iat);
 return t!==undefined&&t<=now+60_000&&now-t<=windowMs?new Date(t):undefined;
}
/**
 * Microsoft Entra access tokens carry no auth_time and can be re-issued from a cache with an old iat, so a session minted
 * right after a real sign-in could end up with no recorded sign-in time and step-up could never succeed. The ID token that
 * the web callback just received is minted for this sign-in. It is verified here (signature, issuer, the app's own client
 * as audience) and accepted only for the same subject as the access token. Any failure just means "no evidence".
 */
export async function idTokenSignInTime(idToken:unknown,subject:string,env:NodeJS.ProcessEnv=process.env,now=Date.now()):Promise<Date|undefined>{
 if(typeof idToken!=='string'||idToken.length<20||idToken.length>8192){signInLog.warn('no usable ID token header on session registration');return undefined;}
 const issuer=env.MARKETING_OIDC_ISSUER,audience=env.MARKETING_OIDC_CLIENT_ID,jwks=env.MARKETING_OIDC_JWKS_URL;
 if(!issuer||!audience||!jwks||marketingIdentityProvider(env.MARKETING_IDENTITY_PROVIDER)==='STAGING_OIDC'){signInLog.warn('ID token sign-in evidence not configured (issuer, client id or JWKS missing)');return undefined;}
 try{
  const url=new URL(jwks);
  if(url.protocol!=='https:')return undefined;
  let keys=keySets.get(url.href);
  if(!keys){keys=createRemoteJWKSet(url);keySets.set(url.href,keys);}
  const {payload}=await jwtVerify(idToken,keys,{issuer,audience,algorithms:['RS256','ES256']});
  if(entraSubject(payload,entraTenantId())!==subject){signInLog.warn('ID token subject differs from the access token subject');return undefined;}
  const t=freshSignInFromClaims(payload,now);
  if(!t)signInLog.warn('ID token has no recent auth_time or iat (auth_time '+String(payload.auth_time)+', iat '+String(payload.iat)+')');
  return t;
 }catch(e){signInLog.warn('ID token rejected: '+(e instanceof Error?e.name+': '+e.message:'unknown error'));return undefined;}
}
