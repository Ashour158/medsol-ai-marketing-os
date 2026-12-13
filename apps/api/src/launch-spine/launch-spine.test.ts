import {describe,expect,it} from 'vitest';
import {loopState} from './launch-spine.js';
import {permissionForMarketingRoute} from '../marketing-permissions.js';

/** A stored campaign row, as the projection receives it. */
const row = (status: string, approval: {
  id: string; decision: string; rationale: string|null; decidedAt: Date|null; scopeExpiresAt: Date|null;
} | null = null) => ({id: 'cmp-1', code: 'PILOT-1', name: 'Referral push', status, approval});

const NOW = new Date('2026-12-13T00:00:00.000Z');

describe('the loop state names the stage a campaign is in and what happens next', () => {
  it('maps every status the campaign model has onto a stage and a next action', () => {
    // The full CampaignStatus set. A status added to the model without a stage here would silently become
    // "unknown", so this list is the reader for the mapping above it.
    const statuses = ['IDEA','ASSESSMENT','PROPOSED','APPROVAL_PENDING','APPROVED','PLANNING','IN_PRODUCTION',
      'REVIEW','READY','LIVE','OPTIMIZING','COMPLETED','ANALYZED','LEARNED','ARCHIVED'];
    for (const status of statuses) {
      const state = loopState(row(status), NOW);
      expect(state.stage, status).not.toBe('unknown');
      expect(state.degraded, status).toBeNull();
      expect(state.nextAction, status).not.toBeNull();
      expect(state.nextAction?.text.length, status).toBeGreaterThan(10);
    }
  });

  it('reads a fresh idea as the brief stage, in the campaigns tab', () => {
    const state = loopState(row('IDEA'), NOW);
    expect(state.stage).toBe('brief');
    expect(state.nextAction?.tab).toBe('campaigns');
    expect(state.statusLabel).toBe('Idea');
  });

  it('labels a status the way the workspace does', () => {
    expect(loopState(row('IN_PRODUCTION'), NOW).statusLabel).toBe('In production');
  });
});

describe('a campaign the reviewer sent back is reported as returned, not as healthy', () => {
  it('flags a rejection while the campaign is back in production', () => {
    const state = loopState(row('IN_PRODUCTION', {
      id: 'apr-1', decision: 'REJECTED', rationale: 'The turnaround claim is unsupported.',
      decidedAt: NOW, scopeExpiresAt: null,
    }), NOW);
    expect(state.returnedForChanges).toBe(true);
    expect(state.approval).toEqual({id: 'apr-1', decision: 'REJECTED'});
    expect(state.degraded).toBeNull();
  });

  it('flags a rejection while the campaign is in review again', () => {
    expect(loopState(row('REVIEW', {
      id: 'apr-1', decision: 'REJECTED', rationale: 'Rewrite and resubmit.', decidedAt: NOW, scopeExpiresAt: null,
    }), NOW).returnedForChanges).toBe(true);
  });

  it('does not call an approved campaign returned', () => {
    expect(loopState(row('IN_PRODUCTION', {
      id: 'apr-2', decision: 'APPROVED', rationale: null, decidedAt: NOW, scopeExpiresAt: null,
    }), NOW).returnedForChanges).toBe(false);
  });

  it('does not call a campaign returned when no approval exists at all', () => {
    const state = loopState(row('IN_PRODUCTION'), NOW);
    expect(state.returnedForChanges).toBe(false);
    expect(state.approval).toBeNull();
  });
});

describe('an approval that has stopped moving is reported as stuck', () => {
  it('flags a pending approval whose validity window has passed', () => {
    const state = loopState(row('REVIEW', {
      id: 'apr-3', decision: 'PENDING', rationale: null, decidedAt: null,
      scopeExpiresAt: new Date('2026-12-12T00:00:00.000Z'),
    }), NOW);
    expect(state.stuck).toBe(true);
  });

  it('does not flag a pending approval that is still inside its window', () => {
    const state = loopState(row('REVIEW', {
      id: 'apr-4', decision: 'PENDING', rationale: null, decidedAt: null,
      scopeExpiresAt: new Date('2026-12-20T00:00:00.000Z'),
    }), NOW);
    expect(state.stuck).toBe(false);
  });

  it('does not flag a pending approval that never carried a window', () => {
    const state = loopState(row('REVIEW', {
      id: 'apr-5', decision: 'PENDING', rationale: null, decidedAt: null, scopeExpiresAt: null,
    }), NOW);
    expect(state.stuck).toBe(false);
  });
});

describe('a status the loop cannot describe is reported as degraded, never as healthy', () => {
  it('reports an unknown status instead of guessing a stage', () => {
    const state = loopState(row('SOMETHING_NEW'), NOW);
    expect(state.stage).toBe('unknown');
    expect(state.nextAction).toBeNull();
    expect(state.degraded).toContain('SOMETHING_NEW');
  });
});

describe('the route this read serves carries a permission', () => {
  it('maps the loop hand-off read onto a portfolio read', () => {
    expect(permissionForMarketingRoute('GET','/marketing/launch-spine/cmp-1/next')).toBe('READ_PORTFOLIO');
  });

  it('maps the loop hand-off move onto the campaign manage permission', () => {
    expect(permissionForMarketingRoute('POST','/marketing/launch-spine/cmp-1/advance')).toBe('MANAGE_CAMPAIGN');
  });
});
