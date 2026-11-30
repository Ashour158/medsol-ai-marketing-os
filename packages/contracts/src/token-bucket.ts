export type Rate={capacity:number;perMinute:number};

type Bucket={credits:number;at:number};

export class TokenBuckets{
 private readonly buckets=new Map<string,Bucket>();
 private nextSweep=0;
 constructor(private readonly maxKeys:number,private readonly now:()=>number=()=>performance.now()){}

 take(keys:readonly (readonly [string,Rate])[]){
  const now=this.now();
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
  if(this.buckets.size+available.filter(({key})=>!this.buckets.has(key)).length>this.maxKeys)
   return {allowed:false,retryAfter:15};
  for(const {key,credits} of available)this.buckets.set(key,{credits:credits-1,at:now});
  return {allowed:true,retryAfter:0};
 }
}
