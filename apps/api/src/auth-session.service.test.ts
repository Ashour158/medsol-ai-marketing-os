import { describe, expect, it, vi } from 'vitest';
import { AuthSessionService,revokeUserSessionsInTransaction,sessionSignInEvidence } from './auth-session.service.js';
import {stepUpSignInTime,assertRecentSignIn} from './c1-access-guards.js';

const fixture = () => {
  const db: any = { settingsDocument:{findUnique:vi.fn().mockResolvedValue(null)}, user:{findFirst:vi.fn().mockResolvedValue({id:'user'})}, authSession: { create: vi.fn().mockResolvedValue({}), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },$queryRaw:vi.fn().mockResolvedValue([]) };
  db.$transaction=vi.fn(async (cb:any)=>cb(db));
  return { db, service: new AuthSessionService(db) };
};
describe('authoritative revocable session', () => {
  it('rejects expired and excessively long sessions', async () => {
    const { service } = fixture();
    await expect(service.register('tenant', 'user', Date.now() - 1000)).rejects.toThrow('Invalid session expiry');
    await expect(service.register('tenant', 'user', Date.now() + 7200000)).rejects.toThrow('Invalid session expiry');
  });
  it('creates a tenant-owned session with bounded expiry', async () => {
    const { db, service } = fixture();
    const expiry = Date.now() + 600000;
    const session = await service.register('tenant', 'user', expiry);
    expect(session.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(db.authSession.create).toHaveBeenCalledWith({ data: { id: session.sessionId, organizationId: 'tenant', userId: 'user', expiresAt: new Date(expiry), signInAt: null } });
  });
  it('refuses a session without multi-factor sign-in when the company requires it', async () => {
    const { db, service } = fixture();
    db.settingsDocument.findUnique.mockResolvedValue({values:{'security.requireMfa':true}});
    await expect(service.register('tenant','user',Date.now()+600000)).rejects.toThrow('multi-factor');
    await expect(service.register('tenant','user',Date.now()+600000,false)).rejects.toThrow('multi-factor');
    await expect(service.register('tenant','user',Date.now()+600000,true)).resolves.toMatchObject({sessionId:expect.any(String)});
  });
  it('revokes only the caller-owned session', async () => {
    const { db, service } = fixture();
    await expect(service.revoke('tenant', 'user', 'session')).resolves.toEqual({ revoked: true });
    expect(db.authSession.updateMany).toHaveBeenCalledWith({ where: { id: 'session', organizationId: 'tenant', userId: 'user', revokedAt: null }, data: { revokedAt: expect.any(Date) } });
    db.authSession.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.revoke('tenant', 'user', 'foreign')).rejects.toThrow('Session not active');
  });
  it('refuses a new session from a token issued at or before "sign out everywhere"', async () => {
    const { db, service } = fixture();
    const revokedAt=new Date('2026-12-06T10:00:00Z');
    db.user.findFirst.mockResolvedValue({id:'user',sessionsRevokedAt:revokedAt});
    const exp=Date.now()+600000;
    await expect(service.register('tenant','user',exp,true,{issuedAt:new Date(revokedAt.getTime()-60_000)})).rejects.toThrow('signed out everywhere');
    await expect(service.register('tenant','user',exp,true,{issuedAt:new Date(revokedAt.getTime()+60_000),authTime:new Date(revokedAt.getTime()-1000)})).rejects.toThrow('signed out everywhere');
    await expect(service.register('tenant','user',exp,true,{})).rejects.toThrow('signed out everywhere');
    await expect(service.register('tenant','user',exp,true,{authTime:new Date(revokedAt.getTime()+1000)})).resolves.toMatchObject({sessionId:expect.any(String)});
  });
  it('sign out everywhere records the watermark with the revocation', async () => {
    const { db } = fixture();db.user.updateMany=vi.fn().mockResolvedValue({count:1});
    await revokeUserSessionsInTransaction(db,'tenant',['user']);
    expect(db.user.updateMany).not.toHaveBeenCalled();
    await revokeUserSessionsInTransaction(db,'tenant',['user'],{signOutEverywhere:true});
    expect(db.user.updateMany).toHaveBeenCalledWith({where:{organizationId:'tenant',id:{in:['user']}},data:{sessionsRevokedAt:expect.any(Date)}});
  });
  it('records sign-in evidence only from auth_time or a token minted at registration', () => {
    const now=Date.parse('2026-12-06T12:00:00Z');
    expect(sessionSignInEvidence({authTime:new Date(now-3600_000),issuedAt:new Date(now)},now)).toEqual(new Date(now-3600_000));
    expect(sessionSignInEvidence({issuedAt:new Date(now-60_000)},now)).toEqual(new Date(now-60_000));
    expect(sessionSignInEvidence({issuedAt:new Date(now-30*60_000)},now)).toBeNull();
    expect(sessionSignInEvidence({},now)).toBeNull();
  });
  it('step-up: no auth_time + fresh session from a fresh login passes; refreshed iat with old auth_time is blocked', () => {
    const now=new Date('2026-12-06T12:00:00Z'),ago=(m:number)=>new Date(now.getTime()-m*60_000);
    // no auth_time, fresh session whose registration token was minted by that login
    expect(()=>assertRecentSignIn(stepUpSignInTime({},{createdAt:ago(5),signInAt:ago(5)}),30,now)).not.toThrow();
    // no auth_time and no recorded sign-in evidence (e.g. session opened with an older token)
    expect(()=>stepUpSignInTime({},{createdAt:ago(1),signInAt:null})).toThrow(/Re-authentication required/);
    // token re-minted (iat fresh) but the person last signed in 3 hours ago: auth_time decides
    expect(()=>assertRecentSignIn(stepUpSignInTime({authTime:ago(180)},{createdAt:ago(1),signInAt:ago(1)}),30,now)).toThrow(/Re-authentication required/);
    // a fresh auth_time cannot make an old session fresh
    expect(()=>assertRecentSignIn(stepUpSignInTime({authTime:ago(1)},{createdAt:ago(90),signInAt:ago(90)}),30,now)).toThrow(/Re-authentication required/);
  });
});

import {freshSignInFromClaims} from './oidc-identity.js';
describe('freshSignInFromClaims',()=>{
 const now=Date.parse('2026-12-15T12:00:00Z');
 it('accepts a recent iat and prefers auth_time',()=>{
  expect(freshSignInFromClaims({iat:now/1000-60},now)?.getTime()).toBe(now-60_000);
  expect(freshSignInFromClaims({auth_time:now/1000-30,iat:now/1000-200},now)?.getTime()).toBe(now-30_000);
 });
 it('accepts the five-minute back-dating Entra puts on iat, but not much older',()=>{
  expect(freshSignInFromClaims({iat:now/1000-300},now)?.getTime()).toBe(now-300_000);
  expect(freshSignInFromClaims({iat:now/1000-330},now)?.getTime()).toBe(now-330_000);
  expect(freshSignInFromClaims({iat:now/1000-660},now)).toBeUndefined();
 });
 it('rejects old, future or missing times',()=>{
  expect(freshSignInFromClaims({iat:now/1000-3600},now)).toBeUndefined();
  expect(freshSignInFromClaims({iat:now/1000+3600},now)).toBeUndefined();
  expect(freshSignInFromClaims({},now)).toBeUndefined();
  expect(freshSignInFromClaims({iat:'x'},now)).toBeUndefined();
 });
});
