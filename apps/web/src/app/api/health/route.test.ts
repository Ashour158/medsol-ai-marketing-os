import {describe,expect,it,vi,afterEach} from 'vitest';
import {GET} from './route';

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe('web-to-API readiness endpoint',()=>{
 it('returns ready only after upstream returns success, without leaking data',async()=>{
  const fetcher=vi.fn().mockResolvedValue({ok:true,status:200});
  vi.stubGlobal('fetch',fetcher);
  const response=await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
   status:'ready',frontend:'reachable',api:'ready',
   independentAcceptanceVerified:false,productionCertified:false,commit:'unknown'
  });
  expect(fetcher).toHaveBeenCalledOnce();
  expect(String(fetcher.mock.calls[0]![0])).toContain('/readyz');
 });
 it('fails closed on a dead, slow or unavailable API',async()=>{
  for(const behavior of [Promise.reject(Error('offline')),Promise.resolve({ok:false,status:503})]){
   vi.stubGlobal('fetch',vi.fn().mockImplementation(()=>behavior));
   const response=await GET();
   expect(response.status).toBe(503);
   expect((await response.json()).productionCertified).toBe(false);
  }
 });
 it('reports the deployed commit when the build supplies one',async()=>{
  vi.stubEnv('MARKETING_BUILD_SHA','28400c3949142cd7c43ee092c6dc5883eb677d9a');
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,status:200}));
  const response=await GET();
  expect(response.status).toBe(200);
  expect((await response.json()).commit).toBe('28400c3949142cd7c43ee092c6dc5883eb677d9a');
 });
 it('never echoes a value that is not a commit SHA',async()=>{
  vi.stubEnv('MARKETING_BUILD_SHA','Bearer token-value');
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,status:200}));
  expect((await (await GET()).json()).commit).toBe('unknown');
 });
});
