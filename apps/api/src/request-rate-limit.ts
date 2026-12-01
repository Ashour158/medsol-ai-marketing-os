import {TokenBuckets,type Rate} from "@medsol/contracts";

export type Limits={tenant:Rate;user:Rate;maxKeys:number};
const bounded=(raw:string|undefined,fallback:number)=>{
 if(raw===undefined)return fallback;
 const value=Number(raw);
 if(!Number.isSafeInteger(value)||value<1||value>1_000_000)throw new Error('Invalid rate limit configuration');
 return value;
};
export function limitsFrom(env:NodeJS.ProcessEnv):Limits{
 const tenant=bounded(env.MARKETING_RATE_LIMIT_TENANT_PER_MINUTE,1800);
 const user=bounded(env.MARKETING_RATE_LIMIT_USER_PER_MINUTE,240);
 return {tenant:{capacity:tenant,perMinute:tenant},user:{capacity:user,perMinute:user},maxKeys:20_000};
}

/** Unauthenticated self-serve onboarding: one shared bucket (default 30 attempts a minute per process). */
export function onboardingLimitsFrom(env:NodeJS.ProcessEnv):Limits{
 // The tenant key is one shared signup cap per process; the user key is the verified person (a few attempts each).
 const perMinute=bounded(env.MARKETING_RATE_LIMIT_ONBOARDING_PER_MINUTE,30);
 return {tenant:{capacity:perMinute,perMinute},user:{capacity:3,perMinute:3},maxKeys:2048};
}

export class RequestRateLimiter {
 private readonly buckets:TokenBuckets;
 constructor(private readonly limits:Limits,now?:()=>number){this.buckets=new TokenBuckets(limits.maxKeys,now);}
 take(tenant:string,user:string){
  return this.buckets.take([['tenant:'+tenant,this.limits.tenant],['user:'+JSON.stringify([tenant,user]),this.limits.user]]);
 }
}
