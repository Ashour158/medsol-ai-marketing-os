// Blueprint: WF92
import type {ConnectorCallContext,ConnectorResponse} from './live-connector-transport.js';
import {ConnectorBlockedError} from './live-connector-transport.js';

/**
 * WF92 ads.*.manage adapters: shared shapes. Every provider call goes through connectorRequest
 * (five-condition gate, exact hosts, server-only credential). Provider bodies are never stored or logged;
 * only provider object ids, request ids and the budget/status read back.
 */
export type AdsManageCtx=Omit<ConnectorCallContext,'connectorId'>;
export interface AdLaunchPayload{
 accountRef:string;identityRef:string|null;name:string;headline:string;body:string;cta:string;creativeRef:string;
 audience:{countries:string[];ageMin:number;ageMax:number;interests:string[]};
 dailyBudgetMinor:number;currency:string;startsAt:Date;endsAt:Date;destinationUrl:string;requestKey:string;
}
export interface AdLaunchOutcome{
 ok:boolean;campaignRef:string|null;budgetRef:string|null;adRef:string|null;requestIds:string[];
 /** What the provider reports after activation; `matches` is true only if status is active and the budget equals the approved one. */
 readback:{status:string|null;dailyBudgetMinor:number|null;matches:boolean}|null;
 failure:string|null;
}
export interface BudgetChangeOutcome{ok:boolean;requestIds:string[];readbackDailyBudgetMinor:number|null;failure:string|null}
export interface AdsManageAdapter{
 launch(p:AdLaunchPayload):Promise<AdLaunchOutcome>;
 setDailyBudget(p:{accountRef:string;budgetRef:string;dailyBudgetMinor:number;currency:string;requestKey:string}):Promise<BudgetChangeOutcome>;
}
export const o=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export const failureOf=(step:string,res:ConnectorResponse)=>`${step} failed (HTTP ${res.status})`;
export const reqIds=(...r:(ConnectorResponse|null)[])=>r.flatMap(x=>x?.requestId?[x.requestId]:[]);
/** Gate refusals propagate; everything else becomes a recorded failure (outcome unknown, never retried silently). */
export function thrownFailure(error:unknown){
 if(error instanceof ConnectorBlockedError)throw error;
 const name=(error as {name?:string})?.name;
 return name==='TimeoutError'||name==='AbortError'?'Provider timed out; outcome unknown':'Provider call failed; outcome unknown';
}
