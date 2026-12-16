import {randomUUID} from 'node:crypto';
import {ForbiddenException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {invitationExpiryDaysIn} from './tenant-role-policy.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import type {TenantBrandService} from './tenant-brand.service.js';
import {revokeUserSessionsInTransaction} from './session-revocation.js';
import {assertEnabled,binding,deliver,denied,digest,emailAction,emailTenant,hashPassword,matches,newPassword,nonce,
 personalTenant,proof,registrationEnabled,sessionProof,sign,throttle,verify} from './email-access.js';

type Tx=Prisma.TransactionClient;
const audit=(tx:Tx,organizationId:string,action:string,id?:string)=>tx.auditEvent.create({data:{
 organizationId,actorType:id?'HUMAN':'SYSTEM',actorId:id??'email-access',action,objectType:'User',
 objectId:id??'anonymous',correlationId:randomUUID()
}});
async function member(tx:Tx,organizationId:string,email:string){
 const rows=await tx.user.findMany({where:{organizationId,email:{equals:email,mode:'insensitive'}},
  take:2,select:{id:true,email:true,disabledAt:true,oidcSubject:true,invitedAt:true,passwordCredential:true,sessionsRevokedAt:true}});
 const u=rows[0];
 if(rows.length!==1||!u||u.disabledAt)return null;
 if(!u.oidcSubject&&(!u.invitedAt||u.invitedAt.getTime()<Date.now()-(await invitationExpiryDaysIn(tx,organizationId))*86400000))return null;
 return u;
}
async function allowed(tx:Tx,tenant:string){
 return (await effectiveSettingsInTransaction(tx,tenant))['security.requireMfa']!==true;
}
async function lock(tx:Tx,tenant:string,id:string){
 await tx.$queryRaw`SELECT "id" FROM "User" WHERE "organizationId"=${tenant} AND "id"=${id} FOR UPDATE`;
}
async function save(tx:Tx,organizationId:string,id:string,bound:string,passwordHash:string|null){
 const data={binding:bound,passwordHash,enrollmentDigest:null,enrollmentExpiresAt:null};
 await tx.passwordCredential.upsert({where:{organizationId_id:{organizationId,id}},create:{organizationId,id,...data},update:data});
}
async function start(tx:Tx,organizationId:string,userId:string){
 const id=randomUUID(),expiresAt=Date.now()+3600000;
 const accessToken='local:'+sign('session',{tenant:organizationId,id,nonce:nonce()});
 await tx.authSession.create({data:{id,organizationId,userId,expiresAt:new Date(expiresAt),signInAt:new Date(),passwordTokenDigest:digest(accessToken)}});
 await audit(tx,organizationId,'EMAIL_SESSION_STARTED',userId);
 return {organizationId,sessionId:id,expiresAt,accessToken};
}
export async function emailIdentity(db:PrismaService,token:string,id:unknown):Promise<VerifiedIdentity>{
 const parsed=sessionProof.safeParse(verify('session',token.slice(6)));
 if(!parsed.success||parsed.data.id!==id)throw denied();
 const {tenant:organizationId}=parsed.data;
 assertEnabled(organizationId);
 return withMarketingTenant(db,organizationId,async tx=>{
  const row=await tx.authSession.findFirst({where:{organizationId,id:parsed.data.id,revokedAt:null,
   expiresAt:{gt:new Date()},passwordTokenDigest:digest(token)},include:{user:{include:{passwordCredential:true}}}});
  const user=row?.user;
  if(!row||!user?.oidcSubject||user.disabledAt||user.passwordCredential?.binding!==binding(user)||!await allowed(tx,organizationId))throw denied();
  return {organizationId,userId:user.id,role:user.role,email:user.email,subject:user.oidcSubject,mfa:false,authTime:row.createdAt};
 });
}
export async function selfPassword(db:PrismaService,identity:VerifiedIdentity,raw:unknown,sessionId:string|undefined){
 const {organizationId,userId,email}=identity;
 assertEnabled(organizationId);
 throttle(email.toLowerCase());
 const parsed=newPassword.safeParse(raw);
 if(!parsed.success||!sessionId)throw denied();
 const hash=await hashPassword(parsed.data);
 return withMarketingTenant(db,organizationId,async tx=>{
  await lock(tx,organizationId,userId);
  const u=await member(tx,organizationId,email);
  if(!u||u.id!==userId||u.oidcSubject!==identity.subject||!await allowed(tx,organizationId)||
   !await tx.authSession.findFirst({where:{organizationId,userId,id:sessionId,revokedAt:null,expiresAt:{gt:new Date()},passwordTokenDigest:null}}))
   throw new ForbiddenException('Fresh federated sign-in required');
  await save(tx,organizationId,userId,binding(u),hash);
  await revokeUserSessionsInTransaction(tx,organizationId,[userId],{signOutEverywhere:true});
  await audit(tx,organizationId,'PASSWORD_SET',userId);
  return {ok:true};
 });
}
export async function emailAccess(db:PrismaService,tenants:TenantBrandService,raw:unknown,send=deliver){
 const input=emailAction.safeParse(raw);
 if(!input.success)throw denied();
 const b=input.data;
 const ticket=b.action==='verify'?proof.safeParse(verify('mail',b.ticket)).data:undefined;
 if(b.action==='verify'&&(!ticket||ticket.expires<=Date.now()))throw denied();
 const email=b.action==='verify'?ticket!.email:b.email;
 const organizationId=b.action==='verify'?ticket!.tenant:emailTenant(email,b.workspace);
 assertEnabled(organizationId);
 throttle(email);
 if(b.action==='request'){
  const create=registrationEnabled()&&organizationId===personalTenant(email)&&
   !await withMarketingTenant(db,organizationId,tx=>tx.organization.findUnique({where:{id:organizationId},select:{id:true}}));
  const expires=Date.now()+900000;
  const link=sign('mail',{tenant:organizationId,email,nonce:nonce(),issued:Date.now(),expires,create});
  const issue=create||await withMarketingTenant(db,organizationId,async tx=>{
   const u=await member(tx,organizationId,email);
   if(!u||!await allowed(tx,organizationId)){
    if(await tx.organization.findUnique({where:{id:organizationId}}))await audit(tx,organizationId,'EMAIL_ACCESS_DENIED');
    return false;
   }
   const data={binding:binding(u),enrollmentDigest:digest(link),enrollmentExpiresAt:new Date(expires)};
   await tx.passwordCredential.upsert({where:{organizationId_id:{organizationId,id:u.id}},create:{id:u.id,organizationId,...data},
    update:{...data,...(u.passwordCredential?.binding!==data.binding?{passwordHash:null}:{})}});
   await audit(tx,organizationId,'EMAIL_LINK_REQUESTED');
   return true;
  });
  if(issue)await send(email,link,create,b.language==='ar');
  return {sent:true};
 }
 const hash=b.action==='verify'&&b.password?await hashPassword(b.password):null;
 if(ticket?.create){
  if(!registrationEnabled()||personalTenant(email)!==organizationId||b.action!=='verify'||!b.companyName)throw denied();
  const subject='email:'+randomUUID();
  return tenants.provisionAdministratorInTransaction({organizationId,email,subject},b.companyName,async(tx,id)=>{
   if(!await allowed(tx,organizationId)||ticket.expires<=Date.now())throw denied();
   await save(tx,organizationId,id,binding({email,oidcSubject:subject,invitedAt:null}),hash);
   return {...await start(tx,organizationId,id),created:true};
  });
 }
 const before=await withMarketingTenant(db,organizationId,tx=>member(tx,organizationId,email));
 const stored=before?.passwordCredential?.passwordHash;
 const valid=b.action==='login'?await matches(b.password,stored):false;
 const session=await withMarketingTenant(db,organizationId,async tx=>{
  if(before)await lock(tx,organizationId,before.id);
  const u=await member(tx,organizationId,email),c=u?.passwordCredential;
  const refuse=async()=>{
   if(await tx.organization.findUnique({where:{id:organizationId}}))await audit(tx,organizationId,'EMAIL_ACCESS_DENIED');
   return null;
  };
  if(!u||!before||u.id!==before.id||!c||c.binding!==binding(u)||!await allowed(tx,organizationId))return refuse();
  if(b.action==='login'){
   if(!valid||!u.oidcSubject||stored!==c.passwordHash||before.sessionsRevokedAt?.getTime()!==u.sessionsRevokedAt?.getTime())return refuse();
  }else{
   if(!ticket||ticket.expires<=Date.now()||(u.sessionsRevokedAt&&ticket.issued<=u.sessionsRevokedAt.getTime())||c.enrollmentDigest!==digest(b.ticket)||!c.enrollmentExpiresAt||c.enrollmentExpiresAt.getTime()<=Date.now())return refuse();
   const consumed=await tx.passwordCredential.updateMany({where:{organizationId,id:u.id,enrollmentDigest:digest(b.ticket)},
    data:{enrollmentDigest:null,enrollmentExpiresAt:null}});
   if(consumed.count!==1)return refuse();
   if(!u.oidcSubject){
    u.oidcSubject='email:'+randomUUID();
    await tx.user.update({where:{organizationId_id:{organizationId,id:u.id}},data:{oidcSubject:u.oidcSubject}});
    await audit(tx,organizationId,'INVITATION_EMAIL_BOUND',u.id);
   }
   await save(tx,organizationId,u.id,binding(u),hash??c.passwordHash);
   if(hash){
    await revokeUserSessionsInTransaction(tx,organizationId,[u.id],{signOutEverywhere:true});
    await audit(tx,organizationId,'PASSWORD_RESET',u.id);
   }
  }
  return start(tx,organizationId,u.id);
 });
 if(!session)throw denied();
 return session;
}
