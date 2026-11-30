import {BadRequestException} from '@nestjs/common';

export function record(value:unknown,message='Object required'):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new BadRequestException(message);
 return value as Record<string,unknown>;
}

export function exact(
 value:unknown,required:readonly string[],optional:readonly string[]=[],
 messages?:{object?:string;fields?:string;details?:boolean},
){
 const body=record(value,messages?.object);
 const allowed=new Set([...required,...optional]);
 const missing=required.filter(key=>!Object.hasOwn(body,key));
 const unknown=Object.keys(body).filter(key=>!allowed.has(key));
 if(missing.length||unknown.length){
  const detail=(missing.length?'Missing field(s) '+missing.join(', ')+'. ':'')+
   (unknown.length?'Unknown field(s) '+unknown.join(', '):'');
  throw new BadRequestException(messages?.details?detail:messages?.fields??'Invalid or unexpected fields: '+[...allowed].join(', '));
 }
 return body;
}

export function str(value:unknown,max=200,min=1,message='Invalid text'){
 if(typeof value!=='string'||value.trim().length<min||value.length>max)throw new BadRequestException(message);
 return value.trim();
}

export function identifier(value:unknown,textMessage='Invalid text'){
 const text=str(value,128,1,textMessage);
 if(!/^[A-Za-z0-9_-]+$/.test(text))throw new BadRequestException('Invalid reference');
 return text;
}

export function integer(value:unknown,min=0,max=2_000_000_000){
 if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)
  throw new BadRequestException('Integer out of bounds');
 return value;
}

export function choice<T extends string>(value:unknown,options:readonly T[],message='Expected one of '+options.join(', ')):T{
 const selected=options.find(option=>option===value);
 if(selected===undefined)throw new BadRequestException(message);
 return selected;
}

export function list<T>(value:unknown,parse:(item:unknown)=>T,max=50,min=0){
 if(!Array.isArray(value)||value.length>max||value.length<min)throw new BadRequestException('Invalid bounded list');
 return value.map(parse);
}

export const exactBody=(value:unknown,required:readonly string[],optional:readonly string[]=[])=>
 exact(value,required,optional,{object:'Body must be an object',details:true});
