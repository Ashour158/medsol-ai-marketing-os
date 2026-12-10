import {expect,it} from 'vitest';
import {vaultCanExtract,vaultIngestBody,vaultReviewLabel} from './knowledge-studio';

it('prepares scoped submissions for independent review with explicit expiry',()=>{
 const form=new FormData();
 expect(vaultIngestBody(1,form)).toEqual({expectedVersion:1});
 form.append('agent','MKT-ANA-001');
 form.append('expires','2025-06-30T12:00:00Z');
 expect(vaultIngestBody(2,form)).toEqual({expectedVersion:2,agentScope:['MKT-ANA-001'],expiresAt:'2025-06-30T12:00:00.000Z'});
 expect(vaultCanExtract('application/pdf')).toBe(true);
 expect(vaultCanExtract('image/png')).toBe(false);
 expect(vaultReviewLabel('REVOKED')).toBe('Withdrawn');
});
