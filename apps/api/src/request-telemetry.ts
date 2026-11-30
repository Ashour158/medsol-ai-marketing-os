import {AsyncLocalStorage} from 'node:async_hooks';
import {randomUUID} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {requestMetrics} from './request-metrics.js';
import type {LoggerService} from '@nestjs/common';

type Context={requestId:string;tenantId:string|null};
type Event=Context&{event:string;level:string;time:string;method?:string;status?:number;durationMs?:number};
type Sink=(event:Event)=>void;
type Request=IncomingMessage&{route?:{path:unknown}};
const scope=new AsyncLocalStorage<Context>();
const methods=new Set(['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS']);
const jsonSink:Sink=event=>process.stdout.write(JSON.stringify(event)+'\n');

export function verifiedRequestTenant(tenantId:string){
 const context=scope.getStore();
 if(context)context.tenantId=tenantId;
}

export function requestTelemetry(sink:Sink=jsonSink){
 return (req:Request,res:ServerResponse,next:()=>void)=>{
  const context={requestId:randomUUID(),tenantId:null};
  const start=performance.now();
  res.setHeader('X-Request-Id',context.requestId);
  scope.run(context,()=>{
   const report=(event:string)=>{
    res.off('finish',finish);
    res.off('close',close);
    const status=event==='request_completed'?res.statusCode:499;
    const durationMs=Math.round(performance.now()-start);
    const method=methods.has(req.method??'')?req.method!:'OTHER';
    if(context.tenantId)requestMetrics.observe(context.tenantId,method,req.route?.path,durationMs);
    sink({...context,event,level:status>=500?'error':status>=400?'warn':'info',time:new Date().toISOString(),
     method,status,durationMs});
   };
   const finish=()=>report('request_completed'),close=()=>report('request_closed');
   res.once('finish',finish);
   res.once('close',close);
   next();
  });
 };
}

export class SafeJsonLogger implements LoggerService {
 constructor(private readonly sink:Sink=jsonSink){}
 private emit(level:string){
  const context=scope.getStore()??{requestId:'process',tenantId:null};
  this.sink({...context,event:'application_log',level,time:new Date().toISOString()});
 }
 log(){this.emit('info');}
 error(){this.emit('error');}
 warn(){this.emit('warn');}
 debug(){this.emit('debug');}
 verbose(){this.emit('trace');}
 fatal(){this.emit('fatal');}
}
