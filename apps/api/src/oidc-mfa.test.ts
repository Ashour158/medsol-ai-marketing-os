import {afterEach,describe,expect,it,vi} from 'vitest';
import {jwtVerify} from 'jose';
import {verifyOidcIdentity} from './oidc-identity.js';

vi.mock('jose',()=>({createRemoteJWKSet:vi.fn(),jwtVerify:vi.fn()}));
const tenant='11111111-1111-1111-1111-111111111111';
const issuer='https://login.microsoftonline.com/'+tenant+'/v2.0';
const config={issuer,audience:'offline-test-audience',jwksUrl:issuer+'/jwks'};
describe('R5b multi-factor sign-in evidence (WF22)',()=>{
 afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
 it('marks the identity as multi-factor only when the provider asserts it in amr',async()=>{
  vi.stubEnv('MARKETING_IDENTITY_PROVIDER',undefined);
  vi.stubEnv('MARKETING_ENTRA_TENANT_ID',tenant);
  vi.stubEnv('MARKETING_ENTRA_API_SCOPE','api://offline-fixture/marketing');
  vi.stubEnv('MARKETING_TENANT_RESOLUTION_MODE','SIGNED_OIDC_CLAIM');
  const base={sub:'s',tid:tenant,oid:'22222222-2222-2222-2222-222222222222',marketing_org_id:'org-a',scp:'marketing'};
  const lookup=async()=>({id:'u',email:'u@example.invalid',role:'ADMIN',oidcSubject:'entra:'+tenant+':22222222-2222-2222-2222-222222222222',disabledAt:null});
  const run=async(amr:unknown)=>{vi.mocked(jwtVerify).mockResolvedValueOnce({payload:{...base,amr},protectedHeader:{alg:'RS256'}} as never);return (await verifyOidcIdentity('Bearer x','',config,lookup)).mfa;};
  expect(await run(['pwd','mfa'])).toBe(true);
  expect(await run(['fido'])).toBe(true);
  expect(await run(['pwd','otp'])).toBe(true);
  expect(await run(['pwd'])).toBe(false);
  expect(await run(undefined)).toBe(false);
  expect(await run('mfa')).toBe(false);
 });
});
