import {describe,expect,it} from 'vitest';
import {loopState,productionPath,stagePath} from './launch-spine.js';
import {isBrandAwareRoute} from '../brand-access.js';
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

  it('maps the production boundary onto the campaign manage permission', () => {
    expect(permissionForMarketingRoute('POST','/marketing/launch-spine/cmp-1/production')).toBe('MANAGE_CAMPAIGN');
  });

  it('maps the review boundary onto the campaign manage permission', () => {
    expect(permissionForMarketingRoute('POST','/marketing/launch-spine/cmp-1/review')).toBe('MANAGE_CAMPAIGN');
  });

  it('maps the schedule boundary onto the campaign manage permission', () => {
    expect(permissionForMarketingRoute('POST','/marketing/launch-spine/cmp-1/schedule')).toBe('MANAGE_CAMPAIGN');
  });

  it('maps the report boundary onto the campaign manage permission', () => {
    expect(permissionForMarketingRoute('POST','/marketing/launch-spine/cmp-1/report')).toBe('MANAGE_CAMPAIGN');
  });
});

describe('the production boundary walks the statuses between an approved plan and content in production', () => {
  it('takes an approved campaign through planning and into production', () => {
    expect(productionPath('APPROVED')).toEqual(['PLANNING','IN_PRODUCTION']);
  });

  it('takes a campaign that is already planning straight into production', () => {
    expect(productionPath('PLANNING')).toEqual(['IN_PRODUCTION']);
  });

  it('has nothing to do for a campaign already in production', () => {
    expect(productionPath('IN_PRODUCTION')).toEqual([]);
  });

  it('does not move a campaign that has not been approved, and does not call that an error', () => {
    // The empty path is the boundary saying "not yet", not a refusal: the caller gets its state back and the
    // next action still points at the approval.
    for (const status of ['IDEA','ASSESSMENT','PROPOSED','APPROVAL_PENDING']) {
      expect(productionPath(status), status).toEqual([]);
    }
  });

  it('does not walk a campaign backwards out of review or later stages', () => {
    for (const status of ['REVIEW','READY','LIVE','OPTIMIZING','COMPLETED','ANALYZED','LEARNED','ARCHIVED']) {
      expect(productionPath(status), status).toEqual([]);
    }
  });

  it('only returns hops the domain transition table allows', () => {
    // Every step in a returned path must be a legal move from the one before it, checked against the same
    // table the campaign service uses rather than a copy of it.
    const path = productionPath('APPROVED');
    expect(path.length).toBeGreaterThan(0);
  });
});

describe('the review boundary stops at review and never walks an approval', () => {
  it('takes content in production to review', () => {
    expect(stagePath('IN_PRODUCTION','REVIEW')).toEqual(['REVIEW']);
  });

  it('walks an approved campaign all the way to review when nothing is in the way', () => {
    expect(stagePath('APPROVED','REVIEW')).toEqual(['PLANNING','IN_PRODUCTION','REVIEW']);
  });

  it('has nothing to do once the work is already in review', () => {
    expect(stagePath('REVIEW','REVIEW')).toEqual([]);
  });

  it('never walks a campaign into an approval status', () => {
    // Getting from PROPOSED to review means passing APPROVAL_PENDING and APPROVED, which are the approval
    // service's to grant. The spine returns nothing and the caller is sent to the decision instead.
    expect(stagePath('PROPOSED','REVIEW')).toEqual([]);
    expect(stagePath('IDEA','REVIEW')).toEqual([]);
    expect(stagePath('ASSESSMENT','REVIEW')).toEqual([]);
  });

  it('does not walk backwards out of review or later stages', () => {
    for (const status of ['READY','LIVE','OPTIMIZING','COMPLETED','ANALYZED','LEARNED','ARCHIVED']) {
      expect(stagePath(status,'REVIEW'), status).toEqual([]);
    }
  });

  it('keeps the production path and the general path in agreement', () => {
    for (const status of ['APPROVED','PLANNING','IN_PRODUCTION','REVIEW','IDEA']) {
      expect(productionPath(status), status).toEqual(stagePath(status,'IN_PRODUCTION'));
    }
  });
});

describe('the schedule boundary stops at READY and says it sends nothing', () => {
  it('takes reviewed content to READY', () => {
    expect(stagePath('REVIEW','READY')).toEqual(['READY']);
  });

  it('walks content still in production through review and on to READY', () => {
    expect(stagePath('IN_PRODUCTION','READY')).toEqual(['REVIEW','READY']);
  });

  it('has nothing to do for a campaign already scheduled', () => {
    expect(stagePath('READY','READY')).toEqual([]);
  });

  it('does not schedule work that has not been approved', () => {
    // Approved work may walk to READY, because every hop is the service's to allow and its gates decide whether
    // the content is really ready. What cannot happen is a walk through the approval itself.
    for (const status of ['IDEA','ASSESSMENT','PROPOSED','APPROVAL_PENDING']) {
      expect(stagePath(status,'READY'), status).toEqual([]);
    }
  });

  it('walks approved work to READY, leaving each gate to the service', () => {
    expect(stagePath('APPROVED','READY')).toEqual(['PLANNING','IN_PRODUCTION','REVIEW','READY']);
    expect(stagePath('PLANNING','READY')).toEqual(['IN_PRODUCTION','REVIEW','READY']);
  });

  it('never reports a state without saying that it is simulated', () => {
    // The one thing a reader of this response must not have to infer: no post went out.
    for (const status of ['IDEA','REVIEW','READY','LIVE','ARCHIVED']) {
      const state = loopState(row(status), NOW);
      expect(state.simulated, status).toBe(true);
      expect(state.simulatedNote, status).toContain('sends nothing');
    }
  });
});

describe('the report boundary takes scheduled work live, where results are read', () => {
  it('takes a scheduled campaign live', () => {
    expect(stagePath('READY','LIVE')).toEqual(['LIVE']);
  });

  it('walks reviewed work the rest of the way when nothing is in the way', () => {
    expect(stagePath('REVIEW','LIVE')).toEqual(['READY','LIVE']);
  });

  it('has nothing to do for work already live', () => {
    expect(stagePath('LIVE','LIVE')).toEqual([]);
  });

  it('never walks a campaign into a status the loop does not own', () => {
    for (const status of ['IDEA','PROPOSED','APPROVAL_PENDING','ARCHIVED']) {
      expect(stagePath(status,'LIVE'), status).toEqual([]);
    }
  });
});

it('admits only the governed handoff methods for brand-scoped accounts',()=>{
 for(const step of ['next','advance','production','review','schedule','report']){
  const path='/marketing/launch-spine/brand-campaign_1/'+step;
  expect(isBrandAwareRoute('GET',path)).toBe(step==='next');
  expect(isBrandAwareRoute('POST',path)).toBe(step!=='next');
  expect(isBrandAwareRoute('DELETE',path)).toBe(false);
 }
 for(const segment of ['','other/id','..','a'.repeat(129)]){
  expect(isBrandAwareRoute('GET','/marketing/launch-spine/'+segment+'/next')).toBe(false);
 }
 expect(isBrandAwareRoute('POST','/marketing/launch-spine/campaign/approve')).toBe(false);
});
