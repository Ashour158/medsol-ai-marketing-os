import {describe,expect,it} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {DOCX_MIME,extractDocumentText,isRtl,renderCollateralPdf,renderCollateralPptx,renderPhoto,trimVideo,wrap} from './media-render.js';

const hasFfmpeg=(()=>{try{execFileSync('ffmpeg',['-version']);return true;}catch{return false;}})();

const doc={title:'Cardio launch leaflet',format:'A4',locale:'en',content:{headline:'Now approved for adults',body:'A once-daily option for patients with condition X.',
 bullets:['Fast onset','Once daily'],footer:'For healthcare professionals only.',references:['Product label, 2026'],
 sections:{safetyInformation:'May cause dizziness.',indication:'Adults with condition X.'}}};

describe('Close-out Y6 render engines',()=>{
 it('wraps text to the measured width',()=>{
  expect(wrap('one two three four',9,s=>s.length)).toEqual(['one two','three','four']);
 });
 it('renders a collateral PDF whose text can be read back, with a proof watermark only on proofs',async()=>{
  const final=await renderCollateralPdf(doc,{proof:false});
  const proof=await renderCollateralPdf(doc,{proof:true});
  expect(final.subarray(0,5).toString()).toBe('%PDF-');
  const t=await extractDocumentText(final,'application/pdf');
  expect(t.pages).toBe(1);
  expect(t.text).toContain('Now approved for adults');
  expect(t.text).toContain('Important safety information');
  expect(t.text).not.toContain('PROOF');
  expect((await extractDocumentText(proof,'application/pdf')).text).toContain('PROOF');
 });
 it('renders Arabic collateral with the Arabic font and right alignment',async()=>{
  expect(isRtl('ar-EG')).toBe(true);
  const pdf=await renderCollateralPdf({...doc,locale:'ar-EG',content:{...doc.content,headline:'منتج جديد',body:'للبالغين'}},{proof:true});
  expect(pdf.length).toBeGreaterThan(1000);
  const text=(await extractDocumentText(pdf,'application/pdf')).text;
  expect(/[\u0600-\u06FF\uFB50-\uFEFF]/.test(text)).toBe(true);
 });
 it('paginates long content instead of clipping it',async()=>{
  const long={...doc,format:'A5',content:{...doc.content,body:Array.from({length:400},(_,i)=>'Sentence '+i+' about the product.').join(' ')}};
  expect((await extractDocumentText(await renderCollateralPdf(long,{proof:false}),'application/pdf')).pages).toBeGreaterThan(1);
 });
 it('renders a PPTX deck with one slide per content group',async()=>{
  const pptx=await renderCollateralPptx(doc,{proof:true});
  expect(pptx.subarray(0,2).toString()).toBe('PK');
  const slides=(pptx.toString('latin1').match(/ppt\/slides\/slide\d+\.xml/g)??[]);
  expect(new Set(slides).size).toBe(4);
 });
 it('applies a photo recipe and checks the output against its preset',async()=>{
  const sharp=(await import('sharp')).default;
  const src=await sharp({create:{width:1600,height:900,channels:3,background:'#336699'}}).png().toBuffer();
  const r=await renderPhoto(src,{kind:'PHOTO',preset:'SQUARE',rotation:'90',crop:{x:0,y:0,width:10000,height:5000},text:'Launch <day> & more',backgroundRemoval:'NONE'});
  expect(r.qa).toMatchObject({width:1080,height:1080,format:'png',passed:true});
  expect(r.qa.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  await expect(renderPhoto(src,{kind:'PHOTO',preset:'SQUARE',rotation:'0',crop:null,text:'',backgroundRemoval:'REQUIRES_ENGINE'})).rejects.toThrow('segmentation engine');
 });
 it.skipIf(!hasFfmpeg)('trims a video with ffmpeg and verifies the duration',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'y6-test-'));
  try{
   const src=join(dir,'src.mp4');
   execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc=duration=4:size=320x240:rate=25','-pix_fmt','yuv420p',src]);
   const r=await trimVideo(readFileSync(src),{kind:'VIDEO',preset:'LANDSCAPE',trimStartMs:1000,trimEndMs:3000});
   expect(r.qa.passed).toBe(true);
   expect(r.qa.durationSeconds).toBeGreaterThan(1.5);
   await expect(trimVideo(readFileSync(src),{kind:'VIDEO',preset:'LANDSCAPE',trimStartMs:3000,trimEndMs:1000})).rejects.toThrow('after start');
  }finally{rmSync(dir,{recursive:true,force:true});}
 },60000);
 it('extracts text from DOCX and refuses unknown types',async()=>{
  const docx=readFileSync(resolve(process.cwd(),'src/fixtures/y6-sample.docx'));
  expect((await extractDocumentText(docx,DOCX_MIME)).text).toContain('Use plain language for patients.');
  await expect(extractDocumentText(Buffer.from('x'),'image/png')).rejects.toThrow('No extractor');
 });
});
