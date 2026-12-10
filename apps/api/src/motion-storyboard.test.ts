import {describe,expect,it} from 'vitest';
import {execFileSync} from 'node:child_process';
import {FPS,compileStoryboard,contrast,parseStoryboard} from './motion-storyboard.js';
import {buildMotionPage} from './motion-page.js';
import {chromiumPath} from './cdp-chromium.js';
import {renderMotion} from './motion-render.js';

const style={background:'#0b1530',surface:'#14224a',text:'#ffffff',accent:'#3cc8b4'};
const base=(shots:unknown[],extra:Record<string,unknown>={})=>({version:1,title:'Launch film',locale:'en',formats:['SQUARE'],style,music:null,shots,...extra});
const title={id:'s1',template:'TITLE',seconds:2.5,fields:{title:'Hello world'}};
const end={id:'s9',template:'END_CARD',seconds:2.5,transition:'FADE',fields:{cta:'Book a demo today'}};
const hasChromium=(()=>{try{chromiumPath();execFileSync('ffmpeg',['-version']);return true;}catch{return false;}})();

describe('Close-out M1 storyboard rules',()=>{
 it('parses strictly and rejects unknown templates, fields and formats',()=>{
  expect(parseStoryboard(base([title,end])).shots).toHaveLength(2);
  expect(()=>parseStoryboard(base([{...title,template:'MAGIC'}]))).toThrow('template must be one of');
  expect(()=>parseStoryboard(base([{...title,fields:{title:'Hi there',script:'<x>'}}]))).toThrow('unknown field(s) script');
  expect(()=>parseStoryboard(base([title],{formats:['CINEMA']}))).toThrow('storyboard.formats');
  expect(()=>parseStoryboard(base([title],{style:{...style,text:'white'}}))).toThrow('#rrggbb');
  expect(()=>parseStoryboard(base([{...title,seconds:undefined,beats:4}]))).toThrow('beats needs music with a bpm');
  expect(()=>parseStoryboard(base([title,{...end,id:'s1'}]))).toThrow('unique');
 });
 it('builds a frame timeline with transition overlap',()=>{
  const c=compileStoryboard(parseStoryboard(base([title,end])));
  expect(c.ok).toBe(true);
  expect(c.timeline).toEqual([{id:'s1',template:'TITLE',start:0,end:75,transitionIn:'CUT'},{id:'s9',template:'END_CARD',start:63,end:138,transitionIn:'FADE'}]);
  expect(c.totalFrames).toBe(138);expect(c.fps).toBe(FPS);
 });
 it('enforces reading time, minimum length, contrast, 90s cap and music length',()=>{
  const busy={...title,seconds:2,fields:{title:'One two three four five six seven eight nine ten'}};
  expect(compileStoryboard(parseStoryboard(base([busy,end]))).issues.map(i=>i.code)).toContain('READING_TIME');
  expect(compileStoryboard(parseStoryboard(base([{...title,seconds:1},end]))).issues.map(i=>i.code)).toContain('SHOT_TOO_SHORT');
  const grey=compileStoryboard(parseStoryboard(base([title,end],{style:{...style,text:'#2a3550'}})));
  expect(grey.ok).toBe(false);expect(grey.issues[0]?.code).toBe('LOW_CONTRAST');
  const long=Array.from({length:6},(_,i)=>({...title,id:'t'+i,seconds:16}));
  expect(compileStoryboard(parseStoryboard(base(long))).issues.map(i=>i.code)).toEqual(expect.arrayContaining(['TOO_LONG','NO_END_CARD']));
  const withMusic=parseStoryboard(base([title,end],{music:{trackId:'track-123',bpm:120,offsetSeconds:2}}));
  expect(compileStoryboard(withMusic,5).issues.map(i=>i.code)).toContain('MUSIC_TOO_SHORT');
  expect(compileStoryboard(withMusic,30).ok).toBe(true);
  expect(contrast('#ffffff','#000000')).toBe(21);
 });
 it('collects image and consent references and all on-screen text',()=>{
  const sb=parseStoryboard(base([{id:'p',template:'PRODUCT_HERO',seconds:3,fields:{image:'rev-abc',headline:'Meet it'}},
   {id:'q',template:'QUOTE',seconds:4,fields:{quote:'It changed my day',attribution:'A customer',rights:'right-xyz'}},end]));
  const c=compileStoryboard(sb);
  expect(c.refs).toEqual({images:['rev-abc'],rights:['right-xyz']});
  expect(c.text).toEqual(expect.arrayContaining(['Meet it','It changed my day','Book a demo today']));
 });
});

describe('Close-out M1 render page',()=>{
 it('is self-contained, escaped, deterministic and marks proofs',()=>{
  const sb=parseStoryboard(base([{...title,fields:{title:'<script>alert(1)</script> now'}},end]));
  const c=compileStoryboard(sb);
  const page=buildMotionPage(sb,c,'SQUARE',{},{proof:true});
  expect(page).toBe(buildMotionPage(sb,c,'SQUARE',{},{proof:true}));
  expect(page).not.toContain('<script>alert');
  expect(page).toContain('PROOF – NOT APPROVED');
  expect(page).not.toMatch(/(src|href)="https?:/);
  expect(page).not.toMatch(/Math\.random|Date\.now|setTimeout|requestAnimationFrame/);
  expect(buildMotionPage(sb,c,'SQUARE',{},{proof:false})).not.toContain('PROOF');
  const ar=parseStoryboard(base([title,end],{locale:'ar-EG'}));
  expect(buildMotionPage(ar,compileStoryboard(ar),'SQUARE',{},{proof:false})).toContain('dir="rtl"');
 });
 it.skipIf(!hasChromium)('renders a short square video offline with the in-house Chromium client and passes QA',async()=>{
  const sb=parseStoryboard(base([title,end]));
  const out=await renderMotion(sb,compileStoryboard(sb),'SQUARE',{},{proof:true});
  expect(out.qa).toMatchObject({passed:true,width:1080,height:1080,frames:138});
  expect(out.mp4.subarray(4,8).toString('latin1')).toBe('ftyp');
 },120_000);
});
