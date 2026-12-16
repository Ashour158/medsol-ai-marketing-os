import type {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
/** Same value as approval.service GOVERNED_PREFIX (kept local to avoid an import cycle; a test pins equality). */
export const GOVERNED_PREFIX='Governed:';
import {permissionForMarketingRoute,type MarketingPermission} from './marketing-permissions.js';

/**
 * One decision rule per approval object type for the universal approvals inbox.
 * Each rule mirrors the owning route: its route (legacy role gate), the fine permissions
 * its service checks with holdsFine, whether it needs all-brand scope, and the record
 * fields that name the maker. INBOX types are decided by ApprovalService.approve (the
 * owner's own decide path); WORKSPACE types change their object in the owning service,
 * so the inbox only links there and never decides them.
 */
export type InboxDecideIn='INBOX'|'WORKSPACE';
type RefModel='campaign'|'marketingProduct'|'marketingPlanLine'|'marketingPurchase'|'contentDraft'|'brand'|'tenantAgentProfile';
export interface InboxSource{
 /** Prisma delegate holding the approved object (objectId is its id). */
 model:string;
 /** Columns joined with " · " as the human title. */
 title?:readonly string[];
 /** JSON column and key holding the title. */
 jsonTitle?:readonly [string,string];
 /** Column whose id names another record that supplies the title. */
 ref?:readonly [string,RefModel];
 /** Columns naming people who may never decide (maker ≠ checker). */
 makers?:readonly string[];
 /** JSON column and keys naming such people. */
 jsonMakers?:readonly [string,readonly string[]];
}
export interface InboxTypeRule{
 decideIn:InboxDecideIn;
 /** Workspace path segment after /app/, with optional #anchor. */
 tab:string;
 /** Owning decide route, method and sample path; its legacy role gate comes from permissionForMarketingRoute. */
 route:readonly ['POST',string];
 /** Fine permissions the owning decide path checks. */
 permissions:readonly PermissionId[];
 /** Legacy permissions the owning decide path rechecks beyond the route. */
 alsoLegacy?:readonly MarketingPermission[];
 /** Owning service requires every brand in scope. */
 allBrands?:boolean;
 /** Approval scope key naming the only reviewer allowed to decide. */
 assignedReviewer?:string;
 source?:InboxSource;
 /** Title read from the approval scope when the object has no table. */
 scopeTitle?:readonly string[];
 /** Sub-view of the workspace where the decision is made (opened with ?section=). */
 section?:string;
}

const decideRoute=['POST','/marketing/approvals/decide'] as const;
const inbox=(tab:string,permissions:readonly PermissionId[],extra:Partial<InboxTypeRule>={}):InboxTypeRule=>({decideIn:'INBOX',tab,route:decideRoute,permissions,...extra});
const owned=(tab:string,path:string,permissions:readonly PermissionId[],source?:InboxSource,extra:Partial<InboxTypeRule>={}):InboxTypeRule=>
 ({decideIn:'WORKSPACE',tab,route:['POST',path],permissions,allBrands:true,...(source?{source}:{}),...extra});
const src=(model:string,title:readonly string[]|undefined,makers:readonly string[]=['createdBy'],extra:Partial<InboxSource>={}):InboxSource=>({model,...(title?{title}:{}),makers,...extra});
const budget=['budget:manage','approvals:decide'] as const;
const profile=(tab:string,path:string,permissions:readonly PermissionId[]):InboxTypeRule=>
 owned(tab,path,permissions,src('governedProfile',undefined,[],{ref:['scopeKey','campaign']}),{allBrands:false});

/** Non-governed approvals: ApprovalService.approve is their only decide path. */
const DIRECT:Record<string,InboxTypeRule>={
 Campaign:inbox('campaigns',['campaign:approve'],{source:src('campaign',['name'],[])}),
 CreativeAssetRevision:inbox('creative',['creative:approve']),
 PublicationPlan:inbox('social',['approvals:decide'],{source:src('campaign',['name'],[])}),
 EmailSend:inbox('email',['approvals:decide'],{source:src('campaign',['name'],[])}),
 CustomMomentPlan:inbox('calendar',['approvals:decide'],{source:src('contentDraft',['title'])}),
 SyntheticPricePromotionProposal:inbox('performance',['approvals:decide'],{source:src('marketingProduct',['name'],[])}),
 SyntheticCampaignChannelPlan:inbox('campaigns',['approvals:decide'],{source:src('campaign',['name'],[])}),
 SyntheticCustomerActivationReview:inbox('settings',['approvals:decide'],{source:src('brand',['name'],[])}),
 SyntheticExperimentPlan:inbox('performance',['approvals:decide']),
 SyntheticLoyaltyEntry:inbox('email',['approvals:decide']),
 SyntheticLeadQualification:inbox('leads',['approvals:decide'],{source:src('marketingConversionSubmission',undefined)}),
 // E09/E20 source authority: the record is the approval row itself, so the title is its own scope label.
 SourceAuthority:inbox('integrations',['integrations:manage'],{scopeTitle:['label']}),
 MarketingConversionForm:inbox('leads',['approvals:decide'],{source:src('marketingConversionForm',['headline'])}),
 SocialCommunityCaseSpecialist:inbox('community',['approvals:decide'],{source:src('socialCommunityCase',undefined,['createdBy','assignedTo'])}),
 OfflineSubscriptionRevision:inbox('settings',['approvals:decide'],{alsoLegacy:['MANAGE_TENANT']}),
 OfflineSpecialistRehearsal:inbox('agents',['approvals:decide'],{alsoLegacy:['MANAGE_TENANT']}),
 OfflineSpecialistOutputReview:inbox('agents',['approvals:decide'],{alsoLegacy:['MANAGE_TENANT']}),
 OfflineSpecialistRegistration:inbox('agents',['approvals:decide'],{alsoLegacy:['MANAGE_TENANT']}),
 OfflineSpecialistRetirement:inbox('agents',['approvals:decide'],{alsoLegacy:['MANAGE_TENANT']}),
 OfflineSpecialistConfiguration:inbox('agents',['approvals:decide'],{alsoLegacy:['MANAGE_TENANT']}),
 OfflineSpecialistDisclosure:inbox('agents',['approvals:decide'],{alsoLegacy:['MANAGE_TENANT']}),
 // Acceptance criteria, uncertainty notes and assignment pins are confirmed in the run inspector.
 BlueprintWorkflowStep:{decideIn:'WORKSPACE',tab:'workflows',route:decideRoute,permissions:['approvals:decide'],scopeTitle:['contract','label'],assignedReviewer:'assignmentPin'},
};

/** Governed approvals (createGovernedApproval): ApprovalService.approve refuses them; the owner decides. */
const GOVERNED:Record<string,InboxTypeRule>={
 AnnualPlan:owned('budget#annual-plan','/marketing/annual-plan/x/review',['campaign:approve'],src('annualPlan',undefined)),
 QuarterObjective:owned('goals#quarterly-objectives','/marketing/objectives/x/review',['campaign:approve'],src('marketingObjective',['name'])),
 CustomKpi:owned('goals','/marketing/kpis/custom/x/decide',['reports:manage'],src('customKpiDefinition',['name'])),
 CopyVariant:owned('content','/marketing/copy-variants/x/action',['creative:approve'],src('copyVariant',undefined,['createdBy'],{jsonTitle:['content','headline']}),{allBrands:false,section:'variants'}),
 CreativeTemplate:owned('templates','/marketing/templates/x/action',['creative:approve'],src('creativeTemplate',['title'])),
 ContentDerivative:owned('localization','/marketing/localization/x/action',['creative:approve'],src('contentDerivative',['market','channel','locale'])),
 MarketingPlanLine:owned('budget','/marketing/plans/lines/x/decide',['budget:manage'],src('marketingPlanLine',['program','tactic'])),
 MarketingPurchase:owned('budget','/marketing/plans/purchases/x/decide',['budget:manage'],src('marketingPurchase',['title'],['requestedBy'])),
 MarketingLaunchReadiness:owned('readiness','/marketing/launches/x/decide',['budget:manage'],src('marketingLaunchReadiness',undefined,['createdBy'],{ref:['productId','marketingProduct']})),
 MarketingCampaignCloseout:owned('budget','/marketing/plans/closeouts/x/decide',['budget:manage'],src('marketingCampaignCloseout',undefined,['createdBy'],{ref:['campaignId','campaign']})),
 PlanAmendment:owned('budget','/marketing/plans/amendments/x/decide',budget,src('planAmendment',undefined,['createdBy'],{ref:['planLineId','marketingPlanLine']})),
 PlanScenario:owned('budget','/marketing/plans/scenarios/x/decide',budget,src('planScenario',['title'])),
 PlanExchangeRate:owned('budget','/marketing/plans/exchange-rates/x/decide',budget,src('planExchangeRate',['fromCurrency','toCurrency'])),
 PurchaseOrderAmendment:owned('budget','/marketing/plans/purchases/x/order-amendments',budget,src('purchaseOrderAmendment',undefined,['createdBy'],{ref:['purchaseId','marketingPurchase']})),
 CampaignSettlementEvidence:owned('budget','/marketing/plans/closeouts/x/settlement-evidence',budget,src('campaignSettlementEvidence',undefined,['createdBy'],{ref:['purchaseId','marketingPurchase']})),
 ProductPortfolioRevision:owned('budget','/marketing/plans/portfolio/x/review',budget,src('productPortfolioRevision',undefined,['createdBy'],{ref:['productId','marketingProduct']})),
 MarketProductEntitlement:owned('budget','/marketing/plans/portfolio/x/entitlement-review',budget,src('marketProductEntitlement',undefined,['createdBy'],{ref:['productId','marketingProduct']})),
 MarketingWorkTask:owned('tasks','/marketing/work/tasks/x/decide',['tasks:manage'],src('workflowExecution',undefined,[],{jsonTitle:['input','title'],jsonMakers:['input',['assignee','requestedBy']]})),
 MarketingAdProposal:owned('ads','/marketing/ads/proposals/x/decide',['ads:manage','budget:manage'],src('marketingAdProposal',['campaignRef'])),
 // v2.7 Part XIII WF92
 AdLaunch:owned('ads','/marketing/growth/ads/launches/x/decide',['ads:manage','budget:manage'],src('adLaunch',['headline'])),
 AdBudgetRule:owned('ads','/marketing/growth/ads/rules/x/decide',['budget:manage'],src('adBudgetRule',['name'])),
 AdBudgetMove:owned('ads','/marketing/growth/ads/moves/x/decide',['budget:manage'],src('adBudgetMove',['kind','currency'],['proposedBy'])),
 SimulationConnection:owned('integrations','/marketing/connections/x/decide',['integrations:manage'],src('integrationConnection',['destinationLabel'])),
 MarketingCoopClaim:owned('field','/marketing/field/cofund/x/decide',['field:manage'],src('marketingCoopClaim',['partner'])),
 ProfessionalEngagement:owned('engagements','/marketing/engagements/x/decide',['engagements:manage'],src('professionalEngagement',['purpose'])),
 MarketingCreatorAgreement:owned('events','/marketing/creators/x/decide',['events:manage'],src('marketingCreatorAgreement',['handle','platform'])),
 MarketingInternalCommunication:owned('events','/marketing/internal-comms/x/decide',['events:manage'],src('marketingInternalCommunication',['title'])),
 MarketingEventVendor:owned('events','/marketing/events/vendors/x/decide',['events:manage'],src('marketingEventVendor',['supplier'])),
 CollateralDocument:owned('collateral','/marketing/collateral/x/decide',['creative:approve'],src('collateralDocument',['title'])),
 CreativeRightsRecord:owned('ugc','/marketing/ugc/x/decide',['ugc:manage','creative:approve'],src('creativeRightsRecord',['title'])),
 CreativeResourceAcquisition:owned('ugc','/marketing/ugc/acquisitions/x/decide',['ugc:manage','creative:approve'],src('creativeResourceAcquisition',['purpose'])),
 BrandedClaimReference:owned('compliance','/marketing/compliance/branded-claims/x/review',['claims:review','approvals:decide'],src('claimReference',['claimText'])),
 RegulatedMaterial:owned('compliance','/marketing/compliance/materials/x/decide',['claims:review'],src('regulatedMaterial',['title']),{allBrands:false}),
 MotionProject:owned('motion','/marketing/motion/projects/x/decide',['creative:approve'],src('motionProject',['title']),{allBrands:false}),
 TrendDraftReview:owned('trends','/marketing/work/trend-reviews/decide',['creative:approve','approvals:decide'],src('contentDraft',['title']),{assignedReviewer:'reviewerId'}),
 VoiceEditEvidence:owned('brand','/marketing/brand-voice/examples/x/decide',['brand:manage'],src('voiceEditEvidence',undefined,['createdBy'],{ref:['draftId','contentDraft']})),
 ProfileMarketingContext:profile('company','/marketing/company/context/x/decide',['company:manage']),
 ProfileBrandVoice:profile('brand','/marketing/brand-voice/x/decide',['brand:manage']),
 ProfileRulebook:profile('compliance','/marketing/compliance/rulebooks/x/decide',['claims:review']),
 ProfileCampaignStrategy:profile('strategy','/marketing/campaigns/x/strategy/y/decide',['campaign:approve']),
 ProfileBrandPolicy:{...profile('brand','/marketing/brand/policies/x/review',['brand:manage','approvals:decide']),allBrands:true},
 KnowledgeConflictResolution:owned('knowledge','/marketing/knowledge/conflicts/x/decide',['knowledge:manage'],src('knowledgeRelation',['note'])),
 SafetyProcedure:owned('quality','/marketing/quality/safety-procedure/x/decide',['quality:manage'],src('safetyProcedure',['routingRole'])),
 SyntheticRewardDefinition:owned('email','/marketing/loyalty/rewards/x/decide',['email:manage','budget:manage'],src('syntheticRewardDefinition',['name'])),
 MarketingConfigPackage:owned('configuration','/marketing/admin/releases/x/decide',['config:manage'],src('marketingConfigPackage',['title'])),
 MasterDataImport:owned('configuration','/marketing/admin/imports/x/action',['config:manage'],src('masterDataImport',['kind'])),
 ManagementKitInstallation:owned('configuration','/marketing/admin/kits/installations/x/decide',['config:manage'],src('managementKitInstallation',['kitId'],['requestedBy'])),
 TenantDeletionRequest:owned('settings','/marketing/admin/subscription/deletion/x/decide',['settings:manage'],src('tenantDeletionRequest',['reason'],['requestedBy'])),
 AgentSkillRollout:owned('agents','/marketing/agents/runtime-studio/rollouts/x',['agents:manage','approvals:decide'],src('agentSkillRollout',['skillKey'])),
 AgentTeachingExample:owned('workforce','/marketing/workforce/examples/x/decide',['workforce:manage'],src('agentTeachingExample',undefined,['createdBy'],{ref:['profileId','tenantAgentProfile']})),
 TenantAgentProfile:owned('workforce','/marketing/workforce/profiles/x/decide',['agents:manage'],src('tenantAgentProfile',['displayName'])),
 BrainRunStepSkip:owned('workforce','/marketing/workforce/runs/x/control',['workforce:manage'],undefined,{scopeTitle:['reason']}),
 WorkflowStepSkip:owned('workflows','/marketing/studio/runs/x/steps',['workflow:manage'],undefined,{allBrands:false,scopeTitle:['stepKey']}),
 // v2.7 WF93
 SocialReplyTemplate:owned('social-inbox','/marketing/growth/inbox/templates/x/decide',['approvals:decide'],src('socialReplyTemplate',['name'])),
};

export const APPROVAL_INBOX_RULES:Readonly<Record<string,InboxTypeRule>>={...DIRECT,
 ...Object.fromEntries(Object.entries(GOVERNED).map(([type,rule])=>[GOVERNED_PREFIX+type,rule]))};
export const inboxRule=(objectType:string):InboxTypeRule|null=>APPROVAL_INBOX_RULES[objectType]??null;
export const legacyRouteFor=(rule:InboxTypeRule)=>permissionForMarketingRoute(rule.route[0],rule.route[1]);
export const workspacePath=(objectType:string)=>{const r=inboxRule(objectType);return '/app/'+(r?.tab??'approvals')+(r?.section?'?section='+r.section:'');};

type Row=Record<string,unknown>&{id:string};
type Delegate={findMany(args:unknown):Promise<Row[]>};
const delegate=(tx:Prisma.TransactionClient,model:string)=>(tx as unknown as Record<string,Delegate>)[model]!;
const text=(v:unknown)=>typeof v==='string'&&v.trim()?v.trim():null;
const jsonAt=(v:unknown,key:string)=>v&&typeof v==='object'&&!Array.isArray(v)?(v as Record<string,unknown>)[key]:undefined;
const refTitle:Record<RefModel,{title:readonly string[]}>={campaign:{title:['name']},marketingProduct:{title:['name']},marketingPlanLine:{title:['program','tactic']},
 marketingPurchase:{title:['title']},contentDraft:{title:['title']},brand:{title:['name']},tenantAgentProfile:{title:['displayName']}};
const joined=(row:Row|undefined,fields:readonly string[])=>{const parts=fields.map(f=>text(row?.[f])).filter((p):p is string=>!!p);return parts.length?parts.join(' · '):null;};

/** Loads human titles and maker ids for approved objects, one query per object type. */
export async function inboxSubjects(tx:Prisma.TransactionClient,organizationId:string,rows:readonly {objectType:string;objectId:string;scope:unknown}[]){
 const titles=new Map<string,string>(),makers=new Map<string,string[]>();
 const key=(type:string,id:string)=>type+'\u0000'+id;
 const byType=new Map<string,string[]>();
 for(const r of rows){
  const rule=inboxRule(r.objectType);
  if(rule?.scopeTitle){const t=text(rule.scopeTitle.reduce<unknown>((v,k)=>jsonAt(v,k),r.scope));if(t)titles.set(key(r.objectType,r.objectId),t);}
  if(rule?.source)byType.set(r.objectType,[...(byType.get(r.objectType)??[]),r.objectId]);
 }
 const refs=new Map<RefModel,Set<string>>(),pending:{type:string;row:Row;source:InboxSource}[]=[];
 await Promise.all([...byType].map(async([type,ids])=>{
  const source=inboxRule(type)!.source!;
  const select:Record<string,true>={id:true};
  for(const f of [...(source.title??[]),...(source.makers??[]),...(source.ref?[source.ref[0]]:[]),...(source.jsonTitle?[source.jsonTitle[0]]:[]),...(source.jsonMakers?[source.jsonMakers[0]]:[])])select[f]=true;
  const found=await delegate(tx,source.model).findMany({where:{organizationId,id:{in:[...new Set(ids)]}},select});
  for(const row of found){
   pending.push({type,row,source});
   if(source.ref){const id=text(row[source.ref[0]]);if(id)refs.set(source.ref[1],(refs.get(source.ref[1])??new Set()).add(id));}
  }
 }));
 const refRows=new Map<string,Row>();
 await Promise.all([...refs].map(async([model,ids])=>{
  const select:Record<string,true>={id:true};for(const f of refTitle[model].title)select[f]=true;
  for(const row of await delegate(tx,model).findMany({where:{organizationId,id:{in:[...ids]}},select}))refRows.set(model+'\u0000'+row.id,row);
 }));
 for(const {type,row,source} of pending){
  const k=key(type,row.id);
  const ref=source.ref?refRows.get(source.ref[1]+'\u0000'+text(row[source.ref[0]])):undefined;
  const title=(source.jsonTitle?text(jsonAt(row[source.jsonTitle[0]],source.jsonTitle[1])):null)??(source.title?joined(row,source.title):null)??
   (source.ref?joined(ref,refTitle[source.ref[1]].title):null);
  if(title&&!titles.has(k))titles.set(k,title.slice(0,200));
  const people=[...(source.makers??[]).map(f=>text(row[f])),...(source.jsonMakers?source.jsonMakers[1].map(f=>text(jsonAt(row[source.jsonMakers![0]],f))):[])]
   .filter((p):p is string=>!!p);
  makers.set(k,people);
 }
 return {title:(type:string,id:string)=>titles.get(key(type,id))??null,makers:(type:string,id:string)=>makers.get(key(type,id))??[]};
}

/** G1-006: a person-readable name for an approval object type ("Governed:ProfileCampaignStrategy" becomes "campaign strategy"). */
export const approvalObjectLabel=(objectType:string):string=>{
 const bare=objectType.startsWith(GOVERNED_PREFIX)?objectType.slice(GOVERNED_PREFIX.length).replace(/^Profile(?=[A-Z])/,''):objectType;
 return bare.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_:]+/g,' ').trim().toLowerCase()||'item';
};
