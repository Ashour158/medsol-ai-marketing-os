import { describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { observanceSearchFromQuery, observanceIcsFromQuery, industryPackList } from './observance-calendar-api.js';
import { hasMarketingPermission, permissionForMarketingRoute } from './marketing-permissions.js';

const viewer = { role: 'VIEWER' } as any;

describe('marketing-moments calendar API', () => {
  it('maps every calendar route to read-only portfolio permission', () => {
    for (const path of ['/marketing/calendar/observances', '/marketing/calendar/observances/ics', '/marketing/calendar/industry-packs'])
      expect(permissionForMarketingRoute('GET', path)).toBe('READ_PORTFOLIO');
    expect(hasMarketingPermission(viewer, 'READ_PORTFOLIO')).toBe(true);
    expect(() => permissionForMarketingRoute('POST', '/marketing/calendar/observances')).toThrow('permission registry');
  });
  it('parses comma-separated filters and echoes the verified tenant', () => {
    const r = observanceSearchFromQuery('org-1', { from: '2026-10-01', to: '2026-10-31', countries: 'EG,SA', industries: 'HEALTHCARE', q: 'cancer' });
    expect(r.organizationId).toBe('org-1');
    expect(r.occurrences.map(o => o.observanceId)).toContain('breast-cancer-month');
    expect(r.schedulesCreated).toBe(false);
  });
  it('defaults to the next 90 days and rejects malformed filters as 400', () => {
    const r = observanceSearchFromQuery('org-1', {});
    expect(Date.parse(r.to) - Date.parse(r.from)).toBe(90 * 86400000);
    expect(() => observanceSearchFromQuery('org-1', { countries: ['EG'] as any })).toThrow(BadRequestException);
    expect(() => observanceSearchFromQuery('org-1', { industries: 'NOT_AN_INDUSTRY' })).toThrow(BadRequestException);
    expect(() => observanceSearchFromQuery('org-1', { from: '2026-01-01', to: '2028-01-01' })).toThrow(BadRequestException);
  });
  it('exports an iCalendar file payload without external effects', () => {
    const r = observanceIcsFromQuery('org-1', { from: '2026-12-01', to: '2026-12-31', countries: 'AE' });
    expect(r.contentType).toBe('text/calendar');
    expect(r.ics).toContain('SUMMARY:UAE National Day (Eid Al Etihad)');
    expect(r.externalEffectsAuthorized).toBe(false);
  });
  it('lists industry packs without granting permissions', () => {
    const r = industryPackList();
    expect(r.packs.length).toBe(22);
    expect(r.grantsPermissions).toBe(false);
  });
});
