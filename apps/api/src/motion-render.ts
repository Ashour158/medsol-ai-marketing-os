import {ConflictException} from '@nestjs/common';
import {execFile,spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {CdpPage} from './cdp-chromium.js';
import {buildMotionPage} from './motion-page.js';
import {FORMATS,type CompiledStoryboard,type FormatId,type Storyboard} from './motion-storyboard.js';
import {sha256} from './media-render.js';

const run=promisify(execFile);
const AUDIO_EXT:Record<string,string>={'audio/mpeg':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/mp4':'m4a','audio/aac':'aac'};

export type MotionAudio={bytes:Buffer;mime:string;offsetSeconds:number};
export type MotionQa={passed:boolean;width:number;height:number;durationSeconds:number;expectedSeconds:number;frames:number;
 blackSeconds:number;loudnessLufs:number|null;digest:string;checks:{id:string;passed:boolean;detail:string}[]};

/**
 * Close-out M1: renders one format of a compiled storyboard to MP4 — frames from the in-house
 * page via the in-house CDP client, encoded by system ffmpeg; music (if any) is trimmed, faded
 * and loudness-normalised to -14 LUFS. Post-render QA checks size, duration, black frames and
 * loudness. Bounded by frame count and time; runs offline.
 */
export async function renderMotion(sb:Storyboard,compiled:CompiledStoryboard,format:FormatId,images:Record<string,string>,
 opts:{proof:boolean;audio?:MotionAudio|null;timeoutMs?:number}):Promise<{mp4:Buffer;qa:MotionQa}>{
 if(!compiled.ok)throw new ConflictException('The storyboard has errors; fix them before rendering');
 if(compiled.totalFrames>90*compiled.fps)throw new ConflictException('Video exceeds 90 seconds');
 const {width,height}=FORMATS[format];
 const dir=await mkdtemp(join(tmpdir(),'medsol-motion-'));
 const deadline=Date.now()+(opts.timeoutMs??15*60_000);
 const page=await CdpPage.launch({width,height});
 try{
  await page.load(buildMotionPage(sb,compiled,format,images,{proof:opts.proof}));
  // Close-out Z1: text that does not fit (long translations, long words in vertical) fails before any frame is encoded.
  const overflow=await page.eval<{shot:string;text:string}[]>('__fit()');
  if(overflow.length)throw new ConflictException('Text does not fit in '+FORMATS[format].label+': '+overflow.slice(0,4).map(o=>o.shot+' “'+o.text+'”').join('; '));
  const silent=join(dir,'picture.mp4');
  const enc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-f','image2pipe','-framerate',String(compiled.fps),'-c:v','mjpeg','-i','-',
   '-c:v','libx264','-preset',opts.proof?'veryfast':'medium','-crf',opts.proof?'26':'19','-pix_fmt','yuv420p','-movflags','+faststart',silent],{stdio:['pipe','ignore','pipe']});
  let encErr='';enc.stderr.on('data',(d:Buffer)=>{encErr+=d.toString();});
  const encoded=new Promise<void>((res,rej)=>enc.on('close',code=>code===0?res():rej(new ConflictException('Encoding failed: '+encErr.slice(0,300)))));
  for(let f=0;f<compiled.totalFrames;f++){
   if(Date.now()>deadline){enc.kill('SIGKILL');throw new ConflictException('Render timed out');}
   await page.eval('__seek('+f+')');
   const jpg=await page.screenshot('jpeg',opts.proof?82:94);
   if(!enc.stdin.write(jpg))await new Promise(r=>enc.stdin.once('drain',r));
  }
  enc.stdin.end();
  await encoded;
  let finalPath=silent;
  const seconds=compiled.totalFrames/compiled.fps;
  if(opts.audio){
   const ext=AUDIO_EXT[opts.audio.mime];
   if(!ext)throw new ConflictException('Unsupported audio type '+opts.audio.mime);
   const track=join(dir,'music.'+ext);await writeFile(track,opts.audio.bytes);
   finalPath=join(dir,'final.mp4');
   const fadeAt=Math.max(0,seconds-1.5).toFixed(3);
   await run('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-i',silent,'-ss',opts.audio.offsetSeconds.toFixed(3),'-t',seconds.toFixed(3),'-i',track,
    '-map','0:v:0','-map','1:a:0','-c:v','copy','-af','afade=t=in:st=0:d=0.3,afade=t=out:st='+fadeAt+':d=1.5,loudnorm=I=-14:TP=-1.5:LRA=11',
    '-c:a','aac','-b:a','192k','-ar','48000','-shortest','-movflags','+faststart',finalPath],{timeout:300_000,maxBuffer:4_000_000});
  }
  const mp4=await readFile(finalPath);
  const qa=await motionQa(finalPath,mp4,{width,height,seconds,frames:compiled.totalFrames,hasAudio:!!opts.audio});
  if(!qa.passed)throw new ConflictException('Post-render QA failed: '+qa.checks.filter(c=>!c.passed).map(c=>c.detail).join('; '));
  return{mp4,qa};
 }finally{
  await page.close();
  await rm(dir,{recursive:true,force:true});
 }
}

