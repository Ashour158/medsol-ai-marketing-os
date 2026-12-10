import {afterEach,describe,expect,it,vi} from 'vitest';
import {jwtVerify} from 'jose';
import {verifyTenantProvisioner} from './oidc-identity.js';

vi.mock('jose',()=>({createRemoteJWKSet:vi.fn(),jwtVerify:vi.fn()}));
const tenant='11111111-1111-1111-1111-111111111111';
const issuer='https://login.microsoftonline.com/'+tenant+'/v2.0';
const config={issuer,audience:'offline-test-audience',jwksUrl:issuer+'/jwks'};

describe('R3f onboarding authorization',()=>{
 afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
 it('requires a verified issuer claim and verified email before granting a prospective tenant identity',async()=>{
  vi.stubEnv('MARKETING_IDENTITY_PROVIDER',undefined);
  vi.stubEnv('MARKETING_ENTRA_TENANT_ID',tenant);
  vi.stubEnv('MARKETING_ENTRA_API_SCOPE','api://offline-fixture/marketing');
  vi.stubEnv('MARKETING_OIDC_ISSUER',issuer);
  vi.stubEnv('MARKETING_OIDC_JWKS_URL',config.jwksUrl);
  vi.stubEnv('MARKETING_TENANT_RESOLUTION_MODE','SIGNED_OIDC_CLAIM');
  const claims={sub:'test-person',tid:tenant,oid:'22222222-2222-2222-2222-222222222222',marketing_org_id:'first-test-tenant',scp:'marketing',email:'owner@example.invalid',email_verified:true};
  const response=(payload:Record<string,unknown>)=>({
   payload,protectedHeader:{alg:'RS256'},
  });
  vi.mocked(jwtVerify).mockResolvedValueOnce(response(claims)).mockResolvedValueOnce(response({
   ...claims,marketing_org_owner:true,email_verified:false,
  })).mockResolvedValueOnce(response({...claims,marketing_org_owner:true}));
  await expect(verifyTenantProvisioner('Bearer fixture',config)).rejects.toThrow('provisioning authority');
  await expect(verifyTenantProvisioner('Bearer fixture',config)).rejects.toThrow('provisioning authority');
  await expect(verifyTenantProvisioner('Bearer fixture',config)).resolves.toMatchObject({
   organizationId:'first-test-tenant',email:'owner@example.invalid',
  });
 });
 it('accepts the Microsoft Entra verified-domain claim (xms_edov) in place of email_verified, and nothing weaker',async()=>{
  vi.stubEnv('MARKETING_IDENTITY_PROVIDER',undefined);
  vi.stubEnv('MARKETING_ENTRA_TENANT_ID',tenant);
  vi.stubEnv('MARKETING_ENTRA_API_SCOPE','api://offline-fixture/marketing');
  vi.stubEnv('MARKETING_TENANT_RESOLUTION_MODE','SIGNED_OIDC_CLAIM');
  const base={sub:'test-person',tid:tenant,oid:'22222222-2222-2222-2222-222222222222',marketing_org_id:'first-test-tenant',scp:'marketing',email:'Owner@Example.invalid',marketing_org_owner:true};
  const response=(payload:Record<string,unknown>)=>({payload,protectedHeader:{alg:'RS256'}});
  vi.mocked(jwtVerify).mockResolvedValueOnce(response({...base,xms_edov:true}))
   .mockResolvedValueOnce(response({...base,xms_edov:false}))
   .mockResolvedValueOnce(response(base));
  await expect(verifyTenantProvisioner('Bearer fixture',config)).resolves.toMatchObject({email:'owner@example.invalid'});
  await expect(verifyTenantProvisioner('Bearer fixture',config)).rejects.toThrow('provisioning authority');
  await expect(verifyTenantProvisioner('Bearer fixture',config)).rejects.toThrow('provisioning authority');
 });
});
