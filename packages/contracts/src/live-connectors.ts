/**
 * E16 Platform Connectors — live connector catalog and the single gate every
 * live provider call must pass (blueprint §11.3 connector contract, §560 kill
 * switches). Pure: no I/O. Credentials are never settings: each connector names
 * the server environment variable that holds its secret.
 *
 * A connector may call its provider only when ALL of these hold:
 *  1. the deployment allows external effects (MARKETING_EXTERNAL_EFFECTS_ENABLED=true);
 *  2. the server operator enabled this connector (MARKETING_LIVE_CONNECTORS lists its id);
 *  3. its credential is configured on the server;
 *  4. the company's global stop is off (features.killSwitchExternalEffects=false);
 *  5. the company allowed this connector (integrations.liveConnectors lists its id).
 * Default for every company and deployment: blocked.
 */
export type ConnectorFamily='SOCIAL_PUBLISH'|'EMAIL_SEND'|'ANALYTICS_READ'|'CRM_READ'|'ADS_READ'|'LISTENING_READ'|'ADS_MANAGE'|'INBOX_READ'|'INBOX_REPLY';
export interface LiveConnectorManifest{
 id:string;name:string;family:ConnectorFamily;effect:'READ'|'WRITE';
 /** Exact HTTPS hosts the connector may call; nothing else. */
 allowedHosts:readonly string[];
 /** Server environment variable that holds the credential. Never stored in the database or settings. */
 credentialEnv:string;
 /** Blueprint items this connector serves. */
 serves:readonly string[];
 version:string;
}
const m=(x:LiveConnectorManifest)=>x;
export const LIVE_CONNECTORS:readonly LiveConnectorManifest[]=[
 m({id:'social.meta',name:'Meta (Facebook and Instagram) publishing',family:'SOCIAL_PUBLISH',effect:'WRITE',allowedHosts:['graph.facebook.com'],credentialEnv:'MARKETING_CONNECTOR_META_TOKEN',serves:['E06','E15','E16','WF08'],version:'2026.12'}),
 m({id:'social.linkedin',name:'LinkedIn publishing',family:'SOCIAL_PUBLISH',effect:'WRITE',allowedHosts:['api.linkedin.com'],credentialEnv:'MARKETING_CONNECTOR_LINKEDIN_TOKEN',serves:['E06','E15','E16','WF08'],version:'2026.12'}),
 m({id:'email.sendgrid',name:'SendGrid email sending',family:'EMAIL_SEND',effect:'WRITE',allowedHosts:['api.sendgrid.com'],credentialEnv:'MARKETING_CONNECTOR_SENDGRID_KEY',serves:['E30','E31','WF17'],version:'2026.12'}),
 m({id:'email.mailgun',name:'Mailgun email sending',family:'EMAIL_SEND',effect:'WRITE',allowedHosts:['api.mailgun.net','api.eu.mailgun.net'],credentialEnv:'MARKETING_CONNECTOR_MAILGUN_KEY',serves:['E30','E31','WF17'],version:'2026.12'}),
 m({id:'analytics.ga4',name:'Google Analytics 4 reporting',family:'ANALYTICS_READ',effect:'READ',allowedHosts:['analyticsdata.googleapis.com'],credentialEnv:'MARKETING_CONNECTOR_GA4_TOKEN',serves:['E20','WF65'],version:'2026.12'}),
 m({id:'crm.hubspot',name:'HubSpot CRM read',family:'CRM_READ',effect:'READ',allowedHosts:['api.hubapi.com'],credentialEnv:'MARKETING_CONNECTOR_HUBSPOT_TOKEN',serves:['E09','E35','WF33'],version:'2026.12'}),
 m({id:'ads.google',name:'Google Ads reporting',family:'ADS_READ',effect:'READ',allowedHosts:['googleads.googleapis.com'],credentialEnv:'MARKETING_CONNECTOR_GOOGLE_ADS_TOKEN',serves:['E20','WF34'],version:'2026.12'}),
 m({id:'ads.meta',name:'Meta Ads reporting',family:'ADS_READ',effect:'READ',allowedHosts:['graph.facebook.com'],credentialEnv:'MARKETING_CONNECTOR_META_ADS_TOKEN',serves:['E20','WF34'],version:'2026.12'}),
 m({id:'listening.meta',name:'Meta page comments and mentions',family:'LISTENING_READ',effect:'READ',allowedHosts:['graph.facebook.com'],credentialEnv:'MARKETING_CONNECTOR_META_TOKEN',serves:['E17','WF36'],version:'2026.12'}),
 // Part XIII growth loop (v2.7)
 m({id:'ads.meta.manage',name:'Meta Ads launch and budget changes',family:'ADS_MANAGE',effect:'WRITE',allowedHosts:['graph.facebook.com'],credentialEnv:'MARKETING_CONNECTOR_META_ADS_MANAGE_TOKEN',serves:['WF92','WF34','E15'],version:'2026.12'}),
 m({id:'ads.google.manage',name:'Google Ads launch and budget changes',family:'ADS_MANAGE',effect:'WRITE',allowedHosts:['googleads.googleapis.com'],credentialEnv:'MARKETING_CONNECTOR_GOOGLE_ADS_MANAGE_TOKEN',serves:['WF92','WF34','E15'],version:'2026.12'}),
 m({id:'inbox.meta',name:'Instagram and Facebook comments and messages',family:'INBOX_READ',effect:'READ',allowedHosts:['graph.facebook.com'],credentialEnv:'MARKETING_CONNECTOR_META_TOKEN',serves:['WF93','E17','E18'],version:'2026.12'}),
 m({id:'inbox.tiktok',name:'TikTok comments',family:'INBOX_READ',effect:'READ',allowedHosts:['business-api.tiktok.com'],credentialEnv:'MARKETING_CONNECTOR_TIKTOK_TOKEN',serves:['WF93','E17'],version:'2026.12'}),
 m({id:'reply.meta',name:'Instagram and Facebook replies',family:'INBOX_REPLY',effect:'WRITE',allowedHosts:['graph.facebook.com'],credentialEnv:'MARKETING_CONNECTOR_META_TOKEN',serves:['WF93','E18'],version:'2026.12'})
];
export const liveConnector=(id:string)=>LIVE_CONNECTORS.find(c=>c.id===id);

