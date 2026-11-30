import 'reflect-metadata';
import type {NestExpressApplication} from '@nestjs/platform-express';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {assertStartupAuthConfiguration} from './runtime-auth-configuration.js';
import {NestFactory} from '@nestjs/core';
import {AppModule} from './app.module.js';

async function bootstrap(){
 assertStartupAuthConfiguration(process.env);
 const app=await NestFactory.create<NestExpressApplication>(AppModule);
 // Close-out Y2: bounded parser; larger bodies allowed only on import and vault routes.
 const bodyParserOptions = {
  limit: '14mb',
  verify(req:IncomingMessage,_res:ServerResponse,buf:Buffer){
   const path=(req.url??'').split('?')[0];
   const limit=path==='/marketing/knowledge/documents/vault'||path==='/marketing/motion/tracks'?14_000_000:path==='/marketing/admin/imports'?6_000_000:1_500_000;
   if(buf.length>limit)throw new Error('Marketing request too large');
  }
 };
 app.useBodyParser('json',bodyParserOptions);
 await app.listen(Number(process.env.PORT??3001));
}

void bootstrap();
