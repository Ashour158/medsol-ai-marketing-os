import {BadRequestException,ConflictException} from '@nestjs/common';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {promisify} from 'node:util';

/**
 * Close-out Y6: internal rendering engines over approved, licence-screened packages
 * (pdf-lib + @pdf-lib/fontkit, pptxgenjs, sharp, pdfjs-dist, mammoth, system ffmpeg).
 * Every output is an internal file: nothing is sent to a printer, vendor or platform.
 */
const run=promisify(execFile);
export const sha256=(b:Buffer|Uint8Array)=>'sha256:'+createHash('sha256').update(b).digest('hex');
const MM=72/25.4;
const FONT_DIR=()=>resolve(process.env.MARKETING_FONT_DIR??join(process.cwd(),'assets','fonts'));

export type CollateralForRender={title:string;format:string;locale:string;
 content:{headline:string;body:string;bullets:string[];footer:string;references:string[];sections?:Record<string,string>}};
export const COLLATERAL_FORMATS:Record<string,{width:number;height:number}>={
 A4:{width:210,height:297},A5:{width:148,height:210},LETTER:{width:216,height:279},TRIFOLD:{width:297,height:210},LEAFLET:{width:105,height:210},
 POSTER:{width:420,height:594},ROLLUP:{width:850,height:2000},SLIDES:{width:320,height:180},
};
const SECTION_LABELS:Record<string,string>={indication:'Indication',safetyInformation:'Important safety information',prescribingInformationRef:'Prescribing information',
 adverseEventReporting:'Adverse event reporting',references:'References',disclaimer:'Disclaimer',audienceStatement:'Audience'};
export const isRtl=(locale:string)=>/^(ar|he|fa|ur)(-|$)/i.test(locale);

/** Greedy word wrap using the font's real advance widths. */
export function wrap(text:string,width:number,measure:(s:string)=>number):string[]{
 const out:string[]=[];
 for(const para of text.split(/\r?\n/)){
  let line='';
  for(const word of para.split(/\s+/).filter(Boolean)){
   const next=line?line+' '+word:word;
   if(measure(next)<=width||!line)line=next;else{out.push(line);line=word;}
  }
  out.push(line);
 }
 return out;
}

const ARABIC=/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
/**
 * Close-out Z1 (E41): a simplified bidi layout for one line. Tokens are Arabic words, other (Latin, digit,
 * punctuation) text, and spaces. Neighbouring tokens of one direction form a run; a Latin run keeps its inner
 * spaces and reads left to right, an Arabic run is a list of words placed right to left. Spaces between runs,
 * and between Arabic words, are drawn as measured gaps (never as glyphs from the Arabic font).
 */
