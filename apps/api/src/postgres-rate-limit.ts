import {Injectable,Logger} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {limitsFrom,RequestRateLimiter,type Limits} from './request-rate-limit.js';

export function takeSharedRate(db:PrismaService,organizationId:string,userId:string,limits:Limits){
 const userKey='user:'+createHash('sha256').update(userId).digest('hex');
 const tenant=limits.tenant,user=limits.user;
 return withMarketingTenant(db,organizationId,async tx=>{
  await tx.$executeRaw`
   INSERT INTO "RequestRateBucket" ("organizationId","id","credits","updatedAt")
   VALUES (${organizationId},'tenant',${tenant.capacity},clock_timestamp() AT TIME ZONE 'UTC'),
          (${organizationId},${userKey},${user.capacity},clock_timestamp() AT TIME ZONE 'UTC')
   ON CONFLICT ("organizationId","id") DO NOTHING`;
  const [decision]=await tx.$queryRaw<{allowed:boolean;retryAfter:number}[]>`
   WITH locked AS MATERIALIZED (
    SELECT "id","credits","updatedAt" FROM "RequestRateBucket"
    WHERE "organizationId"=${organizationId} AND "id" IN ('tenant',${userKey})
    ORDER BY "id" FOR UPDATE
   ), available AS MATERIALIZED (
    SELECT "id",stamp,
     LEAST(capacity,"credits"+GREATEST(0,EXTRACT(EPOCH FROM (stamp-"updatedAt")))*rate/60) AS credits,rate
    FROM locked
    CROSS JOIN LATERAL (SELECT clock_timestamp() AT TIME ZONE 'UTC' AS stamp WHERE locked."id" IS NOT NULL) AS db_clock
    CROSS JOIN LATERAL (SELECT
     CASE WHEN "id"='tenant' THEN ${tenant.capacity}::double precision ELSE ${user.capacity}::double precision END AS capacity,
     CASE WHEN "id"='tenant' THEN ${tenant.perMinute}::double precision ELSE ${user.perMinute}::double precision END AS rate
    ) AS rates
   ), verdict AS MATERIALIZED (
    SELECT COUNT(*)=2 AND MIN(credits)>=1 AS allowed,
     GREATEST(1,CEIL(MAX((1-credits)*60/rate)))::int AS wait
    FROM available
   ), consumed AS (
    UPDATE "RequestRateBucket" bucket SET "credits"=available.credits-1,"updatedAt"=available.stamp
    FROM available,verdict
    WHERE verdict.allowed AND bucket."organizationId"=${organizationId} AND bucket."id"=available."id"
    RETURNING bucket."id"
   )
   SELECT (SELECT count(*) FROM consumed)=2 AS allowed,
     CASE WHEN verdict.allowed THEN 0 ELSE verdict.wait END AS "retryAfter" FROM verdict`;
  if(!decision)throw new Error('Shared rate limit did not return a decision');
  return decision;
 });
}

export function rateDatabaseUnavailable(error:unknown):boolean{
 if(!error||typeof error!=='object')return false;
 const {code,meta,errorCode}=error as {code?:unknown;errorCode?:unknown;meta?:{code?:unknown}};
 return [code,errorCode,meta?.code].some(value=>typeof value==='string'&&
  /^(P1001|P1002|P1017|P2024|080[0-9A-Z]{2}|57P0[123]|53300)$/.test(value));
}

@Injectable()
export class SharedRequestRateLimiter{
 private readonly limits=limitsFrom(process.env);
 private readonly fallback=new RequestRateLimiter(this.limits);
 private readonly log=new Logger(SharedRequestRateLimiter.name);
 private nextNotice=0;
 constructor(private readonly db:PrismaService){}
 async take(tenant:string,user:string){
  try{return await takeSharedRate(this.db,tenant,user,this.limits);}
  catch(error){
   if(!rateDatabaseUnavailable(error))throw error;
   if(Date.now()>=this.nextNotice){
    this.nextNotice=Date.now()+60_000;
    this.log.warn('Shared request rate limit database unavailable, using local buckets');
   }
   return this.fallback.take(tenant,user);
  }
 }
}
