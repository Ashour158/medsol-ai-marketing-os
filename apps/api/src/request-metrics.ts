import {randomUUID} from "node:crypto";

const replicaId=randomUUID();
type Observation={method:string;route:string;count:number;totalMs:number;maxMs:number;lastSeen:number};
const template=/^\/[A-Za-z0-9_:/-]{1,180}$/;
const TTL_MS=3_600_000;

/** Bounded, process-local measurements. Only router templates and verified tenant IDs enter the store. */
export class RequestMetrics{
 private readonly tenants=new Map<string,Map<string,Observation>>();
 private size=0;
 private nextPrune=0;
 constructor(private readonly maxSeries=10_000){}
 observe(tenantId:string,method:string,route:unknown,elapsedMs:number,now=Date.now()){
  if(typeof route!=='string'||!template.test(route)||!Number.isFinite(elapsedMs)||elapsedMs<0)return;
  this.prune(now);
  const series=this.tenants.get(tenantId)??new Map<string,Observation>();
  const key=method+' '+route;
  const current=series.get(key);
  if(current){
   current.count++;
   current.maxMs=Math.max(current.maxMs,elapsedMs);
   current.totalMs+=elapsedMs;
   current.lastSeen=now;
   return;
  }
  if(this.size>=this.maxSeries)return;
  series.set(key,{method,route,count:1,totalMs:elapsedMs,maxMs:elapsedMs,lastSeen:now});
  this.tenants.set(tenantId,series);
  this.size++;
 }
 read(tenantId:string,now=Date.now()){
  this.prune(now);
  const series=this.tenants.get(tenantId);
  return {
   processLocal:true,replicaId,
   routes:[...(series?.values()??[])].filter(row=>row.lastSeen>now-TTL_MS)
    .map(({method,route,count,totalMs,maxMs})=>({method,route,count,totalMs,averageMs:Math.round(100*totalMs/count)/100,maxMs}))
    .sort((a,b)=>a.route.localeCompare(b.route)||a.method.localeCompare(b.method)),
  };
 }
 private prune(now:number){
  if(now<this.nextPrune)return;
  this.nextPrune=now+60_000;
  for(const [tenant,series] of this.tenants){
   for(const [key,row] of series){if(row.lastSeen<=now-TTL_MS){series.delete(key);this.size--;}}
   if(!series.size)this.tenants.delete(tenant);
  }
 }
}
export const requestMetrics=new RequestMetrics();
