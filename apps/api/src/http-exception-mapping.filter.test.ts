import {describe,expect,it} from 'vitest';
import {BadRequestException,Controller,Post,type ArgumentsHost} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {z} from 'zod';
import {ApproveObjectCommandSchema} from '@medsol/contracts';
import {HttpExceptionMappingFilter,mapExceptionToHttp} from './http-exception-mapping.filter.js';

function run(error:unknown){
 const replies:{body:unknown;status:number}[]=[];
 const adapter={reply:(_r:unknown,body:unknown,status:number)=>{replies.push({body,status});},isHeadersSent:()=>false,end:()=>undefined};
 const filter=new HttpExceptionMappingFilter(adapter as never);
 const host={getType:()=>'http',switchToHttp:()=>({getResponse:()=>({}),getRequest:()=>({})}),getArgByIndex:()=>({})} as unknown as ArgumentsHost;
 filter.catch(error,host);
 return replies[0]!;
}
@Controller()
class ZodController{@Post('x') approve(body:unknown){return ApproveObjectCommandSchema.parse(body);}}

describe('global HTTP exception mapping',()=>{
 it('ZodError from a controller using .parse becomes a readable 400',()=>{
  let thrown:unknown;try{new ZodController().approve({});}catch(e){thrown=e;}
  const r=run(thrown);
  expect(r.status).toBe(400);
  expect(JSON.stringify(r.body)).toMatch(/Invalid request: /);
  expect((r.body as {issues:string[]}).issues.length).toBeGreaterThan(0);
  expect(JSON.stringify(r.body)).not.toMatch(/at .*\.ts|stack/);
  const local=run(z.object({name:z.string().max(3)}).safeParse({name:'long'}).error);
  expect((local.body as {message:string}).message).toContain('name:');
 });
 it('Prisma duplicate (P2002) becomes 409, invalid input and NUL bytes become 400',()=>{
  const known=(code:string,message='x')=>new Prisma.PrismaClientKnownRequestError(message,{code,clientVersion:'6'});
  expect(run(known('P2002'))).toMatchObject({status:409,body:{message:'This already exists or is a duplicate request'}});
  expect(run(known('P2000')).status).toBe(400);
  expect(run(new Prisma.PrismaClientUnknownRequestError('ERROR: invalid byte sequence for encoding "UTF8": 0x00',{clientVersion:'6'})).status).toBe(400);
  expect(run(new Prisma.PrismaClientValidationError('Argument x is missing',{clientVersion:'6'})).status).toBe(400);
 });
 it('unknown errors are a generic 500 without stack or message; HttpExceptions pass through unchanged',()=>{
  const r=run(new Error('secret connection string postgres://u:p@h/db'));
  expect(r.status).toBe(500);
  expect(JSON.stringify(r.body)).not.toContain('postgres://');
  expect(JSON.stringify(r.body)).not.toContain('stack');
  expect(mapExceptionToHttp(new BadRequestException('x'))).toBeNull();
  expect(run(new BadRequestException('Plain message'))).toMatchObject({status:400,body:{message:'Plain message'}});
  expect(mapExceptionToHttp(new Prisma.PrismaClientKnownRequestError('x',{code:'P2025',clientVersion:'6'}))).toBeNull();
 });
});
