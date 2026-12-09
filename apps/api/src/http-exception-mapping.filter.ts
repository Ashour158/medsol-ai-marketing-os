import {ArgumentsHost,BadRequestException,Catch,ConflictException,HttpException,PayloadTooLargeException,UnsupportedMediaTypeException} from '@nestjs/common';
import {BaseExceptionFilter} from '@nestjs/core';
import {Prisma} from '@prisma/client';
import {ZodError} from 'zod';

/**
 * Global HTTP error mapping. Validation and database-input errors become clear 4xx answers instead of a 500;
 * everything else falls through to Nest's default handler, which answers 500 "Internal server error" with no
 * stack or driver detail. Messages never echo raw values, SQL or stack traces.
 */
const INVALID_INPUT_CODES=new Set(['P2000','P2005','P2006','P2007','P2009','P2011','P2012','P2019','P2020','P2023']);
const isZod=(e:unknown):e is ZodError=>e instanceof ZodError||(e instanceof Error&&e.name==='ZodError'&&Array.isArray((e as {issues?:unknown}).issues));
const issuesOf=(e:ZodError)=>e.issues.slice(0,10).map(i=>(i.path.length?i.path.map(String).join('.')+': ':'')+i.message);
const isBadTextInput=(message:string)=>/invalid byte sequence|\\u0000|0x00|22021|22P05|invalid input syntax|22P02/i.test(message);
export function mapExceptionToHttp(error:unknown):HttpException|null{
 if(error instanceof HttpException)return null;
 if(isZod(error)){
  const issues=issuesOf(error);
  return new BadRequestException({statusCode:400,error:'Bad Request',message:'Invalid request: '+issues.join('; '),issues});
 }
 if(error instanceof Prisma.PrismaClientKnownRequestError){
  if(error.code==='P2002')return new ConflictException('This already exists or is a duplicate request');
  if(INVALID_INPUT_CODES.has(error.code)||isBadTextInput(error.message))return new BadRequestException('Invalid input: a value has an unsupported format, length or character');
  return null;
 }
 if(error instanceof Prisma.PrismaClientValidationError)return new BadRequestException('Invalid input: the request does not have the expected fields or types');
 if(error instanceof Prisma.PrismaClientUnknownRequestError&&isBadTextInput(error.message))
  return new BadRequestException('Invalid input: text contains an unsupported character');
 // Review R12 (sec F-07): body-parser failures (bad JSON, wrong content type, oversize) are client errors, not 500s.
 const parserStatus=(error as {status?:unknown;statusCode?:unknown;type?:unknown})?.status??(error as {statusCode?:unknown})?.statusCode;
 if(typeof (error as {type?:unknown})?.type==='string'&&String((error as {type:string}).type).startsWith('entity.')&&typeof parserStatus==='number'&&parserStatus>=400&&parserStatus<500){
  if(parserStatus===413)return new PayloadTooLargeException('Request body is too large');
  if(parserStatus===415)return new UnsupportedMediaTypeException('Unsupported request content type');
  return new BadRequestException('Request body is not valid JSON');
 }
 return null;
}
@Catch()
export class HttpExceptionMappingFilter extends BaseExceptionFilter{
 override catch(exception:unknown,host:ArgumentsHost){
  if(host.getType()!=='http')throw exception;
  super.catch(mapExceptionToHttp(exception)??exception,host);
 }
}