export type BidiRun={arabic:boolean;parts:{text:string;space:boolean}[]};
export function bidiRuns(text:string):BidiRun[]{
 const tokens=[...text.matchAll(/\s+|[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+|[^\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g)].map(m=>m[0]);
 const kind=(t:string)=>/^\s/.test(t)?'S':ARABIC.test(t)?'A':'L';
 const runs:BidiRun[]=[];
 tokens.forEach((t,i)=>{
  const k=kind(t);
  if(k==='S'){
   const prev=tokens.slice(0,i).reverse().find(x=>kind(x)!=='S'),next=tokens.slice(i+1).find(x=>kind(x)!=='S');
   const same=prev&&next&&kind(prev)===kind(next);
   const last=runs[runs.length-1];
   if(same&&last)last.parts.push({text:t,space:true});
   else runs.push({arabic:false,parts:[{text:t,space:true}]});
   return;
  }
  const last=runs[runs.length-1];
  if(last&&last.arabic===(k==='A')&&!(last.parts.length===1&&last.parts[0]!.space))last.parts.push({text:t,space:false});
  else runs.push({arabic:k==='A',parts:[{text:t,space:false}]});
 });
 return runs;
}
import {bidiSegments} from './unicode-bidi.js';
/** E41 / WF46: collateral PDF; drafts always carry a proof watermark plus trim, bleed and safe-area marks. */
export async function renderCollateralPdf(doc:CollateralForRender,opts:{proof:boolean}):Promise<Buffer>{
 const {PDFDocument,rgb,degrees}=await import('pdf-lib');
 const fontkit=(await import('@pdf-lib/fontkit')).default;
 const size=COLLATERAL_FORMATS[doc.format];
 if(!size)throw new BadRequestException('Unknown collateral format '+doc.format);
 const rtl=isRtl(doc.locale);
 const pdf=await PDFDocument.create();
 pdf.registerFontkit(fontkit);
 // Close-out Z1 (E41): Latin and Arabic fonts are both embedded when needed; each script run uses the font that has its glyphs.
 const all=[doc.title,doc.content.headline,doc.content.body,doc.content.footer,...doc.content.bullets,...doc.content.references,
  ...Object.values(doc.content.sections??{})].join(' ');
 const embed=async(f:string)=>pdf.embedFont(await readFile(join(FONT_DIR(),f+'.ttf')),{subset:true});
 const latin={regular:await embed('NotoSans-Regular'),bold:await embed('NotoSans-Bold')};
 const arabic=rtl||ARABIC.test(all)?{regular:await embed('NotoSansArabic-Regular'),bold:await embed('NotoSansArabic-Bold')}:null;
 const regular=latin.regular,bold=latin.bold;
 type Font=typeof regular;
 const fontFor=(isArabic:boolean,weight:'regular'|'bold')=>(isArabic&&arabic?arabic:latin)[weight] as Font;
 /** Pieces to draw, in visual left-to-right order, with their widths. Spaces become gaps measured in the Latin font. */
 const piecesOf=(text:string,weight:'regular'|'bold',sz:number)=>{
  const lw=(t:string)=>latin[weight].widthOfTextAtSize(t,sz);
  // Close-out round 2 (E41): full Unicode bidi algorithm (embeddings, isolates, numbers, brackets) gives the visual order.
  return bidiSegments(text,rtl).map(g=>g.space?{text:'',width:lw(g.text),font:latin[weight] as Font}
   :{text:g.text,width:fontFor(g.arabic,weight).widthOfTextAtSize(g.text,sz),font:fontFor(g.arabic,weight)});
 };
 const widthOf=(text:string,weight:'regular'|'bold',sz:number)=>piecesOf(text,weight,sz).reduce((w,p)=>w+p.width,0);
 pdf.setTitle(doc.title);pdf.setProducer('MedSol Marketing OS (internal render)');pdf.setCreator('MedSol Marketing OS');
 const bleed=opts.proof?3*MM:0,W=size.width*MM,H=size.height*MM,margin=Math.max(12*MM,Math.min(W,H)*0.07);
 const pageW=W+2*bleed,pageH=H+2*bleed;
 const blocks:{text:string;font:Font;size:number;gap:number}[]=[];
 const base=Math.max(9,Math.min(W,H)/40);
 blocks.push({text:doc.content.headline||doc.title,font:bold,size:base*2,gap:base});
 if(doc.content.body)blocks.push({text:doc.content.body,font:regular,size:base,gap:base*0.8});
 for(const b of doc.content.bullets)blocks.push({text:'• '+b,font:regular,size:base,gap:base*0.4});
 for(const [k,v] of Object.entries(doc.content.sections??{}))if(v){blocks.push({text:SECTION_LABELS[k]??k,font:bold,size:base*0.9,gap:base*0.3});
  blocks.push({text:v,font:regular,size:base*0.85,gap:base*0.6});}
 if(doc.content.references.length)blocks.push({text:doc.content.references.map((r,i)=>(i+1)+'. '+r).join('\n'),font:regular,size:base*0.7,gap:base*0.4});
 if(doc.content.footer)blocks.push({text:doc.content.footer,font:regular,size:base*0.7,gap:0});
 let page=pdf.addPage([pageW,pageH]),y=pageH-bleed-margin;
 const marks=(p:typeof page)=>{
  if(!opts.proof)return;
  const c=rgb(0.2,0.2,0.2),len=4*MM;
  for(const [x,yy] of [[bleed,bleed],[bleed+W,bleed],[bleed,bleed+H],[bleed+W,bleed+H]] as const){
   p.drawLine({start:{x:x-len-1,y:yy},end:{x:x-1,y:yy},thickness:0.3,color:c});p.drawLine({start:{x:x+1,y:yy},end:{x:x+len+1,y:yy},thickness:0.3,color:c});
   p.drawLine({start:{x,y:yy-len-1},end:{x,y:yy-1},thickness:0.3,color:c});p.drawLine({start:{x,y:yy+1},end:{x,y:yy+len+1},thickness:0.3,color:c});
  }
  p.drawRectangle({x:bleed+margin,y:bleed+margin,width:W-2*margin,height:H-2*margin,borderColor:rgb(0.3,0.6,0.9),borderWidth:0.4,borderDashArray:[3,3]});
  p.drawText('PROOF – NOT APPROVED – INTERNAL',{x:bleed+W*0.12,y:bleed+H*0.35,size:Math.min(W,H)/14,font:bold,color:rgb(0.85,0.1,0.1),opacity:0.18,rotate:degrees(35)});
 };
 marks(page);
 const width=W-2*margin;
 for(const b of blocks){
  const weight=b.font===bold?'bold':'regular';
  for(const line of wrap(b.text,width,s=>widthOf(s,weight,b.size))){
   if(y-b.size<bleed+margin){page=pdf.addPage([pageW,pageH]);marks(page);y=pageH-bleed-margin;}
   y-=b.size*1.25;
   // Pieces come in visual order; RTL lines are right-aligned, LTR lines left-aligned.
   const pieces=piecesOf(line,weight,b.size),total=pieces.reduce((w,p)=>w+p.width,0);
   let x=rtl?bleed+W-margin-total:bleed+margin;
   for(const p of pieces){if(p.text)page.drawText(p.text,{x,y,size:b.size,font:p.font,color:rgb(0.1,0.1,0.12)});x+=p.width;}
  }
  y-=b.gap;
 }
 return Buffer.from(await pdf.save());
}

/** E41 / WF46: collateral deck (PPTX). */
export async function renderCollateralPptx(doc:CollateralForRender,opts:{proof:boolean}):Promise<Buffer>{
 const PptxGen=(await import('pptxgenjs')).default as unknown as new()=>{
  layout:string;title:string;rtlMode:boolean;addSlide:()=>{addText:(t:unknown,o:Record<string,unknown>)=>void};write:(o:{outputType:string})=>Promise<unknown>};
 const p=new PptxGen();
 p.layout='LAYOUT_16x9';p.title=doc.title;p.rtlMode=isRtl(doc.locale);
 const font=isRtl(doc.locale)?'Noto Sans Arabic':'Noto Sans',align=isRtl(doc.locale)?'right':'left';
 const watermark=(s:{addText:(t:unknown,o:Record<string,unknown>)=>void})=>{if(opts.proof)s.addText('PROOF – NOT APPROVED',{x:0.3,y:6.9,w:6,h:0.4,fontSize:10,color:'C00000',fontFace:font});};
 const title=p.addSlide();
 title.addText(doc.content.headline||doc.title,{x:0.6,y:2,w:12,h:1.5,fontSize:36,bold:true,fontFace:font,align});
 if(doc.content.body)title.addText(doc.content.body,{x:0.6,y:3.6,w:12,h:2.5,fontSize:18,fontFace:font,align,valign:'top'});
 watermark(title);
 if(doc.content.bullets.length){const s=p.addSlide();s.addText(doc.content.bullets.map(b=>({text:b,options:{bullet:true}})),{x:0.6,y:0.8,w:12,h:5.6,fontSize:20,fontFace:font,align,valign:'top'});watermark(s);}
 const sections=Object.entries(doc.content.sections??{}).filter(([,v])=>v);
 if(sections.length){const s=p.addSlide();
  s.addText(sections.map(([k,v])=>[{text:(SECTION_LABELS[k]??k)+'\n',options:{bold:true}},{text:v+'\n\n'}]).flat(),{x:0.6,y:0.6,w:12,h:6,fontSize:14,fontFace:font,align,valign:'top'});watermark(s);}
 if(doc.content.references.length||doc.content.footer){const s=p.addSlide();
  s.addText([...doc.content.references.map((r,i)=>(i+1)+'. '+r),doc.content.footer].filter(Boolean).join('\n'),{x:0.6,y:0.6,w:12,h:6,fontSize:12,fontFace:font,align,valign:'top'});watermark(s);}
 return Buffer.from(await p.write({outputType:'nodebuffer'}) as Uint8Array);
}

/** E42: photo recipe from X3 editRecipe. */
export type PhotoRecipe={kind:'PHOTO';preset:string;rotation:string;crop:{x:number;y:number;width:number;height:number}|null;text:string;backgroundRemoval:string};
export type VideoRecipe={kind:'VIDEO';preset:string;trimStartMs:number;trimEndMs:number;captions?:string};
/** Matches the CreativeRevision_offline_raster_shape check (base64 length 1,398,104). */
export const MAX_RASTER_BYTES=1_048_000;
export const PRESET_SIZES:Record<string,{width:number;height:number}>={SQUARE:{width:1080,height:1080},PORTRAIT:{width:1080,height:1350},STORY:{width:1080,height:1920},
 LANDSCAPE:{width:1920,height:1080},A4:{width:1240,height:1754}};
const xml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));

