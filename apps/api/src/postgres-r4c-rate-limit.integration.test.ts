import {randomUUID} from 'node:crypto';
import {createIntegrationRuntime,integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {takeSharedRate} from './postgres-rate-limit.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('R4c shared PostgreSQL request limits',()=>{
 it('does not overdraw either bucket across two connection pools',async()=>{
  const replica=createIntegrationRuntime(),tenant=randomUUID(),foreign=randomUUID();
  const limits={tenant:{capacity:3,perMinute:3},user:{capacity:1,perMinute:1},maxKeys:10};
  const take=(org:string,user:string,replicaIndex=0)=>takeSharedRate(replicaIndex?replica:integrationRuntime,org,user,limits);
  try{
   const attempts=await Promise.all(Array.from({length:6},(_,i)=>take(tenant,'first',i%2)));
   expect(attempts.filter(item=>item.allowed)).toHaveLength(1);
   expect(attempts.find(item=>!item.allowed)?.retryAfter).toBeGreaterThan(0);
   expect(await take(tenant,'second')).toMatchObject({allowed:true});
   expect(await take(tenant,'third')).toMatchObject({allowed:true});
   expect(await take(tenant,'fourth')).toMatchObject({allowed:false});
   expect(await take(foreign,'first')).toMatchObject({allowed:true});
  }finally{await replica.$disconnect();}
 },30000);
});
