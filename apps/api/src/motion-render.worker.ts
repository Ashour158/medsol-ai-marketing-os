import {Injectable,Logger,type OnModuleDestroy,type OnModuleInit} from '@nestjs/common';
import {PrismaService} from './prisma.service.js';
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
 private cursor:string|null=null;
 private busy=false;
 private stopping=false;
 constructor(private readonly db:PrismaService,private readonly motion:MotionStudioService){}
 onModuleInit(){
  if(!motionWorkerConfigured())return;
  this.timer=setInterval(()=>{void this.pulse().catch(e=>this.log.error('Motion worker pulse failed: '+(e as Error).message));},5000);
  this.timer.unref?.();
 }
 onModuleDestroy(){this.stopping=true;if(this.timer)clearInterval(this.timer);}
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