export async function renderPhoto(png:Buffer,recipe:PhotoRecipe){
 if(recipe.backgroundRemoval!=='NONE')throw new ConflictException('Background removal needs an approved segmentation engine; render without it or wait');
 const target=PRESET_SIZES[recipe.preset];
 if(!target)throw new BadRequestException('Unknown preset '+recipe.preset);
 const sharp=(await import('sharp')).default;
 const meta=await sharp(png,{limitInputPixels:60_000_000}).metadata();
 if(!meta.width||!meta.height)throw new BadRequestException('Source image is unreadable');
 let img=sharp(png,{limitInputPixels:60_000_000}).rotate(Number(recipe.rotation));
 const rotated=['90','270'].includes(recipe.rotation)?{w:meta.height,h:meta.width}:{w:meta.width,h:meta.height};
 if(recipe.crop){
  const c=recipe.crop,left=Math.floor(c.x/10000*rotated.w),top=Math.floor(c.y/10000*rotated.h);
  const width=Math.max(1,Math.min(rotated.w-left,Math.round(c.width/10000*rotated.w))),height=Math.max(1,Math.min(rotated.h-top,Math.round(c.height/10000*rotated.h)));
  img=sharp(await img.toBuffer()).extract({left,top,width,height});
 }
 img=sharp(await img.toBuffer()).resize(target.width,target.height,{fit:'cover',position:'attention'});
 if(recipe.text.trim()){
  const size=Math.round(target.width/18);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${target.width}" height="${target.height}"><rect x="0" y="${target.height-size*2.4}" width="${target.width}" height="${size*2.4}" fill="black" fill-opacity="0.45"/><text x="50%" y="${target.height-size*0.9}" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="${size}" fill="white" text-anchor="middle">${xml(recipe.text.trim())}</text></svg>`;
  img=img.composite([{input:Buffer.from(svg),top:0,left:0}]);
 }
 let out=await img.png({compressionLevel:9}).toBuffer();
 // The DAM stores offline rasters inline (database check: at most ~1 MB); try palette compression before refusing.
 if(out.length>MAX_RASTER_BYTES)out=await sharp(out).png({compressionLevel:9,palette:true,quality:90}).toBuffer();
 if(out.length>MAX_RASTER_BYTES)throw new ConflictException('Rendered image is larger than the 1 MB DAM limit; use a smaller preset or simpler source');
 const check=await sharp(out).metadata();
 const qa={width:check.width,height:check.height,format:check.format,bytes:out.length,expected:target,
  passed:check.width===target.width&&check.height===target.height&&check.format==='png',digest:sha256(out)};
 if(!qa.passed)throw new ConflictException('Post-render QA failed: output does not match the preset');
 return{png:out,qa};
}

