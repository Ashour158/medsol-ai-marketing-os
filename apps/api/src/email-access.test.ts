import {afterEach,it,expect,vi} from 'vitest';
import {emailTenant,nonce,verify,sign,throttle,emailAction,deliver} from './email-access.js';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it('binds proof to its purpose and fails closed when disabled or outside a fixed tenant',()=>{
 vi.stubEnv('MARKETING_AUTH_MODE','oidc');
 vi.stubEnv('MARKETING_EMAIL_ACCESS','true');
 vi.stubEnv('MARKETING_EMAIL_DIRECTORY_KEY',nonce());
 vi.stubEnv('MARKETING_EMAIL_ACCESS_SECRET',nonce());
 vi.stubEnv('MARKETING_BOOTSTRAP_ORGANIZATION_ID','fixed');
 vi.stubEnv('MARKETING_EMAIL_TENANTS','fixed,other');
 const workspace=sign('workspace','other');
 expect(()=>emailTenant('a@example.org',workspace)).toThrow();
 expect(()=>verify('mail',workspace)).toThrow();
 expect(()=>verify('workspace',workspace+'x')).toThrow();
 expect(emailAction.safeParse({action:'request',email:'a@example.org',organizationId:'other'}).success).toBe(false);
 vi.stubEnv('MARKETING_EMAIL_ACCESS_SECRET','');
 expect(()=>emailTenant('a@example.org')).toThrow();
});
it('caps attempts before password hashing',()=>{
 const email=nonce()+'@example.org';
 for(let i=0;i<5;i++)throttle(email);
 expect(()=>throttle(email)).toThrow();
});
it('cannot send mail without dedicated configuration',async()=>{
 const send=vi.fn();vi.stubGlobal('fetch',send);
 vi.stubEnv('MARKETING_AUTH_SENDGRID_KEY','');
 await expect(deliver('a@example.org',nonce(),false,false)).rejects.toThrow();
 expect(send).not.toHaveBeenCalled();
});
