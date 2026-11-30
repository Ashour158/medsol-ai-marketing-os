import {describe,expect,it} from 'vitest';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {captionCues,compileStoryboard,localize,missingTranslations,parseStoryboard,toSrt,toVtt} from './motion-storyboard.js';
import {buildMotionPage} from './motion-page.js';
import {chromiumPath} from './cdp-chromium.js';
import {renderMotion} from './motion-render.js';
import {bidiRuns,extractDocumentText,rasterizeSvg,renderCollateralPdf} from './media-render.js';
import {layeredImageRefs,renderOfflineLayeredSpec,resolveLayeredImages} from './offline-layered-design.js';
import {populateTemplate,slotDefinitions,templateFit} from './content-lifecycle-domain.js';

const style={background:'#0b1530',surface:'#14224a',text:'#ffffff',accent:'#3cc8b4'};
const base=(shots:unknown[],extra:Record<string,unknown>={})=>({version:1,title:'Launch film',locale:'en',formats:['SQUARE'],style,music:null,shots,...extra});
const title={id:'s1',template:'TITLE',seconds:3,fields:{title:'Hello world'},caption:'Meet the new range'};
const end={id:'s9',template:'END_CARD',seconds:3,transition:'FADE',fields:{cta:'Book a demo today'},caption:'Book today'};
const hasChromium=(()=>{try{chromiumPath();execFileSync('ffmpeg',['-version']);return true;}catch{return false;}})();
const sha=(b:Buffer)=>'sha256:'+createHash('sha256').update(b).digest('hex');

describe('Close-out Z1 captions',()=>{
 it('parses captions, counts them in reading time and on-screen text, and bounds them',()=>{
  const sb=parseStoryboard(base([title,end]));
  expect(sb.shots[0]!.caption).toBe('Meet the new range');
  expect(compileStoryboard(sb).text).toContain('Meet the new range');
  expect(()=>parseStoryboard(base([{...title,caption:'x'.repeat(121)},end]))).toThrow('caption: 2-120');
  const busy={...title,seconds:2,caption:'One two three four five six seven eight nine'};
  expect(compileStoryboard(parseStoryboard(base([busy,end]))).issues.map(i=>i.code)).toContain('READING_TIME');
 });
 it('exports SRT and WebVTT cues that follow the frame timeline',()=>{
  const sb=parseStoryboard(base([title,end]));
  const cues=captionCues(sb,compileStoryboard(sb));
  expect(cues).toEqual([{startSeconds:0,endSeconds:3,text:'Meet the new range'},{startSeconds:3,endSeconds:5.6,text:'Book today'}]);
  expect(toSrt(cues)).toBe('1\n00:00:00,000 --> 00:00:03,000\nMeet the new range\n\n2\n00:00:03,000 --> 00:00:05,600\nBook today\n');
  expect(toVtt(cues).startsWith('WEBVTT\n\n00:00:00.000 --> 00:00:03.000\nMeet the new range\n')).toBe(true);
  expect(toSrt([{startSeconds:0,endSeconds:1,text:'a --> b'}])).not.toContain('a --> b');
 });
 it('burns captions into the page as escaped, bidi-safe overlays',()=>{
  const sb=parseStoryboard(base([{...title,caption:'<b>bold</b> claim'},end]));
  const page=buildMotionPage(sb,compileStoryboard(sb),'SQUARE',{},{proof:false});
  expect(page).toContain('class="cap"');
  expect(page).toContain('&lt;b&gt;bold&lt;/b&gt; claim');
  expect(page).toContain('unicode-bidi:plaintext');
  expect(page).toContain('window.__fit');
 });
});

