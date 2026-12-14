import {NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import type {EffectivePermissions} from './effective-permissions.js';

export type BrandScope=EffectivePermissions['brandScope'];
export const brandWhere=(scope:BrandScope):{brandId?:{in:string[]}}=>scope==='ALL'?{}:{brandId:{in:scope}};
export function requireBrand(scope:BrandScope,brandId:string|null|undefined){
 if(scope!=='ALL'&&(!brandId||!scope.includes(brandId)))throw new NotFoundException('Record not found in your brands');
}
export async function requireCampaignBrand(tx:Prisma.TransactionClient,org:string,id:string,scope:BrandScope){
 if(scope==='ALL')return;
 if(!await tx.campaign.findFirst({where:{organizationId:org,id,...brandWhere(scope)},select:{id:true}}))
  throw new NotFoundException('Campaign not found in your brands');
}
export async function brandedApprovalsWhere(tx:Prisma.TransactionClient,org:string,scope:BrandScope):Promise<Prisma.ApprovalWhereInput>{
 if(scope==='ALL')return{};
 const [campaigns,drafts]=await Promise.all([
  tx.campaign.findMany({where:{organizationId:org,...brandWhere(scope)},select:{id:true}}),
  tx.contentDraft.findMany({where:{organizationId:org,...brandWhere(scope),kind:'MOMENT_PLAN'},select:{id:true}}),
 ]);
 return {OR:[{objectType:{in:['Campaign','PublicationPlan','EmailSend']},objectId:{in:campaigns.map(c=>c.id)}},
  {objectType:'CreativeAssetRevision',creativeAssetRevision:{asset:{brandId:{in:scope}}}},
  {objectType:'CustomMomentPlan',objectId:{in:drafts.map(d=>d.id)}}]};
}
export async function requireApprovalBrand(tx:Prisma.TransactionClient,org:string,id:string,scope:BrandScope){
 if(scope==='ALL')return;
 const where=await brandedApprovalsWhere(tx,org,scope);
 if(!await tx.approval.findFirst({where:{organizationId:org,id,...where},select:{id:true}}))
  throw new NotFoundException('Approval not found in your brands');
}

// Each entry belongs to a controller that applies the authoritative brand filter.
const daily=new Set([
 'GET /marketing/campaigns','GET /marketing/campaigns/portfolio','POST /marketing/campaigns','POST /marketing/campaigns/transition',
 'GET /marketing/publications/editorial-calendar','GET /marketing/publications/editorial-calendar/brands',
 'GET /marketing/publications/reschedules','POST /marketing/publications/reschedules','POST /marketing/publications/reschedules/propose',
 'GET /marketing/ai/status','GET /marketing/drafts','POST /marketing/drafts/generate','POST /marketing/calendar/plan-proposals',
 'GET /marketing/copy-variants','POST /marketing/copy-variants',
 'GET /marketing/approvals/pending','POST /marketing/approvals/decide',
 'GET /marketing/notifications','GET /marketing/notifications/unread-count','POST /marketing/notifications/read',
 'GET /marketing/notifications/preferences','POST /marketing/notifications/preferences','GET /marketing/workspace/preferences',
]);
const segment='[A-Za-z0-9_-]{1,128}';
const dailyRecords=new RegExp(`^(?:GET /marketing/campaigns/${segment}(?:/phase)?|GET /marketing/drafts/${segment}|POST /marketing/drafts/${segment}/(?:revise|archive)|POST /marketing/copy-variants/${segment}/action)$`);
// WF98. LaunchSpineOperations filters the read and passes the same grant to every transition.
const campaignHandoffs=new RegExp(`^(?:GET /marketing/launch-spine/${segment}/next|POST /marketing/launch-spine/${segment}/(?:advance|production|review|schedule|report))$`);
export function isBrandAwareRoute(method:string,path:string){
 const route=method+' '+path;
 return daily.has(route)||dailyRecords.test(route)||campaignHandoffs.test(route);
}
