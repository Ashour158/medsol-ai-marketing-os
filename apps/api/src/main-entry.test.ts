import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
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
