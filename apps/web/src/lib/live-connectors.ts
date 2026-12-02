/** E16 live connector status shown in the workspace. Pure; the API never returns credentials. */
export type ConnectorBlockCode='DEPLOYMENT_EFFECTS_OFF'|'OPERATOR_NOT_ENABLED'|'CREDENTIAL_MISSING'|'COMPANY_GLOBAL_STOP_ON'|'COMPANY_NOT_ALLOWED'|'UNKNOWN_CONNECTOR';
export interface LiveConnectorRow{id:string;name:string;family:string;effect:'READ'|'WRITE';serves:string[];allowed:boolean;blocks:{code:ConnectorBlockCode;text:string}[];credentialConfigured:boolean}
export interface LiveConnectorsResponse{connectors:LiveConnectorRow[];externalEffectsAuthorized:boolean}
export type LiveConnectorState='OFF'|'READY'|'LIVE';
const OPERATOR:readonly ConnectorBlockCode[]=['DEPLOYMENT_EFFECTS_OFF','OPERATOR_NOT_ENABLED','CREDENTIAL_MISSING','UNKNOWN_CONNECTOR'];
/** LIVE: all five conditions hold. READY: the operator side is done; only the company still has to allow it. OFF: anything else. */
export function connectorState(c:Pick<LiveConnectorRow,'allowed'|'blocks'>):LiveConnectorState{
 if(c.allowed&&!c.blocks.length)return 'LIVE';
 return c.blocks.some(b=>OPERATOR.includes(b.code))?'OFF':'READY';
}
export const STATE_LABEL:Readonly<Record<LiveConnectorState,string>>={OFF:'Off',READY:'Ready',LIVE:'Live'};
export function enableSteps(c:Pick<LiveConnectorRow,'blocks'>):string[]{
 const codes=new Set(c.blocks.map(b=>b.code)),steps:string[]=[];
 if(codes.has('DEPLOYMENT_EFFECTS_OFF')||codes.has('OPERATOR_NOT_ENABLED')||codes.has('CREDENTIAL_MISSING'))steps.push('Ask your server operator to follow the live connectors runbook (docs/launch/LIVE_CONNECTORS.md).');
 if(codes.has('COMPANY_GLOBAL_STOP_ON'))steps.push('An administrator turns off the company global stop for external effects in Settings.');
 if(codes.has('COMPANY_NOT_ALLOWED'))steps.push('An administrator adds this connector to the company live connector allow-list in Settings.');
 return steps;
}