async function motionQa(path:string,mp4:Buffer,e:{width:number;height:number;seconds:number;frames:number;hasAudio:boolean}):Promise<MotionQa>{
 const probe=JSON.parse((await run('ffprobe',['-v','error','-show_entries','stream=codec_type,width,height:format=duration','-of','json',path],{timeout:60_000})).stdout) as
  {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
 const v=probe.streams.find(s=>s.codec_type==='video');
 const duration=Number(probe.format.duration);
 const black=(await run('ffmpeg',['-hide_banner','-nostdin','-i',path,'-vf','blackdetect=d=0.4:pix_th=0.08','-an','-f','null','-'],{timeout:300_000,maxBuffer:8_000_000})).stderr;
 const blackSeconds=[...black.matchAll(/black_duration:([0-9.]+)/g)].reduce((t,m)=>t+Number(m[1]),0);
 let loudness:number|null=null;
 if(e.hasAudio){
  const lufs=(await run('ffmpeg',['-hide_banner','-nostdin','-i',path,'-map','0:a:0','-af','ebur128','-f','null','-'],{timeout:300_000,maxBuffer:16_000_000})).stderr;
  const m=[...lufs.matchAll(/I:\s+(-?[0-9.]+) LUFS/g)].pop();
  loudness=m?Number(m[1]):null;
 }
 const checks=[
  {id:'SIZE',passed:v?.width===e.width&&v?.height===e.height,detail:'Frame size '+v?.width+'x'+v?.height+' (expected '+e.width+'x'+e.height+')'},
  {id:'DURATION',passed:Math.abs(duration-e.seconds)<=0.25,detail:'Duration '+duration.toFixed(2)+'s (expected '+e.seconds.toFixed(2)+'s)'},
  {id:'BLACK_FRAMES',passed:blackSeconds<0.5,detail:'Black screen for '+blackSeconds.toFixed(2)+'s (at most 0.5s)'},
  {id:'AUDIO',passed:e.hasAudio?probe.streams.some(s=>s.codec_type==='audio'):true,detail:e.hasAudio?'Music track present':'Silent video'},
  {id:'TEXT_FIT',passed:true,detail:'All text fits inside the frame'},
  {id:'LOUDNESS',passed:!e.hasAudio||(loudness!==null&&loudness>=-16&&loudness<=-12),detail:e.hasAudio?'Integrated loudness '+loudness+' LUFS (target -14)':'No audio'},
 ];
 return{passed:checks.every(c=>c.passed),width:v?.width??0,height:v?.height??0,durationSeconds:duration,expectedSeconds:e.seconds,frames:e.frames,blackSeconds,
  loudnessLufs:loudness,digest:sha256(mp4),checks};
}