describe('Close-out Z1 localized versions',()=>{
 const ar={s1:{fields:{title:'مرحبا بالعالم'},caption:'تعرّف على المجموعة'},s9:{fields:{cta:'احجز عرضًا اليوم'},caption:'احجز اليوم'}};
 it('replaces only text, keeps timing and references, and needs every text translated',()=>{
  const sb=parseStoryboard(base([title,end],{translations:{'ar-EG':ar}}));
  const l=localize(sb,'ar-EG');
  expect(l.locale).toBe('ar-EG');
  expect(l.shots[0]).toMatchObject({fields:{title:'مرحبا بالعالم'},caption:'تعرّف على المجموعة',seconds:3});
  expect(l.translations).toBeUndefined();
  expect(missingTranslations(sb,'ar-EG')).toEqual([]);
  const c=compileStoryboard(sb);
  expect(c.ok).toBe(true);expect(c.locales).toEqual(['en','ar-EG']);
  expect(c.text).toContain('احجز اليوم');
  const partial=parseStoryboard(base([title,end],{translations:{'fr-FR':{s1:{fields:{title:'Bonjour le monde'}}}}}));
  expect(compileStoryboard(partial).issues.find(i=>i.code==='MISSING_TRANSLATION')?.detail).toContain('s1.caption');
 });
 it('refuses translations of unknown shots, non-text fields, the main language or too many languages',()=>{
  expect(()=>parseStoryboard(base([title,end],{translations:{'ar-EG':{nope:{caption:'xx'}}}}))).toThrow('unknown shot nope');
  const hero={id:'h',template:'PRODUCT_HERO',seconds:3,fields:{image:'rev-abc',headline:'Meet it'}};
  expect(()=>parseStoryboard(base([hero,end],{translations:{'ar-EG':{h:{fields:{image:'rev-xyz'}}}}}))).toThrow('only text and list');
  expect(()=>parseStoryboard(base([title,end],{translations:{en:{}}}))).toThrow('other than the main one');
  const many=Object.fromEntries(['ar','fr','de','es','it','pt','nl'].map(l=>[l,{}]));
  expect(()=>parseStoryboard(base([title,end],{translations:many}))).toThrow('at most 6');
 });
 it('applies the reading-time rule to each language',()=>{
  const long={s1:{fields:{title:'Bonjour'},caption:'Un deux trois quatre cinq six sept huit neuf dix onze douze'},s9:{fields:{cta:'Réservez'},caption:'Réservez'}};
  const c=compileStoryboard(parseStoryboard(base([title,end],{translations:{fr:long}})));
  expect(c.issues.some(i=>i.code==='READING_TIME'&&i.detail.startsWith('fr: '))).toBe(true);
 });
 it.skipIf(!hasChromium)('fails QA before encoding when text does not fit the frame',async()=>{
  const lines=Array.from({length:4},(_,i)=>'Extraordinarily long kinetic line no. '+(i+1));
  const sb=parseStoryboard(base([{id:'k',template:'KINETIC_TYPE',seconds:12,fields:{lines}},end]));
  const c=compileStoryboard(sb);
  await expect(renderMotion(sb,c,'SQUARE',{},{proof:true})).rejects.toThrow('Text does not fit');
 },120_000);
 it.skipIf(!hasChromium)('renders the Arabic version right-to-left with captions and passes QA',async()=>{
  const sb=localize(parseStoryboard(base([title,end],{translations:{'ar-EG':ar}})),'ar-EG');
  const out=await renderMotion(sb,compileStoryboard(sb),'SQUARE',{},{proof:true});
  expect(out.qa.passed).toBe(true);
  expect(out.qa.checks.map(c=>c.id)).toContain('TEXT_FIT');
 },120_000);
});

