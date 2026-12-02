import 'reflect-metadata';
import type {NestExpressApplication} from '@nestjs/platform-express';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {assertStartupAuthConfiguration} from './runtime-auth-configuration.js';
import {NestFactory} from '@nestjs/core';
import {AppModule} from './app.module.js';
import {superviseWorkerProcess} from './worker-supervision.js';
import {requiredWorkers} from './operations-readiness.js';
import {requestTelemetry,SafeJsonLogger} from './request-telemetry.js';

async function bootstrap(){
 assertStartupAuthConfiguration(process.env);requiredWorkers(process.env);
 const logger=new SafeJsonLogger();
 // R3e: workers can run as their own process (`node main.js workers`), without the HTTP server.
 if(process.argv[2]==='workers'){
  if(process.env.MARKETING_BRAIN_WORKER_ENABLED!=='true'&&process.env.MARKETING_MOTION_WORKER_ENABLED!=='true')
   throw new Error('Enable at least one worker for this process');
  const context=await NestFactory.createApplicationContext(AppModule,{logger});
  context.enableShutdownHooks();
  const keepAlive=setInterval(()=>undefined,60_000);
  superviseWorkerProcess(error=>{
   logger.error(error,'WorkerSupervision');
   clearInterval(keepAlive);
   process.exitCode=1;
   const shutdownDeadline=setTimeout(()=>process.exit(1),10_000);
   void context.close().then(()=>{clearTimeout(shutdownDeadline);process.exit(1);},()=>process.exit(1));
  });
  process.once('SIGTERM',()=>clearInterval(keepAlive));
  process.once('SIGINT',()=>clearInterval(keepAlive));
  return;
 }
 const app=await NestFactory.create<NestExpressApplication>(AppModule,{logger,bodyParser:false});
 app.enableShutdownHooks();
 app.use(requestTelemetry());
 // Close-out Y2: bounded parser; larger bodies allowed only on import and vault routes.
 const bodyParserOptions = {
  limit: '14mb',
  verify(req:IncomingMessage,_res:ServerResponse,buf:Buffer){
   const path=(req.url??'').split('?')[0];
   const limit=path==='/marketing/knowledge/documents/vault'||path==='/marketing/motion/tracks'||path==='/marketing/work/requests/intake'?14_000_000:path==='/marketing/admin/imports'?6_000_000:1_500_000;
   if(buf.length>limit)throw new Error('Marketing request too large');
   // E31: signed email webhooks verify the exact raw bytes; keep them only for these routes.
   if(/^\/webhooks\/email\/(sendgrid|mailgun)\//.test(path??''))(req as IncomingMessage&{rawBody?:Buffer}).rawBody=buf;
  }
 };
 app.useBodyParser('json',bodyParserOptions);
 await app.listen(Number(process.env.PORT??3001));
}

void bootstrap().catch(error=>{
 new SafeJsonLogger().fatal(error,'Bootstrap');
 process.exit(1);
});
