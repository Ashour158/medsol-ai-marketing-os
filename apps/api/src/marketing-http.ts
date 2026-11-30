import type {VerifiedIdentity} from './oidc-identity.js';

/** The guard supplies the identity and overwrites the legacy tenant header before routing. */
export type MarketingHttpRequest={
 identity:VerifiedIdentity;
 headers:Record<string,string|undefined>&{'x-organization-id':string};
 query:Record<string,string>;
 res:{setHeader:(name:string,value:string)=>void};
};
export type MarketingHttpBody=Record<string,unknown>;
