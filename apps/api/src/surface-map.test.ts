import {describe,expect,it} from 'vitest';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {ROUTE_SURFACE_OVERRIDES,surfaceForRoute,type RouteSurface} from './surface-map.js';

// The same extraction apps/api/src/r3u-route-authorization-matrix.test.ts uses: main.ts plus the tranche controllers.
// There is deliberately no second route list to drift from it.
const controllerDir=resolve(process.cwd(),'src/controllers');
const trancheControllers=existsSync(controllerDir)?readdirSync(controllerDir).filter(f=>f.endsWith('.controller.ts')).sort():[];
const source=[readFileSync(resolve(process.cwd(),'src/main.ts'),'utf8'),...trancheControllers.map(f=>readFileSync(resolve(controllerDir,f),'utf8'))].join('\n');
const endpoints=[...source.matchAll(/@(Get|Post)\('([^']+)'\)/g)].map(m=>({method:(m[1]==='Get'?'GET':'POST') as 'GET'|'POST',pattern:'/'+m[2]!}));
const SURFACES:readonly RouteSurface[]=['PLAN','PRODUCE','APPROVE','SHIP','PROVE','CORE_ADMIN'];

describe('Part XVII XVII.1 route to surface map',()=>{
 it('maps every route pattern to exactly one surface',()=>{
  // The count is not pinned: a later tranche that adds routes must not have to edit this test. What is pinned is that
  // the extraction found the real inventory and that nothing in it is unmapped.
  expect(endpoints.length).toBeGreaterThan(600);
  const unmapped=endpoints.filter(e=>surfaceForRoute(e.method,e.pattern)===null).map(e=>e.method+' '+e.pattern);
  expect(unmapped).toEqual([]);
  for(const e of endpoints)expect(SURFACES).toContain(surfaceForRoute(e.method,e.pattern));
  const counts=Object.fromEntries(SURFACES.map(s=>[s,endpoints.filter(e=>surfaceForRoute(e.method,e.pattern)===s).length]));
  for(const s of SURFACES)expect(counts[s],s).toBeGreaterThan(0);
  expect(Object.values(counts).reduce((t,n)=>t+n,0)).toBe(endpoints.length);
 });

 it('fails on an unmapped route and names it',()=>{
  expect(surfaceForRoute('GET','/marketing/not-a-real-prefix')).toBeNull();
  expect(surfaceForRoute('POST','/nothing/here')).toBeNull();
  const unmapped=endpoints.filter(e=>surfaceForRoute(e.method,e.pattern)===null).map(e=>e.method+' '+e.pattern);
  expect(unmapped.join(', ')).toBe('');
 });

 it('never lets a route map to two surfaces',()=>{
  // The longest matching prefix decides, so the answer is one value per route; an override is a single value too.
  for(const e of endpoints){
   const surface=surfaceForRoute(e.method,e.pattern);
   expect(typeof surface).toBe('string');
   expect(SURFACES.filter(s=>s===surface)).toHaveLength(1);
  }
  // An override for a route that no longer exists would silently do nothing, so every override must be live.
  for(const key of Object.keys(ROUTE_SURFACE_OVERRIDES)){
   const [method,pattern]=key.split(' ') as ['GET'|'POST',string];
   expect(endpoints.some(e=>e.method===method&&e.pattern===pattern),key).toBe(true);
   expect(SURFACES).toContain(ROUTE_SURFACE_OVERRIDES[key]);
  }
 });

 it('keeps the four surfaces the product sells distinct from Core administration',()=>{
  expect(surfaceForRoute('GET','/marketing/plans/current')).toBe('PLAN');
  expect(surfaceForRoute('POST','/marketing/drafts')).toBe('PRODUCE');
  expect(surfaceForRoute('GET','/marketing/approvals')).toBe('APPROVE');
  expect(surfaceForRoute('GET','/marketing/publications')).toBe('SHIP');
  expect(surfaceForRoute('GET','/marketing/performance')).toBe('PROVE');
  expect(surfaceForRoute('GET','/marketing/admin/users')).toBe('CORE_ADMIN');
  expect(surfaceForRoute('GET','/health')).toBe('CORE_ADMIN');
 });
});
