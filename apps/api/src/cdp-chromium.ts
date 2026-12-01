import {ConflictException} from '@nestjs/common';
import {spawn,type ChildProcess} from 'node:child_process';
import {existsSync,readdirSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';

/**
 * Close-out M1: a minimal, in-house Chrome DevTools Protocol client (no third-party driver).
 * It launches the server's headless Chromium offline (every network request is failed except
 * data: URLs), loads one page and captures frames. Used only by the motion renderer.
 */
export function chromiumPath():string{
 const env=process.env.MARKETING_CHROMIUM_PATH;
 if(env){if(!existsSync(env))throw new ConflictException('MARKETING_CHROMIUM_PATH does not exist');return env;}
 const candidates:string[]=[];
 // Playwright-managed browsers (preinstalled sandbox location and the per-user cache CI installs into) before system Chrome.
 const roots=['/opt/pw-browsers',process.env.PLAYWRIGHT_BROWSERS_PATH,join(homedir(),'.cache','ms-playwright')].filter((r):r is string=>!!r&&r!=='0');
 for(const root of roots)try{for(const d of readdirSync(root))if(/^chromium-\d+$/.test(d))candidates.push(join(root,d,'chrome-linux64','chrome'),join(root,d,'chrome-linux','chrome'))}catch{/* absent */}
 candidates.push('/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome');
 const found=candidates.find(p=>existsSync(p));
 if(!found)throw new ConflictException('No Chromium found on the server; set MARKETING_CHROMIUM_PATH');
 return found;
}

type Pending={resolve:(v:any)=>void;reject:(e:Error)=>void};
export class CdpPage{
 private next=1;private pending=new Map<number,Pending>();private listeners=new Map<string,((p:any)=>void)[]>();
 private constructor(private readonly ws:WebSocket,private readonly proc:ChildProcess,private readonly dir:string,private sessionId=''){}

 static async launch(opts:{width:number;height:number;timeoutMs?:number}):Promise<CdpPage>{
  const dir=await mkdtemp(join(tmpdir(),'medsol-cdp-'));
  const binary=chromiumPath();
  const proc=spawn(binary,['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run',
   '--no-default-browser-check','--mute-audio','--hide-scrollbars','--disable-extensions','--disable-background-networking','--disable-sync',
   '--disable-component-update','--disable-default-apps','--force-color-profile=srgb','--font-render-hinting=none',
   '--host-resolver-rules=MAP * ~NOTFOUND','about:blank'],{stdio:['ignore','ignore','pipe']});
  const url=await new Promise<string>((resolve,reject)=>{
   // On failure, name the binary and the tail of its stderr so a broken browser install is diagnosable.
   let buf='';const why=()=>' ('+binary+'): '+buf.trim().split('\n').slice(-3).join(' | ').slice(0,400);
   const t=setTimeout(()=>{proc.kill('SIGKILL');reject(new ConflictException('Chromium did not start'+why()));},opts.timeoutMs??20000);
   proc.stderr!.on('data',(d:Buffer)=>{buf+=d.toString();const m=/DevTools listening on (ws:\/\/\S+)/.exec(buf);if(m){clearTimeout(t);resolve(m[1]!);}});
   proc.on('exit',code=>{clearTimeout(t);reject(new ConflictException('Chromium exited early ('+code+')'+why()));});
  });
  const ws=new WebSocket(url);
  await new Promise<void>((res,rej)=>{ws.onopen=()=>res();ws.onerror=()=>rej(new ConflictException('Could not connect to Chromium'));});
  const page=new CdpPage(ws,proc,dir);
  ws.onmessage=ev=>page.onMessage(String(ev.data));
  const {targetId}=await page.send('Target.createTarget',{url:'about:blank'},true);
  const {sessionId}=await page.send('Target.attachToTarget',{targetId,flatten:true},true);
  page.sessionId=sessionId;
  await page.send('Page.enable');await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride',{width:opts.width,height:opts.height,deviceScaleFactor:1,mobile:false});
  // Offline: every request except inline data: URLs is failed.
  page.on('Fetch.requestPaused',(p:{requestId:string;request:{url:string}})=>{
   const cmd=p.request.url.startsWith('data:')?page.send('Fetch.continueRequest',{requestId:p.requestId}):page.send('Fetch.failRequest',{requestId:p.requestId,errorReason:'BlockedByClient'});
   cmd.catch(()=>undefined);
  });
  await page.send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
  return page;
 }
 private onMessage(raw:string){
  const m=JSON.parse(raw) as {id?:number;result?:unknown;error?:{message:string};method?:string;params?:unknown;sessionId?:string};
  if(m.id!==undefined){const p=this.pending.get(m.id);if(!p)return;this.pending.delete(m.id);m.error?p.reject(new ConflictException('Chromium: '+m.error.message)):p.resolve(m.result);return;}
  if(m.method)for(const fn of this.listeners.get(m.method)??[])fn(m.params);
 }
 on(method:string,fn:(p:any)=>void){this.listeners.set(method,[...(this.listeners.get(method)??[]),fn]);}
 send(method:string,params:Record<string,unknown>={},browser=false):Promise<any>{
  const id=this.next++;
  return new Promise((resolve,reject)=>{
   this.pending.set(id,{resolve,reject});
   this.ws.send(JSON.stringify({id,method,params,...(browser?{}:{sessionId:this.sessionId})}));
  });
 }
 /** Loads a self-contained HTML document and waits for its fonts. */
 async load(html:string){
  // Large pages (inline fonts and images) are set directly; data: URL navigation stalls past a few MB.
  const {frameTree}=await this.send('Page.getFrameTree');
  await this.send('Page.setDocumentContent',{frameId:frameTree.frame.id,html});
  await this.eval('new Promise(r=>document.readyState==="complete"?r(true):addEventListener("load",()=>r(true)))');
  await this.eval('document.fonts.ready.then(()=>true)');
  if(await this.eval('typeof window.__seek')!=='function')throw new ConflictException('Render page did not initialise');
 }
 async eval<T=unknown>(expression:string):Promise<T>{
  const r=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(r.exceptionDetails)throw new ConflictException('Render script error: '+(r.exceptionDetails.exception?.description??r.exceptionDetails.text).slice(0,300));
  return r.result.value as T;
 }
 async screenshot(format:'jpeg'|'png'='jpeg',quality=92):Promise<Buffer>{
  const r=await this.send('Page.captureScreenshot',{format,...(format==='jpeg'?{quality}:{}),captureBeyondViewport:false});
  return Buffer.from(r.data,'base64');
 }
 async close(){
  try{this.ws.close();}catch{/* closed */}
  this.proc.kill('SIGKILL');
  await rm(this.dir,{recursive:true,force:true}).catch(()=>undefined);
 }
}
