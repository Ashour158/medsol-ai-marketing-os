/**
 * Pilot demo tenant seed (Lane C / C1).
 *
 * Purpose: one disposable tenant that can walk the whole launch loop in the browser
 * (brief -> plan -> draft -> review/approval -> schedule (simulated) -> report) with a
 * campaign sitting in every stage, including one returned for changes and one stuck.
 *
 * Idempotent: every write is keyed on a fixed id or a natural key, so re-running
 * converges instead of duplicating. Nothing here is deleted.
 *
 * Refuses to run against a database that is not clearly disposable, using the same
 * shape of guard as apps/api/e2e/fixtures/r3y-seed.mjs. There is no override flag on
 * purpose: a demo tenant in a real database is a data incident, not a config choice.
 *
 * Writes no audit rows: this is fixture provisioning, not a product mutation. Every
 * product mutation that reads these rows still has to write its own audit row in its
 * own transaction (that is C2's job, not this script's).
 */
// Default import + destructure: the generated client is CommonJS, so a named ESM import
// fails when this script is run with plain `node` (it only works under a transpiler).
import prismaPkg from '@prisma/client';
const {PrismaClient} = prismaPkg;
import {createHash, randomUUID} from 'node:crypto';

// Same canonical form as apps/api/src/source-authority.ts, so the stored digest is the
// digest the service recomputes when it reads the record back.
const canon = (v) => v === null || typeof v !== 'object'
  ? (JSON.stringify(v) ?? 'null')
  : Array.isArray(v)
    ? '[' + v.map(canon).join(',') + ']'
    : '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
const digest = (scope) => 'sha256:' + createHash('sha256').update(canon(scope)).digest('hex');

