import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
/** Guards the process entry point: an empty or unwired main.ts typechecks and passes every service test, but never starts the API. */
describe('API entry point',()=>{
 const src=readFileSync(new URL('./main.ts',import.meta.url),'utf8');
 it('boots the Nest application from AppModule and listens',()=>{
  expect(src).toMatch(/NestFactory\.create<NestExpressApplication>\(AppModule/);
  expect(src).toMatch(/app\.listen\(/);
  expect(src).toMatch(/\n\s*void bootstrap\(\);\s*$/);
 });
 it('keeps the startup safety checks, bounded body parser and request telemetry',()=>{
  for(const s of ['assertStartupAuthConfiguration(process.env)','requiredWorkers(process.env)','app.use(requestTelemetry())',"app.useBodyParser('json'"])expect(src).toContain(s);
 });
});
