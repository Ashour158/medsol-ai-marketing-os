import type {LoggerService} from '@nestjs/common';

let fatal:((error:unknown)=>void)|undefined;
export function superviseWorkerProcess(onFatal:(error:unknown)=>void){fatal=onFatal;}

export function workerLoop(run:()=>Promise<unknown>,logger:LoggerService,label:string){
 let active=false,consecutiveFailures=0;
 return async()=>{
  if(active)return;
  active=true;
  try{await run();consecutiveFailures=0;}
  catch(error){
   logger.error(label,error);
   if(++consecutiveFailures===3&&fatal){
    const onFatal=fatal;
    fatal=undefined;
    onFatal(error);
   }
  }finally{active=false;}
 };
}
