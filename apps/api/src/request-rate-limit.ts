export type Rate={capacity:number;perMinute:number};

type Bucket={credits:number;at:number};
type Limits={tenant:Rate;user:Rate;maxKeys:number};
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
 const perMinute=bounded(env.MARKETING_RATE_LIMIT_ONBOARDING_PER_MINUTE,30);
 return {tenant:{capacity:perMinute,perMinute},user:{capacity:perMinute,perMinute},maxKeys:4};
}

export class RequestRateLimiter{
 private readonly buckets=new Map<string,Bucket>();
 private nextSweep=0;
 constructor(private readonly limits:Limits,private readonly now:()=>number=()=>performance.now()){}

 take(tenant:string,user:string){
  const now=this.now();
  const keys=[['tenant:'+tenant,this.limits.tenant],['user:'+JSON.stringify([tenant,user]),this.limits.user]] as const;
  if(now>=this.nextSweep){
   for(const [key,bucket] of this.buckets){if(now-bucket.at>=60_000)this.buckets.delete(key);}
   this.nextSweep=now+15_000;
  }
  const available=keys.map(([key,rate])=>{
   const current=this.buckets.get(key);
   const credits=current?Math.min(rate.capacity,current.credits+Math.max(0,now-current.at)*rate.perMinute/60_000):rate.capacity;
   return {key,rate,credits};
  });
  const retry=Math.max(0,...available.map(({credits,rate})=>Math.ceil((1-credits)*60/rate.perMinute)));
  if(retry>0)return {allowed:false,retryAfter:retry};
  if(this.buckets.size+available.filter(({key})=>!this.buckets.has(key)).length>this.limits.maxKeys)
   return {allowed:false,retryAfter:15};
  for(const {key,credits} of available)this.buckets.set(key,{credits:credits-1,at:now});
  return {allowed:true,retryAfter:0};
 }
}