describe('Close-out Z1 mixed Arabic/Latin collateral (E41)',()=>{
 it('groups a line into directional runs: Latin keeps inner spaces, Arabic words stay separate, boundary spaces stand alone',()=>{
  const runs=bidiRuns('خصم 25% على Cardio-X 10 mg للبالغين.');
  expect(runs.map(r=>[r.arabic,r.parts.map(p=>p.text).join('|')])).toEqual([
   [true,'خصم'],[false,' '],[false,'25%'],[false,' '],[true,'على'],[false,' '],[false,'Cardio-X| |10| |mg'],[false,' '],[true,'للبالغين'],[false,'.']]);
  expect(bidiRuns('Hello world').map(r=>r.parts.length)).toEqual([3]);
  expect(bidiRuns('حتى نهاية العام').map(r=>r.parts.map(p=>p.space))).toEqual([[false,true,false,true,false]]);
 });
 it('keeps Latin product names, numbers and Arabic words intact through PDF export',async()=>{
  const doc={title:'Mixed',format:'A4',locale:'ar-EG',content:{headline:'خصم 25% على Cardio-X حتى 2026',body:'جرعة واحدة يوميًا من Cardio-X 10 mg للبالغين.',
   bullets:['بداية سريعة','مرة واحدة يوميًا'],footer:'للمهنيين الصحيين فقط.',references:['Product label, 2026']}};
  const pdf=await renderCollateralPdf(doc as never,{proof:false});
  const text=(await extractDocumentText(pdf,'application/pdf')).text;
  for(const piece of ['Cardio-X','2026','10 mg','Product label, 2026'])expect(text).toContain(piece);
  // Close-out round 2 (E41): under the full bidi algorithm, digits after Arabic letters are Arabic numbers, so in an
  // Arabic line the percent sign is drawn to the left of 25 (Arabic convention), as conforming renderers do.
  expect(text).toMatch(/%\s?25/);
  expect(/[؀-ۿ]{3,}/.test(text)).toBe(true);
 });
});

describe('Close-out Z1 editable template image slots (WF82)',()=>{
 const spec={format:'PORTRAIT',title:'Spring launch',body:'A short line of copy.',accent:'#3cc8b4'};
 it('keeps existing digests when no image is used and pins an image by id and digest when it is',()=>{
  const plain=renderOfflineLayeredSpec(spec);
  expect(plain.svg).not.toContain('medsol-dam:');
  const withImage=renderOfflineLayeredSpec({...spec,image:{revisionId:'rev-123',digest:'sha256:'+'a'.repeat(64)}});
  expect(withImage.sourceDigest).not.toBe(plain.sourceDigest);
  expect(layeredImageRefs(withImage.svg)).toEqual(['rev-123']);
  expect(()=>renderOfflineLayeredSpec({...spec,image:{revisionId:'rev-123',digest:'md5:x'}})).toThrow('sha256');
  expect(()=>renderOfflineLayeredSpec({...spec,image:{revisionId:'rev-123',digest:'sha256:'+'a'.repeat(64),url:'https://x'}})).toThrow('exact revision id');
 });
 it('qualifies an image slot, requires a current image on reuse and rasterises with verified bytes only',async()=>{
  const slots=[{layer:'headline',type:'TEXT',maxLength:30},{layer:'image',type:'IMAGE',maxLength:160}];
  expect(slotDefinitions(slots).map(s=>s.type)).toEqual(['TEXT','IMAGE']);
  expect(()=>slotDefinitions([{layer:'image',type:'TEXT',maxLength:160}])).toThrow('Slot type must match');
  expect(templateFit(spec,slots,['PORTRAIT'],['en-EG']).fixtureRenderPassed).toBe(true);
  const values={headline:'New season',image:'rev-img-1'};
  expect(()=>populateTemplate(spec,slots,['PORTRAIT'],['en-EG'],{format:'PORTRAIT',locale:'en-EG',values},{})).toThrow('current approved image');
  const sharp=(await import('sharp')).default;
  const png=await sharp({create:{width:400,height:300,channels:3,background:'#1d6fa5'}}).png().toBuffer();
  const design=populateTemplate(spec,slots,['PORTRAIT'],['en-EG'],{format:'PORTRAIT',locale:'en-EG',values},{'rev-img-1':sha(png)});
  expect(design.spec.image).toEqual({revisionId:'rev-img-1',digest:sha(png)});
  expect(()=>resolveLayeredImages(design.svg,{'rev-img-1':Buffer.from('tampered')})).toThrow('changed after');
  await expect(rasterizeSvg(design.svg)).rejects.toThrow('Unresolved external reference');
  const raster=await rasterizeSvg(resolveLayeredImages(design.svg,{'rev-img-1':png}));
  const meta=await sharp(raster).metadata();
  expect([meta.format,meta.width,meta.height]).toEqual(['png',1080,1350]);
 });
});
