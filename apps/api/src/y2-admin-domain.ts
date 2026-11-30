import {BadRequestException,ConflictException} from '@nestjs/common';
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {validateSlaPolicy,communityElapsedPolicy,type BusinessCalendar,type SlaPolicy} from './wf69-sla-clock.js';
import {exact,integer,str,list} from './x1-work-planning-domain.js';
// Close-out Z4b
import {marketCode,type MarketCalendar} from './market-sla-calendar.js';

export function parseCsv(input:unknown,maxDataRows=5000):string[][]{
 if(typeof input!=='string'||Buffer.byteLength(input,'utf8')>5_000_000)throw new BadRequestException('CSV limit is 5 MB');
 const text=input.replace(/^\uFEFF/,'');
 const rows:string[][]=[];
 let row:string[]=[],value='',quoted=false,closed=false;
 const cell=()=>{row.push(value);value='';closed=false;if(row.length>100)throw new BadRequestException('CSV column limit');};
 const line=()=>{cell();if(row.some(Boolean))rows.push(row);row=[];if(rows.length>maxDataRows+1)throw new BadRequestException('CSV row limit');};
 for(let i=0;i<text.length;i++){
  const ch=text[i]!;
  if(quoted){
   if(ch==='"'&&text[i+1]==='"'){value+='"';i++;}
   else if(ch==='"'){quoted=false;closed=true;}
   else value+=ch;
  }else if(ch===',' ){cell();}
  else if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;line();}
  else if(ch==='"'&&!value&&!closed){quoted=true;}
  else if(closed||ch==='"'){throw new BadRequestException('Malformed CSV quoting');}
  else value+=ch;
  if(value.length>20000)throw new BadRequestException('CSV field limit');
 }
 if(quoted)throw new BadRequestException('Unterminated quoted CSV field');
 if(value||row.length||closed)line();
 if(rows.length<2)throw new BadRequestException('CSV header and at least one row required');
 const headers=rows[0]!.map(x=>x.trim());
 if(headers.some(x=>!x)||new Set(headers).size!==headers.length)throw new BadRequestException('Unique nonempty headers required');
 if(rows.some(x=>x.length!==headers.length))throw new BadRequestException('Inconsistent CSV column count');
 return [headers,...rows.slice(1)];
}
// Close-out Z5b
export function mappedRows(csv:unknown,rawMapping:unknown,required:readonly string[],optional:readonly string[]=[],maxDataRows=5000){
 const rows=parseCsv(csv,maxDataRows),header=rows[0]!,mapping=exact(rawMapping,required,optional);
 const fields=[...required,...optional.filter(field=>Object.hasOwn(mapping,field))];
 const indices=fields.map(f=>header.indexOf(str(mapping[f],200)));
 if(indices.some(i=>i<0)||new Set(indices).size!==indices.length)throw new BadRequestException('Invalid column mapping');
 return rows.slice(1).map((r,i)=>({line:i+2,values:Object.fromEntries(fields.map((f,j)=>[f,r[indices[j]!]!.trim()]))}));
}
export function businessCalendar(raw:unknown,id:string,version:number):MarketCalendar{
 const b=exact(raw,['timeZone','windows','holidays'],['market','includeMarketObservances']);
 const market=b.market===undefined?undefined:marketCode(b.market);
 const includeMarketObservances=b.includeMarketObservances;
 if(includeMarketObservances!==undefined&&typeof includeMarketObservances!=='boolean'||includeMarketObservances===true&&!market)
  throw new BadRequestException('Exact market observances require a market calendar');
 const c:MarketCalendar={id,version,timeZone:str(b.timeZone,80),
  ...(market?{market}:{}),...(includeMarketObservances===true?{includeMarketObservances:true}:{}),
  windows:list(b.windows,x=>{const w=exact(x,['weekday','startMinute','endMinute']);
   return {weekday:integer(w.weekday,0,6),startMinute:integer(w.startMinute,0,1439),endMinute:integer(w.endMinute,1,1440)};
  },35,1),holidays:list(b.holidays,x=>str(x,10),366)};
 try{validateSlaPolicy({...communityElapsedPolicy('NORMAL'),mode:'BUSINESS',calendar:c});}
 catch(e){throw new BadRequestException(String(e));}
 return c;
}
export function supportPolicy(priority:string,calendar:BusinessCalendar|null):SlaPolicy{
 const base=communityElapsedPolicy(priority);
 return calendar?{...base,mode:'BUSINESS',calendar,pauseReasons:['AWAITING_REQUESTER','APPROVED_EXCEPTION']}:base;
}
export function storageKey(raw=process.env.MARKETING_DOC_STORAGE_KEY):Buffer{
 if(!raw||! /^[A-Za-z0-9+/]{43}=$/.test(raw))throw new ConflictException('Document storage key not configured');
 const key=Buffer.from(raw,'base64');
 if(key.length!==32||key.toString('base64')!==raw)throw new ConflictException('Invalid document storage key');
 return key;
}
export const fileDigest=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
export function sealFile(bytes:Buffer,key:Buffer,aad:string){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(Buffer.from(aad));
 return Buffer.concat([iv,cipher.update(bytes),cipher.final(),cipher.getAuthTag()]);
}
export function openFile(bytes:Buffer,key:Buffer,aad:string,digest:string,size:number){
 if(bytes.length!==size+28)throw new ConflictException('Document integrity failure');
 try{
  const decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  decipher.setAAD(Buffer.from(aad));decipher.setAuthTag(bytes.subarray(-16));
  const plain=Buffer.concat([decipher.update(bytes.subarray(12,-16)),decipher.final()]);
  if(fileDigest(plain)!==digest)throw Error('hash');
  return plain;
 }catch{throw new ConflictException('Document integrity failure');}
}
export function documentBytes(raw:unknown,mime:string){
 const allowed=['text/plain','text/markdown','text/csv','text/html','application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
 if(!allowed.includes(mime)||typeof raw!=='string'||raw.length>13_980_000||!/^[A-Za-z0-9+/]*={0,2}$/.test(raw))
  throw new BadRequestException('Unsupported document or size');
 const b=Buffer.from(raw,'base64');
 if(!b.length||b.length>10_000_000||b.toString('base64')!==raw)throw new BadRequestException('Invalid document encoding or size');
 if(mime==='application/pdf'&&b.subarray(0,5).toString()!=='%PDF-')throw new BadRequestException('PDF signature required');
 if(mime.endsWith('.document')&&b.subarray(0,4).toString('hex')!=='504b0304')throw new BadRequestException('DOCX container signature required');
 if(mime.startsWith('text/'))try{new TextDecoder('utf-8',{fatal:true}).decode(b);}catch{throw new BadRequestException('UTF-8 text required');}
 return b;
}
