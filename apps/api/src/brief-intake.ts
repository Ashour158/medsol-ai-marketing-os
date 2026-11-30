import {BadRequestException} from '@nestjs/common';
/**
 * Close-out round 2 (E32): multimodal brief intake. Pure rules: what a file really is (by its bytes, not its name), and how
 * labelled lines in the brief's documents and text pre-fill the service's required fields. No OCR, speech or model reads the
 * files (those engines are an owner decision); images contribute their size and colour palette as visual references.
 */
export const BRIEF_LIMITS={files:5,fileBytes:5*1024*1024,totalBytes:12*1024*1024,textChars:20_000} as const;
export const BRIEF_MIMES={
 'application/pdf':'DOCUMENT','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'DOCUMENT',
 'text/plain':'TEXT','text/markdown':'TEXT','image/png':'IMAGE','image/jpeg':'IMAGE','image/webp':'IMAGE',
} as const;
export type BriefMime=keyof typeof BRIEF_MIMES;
export type BriefKind=typeof BRIEF_MIMES[BriefMime];

/** Checks the declared type against the file's own signature. */
export function sniffBriefFile(bytes:Buffer,mime:string):BriefKind{
 if(!Object.hasOwn(BRIEF_MIMES,mime))throw new BadRequestException('Unsupported file type '+mime+'; use PDF, Word (.docx), text, PNG, JPEG or WebP');
 const head=(n:number)=>bytes.subarray(0,n);
 const ok=mime==='application/pdf'?head(5).toString('latin1')==='%PDF-'
  :mime.endsWith('wordprocessingml.document')?head(4).equals(Buffer.from([0x50,0x4b,0x03,0x04]))
  :mime==='image/png'?head(8).equals(Buffer.from('89504e470d0a1a0a','hex'))
  :mime==='image/jpeg'?head(3).equals(Buffer.from([0xff,0xd8,0xff]))
  :mime==='image/webp'?head(4).toString('latin1')==='RIFF'&&bytes.subarray(8,12).toString('latin1')==='WEBP'
  :!bytes.includes(0)&&Buffer.from(bytes.toString('utf8'),'utf8').equals(bytes);
 if(!ok)throw new BadRequestException('The file content does not match its type '+mime);
 return BRIEF_MIMES[mime as BriefMime];
}

export function parseBriefFiles(raw:unknown){
 if(!Array.isArray(raw)||raw.length<1||raw.length>BRIEF_LIMITS.files)throw new BadRequestException('files: 1 to '+BRIEF_LIMITS.files+' files');
 let total=0;
 return raw.map((f,i)=>{
  if(!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(k=>!['name','mime','dataBase64'].includes(k)))throw new BadRequestException('files['+i+']: name, mime and dataBase64');
  const x=f as Record<string,unknown>;
  const name=typeof x.name==='string'?x.name.trim().replace(/[\u0000-\u001f/\\]/g,'_').slice(0,120):'';
  if(name.length<1)throw new BadRequestException('files['+i+'].name required');
  // Size is checked on the encoded text first, so an oversized upload is refused before it is decoded.
  if(typeof x.dataBase64==='string'&&x.dataBase64.length>Math.ceil(BRIEF_LIMITS.fileBytes/3)*4)throw new BadRequestException('files['+i+']: 1 byte to 5 MB');
  if(typeof x.dataBase64!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(x.dataBase64))throw new BadRequestException('files['+i+'].dataBase64 must be base64');
  const bytes=Buffer.from(x.dataBase64,'base64');
  if(!bytes.length||bytes.length>BRIEF_LIMITS.fileBytes)throw new BadRequestException('files['+i+']: 1 byte to 5 MB');
  total+=bytes.length;if(total>BRIEF_LIMITS.totalBytes)throw new BadRequestException('files: 12 MB in total at most');
  const mime=String(x.mime);
  return{name,mime,bytes,kind:sniffBriefFile(bytes,mime)};
 });
}

const SYNONYMS:Record<string,string[]>={objective:['objective','goal','aim','purpose'],audience:['audience','target audience','target','who'],
 deadline:['deadline','due','due date','needed by','launch date'],budget:['budget','spend','cost'],channel:['channel','channels','placement','format'],
 message:['message','key message','key messages','tagline'],title:['title','name','project']};
const norm=(s:string)=>s.toLowerCase().replace(/[_-]+/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/\s+/g,' ').trim();
/** Labels that fill a required field: the field name itself (camelCase or snake_case spelled out) and common synonyms. */
export function labelsFor(field:string){
 const spelled=norm(field.replace(/([a-z])([A-Z])/g,'$1 $2'));
 return[...new Set([spelled,...(SYNONYMS[spelled]??Object.entries(SYNONYMS).find(([k])=>spelled.endsWith(k))?.[1]??[])])];
}
export type FieldProposal={value:string;source:string;line:number;label:string};
/**
 * Fills each required field from the first "Label: value" line (also "Label - value") found in the sources, in order.
 * A value may continue on following indented lines. Nothing is guessed: unmatched fields are reported as missing.
 */
export function extractBriefFields(sources:readonly {source:string;text:string}[],requiredFields:readonly string[]){
 const proposals:Record<string,FieldProposal>={};
 for(const field of requiredFields){
  const labels=labelsFor(field);
  for(const s of sources){
   const lines=s.text.split(/\r?\n/);
   const at=lines.findIndex(l=>{const m=/^\s*[#*•\-\d.)\s]*([A-Za-z][A-Za-z _-]{0,40}?)\s*[:：\-–]\s+(.+)$/.exec(l);return!!m&&labels.includes(norm(m[1]!));});
   if(at<0)continue;
   const m=/^\s*[#*•\-\d.)\s]*([A-Za-z][A-Za-z _-]{0,40}?)\s*[:：\-–]\s+(.+)$/.exec(lines[at]!)!;
   let value=m[2]!.trim();
   for(let j=at+1;j<lines.length&&/^\s{2,}\S/.test(lines[j]!)&&value.length<2000;j++)value+=' '+lines[j]!.trim();
   proposals[field]={value:value.slice(0,2000),source:s.source,line:at+1,label:m[1]!.trim()};
   break;
  }
 }
 return{proposals,missing:requiredFields.filter(f=>!proposals[f]),method:'LABELLED_LINES' as const,modelUsed:false as const};
}

/** A small, stable palette: the most common colours of an 8x8 thumbnail, quantised to 32 levels per channel. */
export function paletteOf(rgb:Uint8Array,channels:number,max=5){
 const counts=new Map<string,number>();
 for(let i=0;i+2<rgb.length;i+=channels){
  if(channels===4&&rgb[i+3]!<16)continue;
  const q=(v:number)=>Math.min(255,Math.round(v/32)*32);
  const hex='#'+[rgb[i]!,rgb[i+1]!,rgb[i+2]!].map(v=>q(v).toString(16).padStart(2,'0')).join('');
  counts.set(hex,(counts.get(hex)??0)+1);
 }
 return[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,max).map(([h])=>h);
}