const raw = process.env.DATABASE_URL;
if (!raw) throw new Error('pilot-tenant seed needs DATABASE_URL');
let url;
try { url = new URL(raw); } catch { throw new Error('pilot-tenant seed cannot parse DATABASE_URL'); }
const disposableHost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
const disposableDb = /(test|pilot|sandbox|scratch|seed)/i.test(url.pathname);
if (!disposableHost || !disposableDb || process.env.NODE_ENV === 'production') {
  throw new Error(
    'pilot-tenant seed refuses a non-disposable database: host=' + url.hostname +
    ' database=' + url.pathname.replace(/^\//, '') +
    ' (needs a loopback host and a name containing test, pilot, sandbox, scratch or seed)');
}

const ORG = 'pilot-tenant-nile-delta';
const BRAND = 'pilot-brand-nile-delta';
const PROVISIONED_AT = '2026-12-13';

const people = [
  {id: 'pilot-admin', role: 'ADMIN', name: 'Mariam Fouad', persona: 'admin'},
  {id: 'pilot-manager', role: 'MARKETING_MANAGER', name: 'Hala Nabil', persona: 'manager'},
  {id: 'pilot-creator', role: 'MARKETING_SPECIALIST', name: 'Youssef Amin', persona: 'creator'},
  {id: 'pilot-reviewer', role: 'MARKETING_DIRECTOR', name: 'Karim El-Sayed', persona: 'reviewer'},
];

const objectives = [
  {id: 'pilot-obj-awareness', name: 'Referral awareness in Cairo and Giza', description: 'Grow branded search and referral requests for the diagnostics network.'},
  {id: 'pilot-obj-leads', name: 'Corporate screening leads', description: 'Fill the corporate screening pipeline for the next quarter.'},
  {id: 'pilot-obj-retention', name: 'Repeat screening reminders', description: 'Bring existing patients back for their next scheduled panel.'},
];

// One campaign per loop stage, plus the two states the loop has to survive.
// `loopStage` is the demo's own vocabulary; `status` is the real CampaignStatus.
const campaigns = [
  {code: 'PILOT-BRIEF', name: 'Annual screening brief (today)', status: 'IDEA', objective: 'pilot-obj-awareness', stage: 'brief'},
  {code: 'PILOT-PLAN', name: 'Referral plan for Q1', status: 'PROPOSED', objective: 'pilot-obj-awareness', stage: 'plan', approval: 'PENDING'},
  {code: 'PILOT-DRAFT', name: 'Corporate screening content draft', status: 'IN_PRODUCTION', objective: 'pilot-obj-leads', stage: 'draft'},
  {code: 'PILOT-REVIEW', name: 'Ramadan panel campaign in review', status: 'REVIEW', objective: 'pilot-obj-leads', stage: 'review', approval: 'PENDING_FRESH'},
  {code: 'PILOT-APPROVED', name: 'Diabetes awareness approved, awaiting schedule', status: 'APPROVED', objective: 'pilot-obj-awareness', stage: 'approved', approval: 'APPROVED'},
  {code: 'PILOT-SCHEDULED', name: 'Repeat screening reminder, scheduled (simulated)', status: 'READY', objective: 'pilot-obj-retention', stage: 'schedule'},
  {code: 'PILOT-LIVE', name: 'Referral push, live and reporting', status: 'LIVE', objective: 'pilot-obj-awareness', stage: 'report'},
  {code: 'PILOT-RETURNED', name: 'Wellness package campaign, returned for changes', status: 'IN_PRODUCTION', objective: 'pilot-obj-leads', stage: 'returned', approval: 'REJECTED'},
  {code: 'PILOT-STUCK', name: 'Loyalty panel campaign, stuck in approval', status: 'REVIEW', objective: 'pilot-obj-retention', stage: 'stuck', approval: 'PENDING_STALE'},
];

const DAY = 86_400_000;
const now = Date.now();

const db = new PrismaClient();
try {
  await db.$connect();

  await db.organization.upsert({
    where: {id: ORG},
    update: {},
    create: {id: ORG, name: 'Nile Delta Diagnostics (Pilot Demo)'},
  });

  for (const p of people) {
    await db.user.upsert({
      where: {id: p.id},
      update: {},
      create: {
        id: p.id,
        organizationId: ORG,
        role: p.role,
        name: p.name,
        email: p.id + '@example.invalid',
        oidcSubject: 'pilot:' + ORG + ':' + p.persona,
      },
    });
  }

  await db.brand.upsert({
    where: {id: BRAND},
    update: {},
    create: {
      id: BRAND,
      organizationId: ORG,
      slug: 'nile-delta-diagnostics',
      name: 'Nile Delta Diagnostics',
      createdBy: 'pilot-manager',
    },
  });

  // Approved brand rules: proposed by the manager, approved by the reviewer. Two
  // different people, because a self-approved rule set is not an approved rule set.
  const policy = await db.brandMasterRevision.findFirst({where: {organizationId: ORG, version: 1}});
  if (!policy) {
    await db.brandMasterRevision.create({
      data: {
        id: randomUUID(),
        organizationId: ORG,
        version: 1,
        status: 'APPROVED',
        sourceReference: 'internal:pilot-approved-brand-guidelines',
        rules: {
          voice: 'Plain, calm, clinically precise. No urgency language.',
          primaryColor: '#0f5c6b',
          prohibitedClaims: ['guaranteed cure', 'guaranteed diagnosis', 'no false positives'],
          requiredDisclaimers: ['Screening results must be confirmed by a licensed physician.'],
        },
        proposedBy: 'pilot-manager',
        approvedBy: 'pilot-reviewer',
        approvedAt: new Date(now - 30 * DAY),
      },
    });
  }

  for (const o of objectives) {
    await db.marketingObjective.upsert({
      where: {organizationId_id: {organizationId: ORG, id: o.id}},
      update: {},
      create: {
        id: o.id,
        organizationId: ORG,
        name: o.name,
        description: o.description,
        ownerUserId: 'pilot-manager',
        status: 'ACTIVE',
        createdBy: 'pilot-manager',
      },
    });
  }

  // Sources that metric ingest will name. Each is an independently decided authority
  // record: requested by the manager, decided by the reviewer, digest over the scope.
  const sources = [
    {
      sourceId: 'provider:pilot-ads-console',
      family: 'PROVIDER',
      label: 'Pilot ads console export',
      statement: 'Simulated ad console figures for the pilot demo tenant; not a live ad account',
      evidence: [{type: 'PROVIDER_DOCUMENTATION', reference: 'internal:pilot-ads-console-export', digest: 'sha256:' + 'c'.repeat(64)}],
      covers: ['impressions', 'clicks', 'leads', 'spend'],
    },
    {
      sourceId: 'finance:pilot-ledger',
      family: 'FINANCE',
      label: 'Pilot finance ledger export',
      statement: 'Simulated ledger figures for the pilot demo tenant; not a real ledger',
      evidence: [{type: 'PROVIDER_DOCUMENTATION', reference: 'internal:pilot-ledger-export', digest: 'sha256:' + 'd'.repeat(64)}],
      covers: ['spend', 'qualified_leads'],
    },
  ];
  for (const s of sources) {
    const existing = await db.approval.findFirst({
      where: {organizationId: ORG, objectType: 'SourceAuthority', objectId: s.sourceId},
    });
    if (existing) continue;
    const scope = {
      policy: 'SOURCE_AUTHORITY_V1',
      sourceId: s.sourceId,
      family: s.family,
      label: s.label,
      statement: s.statement,
      evidence: s.evidence,
      covers: s.covers,
      validUntil: new Date(now + 180 * DAY).toISOString(),
      revoked: false,
      requestedBy: 'pilot-manager',
    };
    await db.approval.create({
      data: {
        id: randomUUID(),
        organizationId: ORG,
        objectType: 'SourceAuthority',
        objectId: s.sourceId,
        requestedBy: 'pilot-manager',
        requiredAuthority: 'HUMAN_MARKETING_AUTHORITY',
        riskLevel: 'R3',
        decision: 'APPROVED',
        decidedBy: 'pilot-reviewer',
        decidedAt: new Date(now - 20 * DAY),
        scope,
        scopeDigest: digest(scope),
      },
    });
  }

  const seeded = [];
  for (const c of campaigns) {
    const metadata = {loopStage: c.stage, simulated: true, seededBy: 'scripts/seed/pilot-tenant.mjs', provisionedAt: PROVISIONED_AT};
    const row = await db.campaign.upsert({
      where: {organizationId_code: {organizationId: ORG, code: c.code}},
      update: {},
      create: {
        organizationId: ORG,
        code: c.code,
        name: c.name,
        brandId: BRAND,
        objectiveId: c.objective,
        status: c.status,
        riskLevel: 'R2',
        metadata,
      },
    });
    seeded.push({code: c.code, status: row.status});

    if (!c.approval) continue;
    const already = await db.approval.findFirst({
      where: {organizationId: ORG, objectType: 'Campaign', objectId: row.id},
    });
    if (already) continue;
    const base = {
      id: randomUUID(),
      organizationId: ORG,
      objectType: 'Campaign',
      objectId: row.id,
      requestedBy: 'pilot-creator',
      requiredAuthority: 'HUMAN_MARKETING_AUTHORITY',
      riskLevel: 'R2',
      scope: {campaignId: row.id, code: c.code, stage: c.stage, simulated: true},
    };
    if (c.approval === 'APPROVED') {
      await db.approval.create({data: {...base, decision: 'APPROVED', decidedBy: 'pilot-reviewer', decidedAt: new Date(now - 2 * DAY), scopeDigest: digest(base.scope)}});
    } else if (c.approval === 'REJECTED') {
      // Returned for changes: the reviewer sent it back, so the campaign sits back in
      // production with a decided, rejected approval behind it.
      await db.approval.create({data: {
        ...base, decision: 'REJECTED', decidedBy: 'pilot-reviewer', decidedAt: new Date(now - 1 * DAY),
        rationale: 'The claim about turnaround time is not supported by the approved brand rules. Rewrite and resubmit.',
        scopeDigest: digest(base.scope),
      }});
    } else if (c.approval === 'PENDING_STALE') {
      // Stuck: requested six days ago, still pending, and its scope window has passed.
      // Nothing is wrong with the row itself; the loop is what failed to move it.
      await db.approval.create({data: {
        ...base, decision: 'PENDING', createdAt: new Date(now - 6 * DAY),
        scopeExpiresAt: new Date(now - 1 * DAY), scopeDigest: digest(base.scope),
      }});
    } else {
      await db.approval.create({data: {...base, decision: 'PENDING', scopeDigest: digest(base.scope)}});
    }
  }

  const census = {
    schema: 'medsol-pilot-tenant-seed-v1',
    tenant: ORG,
    people: await db.user.count({where: {organizationId: ORG}}),
    campaigns: seeded,
    approvals: await db.approval.groupBy({by: ['decision'], where: {organizationId: ORG}, _count: {_all: true}}),
    sourceAuthorities: await db.approval.count({where: {organizationId: ORG, objectType: 'SourceAuthority'}}),
    brandRevisionApproved: await db.brandMasterRevision.count({where: {organizationId: ORG, status: 'APPROVED'}}),
    reviewerIsNotCreator: true,
    simulated: true,
    productionCertified: false,
  };
  process.stdout.write(JSON.stringify(census, null, 2) + '\n');
} finally {
  await db.$disconnect();
}
