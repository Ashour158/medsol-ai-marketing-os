// Blueprint: WF71
import {BadRequestException} from '@nestjs/common';
import {parseCsv} from './y2-admin-domain.js';

export const KNOWLEDGE_TEXT_FORMATS=['text/plain','text/markdown','text/csv','text/html'] as const;
const HTML_ENTITIES = new Map(Object.entries({
 amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',copy:'©',reg:'®',trade:'™',
 ndash:'–',mdash:'—',hellip:'…',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',euro:'€',
}));

function htmlText(html:string){
 const tokens=/<!--[\s\S]*?(?:-->|$)|<\/?([a-z][a-z0-9:-]*)\b(?:[^<>"']|"[^"]*"|'[^']*')*>|<![^<>]*>/gi;
 const parts:string[]=[];
 let offset=0;
 for(let token=tokens.exec(html);token;token=tokens.exec(html)){
  parts.push(html.slice(offset,token.index));
  const tag=token[1]?.toLowerCase();
  if((tag==='script'||tag==='style')&&!token[0].startsWith('</')){
   const close=new RegExp('</'+tag+'\\s*>','gi');
   close.lastIndex=tokens.lastIndex;
   tokens.lastIndex=close.exec(html)?close.lastIndex:html.length;
  }
  if(tag&&/^(?:p|div|br|li|tr|td|th|h[1-6]|section|article|main|blockquote|hr)$/.test(tag))parts.push('\n');
  offset=tokens.lastIndex;
 }
 parts.push(html.slice(offset));
 return parts.join('').replace(/&(#x[0-9a-f]{1,8}|#[0-9]{1,10}|[a-z][a-z0-9]{1,30});/gi,(match,key:string)=>{
  if(!key.startsWith('#'))return HTML_ENTITIES.get(key.toLowerCase())??match;
  const hex=key[1]?.toLowerCase()==='x';
  const value=Number.parseInt(key.slice(hex?2:1),hex?16:10);
  return value>0&&value<=0x10ffff&&!(value>=0xd800&&value<=0xdfff)?String.fromCodePoint(value):'�';
 }).split('\n').map(line=>line.trim()).filter(Boolean).join('\n');
}

export function extractKnowledgeText(value:unknown,mediaType:unknown){
 if(typeof value!=='string'||value.length>24_000)throw new BadRequestException('Text exceeds knowledge intake limit');
 const text=value.replace(/^\uFEFF/,'');
 switch(mediaType){
  case 'text/plain':return text;
  case 'text/markdown':return text.replace(/\r\n?/g,'\n')
   .replace(/^[ \t]{0,3}#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/gm,'$1')
   .replace(/!?\[([^\]\n]*)\]\(([^()\s]+)\)/g,'$1 ($2)');
  case 'text/html':return htmlText(text);
  case 'text/csv':return parseCsv(text,500).map(row=>row.map(cell=>
   /[",\r\n]/.test(cell)?'"'+cell.replace(/"/g,'""')+'"':cell).join(',')).join('\n');
  default:throw new BadRequestException('Unsupported knowledge text format');
 }
}