/** E42: video trim with system ffmpeg (fixed argument vector, no shell), bounded size and time. */
export async function trimVideo(input:Buffer,recipe:VideoRecipe,opts:{maxBytes?:number;timeoutMs?:number}={}){
 const maxBytes=opts.maxBytes??200_000_000;
 if(input.length>maxBytes)throw new BadRequestException('Video exceeds the size limit');
 if(!(recipe.trimEndMs>recipe.trimStartMs))throw new BadRequestException('Trim end must be after start');
 if(recipe.trimEndMs-recipe.trimStartMs>10*60*1000)throw new BadRequestException('Trimmed clip must be at most 10 minutes');
 const dir=await mkdtemp(join(tmpdir(),'medsol-trim-'));
 try{
  const src=join(dir,'in.mp4'),dst=join(dir,'out.mp4');
  await writeFile(src,input);
  const s=(recipe.trimStartMs/1000).toFixed(3),e=(recipe.trimEndMs/1000).toFixed(3);
  await run('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-ss',s,'-to',e,'-i',src,'-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p',
   '-c:a','aac','-b:a','192k','-movflags','+faststart',dst],{timeout:opts.timeoutMs??120000,maxBuffer:1_000_000});
  const out=await readFile(dst);
  const probe=await run('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nk=1:nw=1',dst],{timeout:30000});
  const duration=Number(probe.stdout.trim());
  const expected=(recipe.trimEndMs-recipe.trimStartMs)/1000;
  const qa={durationSeconds:duration,expectedSeconds:expected,passed:Number.isFinite(duration)&&Math.abs(duration-expected)<=0.5,digest:sha256(out)};
  if(!qa.passed)throw new ConflictException('Post-render QA failed: trimmed duration does not match the recipe');
  return{mp4:out,qa};
 }finally{await rm(dir,{recursive:true,force:true});}
}

/**
 * Close-out review F-03: a DOCX is a ZIP, and the upload cap bounds only its compressed size (a 714 KB file expanded to
 * 700 MB of XML in the review). Read the ZIP's own directory, which is cheap and decompresses nothing, and refuse an archive
 * whose declared contents are too many or too large, or whose directory is malformed, ZIP64 or truncated.
 * The sizes are the archive's own claims, so this is the first gate and the container memory limit is the second.
 */
