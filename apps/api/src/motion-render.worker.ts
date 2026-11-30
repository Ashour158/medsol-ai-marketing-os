import {workerLoop} from './worker-supervision.js';
import {Injectable,Logger,Optional,type OnModuleDestroy,type OnModuleInit} from '@nestjs/common';
import {PrismaService} from './prisma.service.js';
import {MarketingWorkerHealthService} from './marketing-worker-health.service.js';
import {MotionStudioService} from './motion-studio.service.js';

export const motionWorkerConfigured=()=>process.env.MARKETING_MOTION_WORKER_ENABLED==='true';

/**
 * Close-out Z1: dedicated motion render worker. Opt-in (MARKETING_MOTION_WORKER_ENABLED=true) on worker replicas;
 * API replicas then set MARKETING_MOTION_INLINE_RENDER=false and only queue jobs. One render at a time per process,
 * tenants visited round-robin; each job is claimed through MotionStudioService.runJob's lease, so several replicas are safe
 * and a crashed render is picked up again once its lease expires.
 */
@Injectable()
export class MotionRenderWorker implements OnModuleInit,OnModuleDestroy{
 private readonly log=new Logger('MotionRenderWorker');
 private timer:ReturnType<typeof setInterval>|undefined;
 private heartbeatTimer:ReturnType<typeof setInterval>|undefined;
 private workerId:string|undefined;
 private cursor:string|null=null;
 private busy=false;
 private stopping=false;
 constructor(private readonly db:PrismaService,private readonly motion:MotionStudioService,@Optional() private readonly health?:MarketingWorkerHealthService){}
 onModuleInit(){
  if(!motionWorkerConfigured())return;
  if(this.health){
   this.workerId=this.health.newIdentity();
   const beat=()=>void this.health?.heartbeat(this.workerId!,'BUSY','MOTION_RENDER').catch(()=>this.log.warn('Motion heartbeat unavailable'));
   beat();
   this.heartbeatTimer=setInterval(beat,10_000);
   this.heartbeatTimer.unref?.();
  }
  this.timer=setInterval(workerLoop(()=>this.pulse(),this.log,'Motion worker pulse failed'),5000);
  this.timer.unref?.();
 }
 async onModuleDestroy(){
  this.stopping=true;
  if(this.timer)clearInterval(this.timer);
  if(this.heartbeatTimer)clearInterval(this.heartbeatTimer);
  if(this.workerId)await this.health?.stop(this.workerId,'MOTION_RENDER').catch(()=>undefined);
 }
 /** One pass over up to five tenants; stops after the first rendered job so long renders don't starve the loop. */
 async pulse(){
  if(this.stopping||this.busy)return{status:'BUSY' as const,rendered:0,failed:0};
  this.busy=true;
  let rendered=0,failed=0;
  try{
   const tenants=await this.db.organization.findMany({where:this.cursor?{id:{gt:this.cursor}}:{},orderBy:{id:'asc'},take:5,select:{id:true}});
   if(!tenants.length)this.cursor=null;
   for(const t of tenants){
    this.cursor=t.id;
    try{rendered+=(await this.motion.runDueRenders(t.id)).rendered;}catch{failed++;}
    if(rendered)break;
   }
   return{status:'OBSERVED' as const,rendered,failed};
  }finally{this.busy=false;}
 }
}
