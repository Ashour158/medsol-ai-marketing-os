export const CAMPAIGN_TRANSITIONS:Record<string,readonly string[]>={IDEA:['ASSESSMENT','ARCHIVED'],ASSESSMENT:['PROPOSED','ARCHIVED'],PROPOSED:['APPROVAL_PENDING','ARCHIVED'],APPROVAL_PENDING:['APPROVED','PROPOSED'],APPROVED:['PLANNING'],PLANNING:['IN_PRODUCTION'],IN_PRODUCTION:['REVIEW'],REVIEW:['READY','IN_PRODUCTION'],READY:['LIVE'],LIVE:['OPTIMIZING','COMPLETED'],OPTIMIZING:['LIVE','COMPLETED'],COMPLETED:['ANALYZED'],ANALYZED:['LEARNED'],LEARNED:['ARCHIVED'],ARCHIVED:[]};
/** Statuses after an independent approval and before the campaign finishes: approved work may run (schedule, send, test). */
export const CAMPAIGN_EXECUTABLE_STATUSES=['APPROVED','PLANNING','IN_PRODUCTION','REVIEW','READY','LIVE','OPTIMIZING'] as const;
export function isCampaignExecutable(status:string){return (CAMPAIGN_EXECUTABLE_STATUSES as readonly string[]).includes(status)}
export function canTransitionCampaign(from:string,to:string){return CAMPAIGN_TRANSITIONS[from]?.includes(to)??false}
export function assertCampaignTransition(from:string,to:string){if(!canTransitionCampaign(from,to))throw new Error(`Invalid campaign transition: ${from} -> ${to}`)}
export function assertTenant(resourceOrganizationId:string,requestOrganizationId:string){if(resourceOrganizationId!==requestOrganizationId)throw new Error('Tenant boundary violation')}
export * from './campaign.js';