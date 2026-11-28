import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { BootstrapAuthGuard } from './bootstrap-auth.guard.js';
import { verifyOidcIdentity } from './oidc-identity.js';

vi.mock('./oidc-identity.js', () => ({ verifyOidcIdentity: vi.fn() }));
const original = { ...process.env };
function context(req: any): any { return { switchToHttp: () => ({ getRequest: () => req }) }; }
function request(url: string, body: any = { organizationId: 'org-1' }) {
  return { url, method: 'POST', headers: { authorization: 'Bearer pilot-token', 'x-organization-id': 'org-1', 'x-marketing-session-id': '11111111-1111-4111-8111-111111111111' } as Record<string, unknown>, body };
}
describe('authentication and approval authority', () => {
  beforeEach(() => { process.env.MARKETING_BOOTSTRAP_ORGANIZATION_ID = 'org-1'; process.env.MARKETING_BOOTSTRAP_TOKEN = 'pilot-token'; process.env.MARKETING_AUTH_MODE = 'bootstrap'; vi.clearAllMocks(); });
  afterEach(() => { process.env = { ...original }; });
  const db: any = { user: { findFirst: vi.fn().mockImplementation(async({where}:any)=>({id:where.id,organizationId:where.organizationId,role:where.id==='u'?'USER':'CMO',oidcSubject:where.oidcSubject,brandIds:null,templateKey:null,tenantRoleDefinitionId:null,tenantRole:null})) }, authSession: { findFirst: vi.fn().mockResolvedValue({ id: 'session' }) },$queryRaw:vi.fn().mockResolvedValue([]) };
  db.$transaction=vi.fn(async (cb:any)=>cb(db));
  it('rejects human approval with a shared bootstrap credential', async () => {
    const guard = new BootstrapAuthGuard(db,{assertActorPermission:vi.fn().mockResolvedValue(undefined)} as any);
    await expect(guard.canActivate(context(request('/marketing/approvals/decide')))).rejects.toThrow('Human approval requires OIDC');
  });
  it('prevents cross-tenant bootstrap requests', async () => {
    const guard = new BootstrapAuthGuard(db,{assertActorPermission:vi.fn().mockResolvedValue(undefined)} as any);
    await expect(guard.canActivate(context(request('/marketing/agents', { organizationId: 'other-org' })))).rejects.toThrow('Cross-tenant');
  });
  it('binds a verified OIDC identity to the request and tenant', async () => {
    process.env.MARKETING_AUTH_MODE = 'oidc';
    vi.mocked(verifyOidcIdentity).mockResolvedValue({ userId: 'u-1', organizationId: 'org-1', email: 'reviewer@example.com', role: 'CMO', subject: 'oidc-sub' });
    const req = request('/marketing/approvals/decide');
    const guard = new BootstrapAuthGuard(db,{assertActorPermission:vi.fn().mockResolvedValue(undefined)} as any);
    await expect(guard.canActivate(context(req))).resolves.toBe(true);
    expect((req as any).identity.userId).toBe('u-1');
  });
  it('requires signed tenant identity and rejects forged header or body before session access',async()=>{
    process.env.MARKETING_AUTH_MODE='oidc';
    process.env.MARKETING_TENANT_RESOLUTION_MODE='SIGNED_OIDC_CLAIM';
    delete process.env.MARKETING_BOOTSTRAP_ORGANIZATION_ID;
    vi.mocked(verifyOidcIdentity).mockResolvedValue({userId:'u-1',organizationId:'org-2',
      email:'reviewer@example.com',role:'CMO',subject:'oidc-sub'});
    const guard=new BootstrapAuthGuard(db,{assertActorPermission:vi.fn().mockResolvedValue(undefined)} as any);
    const wrong=request('/marketing/approvals/decide');
    await expect(guard.canActivate(context(wrong))).rejects.toThrow('Cross-tenant');
    const valid=request('/marketing/approvals/decide',{organizationId:'org-2'});
    valid.headers['x-organization-id']='org-2';
    await expect(guard.canActivate(context(valid))).resolves.toBe(true);
    expect(valid.headers['x-organization-id']).toBe('org-2');
    expect(vi.mocked(verifyOidcIdentity).mock.calls.at(-1)?.[1]).toBe('');
  });
  it('disallows bootstrap credentials in signed-tenant mode',async()=>{
    process.env.MARKETING_TENANT_RESOLUTION_MODE='SIGNED_OIDC_CLAIM';
    delete process.env.MARKETING_BOOTSTRAP_ORGANIZATION_ID;
    await expect(new BootstrapAuthGuard(db,{assertActorPermission:vi.fn()} as any)
      .canActivate(context(request('/marketing/agents')))).rejects.toThrow('requires verified OIDC');
  });
  it('rejects unsupported auth modes', async () => {
    process.env.MARKETING_AUTH_MODE = 'unsafe';
    await expect(new BootstrapAuthGuard(db,{assertActorPermission:vi.fn().mockResolvedValue(undefined)} as any).canActivate(context(request('/marketing/agents')))).rejects.toThrow('Unsupported authentication mode');
  });
});
