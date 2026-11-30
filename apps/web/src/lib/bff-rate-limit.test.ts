import {describe,expect,it} from 'vitest';
import {clientAddress,takeBffRate} from './bff-rate-limit';

describe('BFF rate buckets',()=>{
 it('trusts only the deployment-owned single-value address header',()=>{
  const headers=new Headers({'x-forwarded-for':'203.0.113.2','x-real-ip':'2001:DB8::1'});
  expect(clientAddress(headers,undefined)).toBe('unknown');
  expect(clientAddress(headers,'x-forwarded-for')).toBe('unknown');
  expect(clientAddress(headers,'x-real-ip')).toBe('2001:db8::1');
  expect(clientAddress(new Headers({'x-real-ip':'203.0.113.2, 203.0.113.3'}),'x-real-ip')).toBe('unknown');
 });
 it('does not pool every caller into one bucket when no trusted ingress header is configured',()=>{
  const env={MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE:'1'};
  const anyone=new Headers({'x-forwarded-for':'203.0.113.9'});
  expect([takeBffRate(anyone,env).allowed,takeBffRate(anyone,env).allowed,takeBffRate(new Headers(),env).allowed]).toEqual([true,true,true]);
 });
 it('keeps a bounded unknown bucket when the trusted header is configured but missing',()=>{
  const env={MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE:'1',MARKETING_TRUSTED_CLIENT_IP_HEADER:'x-real-ip'};
  expect([takeBffRate(new Headers(),env).allowed,takeBffRate(new Headers(),env).allowed]).toEqual([true,false]);
 });
 it('isolates addresses in a trusted proxy deployment',()=>{
  const env={MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE:'1',MARKETING_TRUSTED_CLIENT_IP_HEADER:'x-real-ip'};
  const one=new Headers({'x-real-ip':'192.0.2.4'}),two=new Headers({'x-real-ip':'192.0.2.5'});
  expect(takeBffRate(one,env).allowed).toBe(true);
  expect(takeBffRate(one,env).allowed).toBe(false);
  expect(takeBffRate(two,env).allowed).toBe(true);
 });
});