export type ConnectorBlock='DEPLOYMENT_EFFECTS_OFF'|'OPERATOR_NOT_ENABLED'|'CREDENTIAL_MISSING'|'COMPANY_GLOBAL_STOP_ON'|'COMPANY_NOT_ALLOWED'|'UNKNOWN_CONNECTOR';
export interface ConnectorDecision{connectorId:string;allowed:boolean;blocks:ConnectorBlock[]}
const list=(v:unknown)=>typeof v==='string'?v.split(',').map(x=>x.trim()).filter(Boolean):Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[];
/** Server env is passed in (never read here) so the decision is testable and pure. */
export function liveConnectorDecision(connectorId:string,env:Readonly<Record<string,string|undefined>>,companySettings:Readonly<Record<string,unknown>>):ConnectorDecision{
 const c=liveConnector(connectorId);
 if(!c)return{connectorId,allowed:false,blocks:['UNKNOWN_CONNECTOR']};
 const blocks:ConnectorBlock[]=[];
 if(env.MARKETING_EXTERNAL_EFFECTS_ENABLED!=='true')blocks.push('DEPLOYMENT_EFFECTS_OFF');
 if(!list(env.MARKETING_LIVE_CONNECTORS).includes(c.id))blocks.push('OPERATOR_NOT_ENABLED');
 if((env[c.credentialEnv]??'').length<16)blocks.push('CREDENTIAL_MISSING');
 if(companySettings['features.killSwitchExternalEffects']!==false)blocks.push('COMPANY_GLOBAL_STOP_ON');
 if(!list(companySettings['integrations.liveConnectors']).includes(c.id))blocks.push('COMPANY_NOT_ALLOWED');
 return{connectorId:c.id,allowed:blocks.length===0,blocks};
}
export const CONNECTOR_BLOCK_TEXT:Readonly<Record<ConnectorBlock,string>>={
 DEPLOYMENT_EFFECTS_OFF:'External effects are switched off for this deployment.',
 OPERATOR_NOT_ENABLED:'The server operator has not enabled this connector.',
 CREDENTIAL_MISSING:'No credential is configured on the server for this connector.',
 COMPANY_GLOBAL_STOP_ON:'Your company’s global stop for external effects is on.',
 COMPANY_NOT_ALLOWED:'Your company has not allowed this connector.',
 UNKNOWN_CONNECTOR:'This connector is not in the catalog.'
};
