import {ForbiddenException} from '@nestjs/common';
import {liveConnector,liveConnectorDecision,CONNECTOR_BLOCK_TEXT,type LiveConnectorManifest} from '@medsol/contracts';

/**
 * E16: the only path by which a live connector reaches its provider.
 * - Refuses unless liveConnectorDecision allows (deployment, operator, credential, company stop, company allow).
 * - HTTPS to the manifest's exact hosts only; no redirects; 10 s timeout; credential from server env only.
 * - Never logs request or response bodies. Tests inject `transport` so no network is touched.
 */
export type HttpTransport=(url:URL,init:RequestInit)=>Promise<Response>;
export interface ConnectorCallContext{
 connectorId:string;
 companySettings:Readonly<Record<string,unknown>>;
 env?:Readonly<Record<string,string|undefined>>;
 transport?:HttpTransport;
}
export class ConnectorBlockedError extends ForbiddenException{
 constructor(readonly connectorId:string,readonly blocks:string[]){
  super(`Live connector ${connectorId} is not allowed: `+blocks.map(b=>CONNECTOR_BLOCK_TEXT[b as keyof typeof CONNECTOR_BLOCK_TEXT]??b).join(' '));
 }
}
export function assertHostAllowed(c:LiveConnectorManifest,url:URL){
 if(url.protocol!=='https:'||!c.allowedHosts.includes(url.hostname)||url.port!==''||url.username||url.password)
  throw new ForbiddenException(`Connector ${c.id} may only call ${c.allowedHosts.join(', ')} over HTTPS`);
}
export interface ConnectorResponse{status:number;ok:boolean;json:unknown;requestId:string|null;
 /** Provider-created resource id from headers (LinkedIn x-restli-id, or Location). */
 resourceId:string|null}
export async function connectorRequest(ctx:ConnectorCallContext,url:string|URL,init:{method:'GET'|'POST';headers?:Record<string,string>;body?:string;idempotencyKey?:string}):Promise<ConnectorResponse>{
 const env=ctx.env??process.env;
 const c=liveConnector(ctx.connectorId);
 const decision=liveConnectorDecision(ctx.connectorId,env,ctx.companySettings);
 if(!c||!decision.allowed)throw new ConnectorBlockedError(ctx.connectorId,decision.blocks);
 const target=url instanceof URL?url:new URL(url);
 assertHostAllowed(c,target);
 const headers:Record<string,string>={accept:'application/json',...(init.headers??{})};
 if(!Object.keys(headers).some(h=>h.toLowerCase()==='authorization'))headers.authorization='Bearer '+env[c.credentialEnv];
 if(init.idempotencyKey)headers['idempotency-key']=init.idempotencyKey;
 const send=ctx.transport??((u:URL,i:RequestInit)=>fetch(u,i));
 const res=await send(target,{method:init.method,headers,...(init.body!==undefined?{body:init.body}:{}),redirect:'error',signal:AbortSignal.timeout(10000)});
 let json:unknown=null;
 const text=await res.text();
 if(text){try{json=JSON.parse(text);}catch{json=null;}}
 return{status:res.status,ok:res.ok,json,requestId:res.headers.get('x-request-id')??res.headers.get('x-fb-trace-id'),
  resourceId:res.headers.get('x-restli-id')??res.headers.get('x-linkedin-id')??res.headers.get('x-message-id')??res.headers.get('location')};
}
