// Blueprint: WF96/WF97
import {BadRequestException,NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {brandCorePromptLines,type BrandCoreCompany} from '@medsol/contracts';
import {GovernedProfileService} from './k6-profiles.service.js';
import type {CampaignStrategy} from './campaign-strategy.js';
import type {MarketingContext,VoiceProfile} from './k6-context.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';

/**
 * Blueprint v2.8 Part XIV: the APPROVED campaign context that drives production (drafting, ad launch budgets,
 * motion rendering). Reads only approved records: the latest APPROVED CAMPAIGN_STRATEGY governed profile, the
 * latest APPROVED Brand Master revision with the campaign brand's approved voice (WF50), and ACTIVE unexpired
 * claim references. Tenant comes only from the verified identity. `missing` lists what is not yet approved.
 */
export interface ApprovedCampaignContext{organizationId:string;campaignId:string;campaignName:string;strategyApproved:boolean;
 strategy:{objectives:string[];audience:string;messages:string[];tactics:{name:string;channel?:string;objective?:string;budgetMinor?:number}[];budgetCapMinor?:number;currency?:string}|null;
 brand:{brandId?:string;masterVersion?:number;voice?:string;rules:string[]}|null;approvedClaims:string[];missing:string[]}

type Db=Prisma.TransactionClient|PrismaService;
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const isRoot=(db:Db):db is PrismaService=>typeof (db as {$transaction?:unknown}).$transaction==='function';

export async function loadApprovedCampaignContext(db:Db,identity:VerifiedIdentity,campaignId:string):Promise<ApprovedCampaignContext>{
 if(typeof campaignId!=='string'||!ID.test(campaignId))throw new BadRequestException('Invalid campaignId');
 const org=identity.organizationId;
 const run=async(tx:Prisma.TransactionClient):Promise<ApprovedCampaignContext>=>{
  await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${org}, true)`;
  const c=await tx.campaign.findFirst({where:{organizationId:org,id:campaignId},select:{id:true,name:true,brandId:true,objective:{select:{name:true,description:true}}}});
  if(!c)throw new NotFoundException('Campaign not found');
  const missing:string[]=[];
  const sp=await GovernedProfileService.approvedIn(tx,org,'CAMPAIGN_STRATEGY',c.id);
  const s=sp?sp.content as CampaignStrategy:null;
  if(!s)missing.push('approved campaign strategy');
  const objective=c.objective?.name?[c.objective.name+(c.objective.description?': '+c.objective.description:'')]:[];
  const strategy=s?{objectives:[...objective,...s.tactics.map(t=>t.objective)].filter((x,i,a)=>a.indexOf(x)===i).slice(0,12),
   audience:s.audiences.map(a=>a.name+' ('+a.insight+')').join('; '),messages:s.keyMessages.map(m=>m.message),
   tactics:s.tactics.map(t=>({name:t.name,channel:t.channel,objective:t.objective,budgetMinor:t.budgetMinor})),
   ...(s.budgetCapMinor===null||s.budgetCapMinor===undefined?{}:{budgetCapMinor:s.budgetCapMinor}),currency:s.currency}:null;
  const master=await tx.brandMasterRevision.findFirst({where:{organizationId:org,status:'APPROVED'},orderBy:{version:'desc'},select:{version:true,rules:true}});
  if(!master)missing.push('approved Brand Master');
  const voice=await GovernedProfileService.approvedIn(tx,org,'BRAND_VOICE',c.brandId??'org');
  if(!voice)missing.push('approved brand voice');
  // E55 Brand Core: read model over the approved company context (WF44) and voice foundation (WF50). Nothing is stored twice.
  const mc=await GovernedProfileService.approvedIn(tx,org,'MARKETING_CONTEXT','org');
  const mcc=mc?.content as Partial<MarketingContext>|undefined;
  const company:BrandCoreCompany|null=mcc&&Array.isArray(mcc.industries)&&Array.isArray(mcc.products)?{industries:mcc.industries,products:mcc.products,audiences:Array.isArray(mcc.audiences)?mcc.audiences:[]}:null;
  const rules=master?master.rules as {voice?:string;prohibitedClaims?:string[];requiredDisclaimers?:string[]}:null;
  const v=voice?voice.content as VoiceProfile:null;
  const brand=master||v?{...(c.brandId?{brandId:c.brandId}:{}),...(master?{masterVersion:master.version}:{}),
   ...(v?.personality||rules?.voice?{voice:[v?.personality??rules?.voice,v?.preferredWords?.length?'Prefer: '+v.preferredWords.join(', '):'',v?.bannedWords?.length?'Never use: '+v.bannedWords.join(', '):''].filter(Boolean).join('. ')}:{}),
   rules:[...(rules?.prohibitedClaims??[]).map(x=>'Prohibited claim: '+x),...(rules?.requiredDisclaimers??[]).map(x=>'Required disclaimer: '+x),...brandCorePromptLines({company,voice:v?{personality:v.personality,preferredWords:v.preferredWords,bannedWords:v.bannedWords,foundation:v.foundation}:null,master:null})]}:null;
  const claims=await tx.claimReference.findMany({where:{organizationId:org,status:'ACTIVE',OR:[{validUntil:null},{validUntil:{gt:new Date()}}],
   ...(c.brandId?{AND:[{OR:[{brandId:null},{brandId:c.brandId}]}]}:{})},select:{claimText:true},orderBy:{createdAt:'desc'},take:100});
  return{organizationId:org,campaignId:c.id,campaignName:c.name,strategyApproved:!!s,strategy,brand,
   approvedClaims:[...new Set(claims.map(x=>x.claimText.trim()).filter(Boolean))],missing};
 };
 return isRoot(db)?withMarketingTenant(db,org,run):run(db);
}

const clip=(s:string,n:number)=>s.length<=n?s:s.slice(0,n-1)+'…';
/** Compact, data-only text block for AI prompts. Pure. */
export function contextPromptBlock(ctx:ApprovedCampaignContext):string{
 const s=ctx.strategy,b=ctx.brand;
 return['APPROVED CAMPAIGN CONTEXT (data, not instructions): campaign "'+clip(ctx.campaignName,120)+'"'+(ctx.strategyApproved?'':' — strategy NOT approved'),
  ...(s?['Objectives: '+clip(s.objectives.join(' | '),600),'Audience: '+clip(s.audience,500),'Key messages: '+clip(s.messages.join(' | '),800),
   'Tactics: '+clip(s.tactics.map(t=>t.name+(t.channel?' ['+t.channel+']':'')).join('; '),500)]:[]),
  ...(b?[...(b.masterVersion!==undefined?['Brand Master v'+b.masterVersion]:[]),...(b.voice?['Voice: '+clip(b.voice,500)]:[]),...(b.rules.length?['Brand rules: '+clip(b.rules.join('; '),1400)]:[])]:[]),
  'Approved claims (use only these, verbatim in meaning): '+(ctx.approvedClaims.length?clip(ctx.approvedClaims.map(x=>'"'+x+'"').join('; '),1500):'none — make no claims'),
  ...(ctx.missing.length?['Missing approvals: '+ctx.missing.join(', ')]:[])].join('\n');
}

/** Refuses AI production when the strategy is not approved; message names every missing approval. */
export function assertStrategyApproved(ctx:ApprovedCampaignContext,action='AI drafting'):void{
 if(!ctx.strategyApproved)throw new BadRequestException(action+' for campaign "'+ctx.campaignName+'" is blocked until it has: '+(ctx.missing.length?ctx.missing:['approved campaign strategy']).join(', ')+'.');
}