export const DOCX_LIMITS={entries:1_000,totalUncompressedBytes:50*1024*1024,entryUncompressedBytes:30*1024*1024} as const;
export function docxArchiveIssues(bytes:Buffer):string[]{
 const bad=(m:string)=>[m];
 const min=Math.max(0,bytes.length-65_557);
 let eocd=-1;
 for(let i=bytes.length-22;i>=min;i--)if(bytes.readUInt32LE(i)===0x06054b50){eocd=i;break;}
 if(eocd<0)return bad('The Word file is not a valid archive');
 const total=bytes.readUInt16LE(eocd+10),dirSize=bytes.readUInt32LE(eocd+12),dirAt=bytes.readUInt32LE(eocd+16);
 if(total===0xffff||dirSize===0xffffffff||dirAt===0xffffffff)return bad('Large (ZIP64) Word files are not supported; split the document');
 if(total>DOCX_LIMITS.entries)return bad('The Word file holds more than '+DOCX_LIMITS.entries+' parts');
 if(dirAt+dirSize>bytes.length)return bad('The Word file archive directory is damaged');
 let at=dirAt,sum=0;
 for(let n=0;n<total;n++){
  if(at+46>bytes.length||bytes.readUInt32LE(at)!==0x02014b50)return bad('The Word file archive directory is damaged');
  const compressed=bytes.readUInt32LE(at+20),size=bytes.readUInt32LE(at+24);
  if(compressed>bytes.length)return bad('The Word file archive directory is damaged');
  if(size>DOCX_LIMITS.entryUncompressedBytes)return bad('A part of the Word file expands to more than '+DOCX_LIMITS.entryUncompressedBytes/1024/1024+' MB');
  sum+=size;
  if(sum>DOCX_LIMITS.totalUncompressedBytes)return bad('The Word file expands to more than '+DOCX_LIMITS.totalUncompressedBytes/1024/1024+' MB');
  at+=46+bytes.readUInt16LE(at+28)+bytes.readUInt16LE(at+30)+bytes.readUInt16LE(at+32);
 }
 return[];
}

/** WF71: text extraction for stored PDF and DOCX documents (bounded pages and length). */
export const DOCX_MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export async function extractDocumentText(bytes:Buffer,mime:string,maxPages=200):Promise<{text:string;pages:number|null}>{
 if(mime==='application/pdf'){
  const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc=await pdfjs.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useSystemFonts:false,disableFontFace:true}).promise;
  try{
   if(doc.numPages>maxPages)throw new BadRequestException('PDF has more than '+maxPages+' pages; split it into reviewed documents');
   const parts:string[]=[];
   for(let i=1;i<=doc.numPages;i++){
    const c=await (await doc.getPage(i)).getTextContent();
    // Close-out round 2 (E32): keep line structure (end-of-line marks and baseline changes) so labelled lines stay separate.
    let page='',lastY:number|null=null;
    for(const it of c.items){
     if(!('str' in it))continue;
     const y=Array.isArray(it.transform)?Number(it.transform[5]):null;
     if(lastY!==null&&y!==null&&Math.abs(y-lastY)>1&&!page.endsWith('\n'))page+='\n';else if(page&&!page.endsWith('\n')&&!page.endsWith(' '))page+=' ';
     page+=it.str;if(it.hasEOL)page+='\n';if(y!==null)lastY=y;
    }
    parts.push(page.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n'));
   }
   return{text:parts.join('\n\n').trim(),pages:doc.numPages};
  }finally{await doc.destroy();}
 }
 if(mime===DOCX_MIME){
  const issues=docxArchiveIssues(bytes);
  if(issues.length)throw new BadRequestException(issues[0]);
  const mammoth=(await import('mammoth')).default;
  const r=await mammoth.extractRawText({buffer:bytes});
  return{text:r.value.trim(),pages:null};
 }
 if(mime.startsWith('text/'))return{text:bytes.toString('utf8'),pages:null};
 throw new BadRequestException('No extractor for '+mime);
}

/** Close-out Z1: production rasteriser for layered SVG designs (sharp/librsvg, offline: only inline data: images resolve). */
export async function rasterizeSvg(svg:string){
 if(/href="(?!data:)/.test(svg))throw new ConflictException('Unresolved external reference in design');
 const sharp=(await import('sharp')).default;
 let out=await sharp(Buffer.from(svg,'utf8'),{limitInputPixels:20_000_000}).png().toBuffer();
 if(out.length>MAX_RASTER_BYTES)out=await sharp(out).png({compressionLevel:9,palette:true,quality:90}).toBuffer();
 return out;
}
