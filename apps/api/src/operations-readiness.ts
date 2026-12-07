// Blueprint: E50/WF90
import {Injectable,ServiceUnavailableException} from '@nestjs/common';
import {ensureRuntimeReady,type RuntimeRole} from './deployment-readiness.js';
import {MarketingWorkerHealthService,type WorkerKind} from './marketing-worker-health.service.js';
import {PrismaService} from './prisma.service.js';

export function requiredWorkers(env:NodeJS.ProcessEnv):WorkerKind[]{
 const value=env.MARKETING_REQUIRED_WORKERS;
 // A production API that runs no worker itself must say which separate workers it depends on (or "" for none),
 // otherwise readiness would report not_required while those workers are down.
 if(value===undefined&&env.MARKETING_DEPLOYMENT_ENV==='production'&&
    env.MARKETING_BRAIN_WORKER_ENABLED!=='true'&&env.MARKETING_MOTION_WORKER_ENABLED!=='true')
  throw new Error('Set MARKETING_REQUIRED_WORKERS (BRAIN_DISPATCH,MOTION_RENDER or empty for none) in production');
 if(value===undefined)return [
  ...(env.MARKETING_BRAIN_WORKER_ENABLED==='true'?['BRAIN_DISPATCH' as const]:[]),
  ...(env.MARKETING_MOTION_WORKER_ENABLED==='true'?['MOTION_RENDER' as const]:[]),
 ];
 const names=[...new Set(value.split(',').map(name=>name.trim()).filter(Boolean))];
 if(names.some(name=>name!=='BRAIN_DISPATCH'&&name!=='MOTION_RENDER'))throw new Error('Unknown required worker kind');
 return names as WorkerKind[];
}

@Injectable()
export class OperationsReadiness{
 constructor(private readonly db:PrismaService,private readonly workers:MarketingWorkerHealthService){}
 async ready(){
  try{
   const rows=await this.db.$queryRaw<RuntimeRole[]>`SELECT rolsuper,rolbypassrls,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=current_user`;
   const basics=ensureRuntimeReady(rows,process.env.NODE_ENV==='production');
   const expected=requiredWorkers(process.env);
   const heartbeats=await this.workers.readiness(expected);
   if(heartbeats.some(worker=>worker.alert==='MISSING'||worker.alert==='STALE'))
    throw new ServiceUnavailableException({status:'not_ready',database:'reachable',workers:'unavailable',heartbeats});
   return {...basics,workers:expected.length?'reachable':'not_required',heartbeats};
  }catch(error){
   if(error instanceof ServiceUnavailableException)throw error;
   throw new ServiceUnavailableException({status:'not_ready',database:'unavailable'});
  }
 }
}
