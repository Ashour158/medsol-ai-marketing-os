import {AsyncLocalStorage} from 'node:async_hooks';
import {randomUUID} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {requestMetrics} from './request-metrics.js';
import type {LoggerService} from '@nestjs/common';

type Context={requestId:string;tenantId:string|null;userId?:string};
type Event=Context&{event:string;level:string;time:string;method?:string;status?:number;durationMs?:number;route?:string;client?:string;outcome?:string;source?:string;message?:string;errorName?:string;stack?:string};
type Sink=(event:Event)=>void;
type Request=IncomingMessage&{route?:{path:unknown}};
/** Security-relevant outcomes (review F-04): who was refused, on which route and from where, never the request body or query. */
export const deniedOutcome=(status:number)=>status===401?'DENIED_AUTHENTICATION':status===403?'DENIED_AUTHORIZATION':status===429?'RATE_LIMITED':undefined;
const clientOf=(req:IncomingMessage)=>{const v=req.headers?.['x-real-ip'];const a=typeof v==='string'?v.trim():'';return /^[0-9a-fA-F:.]{3,45}$/.test(a)?a:undefined;};
const scope=new AsyncLocalStorage<Context>();
const methods=new Set(['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS']);
const jsonSink:Sink=event=>process.stdout.write(JSON.stringify(event)+'\n');

export function verifiedRequestTenant(tenantId:string){
 const context=scope.getStore();
 if(context)context.tenantId=tenantId;
}

export function verifiedRequestUser(userId:string){
 const context=scope.getStore();
 if(context&&/^[A-Za-z0-9_.:@-]{1,128}$/.test(userId))context.userId=userId;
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
    const route=typeof req.route?.path==='string'?req.route.path.slice(0,120):undefined;
    const client=clientOf(req),outcome=deniedOutcome(status);
    sink({...context,event,level:status>=500?'error':status>=400?'warn':'info',time:new Date().toISOString(),
     method,status,durationMs,...(route?{route}:{}),...(client?{client}:{}),...(outcome?{outcome}:{})});
   };
   const finish=()=>report('request_completed'),close=()=>report('request_closed');
   res.once('finish',finish);
   res.once('close',close);
   next();
  });
 };
}

/**
 * Removes secrets and personal data from log text: bearer tokens, JWTs, credentials in URLs and key=value pairs,
 * email addresses and long opaque strings (keys, hashes). Bounded so one log line cannot flood the sink.
 */
export function redactLogText(text:string,max=500){
 return text
  .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,'Bearer [redacted]')
  .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g,'[jwt]')
  .replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^\s:@/]+:[^\s@/]+@/gi,'$1[credentials]@')
  .replace(/\b(password|passwd|secret|token|api[_-]?key|authorization|cookie)\b(["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;}&]+)/gi,'$1$2[redacted]')
  .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,'[email]')
  // Long key-like runs mixing letters and digits; file paths (with '/') stay readable in stacks.
  .replace(/\b(?=[A-Za-z0-9+_-]*\d)(?=[A-Za-z0-9+_-]*[A-Za-z])[A-Za-z0-9+_-]{32,}={0,2}/g,'[opaque]')
  .slice(0,max);
}
const textOf=(value:unknown):string=>value===undefined||value===null?'':value instanceof Error?value.message:typeof value==='string'?value:(()=>{try{return JSON.stringify(value)??'';}catch{return String(value);}})();

export class SafeJsonLogger implements LoggerService {
 constructor(private readonly sink:Sink=jsonSink){}
 /** Nest calls log(message, ...params) where the last string param is the logger context (class name). */
 private emit(level:string,message:unknown,params:unknown[]){
  const context=scope.getStore()??{requestId:'process',tenantId:null};
  const source=params.length&&typeof params[params.length-1]==='string'?String(params[params.length-1]).slice(0,80):undefined;
  const error=message instanceof Error?message:params.find((p):p is Error=>p instanceof Error);
  // For error(message, stack, context) Nest passes the stack as a string parameter.
  const stackParam=level==='error'||level==='fatal'?params.find((p,i)=>typeof p==='string'&&i<params.length-1&&/\n\s+at\s/.test(p)):undefined;
  const stack=(error?.stack??(typeof stackParam==='string'?stackParam:undefined))?.split('\n').slice(0,12).join('\n');
  this.sink({...context,event:'application_log',level,time:new Date().toISOString(),
   ...(source?{source}:{}),message:redactLogText(textOf(message)),
   ...(error?{errorName:error.name}:{}),
   ...(stack&&(level==='error'||level==='fatal')?{stack:redactLogText(stack,2000)}:{})});
 }
 log(message:unknown,...params:unknown[]){this.emit('info',message,params);}
 error(message:unknown,...params:unknown[]){this.emit('error',message,params);}
 warn(message:unknown,...params:unknown[]){this.emit('warn',message,params);}
 debug(message:unknown,...params:unknown[]){this.emit('debug',message,params);}
 verbose(message:unknown,...params:unknown[]){this.emit('trace',message,params);}
 fatal(message:unknown,...params:unknown[]){this.emit('fatal',message,params);}
}
