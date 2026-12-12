import {describe,expect,it} from 'vitest';
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';
import {DEFERRED_RUNTIMES} from './deferred-runtimes.js';
/** Guards the process entry point: an empty or unwired main.ts typechecks and passes every service test, but never starts the API. */
describe('API entry point',()=>{
 const src=readFileSync(resolve(process.cwd(),'src/main.ts'),'utf8');
 it('boots the Nest application from AppModule and listens',()=>{
  expect(src).toMatch(/NestFactory\.create<NestExpressApplication>\(AppModule/);
  expect(src).toMatch(/app\.listen\(/);
  expect(src).toMatch(/\n\s*void bootstrap\(\)\.catch\(/);
  expect(src).toMatch(/process\.exit\(1\);\s*\}\);\s*$/);
 });
 it('keeps the startup safety checks, bounded body parser and request telemetry',()=>{
  for(const s of ['assertStartupAuthConfiguration(process.env)','requiredWorkers(process.env)','app.use(requestTelemetry())',"app.useBodyParser('json'"])expect(src).toContain(s);
 });
});
/** Guards the composition roots, which the entry-point check above cannot see: an exported build*Runtime
 * that nothing starts is a subsystem the product believes it has. A runtime passes when a launcher-shaped
 * file (one that reads process.argv or calls listen) names it, or when DEFERRED_RUNTIMES records why not.
 * Limit of the proof: it shows a launcher-shaped reader exists, not that the reader starts it at runtime. */
describe('API composition roots',()=>{
 const root=resolve(process.cwd(),'src');
 const walk=(dir:string):string[]=>readdirSync(dir).flatMap(name=>{
  const path=join(dir,name);
  if(statSync(path).isDirectory())return walk(path);
  return name.endsWith('.ts')&&!name.endsWith('.test.ts')?[path]:[];
 });
 // The registry is excluded so a row cannot count as a reader of the runtime it defers.
 const sources=walk(root).filter(path=>!path.endsWith('deferred-runtimes.ts'));
 const text=new Map(sources.map(path=>[path,readFileSync(path,'utf8')] as const));
 const runtimes=[...text].flatMap(([path,body])=>
  [...body.matchAll(/^export function (build[A-Za-z0-9_]*Runtime)\b/gm)].map(match=>({name:match[1]!,path})));
 const launchers=[...text].filter(([,body])=>/process\.argv|\.listen\(/.test(body)).map(([path])=>path);
 it('finds the composition roots it is meant to guard',()=>{
  expect(runtimes.length).toBeGreaterThan(0);
 });
 it('starts every composition root, or records why it is deferred',()=>{
  const unstarted=runtimes.filter(runtime=>{
   const started=launchers.some(path=>path!==runtime.path&&
    new RegExp('\\b'+runtime.name+'\\b').test(text.get(path)!));
   return !started&&!DEFERRED_RUNTIMES[runtime.name];
  }).map(runtime=>relative(root,runtime.path)+': '+runtime.name);
  expect(unstarted).toEqual([]);
 });
 it('keeps every deferral a reason and a future review date, not a flag',()=>{
  const today=new Date().toISOString().slice(0,10);
  for(const [name,row] of Object.entries(DEFERRED_RUNTIMES)){
   expect(row.reason.trim().length,name+' needs a reason').toBeGreaterThan(40);
   expect(/^\d{4}-\d{2}-\d{2}$/.test(row.reviewDate),name+' needs a review date').toBe(true);
   expect(row.reviewDate>today,name+' review date must be in the future').toBe(true);
  }
 });
});
