/**
 * Pinned provider API versions for the E16/E20/E09 live connectors. Each version can be overridden by a
 * server env var (validated against a strict shape; an invalid value falls back to the default and is
 * reported). `reviewBy` is the date by which an operator must re-check the provider's deprecation notes.
 * No web access was available when these were set, so defaults were only moved where the repository
 * itself pins a newer reviewed wire contract (provider-trial-wire.ts: Meta v25.0, LinkedIn 202608).
 * Everything else keeps its previous default with a reviewBy already due, so status shows "version review needed".
 */
export type ProviderApiKey='meta.graph'|'linkedin.rest'|'google.ads'|'google.analytics.data'|'hubspot.crm';
type Spec={env:string;default:string;pattern:RegExp;reviewBy:string;note:string};
export const PROVIDER_API_VERSIONS:Readonly<Record<ProviderApiKey,Spec>>={
 'meta.graph':{env:'MARKETING_META_GRAPH_API_VERSION',default:'v25.0',pattern:/^v\d{1,3}\.\d$/,reviewBy:'2027-06-01',
  note:'Graph API versions are retired about two years after release. Default matches the offline wire contract in provider-trial-wire.ts.'},
 'linkedin.rest':{env:'MARKETING_LINKEDIN_API_VERSION',default:'202608',pattern:/^20\d{4}$/,reviewBy:'2027-05-01',
  note:'LinkedIn-Version (YYYYMM) is supported for about one year. Default matches provider-trial-wire.ts.'},
 'google.ads':{env:'MARKETING_GOOGLE_ADS_API_VERSION',default:'v19',pattern:/^v\d{1,3}$/,reviewBy:'2026-02-01',
  note:'Google Ads API versions are sunset about a year after release; v19 was not re-verified at fix time.'},
 'google.analytics.data':{env:'MARKETING_GA4_DATA_API_VERSION',default:'v1beta',pattern:/^v\d{1,2}(alpha|beta)?$/,reviewBy:'2026-12-01',
  note:'GA4 Data API path version; not re-verified at fix time.'},
 'hubspot.crm':{env:'MARKETING_HUBSPOT_CRM_API_VERSION',default:'v3',pattern:/^v\d{1,2}$/,reviewBy:'2026-12-01',
  note:'HubSpot CRM objects search path version; not re-verified at fix time.'}
};
type Env=Readonly<Record<string,string|undefined>>;
export function providerApiVersion(key:ProviderApiKey,env:Env=process.env):string{
 const s=PROVIDER_API_VERSIONS[key],v=env[s.env]?.trim();
 return v&&s.pattern.test(v)?v:s.default;
}
export interface ProviderVersionStatus{key:ProviderApiKey;envVar:string;version:string;source:'env'|'default';
 invalidOverride:boolean;reviewBy:string;reviewNeeded:boolean;note:string}
/** Readiness view: an overridden version is assumed reviewed by the operator who set it; defaults are due on reviewBy. */
export function providerVersionStatuses(env:Env=process.env,now=Date.now()):ProviderVersionStatus[]{
 return (Object.keys(PROVIDER_API_VERSIONS) as ProviderApiKey[]).map(key=>{
  const s=PROVIDER_API_VERSIONS[key],raw=env[s.env]?.trim(),valid=!!raw&&s.pattern.test(raw);
  const source=valid?'env' as const:'default' as const;
  return{key,envVar:s.env,version:providerApiVersion(key,env),source,invalidOverride:!!raw&&!valid,reviewBy:s.reviewBy,
   reviewNeeded:(!!raw&&!valid)||(source==='default'&&now>=Date.parse(s.reviewBy+'T00:00:00Z')),note:s.note};
 });
}
