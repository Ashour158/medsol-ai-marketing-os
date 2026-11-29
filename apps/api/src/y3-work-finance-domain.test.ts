import {describe,it,expect} from 'vitest';
import {occurrenceDates,reconcilePurchase,conversionTotal,rollup,readinessAge} from './y3-work-finance-domain.js';
import {Y3_AGENT_HOOKS} from './work-planning-agent-hooks.js';
import {validateAgentHooks,isPermissionId} from '@medsol/contracts';
describe('Y3 native planning',()=>{
 it('clamps monthly dates without drifting',()=>expect(occurrenceDates(new Date('2026-01-31'),new Date('2026-04-30'),'MONTHLY',new Date('2026-04-30')).map(x=>x.slice(0,10))).toEqual(['2026-01-31','2026-02-28','2026-03-31','2026-04-30']));
 it('reconciles credit and partial receipts',()=>expect(reconcilePurchase(100,[{kind:'DELIVERY',amountMinor:70},{kind:'INVOICE',amountMinor:65},{kind:'CREDIT',amountMinor:5}])).toMatchObject({deliveryVarianceMinor:30,invoiceVarianceMinor:10,matched:false}));
 it('rejects excess credits',()=>expect(()=>reconcilePurchase(100,[{kind:'CREDIT',amountMinor:1}])).toThrow());
 it('does not invent exchange rates',()=>expect(conversionTotal([{currency:'USD',minor:100}],'EGP')).toMatchObject({totalMinor:null,complete:false}));
 it('distinguishes missing from zero',()=>expect(rollup([0,null,10],'MEAN')).toEqual({value:5,known:2,missing:1,complete:false}));
 it('flags aging evidence',()=>expect(readinessAge(new Date('2026-01-01'),new Date('2026-02-01'),30)).toBe(true));
 it('registers valid advisory hooks',()=>expect(validateAgentHooks(Y3_AGENT_HOOKS,isPermissionId)).toHaveLength(5));
});
