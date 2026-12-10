import {BadRequestException,ConflictException,ForbiddenException,Injectable} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {defaultTabLayout,legacyRoleTemplate,validateTabLayout,type TabLayout} from '@medsol/contracts';
import {PrismaService,withSerializableRetry} from './prisma.service.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';

/** K1: single owner of the tenant workspace tab layout. Layout is presentation
 * only; it never grants API access (every route keeps its own permission). */
export interface WorkspaceLayoutView{organizationId:string;layout:TabLayout;version:number;isDefault:boolean;
 updatedBy:string|null;updatedAt:string|null;grantsPermissions:false}

@Injectable()
export class WorkspaceLayoutService{
 constructor(private readonly db:PrismaService){}
 private transaction<T>(organizationId:string,work:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
  if(typeof organizationId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(organizationId))throw new BadRequestException('Invalid organization');
  return withSerializableRetry(()=>this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
   return work(tx);
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}));
 }
 async get(organizationId:string):Promise<WorkspaceLayoutView>{
  return this.transaction(organizationId,async tx=>{
   const row=await tx.workspaceLayout.findUnique({where:{organizationId}});
   if(!row)return{organizationId,layout:defaultTabLayout(),version:0,isDefault:true,updatedBy:null,updatedAt:null,grantsPermissions:false};
   const checked=validateTabLayout(row.layout);
   // A stored layout that no longer validates (e.g. a tab was removed from the
   // registry) falls back to the default rather than hiding locked tabs.
   return{organizationId,layout:checked.ok?checked.layout:defaultTabLayout(),version:row.version,isDefault:!checked.ok,
    updatedBy:row.updatedBy,updatedAt:row.updatedAt.toISOString(),grantsPermissions:false};
  });
 }
 async save(organizationId:string,actor:VerifiedIdentity,body:unknown):Promise<WorkspaceLayoutView>{
  const b=(body??{}) as {layout?:unknown;expectedVersion?:unknown};
  if(actor.organizationId!==organizationId)throw new ForbiddenException('Cross-tenant workspace layout change denied');
  if(!Number.isInteger(b.expectedVersion)||(b.expectedVersion as number)<0)throw new BadRequestException('expectedVersion required');
  const checked=validateTabLayout(b.layout);
  if(!checked.ok)throw new BadRequestException(checked.errors.join('; '));
  if(!legacyRoleTemplate(actor.role).permissions.includes('tabs:manage'))throw new ForbiddenException('Marketing permission denied: tabs:manage');
  const expected=b.expectedVersion as number;
  return this.transaction(organizationId,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
   const current=await tx.workspaceLayout.findUnique({where:{organizationId}});
   if((current?.version??0)!==expected)throw new ConflictException('Workspace layout changed; reload and retry');
   const layout={...checked.layout,version:expected+1} as unknown as Prisma.InputJsonValue;
   const row=current?
    await tx.workspaceLayout.update({where:{organizationId},data:{layout,version:expected+1,updatedBy:actor.userId}}):
    await tx.workspaceLayout.create({data:{organizationId,layout,version:1,updatedBy:actor.userId}});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,action:'WORKSPACE_LAYOUT_SAVED',
    objectType:'WorkspaceLayout',objectId:row.id,correlationId:randomUUID(),
    before:current?{version:current.version}:Prisma.JsonNull,after:{version:row.version,entries:checked.layout.entries.length}}});
   return{organizationId,layout:checked.layout,version:row.version,isDefault:false,updatedBy:row.updatedBy,
    updatedAt:row.updatedAt.toISOString(),grantsPermissions:false};
  });
 }
}
