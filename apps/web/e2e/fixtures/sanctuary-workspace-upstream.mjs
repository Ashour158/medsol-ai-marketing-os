/**
 * Sanctuary E2E Deterministic Mock Upstream & Ephemeral HTTPS Loopback Proxy.
 *
 * Dual-mode Node ESM executable (zero external runtime dependencies):
 *   - Default mode: HTTP mock upstream on http://127.0.0.1:3219 serving all
 *     /marketing/* routes hit by all 52 workspace tabs + /onboarding, plus
 *     /__health, /readyz, /__reset, /__state.
 *   - --https-proxy mode: Ephemeral self-signed HTTPS loopback proxy on
 *     https://127.0.0.1:3453 -> http://127.0.0.1:3110 with optional pilot CSP
 *     header from infra/pilot/Caddyfile (MARKETING_K5_PILOT_CSP=1).
 *
 * Strictly offline/loopback simulation only. Never touches real providers.
 */
import { createServer as createHttpServer, request as httpRequest } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PERMISSION_CATALOG,
  ROLE_TEMPLATES,
  SETTINGS_SCHEMA,
  defaultSettings,
  defaultTabLayout,
  validateTabLayout,
} from '../../../../packages/contracts/dist/index.js';

// ── Mode B: Ephemeral HTTPS Loopback Proxy (:3453 -> :3110) ───────────────────
if (process.argv.includes('--https-proxy')) {
  const httpsPort = Number(process.env.SANCTUARY_HTTPS_PORT || 3453);
  const nextPort = Number(process.env.SANCTUARY_NEXT_PORT || 3110);
  const usePilotCsp = process.env.MARKETING_K5_PILOT_CSP === '1';
  const pilotCsp = usePilotCsp
    ? readFileSync(new URL('../../../../infra/pilot/Caddyfile', import.meta.url), 'utf8').match(
        /^\s*Content-Security-Policy "([^"\r\n]+)"\s*$/m,
      )?.[1] ?? null
    : null;
  if (usePilotCsp && !pilotCsp) {
    throw new Error('Pilot Caddyfile has no usable Content-Security-Policy');
  }

  const certDir = mkdtempSync(join(tmpdir(), 'medsol-sanctuary-https-'));
  const keyPath = join(certDir, 'key.pem');
  const certPath = join(certDir, 'cert.pem');
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      keyPath,
      '-out',
      certPath,
      '-days',
      '1',
      '-subj',
      '/CN=localhost',
      '-addext',
      'subjectAltName=DNS:localhost,IP:127.0.0.1',
    ],
    { stdio: 'ignore' },
  );

  const server = createHttpsServer(
    { key: readFileSync(keyPath), cert: readFileSync(certPath) },
    (req, res) => {
      const forwarded = httpRequest(
        {
          hostname: '127.0.0.1',
          port: nextPort,
          method: req.method,
          path: req.url,
          headers: {
            ...req.headers,
            host: `127.0.0.1:${httpsPort}`,
            'x-forwarded-proto': 'https',
          },
        },
        (upstream) => {
          const headers = pilotCsp
            ? { ...upstream.headers, 'content-security-policy': pilotCsp }
            : upstream.headers;
          res.writeHead(upstream.statusCode ?? 502, headers);
          upstream.pipe(res);
        },
      );
      forwarded.on('error', () => {
        if (!res.headersSent) {
          res.writeHead(502, { 'content-type': 'application/json' });
        }
        res.end(JSON.stringify({ error: 'Sanctuary Next server unavailable' }));
      });
      req.pipe(forwarded);
    },
  );

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    try {
      server.close();
    } catch {
      /* ignore */
    }
    try {
      rmSync(certDir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  };
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });
  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });
  process.on('exit', cleanup);

  server.listen(httpsPort, '127.0.0.1', () => {
    process.stdout.write(`Sanctuary HTTPS loopback proxy listening on https://127.0.0.1:${httpsPort} -> :${nextPort}\n`);
  });
} else {
  // ── Mode A: Deterministic Mock Upstream (:3219) ─────────────────────────────
  const UPSTREAM_PORT = Number(process.env.SANCTUARY_UPSTREAM_PORT || 3219);
  const ORG_ID = 'sanctuary-org';
  const BRAND_ID = 'brand-sanctuary-1';
  const BRAND_NAME = 'MedSol Clinical';
  const SESSION_ID = '22222222-2222-4222-8222-222222222222';
  const NOW = '2026-12-06T12:00:00.000Z';
  const PREVIEW_PNG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y+ZGWUAAAAASUVORK5CYII=';

  const ALL_PERMISSIONS = PERMISSION_CATALOG.map((p) => p.id);
  const VIEWER_PERMISSIONS = [...(ROLE_TEMPLATES.find((r) => r.key === 'viewer')?.permissions ?? [])];
  const MANAGER_PERMISSIONS = [
    ...(ROLE_TEMPLATES.find((r) => r.key === 'marketing-manager')?.permissions ?? []),
  ];

  const IDENTITIES = {
    'sanctuary-admin-token': {
      userId: 'sanctuary-admin',
      organizationId: ORG_ID,
      email: 'admin@sanctuary.invalid',
      role: 'ADMIN',
      roleKey: 'org-admin',
      permissions: ALL_PERMISSIONS,
      brandScope: null,
    },
    'sanctuary-reviewer-token': {
      userId: 'sanctuary-reviewer',
      organizationId: ORG_ID,
      email: 'reviewer@sanctuary.invalid',
      role: 'CMO',
      roleKey: 'org-admin',
      permissions: ALL_PERMISSIONS,
      brandScope: null,
    },
    'sanctuary-viewer-token': {
      userId: 'sanctuary-viewer',
      organizationId: ORG_ID,
      email: 'viewer@sanctuary.invalid',
      role: 'VIEWER',
      roleKey: 'viewer',
      permissions: VIEWER_PERMISSIONS,
      brandScope: null,
    },
    'sanctuary-brand-token': {
      userId: 'sanctuary-brand',
      organizationId: ORG_ID,
      email: 'brand@sanctuary.invalid',
      role: 'MARKETING_MANAGER',
      roleKey: 'marketing-manager',
      permissions: MANAGER_PERMISSIONS,
      brandScope: [BRAND_ID],
    },
  };

  function makeInitialState() {
    const orgSettings = {
      ...defaultSettings('ORGANIZATION'),
      'org.displayName': 'MedSol Sanctuary Labs',
      'org.locale': 'en',
      'org.currency': 'USD',
      'org.timezone': 'Africa/Cairo',
      'org.industryPacks': ['HEALTHCARE_MEDICAL'],
      'org.countries': ['EG', 'SA', 'AE'],
      'features.contextualHelpEnabled': true,
      'features.usageAnalyticsEnabled': false,
      'features.killSwitchExternalEffects': true,
    };
    const userSettings = {
      ...defaultSettings('USER'),
      'user.locale': 'en',
      'user.timezone': 'Africa/Cairo',
      'user.emailDigest': false,
    };
    const brandSettings = {
      ...defaultSettings('BRAND'),
      'brand.defaultChannels': ['LINKEDIN', 'EMAIL'],
      'brand.toneOfVoice': 'Calm clinical authority',
    };

    return {
      layoutVersion: 1,
      layout: defaultTabLayout(),
      settings: {
        'ORGANIZATION:': orgSettings,
        [`BRAND:${BRAND_ID}`]: brandSettings,
        'USER:sanctuary-admin': { ...userSettings },
        'USER:sanctuary-reviewer': { ...userSettings },
        'USER:sanctuary-viewer': { ...userSettings },
        'USER:sanctuary-brand': { ...userSettings },
      },
      settingsVersions: {
        'ORGANIZATION:': 1,
        [`BRAND:${BRAND_ID}`]: 1,
        'USER:sanctuary-admin': 1,
        'USER:sanctuary-reviewer': 1,
        'USER:sanctuary-viewer': 1,
        'USER:sanctuary-brand': 1,
      },
      companyContext: {
        approved: null,
        working: {
          id: 'ctx-1',
          version: 1,
          status: 'DRAFT',
          submittedBy: 'sanctuary-admin',
          decidedBy: null,
          content: {
            companyName: 'MedSol Sanctuary Labs',
            description: 'Evidence-led healthcare diagnostics and clinical education.',
            industries: ['HEALTHCARE_MEDICAL'],
            countries: ['EG', 'SA', 'AE'],
            languages: ['en', 'ar'],
            products: [
              {
                name: 'RespiCare Dx',
                category: 'Diagnostics',
                lifecycle: 'GROWTH',
                markets: ['EG', 'SA'],
              },
            ],
            audiences: [
              {
                name: 'Pulmonologists',
                type: 'HCP',
                needs: 'Validated clinical evidence',
              },
            ],
            competitors: [{ name: 'BioMetric Corp', notes: 'Regional lab chain' }],
            goals: [
              {
                text: 'Expand HCP education reach',
                metric: 'Reached HCPs',
                target: '2500',
                by: '2027-06-30',
              },
            ],
            annualBudget: { amountMinor: 25000000, currency: 'USD' },
            channels: ['LINKEDIN', 'EMAIL'],
            regulatoryRegimes: ['HIPAA'],
            team: { size: 12, agencies: ['Studio North'] },
            brandSummary: 'Calm, scientifically grounded medical communications.',
          },
        },
        history: [{ version: 1, status: 'DRAFT', decidedBy: null }],
        canEdit: true,
        canDecide: true,
        completeness: {
          percent: 88,
          sections: [{ id: 'company', label: 'Company', complete: true }],
          warnings: [],
        },
        agentBrief: 'MedSol Sanctuary Labs — Healthcare diagnostics (EG, SA, AE).',
        setupRequired: false,
      },
      campaigns: [
        {
          id: 'camp-1',
          code: 'RESP-Q1',
          name: 'Q1 Respiratory Awareness',
          status: 'APPROVAL_PENDING',
          riskLevel: 'R1',
          version: 2,
          objectiveId: 'obj-1',
          brandId: BRAND_ID,
          updatedAt: '2026-12-06T10:00:00.000Z',
        },
        {
          id: 'camp-2',
          code: 'CARD-Q1',
          name: 'Q1 Cardiology Symposium',
          status: 'LIVE',
          riskLevel: 'R1',
          version: 3,
          objectiveId: 'obj-1',
          brandId: BRAND_ID,
          updatedAt: '2026-12-05T15:00:00.000Z',
        },
      ],
      tasks: [
        {
          id: 'task-1',
          version: 1,
          title: 'Draft Q1 clinical brief',
          description: 'Prepare evidence-backed key messages for HCP outreach',
          type: 'STANDARD',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          assignee: 'sanctuary-admin',
          estimateMinutes: 120,
          dependencies: [],
          watchers: [],
          checklist: [{ label: 'Check clinical claims', done: true }],
          dueAt: '2026-12-10T12:00:00.000Z',
          sla: 'RUNNING',
          agency: null,
        },
      ],
      drafts: [
        {
          id: 'draft-1',
          kind: 'SOCIAL_POST',
          channel: 'LINKEDIN',
          language: 'en',
          title: 'Respiratory Screening Guide',
          status: 'DRAFT',
          source: 'TEMPLATE',
          brandId: BRAND_ID,
          brandPolicyPin: null,
          content: {
            headline: 'Early screening improves clinical outcomes',
            body: 'Review the latest peer-reviewed diagnostic protocol for primary care teams.',
            cta: 'Read clinical brief',
            hashtags: ['#Pulmonology', '#ClinicalDiagnostics'],
          },
          qualityFlags: [],
          blockers: 0,
          brief: 'HCP LinkedIn awareness post',
          version: 1,
          updatedAt: '2026-12-06T09:00:00.000Z',
          requiresHumanReview: true,
          published: false,
        },
      ],
      notifications: [
        {
          id: 'notif-1',
          type: 'approval.requested',
          severity: 'ACTION',
          title: 'Approval requested',
          body: 'Q1 Respiratory Awareness awaits review.',
          link: '/app/approvals',
          readAt: null,
          createdAt: '2026-12-06T09:00:00.000Z',
        },
        {
          id: 'notif-2',
          type: 'moment.upcoming',
          severity: 'INFO',
          title: 'Marketing moment prep open',
          body: 'World Health Day prep window starts this week.',
          link: '/app/calendar',
          readAt: null,
          createdAt: '2026-12-06T08:00:00.000Z',
        },
      ],
      notificationPrefs: {
        version: 1,
        briefHourUtc: 8,
        preferences: { 'approval.requested': ['IN_APP'], 'brief.daily': ['IN_APP'] },
      },
      approvals: [
        {
          id: 'appr-1',
          objectType: 'CAMPAIGN',
          objectId: 'camp-1',
          riskLevel: 'R1',
          title: 'Q1 Respiratory Awareness',
          brandId: BRAND_ID,
          brandName: BRAND_NAME,
          campaignName: 'Q1 Respiratory Awareness',
          requesterName: 'Reviewer User',
          createdAt: '2026-12-05T10:00:00.000Z',
          scopeExpiresAt: '2026-12-15T10:00:00.000Z',
          requestedBy: 'sanctuary-reviewer',
          expired: false,
          canVote: true,
          actingFor: null,
          openLevel: 1,
          steps: [{ name: 'Director sign-off', level: 1, votes: 0, required: 1 }],
        },
      ],
      users: [
        {
          id: 'sanctuary-admin',
          email: 'admin@sanctuary.invalid',
          role: 'ADMIN',
          roleKey: 'org-admin',
          disabled: false,
          pending: false,
          lastSeen: '2026-12-06T11:00:00.000Z',
          brandScope: 'ALL',
          brandNames: [],
          invitedAt: null,
          invitationExpired: false,
        },
        {
          id: 'sanctuary-reviewer',
          email: 'reviewer@sanctuary.invalid',
          role: 'CMO',
          roleKey: 'org-admin',
          disabled: false,
          pending: false,
          lastSeen: '2026-12-06T10:00:00.000Z',
          brandScope: 'ALL',
          brandNames: [],
          invitedAt: null,
          invitationExpired: false,
        },
        {
          id: 'sanctuary-viewer',
          email: 'viewer@sanctuary.invalid',
          role: 'VIEWER',
          roleKey: 'viewer',
          disabled: false,
          pending: false,
          lastSeen: '2026-12-05T15:00:00.000Z',
          brandScope: 'ALL',
          brandNames: [],
          invitedAt: null,
          invitationExpired: false,
        },
      ],
      rules: [
        {
          id: 'rule-1',
          ruleId: 'rule-1',
          version: 1,
          name: 'High-risk campaign director sign-off',
          objectType: 'CAMPAIGN',
          enabled: true,
          when: { minRisk: 'R2' },
          require: { permission: 'campaign:approve', approvals: 1, level: 1, approver: 'PERMISSION' },
        },
      ],
      tickets: [
        {
          id: 'tkt-1',
          version: 1,
          title: 'Clarify Arabic export font',
          category: 'DATA',
          priority: 'NORMAL',
          description: 'Verify RTL font rendering in clinical PDF exports',
          status: 'OPEN',
          dueAt: '2026-12-12T12:00:00.000Z',
          overdue: false,
          requestedBy: 'sanctuary-admin',
          assignedTo: null,
          resolution: null,
          pausedAt: null,
        },
      ],
      auditRecords: [
        {
          id: 'aud-1',
          actorId: 'sanctuary-admin',
          actorType: 'USER',
          action: 'WORKSPACE_LAYOUT_UPDATED',
          objectType: 'Organization',
          objectId: ORG_ID,
          occurredAt: '2026-12-06T10:30:00.000Z',
          correlationId: 'corr-1',
        },
      ],
      dashboardLayouts: [
        {
          dashboardId: 'executive',
          title: 'Executive overview',
          shared: true,
          version: 1,
          widgets: [
            { id: 'w-1', type: 'kpi', source: 'executive', field: 'approvals', title: 'Pending approvals' },
            { id: 'w-2', type: 'bar', source: 'executive', field: 'campaigns', title: 'Campaigns by status' },
          ],
        },
      ],
      unmatchedRoutes: [],
      requestLog: [],
    };
  }

  let state = makeInitialState();

  function sendJson(res, status, body) {
    res.writeHead(status, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    });
    res.end(JSON.stringify(body));
  }

  async function readJsonBody(req) {
    let bytes = 0;
    const chunks = [];
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 2_000_000) throw new Error('Body too large');
      chunks.push(chunk);
    }
    const text = Buffer.concat(chunks).toString('utf8');
    if (!text) return {};
    return JSON.parse(text);
  }

  function effectiveLocaleFor(actor) {
    const userVal = state.settings[`USER:${actor.userId}`]?.['user.locale'];
    const orgVal = state.settings['ORGANIZATION:']?.['org.locale'];
    if (userVal === 'ar' || userVal === 'en') return userVal;
    if (orgVal === 'ar' || orgVal === 'en') return orgVal;
    return 'en';
  }

  function buildPortfolio() {
    return {
      brandRestricted: false,
      brandOptions: [{ id: BRAND_ID, name: BRAND_NAME }],
      objectiveOptions: [{ id: 'obj-1', name: 'Q1 HCP Education', status: 'ACTIVE' }],
      campaigns: state.campaigns.map((c) => ({
        id: c.id,
        campaignId: c.id,
        name: c.name,
        status: c.status,
        version: c.version,
        strategyApproved: true,
        next: { text: 'Review campaign approval', tab: 'approvals' },
        moves: [{ to: 'LIVE', ready: true, gates: [] }],
        money: { currency: 'USD', plannedMinor: 5000000, committedMinor: 2500000, actualMinor: 1200000 },
        budget: { currency: 'USD', plannedMinor: 5000000, committedMinor: 2500000, actualMinor: 1200000 },
        results: {
          leads: '48',
          spendMicros: '12000000000',
          revenueMicros: '38000000000',
          currency: 'USD',
          returnOnSpend: 3.17,
          spendMicrosPerLead: '250000000',
          status: 'REPORTED',
        },
        budgetsByCurrency: [{ currency: 'USD', plannedMinor: 5000000, committedMinor: 2500000, actualMinor: 1200000 }],
        resultsByCurrency: [
          { currency: 'USD', spendMicros: '12000000000', revenueMicros: '38000000000', returnOnSpend: 3.17 },
        ],
      })),
      budgetsByCurrency: [{ currency: 'USD', plannedMinor: 5000000, committedMinor: 2500000, actualMinor: 1200000 }],
      resultsByCurrency: [
        { currency: 'USD', spendMicros: '12000000000', revenueMicros: '38000000000', returnOnSpend: 3.17 },
      ],
      totals: { currency: 'USD', plannedMinor: 5000000, committedMinor: 2500000, actualMinor: 1200000 },
      mixedBudgetCurrencies: false,
      lessons: [
        {
          closeoutId: 'close-1',
          lessonIndex: 0,
          campaignId: 'camp-1',
          text: 'Lead with peer-reviewed charts',
          tags: ['hcp'],
        },
      ],
    };
  }

  function buildPlans() {
    return {
      currency: 'USD',
      lines: [
        {
          id: 'line-1',
          version: 1,
          year: 2026,
          quarter: 4,
          program: 'HCP Education',
          tactic: 'Medical Webinars',
          market: 'EG',
          channel: 'EMAIL',
          currency: 'USD',
          plannedMinor: 5000000,
          committedMinor: 2500000,
          actualMinor: 1200000,
          varianceMinor: 3800000,
          forecastMinor: 4200000,
          availableMinor: 2500000,
          status: 'APPROVED',
        },
      ],
      purchases: [
        {
          id: 'po-1',
          version: 1,
          planLineId: 'line-1',
          title: 'Symposium Production',
          status: 'PO_RECORDED',
          committedMinor: 1500000,
          actualMinor: 900000,
          quotes: [{ supplier: 'MedEvents Ltd', minor: 1500000, scope: 'AV + Venue', attachments: [] }],
          selectedQuote: 0,
          poRef: 'PO-2026-001',
          currency: 'USD',
          createdBy: 'sanctuary-admin',
        },
      ],
      campaigns: state.campaigns.map((c) => ({ id: c.id, name: c.name })),
      brands: [{ id: BRAND_ID, name: BRAND_NAME }],
      products: [{ id: 'prod-1', name: 'RespiCare Dx' }],
      users: [{ id: 'sanctuary-admin', name: 'Admin User' }],
      launches: [
        {
          id: 'launch-1',
          version: 1,
          productId: 'prod-1',
          markets: ['EG', 'SA'],
          launchDate: '2027-02-01',
          status: 'DRAFT',
          checklist: [],
        },
      ],
      closeouts: [
        {
          id: 'close-1',
          version: 1,
          campaignId: 'camp-1',
          status: 'DRAFT',
          lessons: [],
          obligations: 'Archive approved clinical materials',
        },
      ],
      allocations: [
        {
          currency: 'USD',
          quarter: 4,
          channel: 'EMAIL',
          productId: 'prod-1',
          plannedMinor: 5000000,
          committedMinor: 2500000,
          actualMinor: 1200000,
        },
      ],
    };
  }

  function buildJourney(campaignId) {
    const campaign = state.campaigns.find((c) => c.id === campaignId) ?? state.campaigns[0];
    return {
      campaign: {
        id: campaign.id,
        name: campaign.name,
        brandId: campaign.brandId,
        code: campaign.code,
        status: campaign.status,
      },
      workflow: { id: 'workflow-1', status: 'COMPLETED', currentStep: 'AWAIT_HUMAN' },
      campaignApprovals: [{ id: 'appr-1', decision: 'PENDING', decidedBy: null }],
      brainRuns: [],
      creativeAssets: [
        {
          assetId: 'asset-1',
          revisionId: 'rev-1',
          brandId: BRAND_ID,
          version: 1,
          current: true,
          title: 'Q1 Clinical Infographic',
          rightsReviewedAt: NOW,
          renditionDigest: 'sha256:sanctuary-offline',
          publicationLinked: false,
          approvals: [{ id: 'appr-creative-1', decision: 'APPROVED' }],
        },
      ],
      publications: [],
      emailSimulations: [],
      learningSignals: [],
      observations: [],
      stages: {
        brief: true,
        agentResearch: true,
        campaignApproval: false,
        creative: true,
        publicationSimulation: false,
        syntheticEmail: false,
        learningQuarantine: false,
      },
      auditHistory: [
        {
          id: 'aud-j-1',
          action: 'OFFLINE_SIMULATION',
          occurredAt: NOW,
          objectType: 'Campaign',
        },
      ],
      offlineSimulationOnly: true,
      externalEffectsAuthorized: false,
    };
  }

  const server = createHttpServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${UPSTREAM_PORT}`);
    const path = url.pathname;
    const method = req.method ?? 'GET';

    // ── Health & Control Routes ───────────────────────────────────────────────
    if (method === 'GET' && path === '/__health') {
      return sendJson(res, 200, { status: 'sanctuary_mock_ready' });
    }
    if (method === 'GET' && path === '/readyz') {
      return sendJson(res, 200, { status: 'ready' });
    }
    if (method === 'POST' && path === '/__reset') {
      let body = {};
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: 'Malformed JSON body' });
      }
      state = makeInitialState();
      if (body.locale === 'ar' || body.locale === 'en') {
        state.settings['ORGANIZATION:']['org.locale'] = body.locale;
        for (const key of Object.keys(state.settings)) {
          if (key.startsWith('USER:')) state.settings[key]['user.locale'] = body.locale;
        }
      }
      if (typeof body.usageEnabled === 'boolean') {
        state.settings['ORGANIZATION:']['features.usageAnalyticsEnabled'] = body.usageEnabled;
      }
      if (body.enableAcceptance === true) {
        state.layout = {
          ...state.layout,
          entries: state.layout.entries.map((e) =>
            e.tabId === 'acceptance' ? { ...e, enabled: true } : e,
          ),
        };
      }
      if (body.layout) {
        const checked = validateTabLayout(body.layout);
        if (checked.ok) {
          state.layout = checked.layout;
          state.layoutVersion += 1;
        }
      }
      return sendJson(res, 200, { reset: true, layoutVersion: state.layoutVersion });
    }
    if (method === 'GET' && path === '/__state') {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        layoutVersion: state.layoutVersion,
        layout: state.layout,
        locale: state.settings['ORGANIZATION:']['org.locale'],
        usageEnabled: state.settings['ORGANIZATION:']['features.usageAnalyticsEnabled'],
        unmatchedRoutes: state.unmatchedRoutes,
        requestCount: state.requestLog.length,
        campaignsCount: state.campaigns.length,
        tasksCount: state.tasks.length,
        companyContext: state.companyContext,
      });
    }

    if (!path.startsWith('/marketing/')) {
      return sendJson(res, 404, { error: 'Unknown route', path });
    }

    // ── Auth & Tenant Verification ────────────────────────────────────────────
    const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
    const actor = IDENTITIES[token];
    if (!actor) {
      return sendJson(res, 401, { message: 'Sanctuary mock bearer token not recognized' });
    }
    const headerOrg = String(req.headers['x-organization-id'] ?? '');
    if (headerOrg && headerOrg !== actor.organizationId) {
      return sendJson(res, 403, { message: 'Cross-tenant access denied' });
    }

    let body = {};
    if (method === 'POST') {
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { message: 'Invalid JSON request body' });
      }
    }

    state.requestLog.push({ method, path, query: url.search, actor: actor.userId });

    const isViewer = actor.roleKey === 'viewer';
    const is = (m, p) => method === m && path === p;

    // Enforce Viewer write denial except personal profile settings, usage, logout, own notifications
    if (isViewer && method === 'POST') {
      const allowedViewerPost =
        path === '/marketing/sessions/revoke' ||
        path === '/marketing/workspace/usage' ||
        path === '/marketing/notifications/read' ||
        path === '/marketing/notifications/preferences' ||
        (path === '/marketing/admin/settings/update' &&
          body.scope === 'USER' &&
          (!body.ref || body.ref === actor.userId));
      if (!allowedViewerPost) {
        return sendJson(res, 403, { message: 'Viewer role is not permitted to perform this mutation' });
      }
    }

    // ── Shell Bootstrap & Session Routes ──────────────────────────────────────
    if (is('GET', '/marketing/me')) {
      return sendJson(res, 200, {
        userId: actor.userId,
        organizationId: actor.organizationId,
        email: actor.email,
        role: actor.role,
      });
    }
    if (is('GET', '/marketing/me/permissions')) {
      const payload = {
        userId: actor.userId,
        organizationId: actor.organizationId,
        roleKey: actor.roleKey,
        permissions: actor.permissions,
      };
      if (Array.isArray(actor.brandScope)) {
        payload.brandScope = actor.brandScope;
      }
      return sendJson(res, 200, payload);
    }
    if (is('GET', '/marketing/workspace/preferences')) {
      const orgS = state.settings['ORGANIZATION:'];
      return sendJson(res, 200, {
        locale: effectiveLocaleFor(actor),
        helpEnabled: orgS['features.contextualHelpEnabled'] !== false,
        usageEnabled: orgS['features.usageAnalyticsEnabled'] === true,
      });
    }
    if (is('GET', '/marketing/workspace/layout')) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        version: state.layoutVersion,
        grantsPermissions: false,
        layout: state.layout,
      });
    }
    if (is('POST', '/marketing/workspace/layout')) {
      if (typeof body.expectedVersion === 'number' && body.expectedVersion !== state.layoutVersion) {
        return sendJson(res, 409, { message: 'Layout version conflict' });
      }
      const checked = validateTabLayout(body.layout);
      if (!checked.ok) {
        return sendJson(res, 400, { message: checked.errors });
      }
      state.layout = checked.layout;
      state.layoutVersion += 1;
      state.auditRecords.unshift({
        id: `aud-${Date.now()}`,
        actorId: actor.userId,
        actorType: 'USER',
        action: 'WORKSPACE_LAYOUT_UPDATED',
        objectType: 'Organization',
        objectId: ORG_ID,
        occurredAt: new Date().toISOString(),
        correlationId: `corr-${Date.now()}`,
      });
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        version: state.layoutVersion,
        grantsPermissions: false,
        layout: state.layout,
      });
    }
    if (is('POST', '/marketing/workspace/usage')) {
      return sendJson(res, 200, { recorded: true });
    }
    if (is('GET', '/marketing/workspace/usage')) {
      return sendJson(res, 200, {
        enabled: state.settings['ORGANIZATION:']['features.usageAnalyticsEnabled'] === true,
        usage: [
          { day: '2026-12-06', tabId: 'home', opens: 5 },
          { day: '2026-12-06', tabId: 'dashboards', opens: 3 },
        ],
        funnel: [
          { id: 'onboarding', reached: true, day: '2026-12-06' },
          { id: 'company', reached: true, day: '2026-12-06' },
          { id: 'campaign', reached: true, day: '2026-12-06' },
          { id: 'approval', reached: true, day: '2026-12-06' },
          { id: 'scheduled', reached: false, day: null },
        ],
      });
    }
    if (is('POST', '/marketing/sessions')) {
      return sendJson(res, 201, { sessionId: SESSION_ID });
    }
    if (is('POST', '/marketing/sessions/revoke')) {
      return sendJson(res, 200, { revoked: true });
    }
    if (is('POST', '/marketing/tenancy/onboarding')) {
      return sendJson(res, 201, {
        organizationId: ORG_ID,
        companyName: body.companyName ?? 'MedSol Sanctuary Labs',
        created: true,
      });
    }

    // ── Journey 01: Today (home, dashboards, inbox, tasks, support) ───────────
    if (is('GET', '/marketing/brief/daily')) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        aiGenerated: false,
        headline: '2 approvals waiting and 3 upcoming marketing moments this month.',
        date: '2026-12-06',
        sections: [
          {
            id: 'setup',
            title: 'Company setup',
            count: state.companyContext.approved ? 0 : 1,
            items: state.companyContext.approved
              ? []
              : [
                  {
                    label: 'Approve company context v1',
                    detail: 'Review marketing context before agents plan',
                    link: '/app/company',
                    severity: 'ACTION',
                  },
                ],
          },
          {
            id: 'approvals',
            title: 'Approvals waiting',
            count: state.approvals.length,
            items: [
              {
                label: 'Q1 Respiratory Awareness',
                detail: 'Pending director sign-off',
                link: '/app/approvals',
                severity: 'ACTION',
              },
              {
                label: 'HCP Symposium Deck',
                detail: 'Claims review ready',
                link: '/app/compliance',
                severity: 'WARNING',
              },
            ],
          },
        ],
      });
    }

    if (is('GET', '/marketing/calendar/observances')) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        from: url.searchParams.get('from') ?? '2026-12-06',
        to: url.searchParams.get('to') ?? '2027-03-06',
        schedulesCreated: false,
        externalEffectsAuthorized: false,
        totalMatched: 2,
        truncated: false,
        catalogSize: 120,
        undated: [],
        occurrences: [
          {
            observanceId: 'world-health-day',
            name: 'World Health Day',
            category: 'AWARENESS',
            startDate: '2026-12-18',
            endDate: '2026-12-18',
            durationDays: 1,
            countries: 'GLOBAL',
            industries: ['HEALTHCARE_MEDICAL'],
            sensitivity: 'AWARENESS',
            authority: 'WHO',
            dateCertainty: 'EXACT',
            certaintyNote: null,
            prepStartDate: '2026-11-27',
            leadDays: 21,
            relevance: 95,
            matchedBecause: ['industry:HEALTHCARE_MEDICAL'],
            note: null,
            guidance: 'Lead with education; back clinical claims with references.',
            source: 'PLATFORM_CATALOG',
          },
          {
            observanceId: 'world-lung-day',
            name: 'Regional Respiratory Awareness Week',
            category: 'AWARENESS',
            startDate: '2027-01-12',
            endDate: '2027-01-18',
            durationDays: 7,
            countries: ['EG', 'SA', 'AE'],
            industries: ['HEALTHCARE_MEDICAL'],
            sensitivity: 'AWARENESS',
            authority: 'Regional Medical Society',
            dateCertainty: 'EXACT',
            certaintyNote: null,
            prepStartDate: '2026-12-22',
            leadDays: 21,
            relevance: 90,
            matchedBecause: ['industry:HEALTHCARE_MEDICAL'],
            note: null,
            guidance: 'Coordinate HCP webinars and approved clinical summaries.',
            source: 'PLATFORM_CATALOG',
          },
        ],
      });
    }
    if (is('GET', '/marketing/calendar/industry-packs')) {
      return sendJson(res, 200, {
        packs: [{ id: 'HEALTHCARE_MEDICAL', label: 'Healthcare & Medical', regulated: true }],
      });
    }
    if (is('GET', '/marketing/calendar/observances/ics')) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        filename: 'moments.ics',
        ics: 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//MedSol//Sanctuary//EN\r\nEND:VCALENDAR\r\n',
      });
    }

    if (is('GET', '/marketing/dashboards/layouts')) {
      return sendJson(res, 200, {
        catalog: [
          { type: 'kpi', source: 'executive', field: 'approvals', title: 'Pending approvals' },
          { type: 'bar', source: 'executive', field: 'campaigns', title: 'Campaigns by status' },
          { type: 'kpi', source: 'campaigns', field: 'campaigns', title: 'Campaign pipeline' },
          { type: 'kpi', source: 'approvals', field: 'approvals', title: 'Approval queue' },
          { type: 'bar', source: 'workload', field: 'tasks', title: 'Tasks by status' },
          { type: 'kpi', source: 'ai-usage', field: 'cost', title: 'AI usage estimate' },
          { type: 'list', source: 'custom-kpis', field: 'kpis', title: 'Custom KPIs' },
        ],
        layouts: state.dashboardLayouts,
        brands: [{ id: BRAND_ID, name: BRAND_NAME }],
      });
    }
    if (is('POST', '/marketing/dashboards/layouts') || is('POST', '/marketing/dashboards/layouts/shared')) {
      const next = {
        dashboardId: body.dashboardId ?? 'executive',
        title: body.title ?? 'Executive overview',
        shared: path.endsWith('/shared') || Boolean(body.shared),
        version: (body.expectedVersion ?? 1) + 1,
        widgets: Array.isArray(body.widgets) ? body.widgets : [],
      };
      state.dashboardLayouts = [
        ...state.dashboardLayouts.filter((l) => l.dashboardId !== next.dashboardId),
        next,
      ];
      return sendJson(res, 200, next);
    }
    if (
      method === 'GET' &&
      /^\/marketing\/dashboards\/(executive|campaigns|approvals|workload|ai-usage|custom-kpis)$/.test(path)
    ) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        asOf: NOW,
        widgets: {
          campaigns: {
            source: 'executive',
            value: [
              { status: 'LIVE', count: 2 },
              { status: 'APPROVAL_PENDING', count: 1 },
            ],
          },
          approvals: { source: 'executive', value: { pending: state.approvals.length, overdue: 0 } },
          incidents: { source: 'executive', value: { open: 0 } },
          notifications: {
            source: 'executive',
            value: { unread: state.notifications.filter((n) => !n.readAt).length },
          },
          publications: {
            source: 'executive',
            simulated: true,
            value: [{ channel: 'LINKEDIN', count: 4 }],
          },
          tasks: {
            source: 'workload',
            value: [
              { status: 'IN_PROGRESS', count: 3 },
              { status: 'TODO', count: 2 },
            ],
          },
          cost: { source: 'ai-usage', value: { estimatedUsd: 42.5, runs: 18 } },
          kpis: { source: 'custom-kpis', value: [{ name: 'HCP Reach', value: 84 }] },
        },
      });
    }

    if (is('GET', '/marketing/notifications/unread-count')) {
      const unreadCount = state.notifications.filter((n) => !n.readAt).length;
      return sendJson(res, 200, { organizationId: ORG_ID, unreadCount });
    }
    if (is('GET', '/marketing/notifications')) {
      const unreadOnly = url.searchParams.get('unread') === '1';
      const items = unreadOnly ? state.notifications.filter((n) => !n.readAt) : state.notifications;
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        userId: actor.userId,
        unreadCount: state.notifications.filter((n) => !n.readAt).length,
        nextCursor: null,
        authorizesActions: false,
        items,
      });
    }
    if (is('POST', '/marketing/notifications/read')) {
      const ids = Array.isArray(body.ids) ? body.ids : body.id ? [body.id] : null;
      state.notifications = state.notifications.map((n) =>
        !ids || ids.includes(n.id) ? { ...n, readAt: NOW } : n,
      );
      return sendJson(res, 200, {
        updated: true,
        unreadCount: state.notifications.filter((n) => !n.readAt).length,
      });
    }
    if (is('GET', '/marketing/notifications/preferences')) {
      return sendJson(res, 200, {
        version: state.notificationPrefs.version,
        briefHourUtc: state.notificationPrefs.briefHourUtc,
        preferences: state.notificationPrefs.preferences,
        events: [
          {
            type: 'approval.requested',
            label: 'Approval requested from you',
            severity: 'ACTION',
            mutable: true,
            defaultChannels: ['IN_APP'],
          },
          {
            type: 'incident.opened',
            label: 'Incident opened',
            severity: 'CRITICAL',
            mutable: false,
            defaultChannels: ['IN_APP'],
          },
          {
            type: 'brief.daily',
            label: 'Daily operating brief',
            severity: 'INFO',
            mutable: true,
            defaultChannels: ['IN_APP'],
          },
        ],
      });
    }
    if (is('POST', '/marketing/notifications/preferences')) {
      state.notificationPrefs = {
        version: state.notificationPrefs.version + 1,
        briefHourUtc: typeof body.briefHourUtc === 'number' ? body.briefHourUtc : state.notificationPrefs.briefHourUtc,
        preferences: body.preferences ?? state.notificationPrefs.preferences,
      };
      return sendJson(res, 200, state.notificationPrefs);
    }
    if (is('GET', '/marketing/me/sessions')) {
      return sendJson(res, 200, [
        {
          id: SESSION_ID,
          createdAt: '2026-12-06T08:00:00.000Z',
          expiresAt: '2026-12-06T23:00:00.000Z',
          current: true,
        },
      ]);
    }
    if (method === 'POST' && /^\/marketing\/me\/sessions\/[^/]+\/revoke$/.test(path)) {
      return sendJson(res, 200, { revoked: true });
    }

    if (is('GET', '/marketing/work')) {
      return sendJson(res, 200, {
        tasks: state.tasks,
        catalog: [
          {
            id: 'svc-1',
            name: 'Campaign Brief',
            version: 1,
            requiredFields: ['audience'],
            defaultAssigneeRole: 'MARKETING_MANAGER',
            enabled: true,
            policy: { targetMinutes: 1440, warningMinutes: 240 },
          },
        ],
        requests: [
          {
            id: 'req-1',
            version: 1,
            title: 'HCP brochure update',
            serviceId: 'svc-1',
            status: 'NEW',
            requestedBy: 'sanctuary-admin',
          },
        ],
        users: [
          { id: 'sanctuary-admin', name: 'Admin User', role: 'ADMIN' },
          { id: 'sanctuary-reviewer', name: 'Reviewer User', role: 'CMO' },
        ],
        capacity: [
          { assignee: 'sanctuary-admin', estimateMinutes: 120, weeklyMinutes: 2400, overAllocated: false },
        ],
        workflowGates: [],
      });
    }
    if (is('GET', '/marketing/work/weekly-plan')) {
      return sendJson(res, 200, {
        proposals: [{ id: 'prop-1', title: 'Finalize Q1 clinical brief', reason: 'Due within 4 days' }],
      });
    }
    if (is('GET', '/marketing/work/recurrence')) {
      return sendJson(res, 200, {
        rules: [],
        requests: [],
        users: [
          { id: 'sanctuary-admin', name: 'Admin User' },
          { id: 'sanctuary-reviewer', name: 'Reviewer User' },
        ],
        gates: [],
      });
    }
    if (is('POST', '/marketing/work/tasks')) {
      const created = {
        id: `task-${state.tasks.length + 1}`,
        version: 1,
        title: body.title ?? 'New Sanctuary Task',
        description: body.description ?? '',
        type: body.type ?? 'STANDARD',
        status: 'TODO',
        priority: body.priority ?? 'NORMAL',
        assignee: body.assignee ?? actor.userId,
        estimateMinutes: body.estimateMinutes ?? 60,
        dependencies: [],
        watchers: [],
        checklist: [],
        dueAt: body.dueAt ?? '2026-12-15T12:00:00.000Z',
        sla: 'RUNNING',
        agency: null,
      };
      state.tasks.push(created);
      return sendJson(res, 201, created);
    }
    if (method === 'POST' && path.startsWith('/marketing/work/')) {
      return sendJson(res, 200, { ok: true, id: `work-${Date.now()}` });
    }

    if (is('GET', '/marketing/support')) {
      return sendJson(res, 200, {
        tickets: state.tickets,
        users: [{ id: 'sanctuary-admin', name: 'Admin User' }],
      });
    }
    if (method === 'GET' && /^\/marketing\/support\/[^/]+\/diagnostics$/.test(path)) {
      return sendJson(res, 200, {
        ticketId: path.split('/')[3],
        safeDiagnostics: true,
        appVersion: '2.6.0',
        tab: 'support',
      });
    }
    if (is('POST', '/marketing/support')) {
      const created = {
        id: `tkt-${state.tickets.length + 1}`,
        version: 1,
        title: body.title ?? 'Support request',
        category: body.category ?? 'GENERAL',
        priority: body.priority ?? 'NORMAL',
        description: body.description ?? '',
        status: 'OPEN',
        dueAt: '2026-12-18T12:00:00.000Z',
        overdue: false,
        requestedBy: actor.userId,
        assignedTo: null,
        resolution: null,
        pausedAt: null,
      };
      state.tickets.push(created);
      return sendJson(res, 201, created);
    }
    if (method === 'POST' && path.startsWith('/marketing/support/')) {
      return sendJson(res, 200, { ok: true });
    }

    // ── Journey 02: Strategy & Plan ───────────────────────────────────────────
    if (is('GET', '/marketing/company/context')) {
      return sendJson(res, 200, state.companyContext);
    }
    if (is('POST', '/marketing/company/context')) {
      const latest = Math.max(
        state.companyContext.working?.version ?? 0,
        state.companyContext.approved?.version ?? 0,
        ...state.companyContext.history.map((h) => h.version),
      );
      const nextVersion = latest + 1;
      const content = {
        ...(state.companyContext.working?.content ?? state.companyContext.approved?.content ?? {}),
        ...(body.context ?? body),
      };
      state.companyContext.working = {
        id: `ctx-${nextVersion}`,
        version: nextVersion,
        status: 'DRAFT',
        submittedBy: actor.userId,
        decidedBy: null,
        content,
      };
      state.companyContext.history.push({ version: nextVersion, status: 'DRAFT', decidedBy: null });
      return sendJson(res, 200, state.companyContext.working);
    }
    if (method === 'POST' && /^\/marketing\/company\/context\/[^/]+\/submit$/.test(path)) {
      if (state.companyContext.working) {
        state.companyContext.working.status = 'IN_REVIEW';
        state.companyContext.working.submittedBy = actor.userId;
      }
      return sendJson(res, 200, state.companyContext.working ?? { status: 'IN_REVIEW' });
    }
    if (method === 'POST' && /^\/marketing\/company\/context\/[^/]+\/decide$/.test(path)) {
      const working = state.companyContext.working;
      if (!working) return sendJson(res, 404, { message: 'No working context to decide' });
      if (working.submittedBy === actor.userId) {
        return sendJson(res, 403, { message: 'Maker cannot approve own submission' });
      }
      if (body.decision === 'APPROVED') {
        const approved = { ...working, status: 'APPROVED', decidedBy: actor.userId };
        state.companyContext.approved = approved;
        state.companyContext.working = null;
        state.companyContext.setupRequired = false;
        state.companyContext.history.push({
          version: approved.version,
          status: 'APPROVED',
          decidedBy: actor.userId,
        });
        return sendJson(res, 200, approved);
      }
      working.status = 'REJECTED';
      working.decidedBy = actor.userId;
      return sendJson(res, 200, working);
    }
    if (is('GET', '/marketing/company/context/review-dates')) {
      return sendJson(res, 200, {
        sections: [
          {
            section: 'Company',
            lastReviewedAt: '2026-12-01T00:00:00.000Z',
            nextReviewAt: '2027-03-01T00:00:00.000Z',
            stale: false,
          },
        ],
        historyTruncated: false,
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/company/context/import/')) {
      return sendJson(res, 200, { fields: [], rejected: [], sourceDigest: 'sha256:sanctuary-import' });
    }
    if (is('GET', '/marketing/tenancy/agency-clients')) {
      return sendJson(res, 200, []);
    }
    if (method === 'POST' && path.startsWith('/marketing/tenancy/agency-clients/')) {
      return sendJson(res, 200, { accepted: true });
    }
    if (is('GET', '/marketing/tenancy/brands')) {
      return sendJson(res, 200, [{ id: BRAND_ID, name: BRAND_NAME, status: 'ACTIVE' }]);
    }
    if (is('POST', '/marketing/tenancy/brands')) {
      return sendJson(res, 201, { id: `brand-${Date.now()}`, name: body.name ?? 'New Brand', status: 'ACTIVE' });
    }

    if (is('GET', '/marketing/goals')) {
      return sendJson(res, 200, {
        goals: [{ id: 'obj-1', name: 'Q1 HCP Education' }],
        kpis: [
          {
            id: 'kpi-1',
            version: 1,
            objectiveId: 'obj-1',
            name: 'Verified HCP Registrations',
            unit: 'registrations',
            direction: 'INCREASE',
            baseline: 400,
            target: 1200,
            actual: 680,
            period: '2026-Q4',
            state: 'ON_TRACK',
            source: 'MANUAL',
            corrective: null,
            correctiveTaskId: null,
          },
        ],
      });
    }
    if (is('GET', '/marketing/goals/history')) {
      return sendJson(res, 200, {
        targets: [
          {
            id: 'kpi-1',
            objectiveId: 'obj-1',
            name: 'Verified HCP Registrations',
            unit: 'registrations',
            period: '2026-Q4',
            actual: 680,
          },
        ],
        history: [],
        reviews: [],
      });
    }
    if (is('GET', '/marketing/objectives')) {
      return sendJson(res, 200, [{ id: 'obj-1', name: 'Q1 HCP Education', status: 'ACTIVE' }]);
    }
    if (is('GET', '/marketing/objectives/quarterly')) {
      return sendJson(res, 200, {
        users: [{ id: 'sanctuary-admin', name: 'Admin User' }],
        objectives: [
          {
            id: 'obj-1',
            name: 'Q1 HCP Education',
            status: 'ACTIVE',
            period: '2026-Q4',
            ownerUserId: 'sanctuary-admin',
            version: 1,
            keyResults: [],
          },
        ],
      });
    }
    if (is('GET', '/marketing/kpis/custom')) {
      return sendJson(res, 200, {
        kpis: [],
        catalog: [{ key: 'campaigns.live', label: 'Live campaigns' }],
        recipients: [{ id: 'sanctuary-admin', name: 'Admin User' }],
      });
    }
    if (method === 'GET' && /^\/marketing\/kpis\/custom\/[^/]+\/history$/.test(path)) {
      return sendJson(res, 200, { history: [] });
    }
    if (
      method === 'POST' &&
      (path.startsWith('/marketing/goals') ||
        path.startsWith('/marketing/objectives') ||
        path.startsWith('/marketing/kpis/custom'))
    ) {
      return sendJson(res, 200, { ok: true, id: `goal-${Date.now()}` });
    }

    if (is('GET', '/marketing/plans')) {
      return sendJson(res, 200, buildPlans());
    }
    if (is('GET', '/marketing/plans/finance-depth')) {
      const plans = buildPlans();
      return sendJson(res, 200, {
        lines: plans.lines,
        amendments: [],
        scenarios: [],
        purchases: plans.purchases,
      });
    }
    if (is('GET', '/marketing/plans/exchange-rates')) {
      return sendJson(res, 200, {
        rates: [
          {
            id: 'fx-1',
            version: 1,
            status: 'APPROVED',
            fromCurrency: 'EUR',
            toCurrency: 'USD',
            rate: '1.08',
            effectiveOn: '2026-12-01',
            sourceReference: 'ECB',
            createdBy: 'sanctuary-admin',
          },
        ],
      });
    }
    if (is('GET', '/marketing/plans/portfolio')) {
      return sendJson(res, 200, {
        products: [{ id: 'prod-1', name: 'RespiCare Dx', lifecycle: 'GROWTH' }],
        portfolio: [],
        entitlements: [],
      });
    }
    if (is('GET', '/marketing/launches/readiness')) {
      return sendJson(res, 200, {
        launches: [
          {
            id: 'launch-1',
            version: 1,
            status: 'DRAFT',
            markets: ['EG', 'SA'],
            launchDate: '2027-02-01',
            evidence: [],
          },
        ],
      });
    }
    if (method === 'GET' && /^\/marketing\/plans\/purchases\/[^/]+\/order-amendments$/.test(path)) {
      return sendJson(res, 200, { purchaseVersion: 1, amendments: [] });
    }
    if (method === 'GET' && /^\/marketing\/plans\/closeouts\/[^/]+\/settlement-evidence$/.test(path)) {
      return sendJson(res, 200, {
        closeoutVersion: 1,
        closeoutStatus: 'DRAFT',
        purchases: [{ id: 'po-1', title: 'Symposium Production', actualMinor: 900000, currency: 'USD' }],
        evidence: [],
      });
    }
    if (method === 'POST' && (path.startsWith('/marketing/plans') || path.startsWith('/marketing/launches'))) {
      return sendJson(res, 200, { ok: true, id: `plan-${Date.now()}` });
    }

    if (is('GET', '/marketing/campaigns/portfolio')) {
      return sendJson(res, 200, buildPortfolio());
    }
    if (is('GET', '/marketing/campaigns')) {
      return sendJson(res, 200, state.campaigns);
    }
    if (is('POST', '/marketing/campaigns')) {
      const created = {
        id: `camp-${state.campaigns.length + 1}`,
        code: body.code ?? `CAMP-${state.campaigns.length + 1}`,
        name: body.name ?? 'New Sanctuary Campaign',
        status: 'DRAFT',
        riskLevel: body.riskLevel ?? 'R1',
        version: 1,
        objectiveId: body.objectiveId ?? 'obj-1',
        brandId: body.brandId ?? BRAND_ID,
        updatedAt: new Date().toISOString(),
      };
      state.campaigns.push(created);
      return sendJson(res, 201, created);
    }
    if (is('POST', '/marketing/campaigns/transition')) {
      const target = state.campaigns.find((c) => c.id === body.campaignId);
      if (target && body.to) {
        target.status = body.to;
        target.version += 1;
      }
      return sendJson(res, 200, target ?? { ok: true });
    }
    if (method === 'GET' && /^\/marketing\/campaigns\/[^/]+\/strategy$/.test(path)) {
      const cid = path.split('/')[3];
      const c = state.campaigns.find((x) => x.id === cid) ?? state.campaigns[0];
      return sendJson(res, 200, {
        approved: null,
        working: null,
        approvedSummary: null,
        workingSummary: null,
        canEdit: true,
        canDecide: true,
        campaign: { id: c.id, name: c.name, status: c.status },
        history: [],
      });
    }
    if (method === 'GET' && /^\/marketing\/campaigns\/[^/]+\/channel-plans$/.test(path)) {
      return sendJson(res, 200, []);
    }
    if (method === 'GET' && /^\/marketing\/campaigns\/[^/]+$/.test(path)) {
      const cid = path.split('/')[3];
      const c = state.campaigns.find((x) => x.id === cid) ?? state.campaigns[0];
      return sendJson(res, 200, c);
    }
    if (method === 'POST' && path.startsWith('/marketing/campaigns/')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/products')) {
      return sendJson(res, 200, [
        { id: 'prod-1', code: 'RESPI-01', name: 'RespiCare Dx', lifecycle: 'ACTIVE' },
      ]);
    }
    if (is('GET', '/marketing/products/synthetic-price-proposals')) {
      return sendJson(res, 200, { proposals: [] });
    }
    if (method === 'GET' && /^\/marketing\/journeys\/[^/]+$/.test(path)) {
      return sendJson(res, 200, buildJourney(path.split('/')[3]));
    }

    if (is('GET', '/marketing/publications/editorial-calendar/brands')) {
      return sendJson(res, 200, { brands: [{ id: BRAND_ID, name: BRAND_NAME }] });
    }
    if (is('GET', '/marketing/publications/editorial-calendar')) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        brandId: url.searchParams.get('brandId') ?? BRAND_ID,
        start: url.searchParams.get('start') ?? '2026-12-01',
        end: url.searchParams.get('end') ?? '2026-12-31',
        asOf: NOW,
        spacingMinutes: Number(url.searchParams.get('spacingMinutes') ?? 60),
        scheduleChanged: false,
        externalEffectsAuthorized: false,
        engagementOptimizationVerified: false,
        providerOptimizationVerified: false,
        entries: [],
        conflicts: [],
        suggestions: [],
        pendingMoves: [],
      });
    }

    if (is('GET', '/marketing/events')) {
      return sendJson(res, 200, {
        currency: 'USD',
        events: [
          {
            id: 'evt-1',
            version: 1,
            status: 'PLANNED',
            title: 'MENA Pulmonology Webinar',
            eventType: 'WEBINAR',
            purpose: 'HCP CME session',
            audience: 'Pulmonologists',
            venue: 'Virtual',
            virtual: true,
            startsAt: '2027-01-15T14:00:00.000Z',
            endsAt: '2027-01-15T16:00:00.000Z',
            timeZone: 'Africa/Cairo',
            capacity: 200,
            currency: 'USD',
            goals: { leads: 80, meetings: 12, attendance: 120, pipelineMinor: 0 },
            budget: [],
            checklist: [],
            runOfShow: [],
            registered: 45,
            waitlisted: 0,
            checkedIn: 0,
            consentedLeadCount: 38,
            roi: null,
          },
        ],
        vendors: [],
        registrations: [],
        creators: [],
        communications: [],
        users: [{ id: 'sanctuary-admin', name: 'Admin User' }],
      });
    }
    if (is('GET', '/marketing/events/handoffs')) {
      return sendJson(res, 200, {
        handoffs: [],
        templates: [{ id: 'tpl-evt', kind: 'EVENT', tasks: [['Follow-up email', 2]] }],
        regulated: true,
        registrations: [],
        users: [{ id: 'sanctuary-admin', name: 'Admin User' }],
        allocations: [{ id: 'line-1', name: 'HCP Education' }],
      });
    }
    if (
      method === 'POST' &&
      (path.startsWith('/marketing/events') ||
        path.startsWith('/marketing/creators') ||
        path.startsWith('/marketing/internal-comms'))
    ) {
      return sendJson(res, 200, { ok: true, id: `evt-${Date.now()}` });
    }

    if (is('GET', '/marketing/field')) {
      return sendJson(res, 200, {
        currency: 'USD',
        stocks: [],
        recalls: [],
        placements: [],
        claims: [],
        trade: [],
        products: [{ id: 'prod-1', name: 'RespiCare Dx' }],
      });
    }
    if (is('GET', '/marketing/field/handoffs')) {
      return sendJson(res, 200, {
        handoffs: [],
        templates: [],
        regulated: true,
        users: [{ id: 'sanctuary-admin', name: 'Admin User' }],
        allocations: [{ id: 'line-1', name: 'HCP Education' }],
      });
    }
    if (method === 'GET' && /^\/marketing\/field\/cofund\/[^/]+\/invoices$/.test(path)) {
      return sendJson(res, 200, {
        claimVersion: 1,
        status: 'DRAFT',
        createdBy: 'sanctuary-admin',
        claimMinor: 50000,
        currency: 'USD',
        allocations: [],
        candidates: [],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/field')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/engagements')) {
      return sendJson(res, 200, {
        currency: 'USD',
        engagements: [
          {
            id: 'eng-1',
            version: 1,
            status: 'DRAFT',
            engagementType: 'ADVISORY_BOARD',
            professional: {
              name: 'Dr. Layla Mansour',
              specialty: 'Pulmonology',
              institution: 'Cairo Medical Center',
              country: 'EG',
            },
            purpose: 'Clinical guidelines review',
            deliverables: 'Advisory summary',
            fmvRef: 'FMV-2026-EG',
            compensationMinor: 150000,
            currency: 'USD',
            plannedDate: '2027-01-20',
            deliveryEvidence: null,
          },
        ],
      });
    }
    if (is('GET', '/marketing/engagements/handoffs')) {
      return sendJson(res, 200, {
        handoffs: [],
        templates: [],
        regulated: true,
        users: [{ id: 'sanctuary-admin', name: 'Admin User' }],
        allocations: [{ id: 'line-1', name: 'HCP Education' }],
      });
    }
    if (is('GET', '/marketing/engagements/transparency-summary')) {
      return sendJson(res, 200, { count: 1, totalMinor: 150000, currency: 'USD' });
    }
    if (is('POST', '/marketing/engagements/disclosure')) {
      return sendJson(res, 200, {
        filename: 'disclosure.csv',
        csv: 'id,professional\neng-1,Dr. Layla Mansour\n',
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/engagements')) {
      return sendJson(res, 200, { ok: true });
    }

    // ── Journey 03: Create & Review ───────────────────────────────────────────
    if (is('GET', '/marketing/brand-voice')) {
      return sendJson(res, 200, {
        approved: {
          id: 'bv-1',
          version: 1,
          status: 'APPROVED',
          submittedBy: 'sanctuary-reviewer',
          content: {
            personality: 'Calm clinical authority',
            traits: { warmth: 70, formality: 65 },
            preferredWords: ['evidence-backed', 'clinical'],
            bannedWords: ['miracle', 'guaranteed'],
            examples: [],
          },
        },
        working: null,
        history: [{ version: 1 }],
        canEdit: true,
        canDecide: true,
      });
    }
    if (
      is('GET', '/marketing/brand-voice/guidelines') ||
      (method === 'GET' && /^\/marketing\/brand-voice\/guidelines\/[^/]+$/.test(path))
    ) {
      return sendJson(res, 200, {
        brands: [{ id: BRAND_ID, name: BRAND_NAME }],
        voice: { version: 1, scopeKey: 'org' },
        export: { html: '<p>Brand voice guidelines</p>', markdown: '# Brand voice guidelines' },
      });
    }
    if (is('GET', '/marketing/brand-voice/examples')) {
      return sendJson(res, 200, { examples: [] });
    }
    if (is('GET', '/marketing/brand/policies')) {
      return sendJson(res, 200, {
        brands: [{ id: BRAND_ID, name: BRAND_NAME }],
        claims: [],
        sources: [{ id: 'doc-1', title: 'Clinical Evidence Summary' }],
        profile: { approved: null, working: null, history: [] },
      });
    }
    if (is('GET', '/marketing/brand/active')) {
      return sendJson(res, 200, { version: 1, status: 'APPROVED' });
    }
    if (is('GET', '/marketing/brand/revisions')) {
      return sendJson(res, 200, []);
    }
    if (method === 'POST' && (path.startsWith('/marketing/brand-voice') || path.startsWith('/marketing/brand/'))) {
      return sendJson(res, 200, { ok: true, score: 88 });
    }

    if (is('GET', '/marketing/templates')) {
      return sendJson(res, 200, {
        items: [
          {
            id: 'tpl-1',
            version: 1,
            title: 'Clinical Social Card',
            status: 'APPROVED',
            createdBy: 'sanctuary-admin',
            slots: [{ layer: 'headline', type: 'TEXT', maxLength: 80 }],
            formats: ['SQUARE', 'PORTRAIT'],
            locales: ['en', 'ar'],
          },
        ],
        revisions: [],
        rights: [],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/templates')) {
      return sendJson(res, 200, { ok: true, id: `tpl-${Date.now()}` });
    }

    if (is('GET', '/marketing/drafts')) {
      return sendJson(res, 200, { organizationId: ORG_ID, drafts: state.drafts });
    }
    if (is('POST', '/marketing/drafts/generate')) {
      const created = {
        id: `draft-${state.drafts.length + 1}`,
        kind: body.kind ?? 'SOCIAL_POST',
        channel: body.channel ?? 'LINKEDIN',
        language: body.language ?? 'en',
        title: body.title ?? 'Generated Sanctuary Draft',
        status: 'DRAFT',
        source: 'TEMPLATE',
        brandId: body.brandId ?? BRAND_ID,
        brandPolicyPin: null,
        content: {
          headline: body.brief ? String(body.brief).slice(0, 60) : 'Draft headline',
          body: String(body.brief ?? 'Template draft body.'),
          cta: 'Learn more',
          hashtags: [],
        },
        qualityFlags: [],
        blockers: 0,
        brief: String(body.brief ?? ''),
        version: 1,
        updatedAt: new Date().toISOString(),
        requiresHumanReview: true,
        published: false,
      };
      state.drafts.unshift(created);
      return sendJson(res, 201, created);
    }
    if (method === 'POST' && path.startsWith('/marketing/drafts/')) {
      return sendJson(res, 200, { ok: true });
    }
    if (is('GET', '/marketing/ai/status')) {
      return sendJson(res, 200, {
        brandRestricted: false,
        mode: 'SIMULATED',
        realModel: false,
        label: 'Simulated template mode',
        brands: [{ id: BRAND_ID, name: BRAND_NAME }],
        budget: { limitUsd: 500, estimatedSpentUsd: 42.5 },
      });
    }
    if (is('GET', '/marketing/copy-variants')) {
      return sendJson(res, 200, {
        campaigns: state.campaigns.map((c) => ({ id: c.id, name: c.name })),
        items: [],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/copy-variants')) {
      return sendJson(res, 201, { id: `copy-${Date.now()}`, version: 1, status: 'DRAFT' });
    }

    if (is('GET', '/marketing/assets')) {
      return sendJson(res, 200, [
        { id: 'asset-1', brandId: BRAND_ID, title: 'Q1 Clinical Infographic', version: 1, status: 'DRAFT' },
      ]);
    }
    if (method === 'GET' && /^\/marketing\/assets\/revisions\/[^/]+\/offline-preview$/.test(path)) {
      return sendJson(res, 200, {
        assetId: 'asset-1',
        revisionId: path.split('/')[4],
        version: 1,
        current: true,
        editableCopy: 'Editable offline source copy',
        imageDataUrl: PREVIEW_PNG,
        renditionDigest: 'sha256:sanctuary-offline',
        offlineOnly: true,
      });
    }
    if (method === 'GET' && /^\/marketing\/assets\/[^/]+$/.test(path)) {
      return sendJson(res, 200, {
        id: path.split('/')[3],
        brandId: BRAND_ID,
        title: 'Q1 Clinical Infographic',
        version: 1,
        status: 'DRAFT',
        revisions: [
          {
            id: 'rev-1',
            version: 1,
            sourceKind: 'LAYERED',
            renditionDigest: 'sha256:sanctuary-offline',
            offlinePreviewAvailable: true,
            layeredPreviewAvailable: true,
            rightsReviewedAt: null,
          },
        ],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/assets')) {
      return sendJson(res, 200, { ok: true, revisionId: 'rev-1', assetId: 'asset-1' });
    }
    if (is('GET', '/marketing/repurposing')) {
      return sendJson(res, 200, {
        items: [],
        revisions: [],
        rights: [],
        claims: [{ id: 'claim-1', name: 'Clinically validated specificity' }],
      });
    }
    if (is('GET', '/marketing/repurposing/series')) {
      return sendJson(res, 200, { plans: [] });
    }
    if (method === 'POST' && path.startsWith('/marketing/repurposing')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/collateral')) {
      return sendJson(res, 200, {
        formats: [
          { id: 'A4_BROCHURE', width: 2480, height: 3508 },
          { id: 'DECK_16_9', width: 1920, height: 1080 },
        ],
        brands: [{ id: BRAND_ID, name: BRAND_NAME }],
        documents: [
          {
            id: 'col-1',
            version: 1,
            brandId: BRAND_ID,
            title: 'HCP Product Brochure',
            format: 'A4_BROCHURE',
            locale: 'en',
            market: 'EG',
            audience: 'HCP',
            status: 'DRAFT',
            content: {
              headline: 'Precision Diagnostics',
              body: 'Validated protocol overview.',
              bullets: ['Peer-reviewed'],
              footer: 'For healthcare professionals',
            },
          },
        ],
      });
    }
    if (method === 'GET' && /^\/marketing\/collateral\/[^/]+\/(compliance|preview)$/.test(path)) {
      return sendJson(res, 200, { ok: true, checks: [] });
    }
    if (method === 'POST' && path.startsWith('/marketing/collateral')) {
      return sendJson(res, 200, { ok: true });
    }
    if (is('GET', '/marketing/renders')) {
      return sendJson(res, 200, { renders: [] });
    }
    if (method === 'POST' && path.startsWith('/marketing/renders')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/media/edit-proposals')) {
      return sendJson(res, 200, {
        revisions: [
          {
            id: 'rev-1',
            version: 1,
            asset: { title: 'Q1 Clinical Infographic' },
            rightsExpiresAt: '2027-12-31T00:00:00.000Z',
          },
        ],
        proposals: [],
      });
    }
    if (is('GET', '/marketing/media/evidence')) {
      return sendJson(res, 200, []);
    }
    if (method === 'POST' && path.startsWith('/marketing/media/')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/motion')) {
      return sendJson(res, 200, {
        projects: [],
        jobs: [],
        tracks: [],
        brands: [{ id: BRAND_ID, name: BRAND_NAME }],
        images: [{ id: 'img-1', label: 'Clinical Hero' }],
        rights: [{ id: 'ugc-1', kind: 'MUSIC', title: 'Ambient Score License' }],
        templates: [{ id: 'tpl-basic', label: 'Clinical Explainer', slots: ['headline', 'body'] }],
        formats: [{ id: 'MP4_16_9', label: '16:9 HD', width: 1920, height: 1080 }],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/motion')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/localization')) {
      return sendJson(res, 200, {
        items: [],
        revisions: [],
        rights: [],
        claims: [{ id: 'claim-1', name: 'Clinically validated specificity' }],
      });
    }
    if (is('GET', '/marketing/localization/memory')) {
      return sendJson(res, 200, {
        entries: [
          {
            id: 'tm-1',
            sourceLocale: 'en',
            targetLocale: 'ar',
            sourcePhrase: 'Clinical evidence',
            targetPhrase: 'الأدلة السريرية',
            market: 'EG',
          },
        ],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/localization')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/ugc')) {
      return sendJson(res, 200, {
        items: [
          {
            id: 'ugc-1',
            version: 1,
            kind: 'PHOTO',
            title: 'Conference Keynote Photo',
            creator: 'Dr. Karim',
            status: 'GRANTED',
            effectiveStatus: 'GRANTED',
            expiresAt: '2027-06-30T00:00:00.000Z',
            rights: { channels: ['SOCIAL'], territories: ['EG', 'SA'] },
          },
        ],
        CAMPAIGN: state.campaigns.map((c) => ({ id: c.id, name: c.name })),
        ASSET: [{ id: 'asset-1', name: 'Q1 Clinical Infographic' }],
        COLLATERAL: [{ id: 'col-1', name: 'HCP Product Brochure' }],
      });
    }
    if (is('GET', '/marketing/ugc/acquisitions')) {
      return sendJson(res, 200, {
        rights: [{ id: 'ugc-1', title: 'Conference Keynote Photo', version: 1 }],
        acquisitions: [],
      });
    }
    if (is('GET', '/marketing/ugc/advocacy')) {
      return sendJson(res, 200, {
        programs: [],
        members: [{ id: 'sanctuary-admin', name: 'Admin User' }],
      });
    }
    if (method === 'GET' && /^\/marketing\/ugc\/[^/]+\/where-used$/.test(path)) {
      return sendJson(res, 200, { uses: [] });
    }
    if (method === 'POST' && path.startsWith('/marketing/ugc')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/compliance/materials')) {
      return sendJson(res, 200, {
        materials: [
          {
            id: 'mat-1',
            title: 'RespiCare Clinical Monograph',
            jurisdiction: 'EG',
            productType: 'MEDICAL_DEVICE',
            audience: 'PROFESSIONAL',
            status: 'READY_FOR_REVIEW',
            version: 1,
            approvalCode: null,
            expiresAt: null,
            submittedBy: 'sanctuary-admin',
            content: {
              headline: 'RespiCare Monograph',
              body: 'Peer-reviewed sensitivity data.',
              claims: [],
              sections: {},
            },
            checks: { results: [], verdict: 'PASS', blockers: 0, needsHuman: 1 },
          },
        ],
      });
    }
    if (is('GET', '/marketing/compliance/claims')) {
      return sendJson(res, 200, {
        references: [
          {
            id: 'ref-1',
            claimText: '98.2% clinical specificity',
            referenceType: 'STUDY',
            citation: 'J. Resp. Med. 2025;14(2):112',
            validUntil: '2027-12-31',
            status: 'ACTIVE',
            expired: false,
          },
        ],
      });
    }
    if (is('GET', '/marketing/compliance/rulebooks')) {
      return sendJson(res, 200, {
        rulebooks: [
          {
            id: 'rb-1',
            scopeKey: 'EG:MEDICAL_DEVICE:PROFESSIONAL',
            version: 1,
            status: 'APPROVED',
            name: 'Egypt Medical Device HCP Rules',
            validatedBy: 'Regulatory Affairs',
            checks: 12,
          },
        ],
      });
    }
    if (is('GET', '/marketing/compliance/rulebooks/starters')) {
      return sendJson(res, 200, {
        templates: [
          {
            name: 'GCC Healthcare Starter',
            jurisdiction: 'SA',
            productType: 'MEDICAL_DEVICE',
            audience: 'PROFESSIONAL',
            scopeKey: 'SA:MEDICAL_DEVICE:PROFESSIONAL',
            sourceNotes: 'SFDA baseline',
          },
        ],
      });
    }
    if (is('GET', '/marketing/compliance/submissions')) {
      return sendJson(res, 200, { submissions: [] });
    }
    if (method === 'GET' && /^\/marketing\/compliance\/materials\/[^/]+\/annotations$/.test(path)) {
      return sendJson(res, 200, {
        currentRound: 1,
        summary: { rounds: 1, open: 0, openMustFix: 0, approvable: true },
        annotations: [],
      });
    }
    if (is('POST', '/marketing/compliance/check')) {
      return sendJson(res, 201, {
        certifiesCompliance: false,
        verdict: 'NEEDS_REVIEW',
        blockers: 0,
        needsHuman: 1,
        results: [],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/compliance/')) {
      return sendJson(res, 200, { ok: true });
    }

    // ── Journey 04: Approve & Publish ─────────────────────────────────────────
    if (is('GET', '/marketing/approvals/pending')) {
      return sendJson(res, 200, {
        items: state.approvals,
        brands: [{ id: BRAND_ID, name: BRAND_NAME }],
        objectTypes: ['CAMPAIGN', 'CREATIVE', 'PUBLICATION'],
        nextCursor: null,
      });
    }
    if (is('GET', '/marketing/approvals/delegations')) {
      return sendJson(res, 200, []);
    }
    if (is('GET', '/marketing/approvals/my-workflow-requests')) {
      return sendJson(res, 200, []);
    }
    if (is('POST', '/marketing/approvals/decide')) {
      state.approvals = state.approvals.filter((a) => a.id !== body.approvalId);
      return sendJson(res, 200, { decision: body.decision ?? 'APPROVED' });
    }
    if (is('POST', '/marketing/approvals/delegations')) {
      return sendJson(res, 201, { id: `del-${Date.now()}`, ...body });
    }

    if (is('GET', '/marketing/publications')) {
      return sendJson(res, 200, [
        {
          id: 'pub-1',
          campaignId: 'camp-1',
          approvalId: 'appr-1',
          status: 'PLANNED',
          channel: 'LINKEDIN',
          scheduledAt: '2026-12-20T10:00:00.000Z',
          version: 1,
        },
      ]);
    }
    if (is('GET', '/marketing/publications/creative-choices')) {
      return sendJson(res, 200, [
        { id: 'appr-creative-1', name: 'Q1 Clinical Infographic (approved)' },
      ]);
    }
    if (method === 'GET' && /^\/marketing\/publications\/[^/]+(\/[a-z-]+)?$/.test(path)) {
      return sendJson(res, 200, {
        id: path.split('/')[3],
        status: 'PLANNED',
        version: 1,
        externalReady: false,
        releaseBlocked: true,
        reservationPresent: false,
        externalEffectsAuthorized: false,
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/publications')) {
      return sendJson(res, 200, {
        id: `pub-${Date.now()}`,
        status: 'PREPARED',
        externalEffectsAuthorized: false,
      });
    }

    if (is('GET', '/marketing/social/cases')) {
      return sendJson(res, 200, {
        summary: {
          asOf: NOW,
          activeCount: 1,
          overdueCount: 0,
          escalatedCount: 0,
          withoutDeadlineCount: 0,
          byPriority: [],
        },
        cases: [
          {
            caseId: 'case-1',
            brandId: BRAND_ID,
            discussionId: 'disc-1',
            disposition: 'MONITOR',
            priority: 'NORMAL',
            status: 'OPEN',
            version: 1,
            summary: 'Clinician asked about study sample size',
          },
        ],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/social/')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/audience/synthetic-contacts')) {
      return sendJson(res, 200, [
        {
          contactId: 'contact-1',
          syntheticRecipientRef: 'sim-hcp-001@simulated.invalid',
          latestSimulatedConsent: 'OPTED_IN',
        },
      ]);
    }
    if (is('GET', '/marketing/audience/message-rehearsals')) {
      return sendJson(res, 200, []);
    }
    if (is('GET', '/marketing/email/simulations')) {
      return sendJson(res, 200, []);
    }
    if (is('GET', '/marketing/loyalty/ledger')) {
      return sendJson(res, 200, { debits: 0, credits: 500, outstandingPoints: 500, rewards: [] });
    }
    if (is('POST', '/marketing/education/preview')) {
      return sendJson(res, 200, { segment: body.segment ?? 'HCP', steps: [], sendAuthorized: false });
    }
    if (
      method === 'POST' &&
      (path.startsWith('/marketing/audience/') ||
        path.startsWith('/marketing/email/') ||
        path.startsWith('/marketing/loyalty/') ||
        path.startsWith('/marketing/education/'))
    ) {
      return sendJson(res, 200, { ok: true, sendAuthorized: false });
    }

    if (is('GET', '/marketing/ads')) {
      return sendJson(res, 200, {
        currency: 'USD',
        fixture: {
          totals: {
            spendMinor: 1200000,
            impressions: 45000,
            clicks: 1350,
            conversions: 64,
            qualifiedLeads: 28,
          },
          plannedMinor: 2000000,
          ctr: 0.03,
          spendPacing: 0.6,
          creativeFatigue: false,
          overBudget: false,
          simulated: true,
        },
        proposals: [],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/ads')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/web')) {
      return sendJson(res, 200, {
        snapshots: [
          {
            id: 'snap-1',
            version: 1,
            url: 'https://medsol.example/respicare',
            findings: { findings: ['MISSING_META_DESCRIPTION'] },
            taskId: null,
            createdAt: '2026-12-05T14:00:00.000Z',
          },
        ],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/web')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/leads')) {
      return sendJson(res, 200, {
        leads: [
          {
            id: 'lead-1',
            version: 1,
            name: 'Dr. Omar Hassan',
            email: 'omar@clinic.invalid',
            company: 'Nile Chest Clinic',
            source: 'WEBINAR',
            stage: 'MQL',
            dueAt: '2026-12-12T12:00:00.000Z',
            overdue: false,
            consentEvidence: 'CONSENT-2026-01',
            handoff: null,
            feedback: null,
          },
        ],
        users: [{ id: 'sanctuary-admin', name: 'Admin User' }],
        registrations: [{ id: 'reg-1', name: 'Dr. Omar Hassan' }],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/leads')) {
      return sendJson(res, 200, { ok: true });
    }

    // ── Journey 05: Measure & Insights ────────────────────────────────────────
    if (is('GET', '/marketing/performance/observations')) {
      return sendJson(res, 200, [
        {
          id: 'obs-1',
          campaignId: 'camp-1',
          metricKey: 'LEADS',
          value: '48',
          currency: null,
          status: 'REVIEWED',
          sourceReference: 'MANUAL_EXPORT',
          submittedBy: 'sanctuary-admin',
        },
      ]);
    }
    if (method === 'GET' && /^\/marketing\/performance\/campaigns\/[^/]+$/.test(path)) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        status: 'REPORTED',
        campaign: { id: 'camp-1', name: 'Q1 Respiratory Awareness', code: 'RESP-Q1' },
        observations: [],
        monetaryReconciliation: {
          status: 'MATCHED',
          matchedGroups: 1,
          incompleteGroups: 0,
          currencyConflictGroups: 0,
          unknownCurrencyRows: 0,
          currencies: [],
        },
      });
    }
    if (is('GET', '/marketing/performance/forms')) {
      return sendJson(res, 200, { forms: [], submissions: [], qualifications: [] });
    }
    if (method === 'POST' && path.startsWith('/marketing/performance/')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/reports')) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        reports: [
          {
            id: 'campaign-summary',
            title: 'Campaign summary',
            description: 'Campaign status and reviewed metrics',
            permission: 'reports:view',
            maxDays: 90,
            params: ['status'],
            simulated: false,
          },
          {
            id: 'approval-sla',
            title: 'Approval turnaround',
            description: 'Pending and decided approvals',
            permission: 'reports:view',
            maxDays: 90,
            params: [],
            simulated: false,
          },
        ],
      });
    }
    if (is('GET', '/marketing/reports/templates')) {
      return sendJson(res, 200, { templates: [] });
    }
    if (is('GET', '/marketing/reports/schedules')) {
      return sendJson(res, 200, { schedules: [] });
    }
    if (method === 'GET' && /^\/marketing\/reports\/[^/]+\/csv$/.test(path)) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        filename: 'report.csv',
        csv: 'Campaign,Status\nQ1 Respiratory Awareness,APPROVAL_PENDING\n',
      });
    }
    if (method === 'GET' && /^\/marketing\/reports\/[^/]+$/.test(path)) {
      const reportId = path.split('/')[3];
      return sendJson(res, 200, {
        reportId,
        title: 'Campaign summary',
        organizationId: ORG_ID,
        generatedAt: NOW,
        from: '2026-11-06',
        to: '2026-12-06',
        columns: [
          { key: 'name', label: 'Campaign' },
          { key: 'status', label: 'Status' },
        ],
        rows: [{ name: 'Q1 Respiratory Awareness', status: 'APPROVAL_PENDING' }],
        summary: { total: 1 },
        simulated: false,
        notes: [],
        truncated: false,
        mutatesState: false,
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/reports')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/trends')) {
      return sendJson(res, 200, {
        note: 'Manual & reviewed observations only.',
        cards: [
          {
            subject: 'Point-of-care spirometry',
            velocityPct: 34,
            status: 'RISING',
            relevance: 0.88,
            relevanceTerms: ['respiratory'],
            safetyFlags: [],
            actBy: '2026-12-28',
            sources: ['PubMed'],
            observations: 4,
          },
        ],
      });
    }
    if (is('GET', '/marketing/competitors')) {
      return sendJson(res, 200, {
        own: { name: 'MedSol Sanctuary Labs', metrics: { shareOfVoice: 28 } },
        competitors: [
          {
            competitor: 'BioMetric Corp',
            observedAt: '2026-12-01',
            metrics: { shareOfVoice: 31 },
            source: 'Field audit',
            gaps: ['Arabic CME webinars'],
            responseIdeas: ['Publish bilingual clinical guide'],
          },
        ],
        note: 'Human-recorded benchmarks',
        knownCompetitors: ['BioMetric Corp'],
      });
    }
    if (is('GET', '/marketing/work/trend-reviews')) {
      return sendJson(res, 200, {
        reviewers: [{ id: 'sanctuary-reviewer', name: 'Reviewer User' }],
        reviews: [],
      });
    }
    if (is('GET', '/marketing/trends/baselines')) {
      return sendJson(res, 200, {
        baselines: [
          {
            subject: 'Point-of-care spirometry',
            metric: 'mentions',
            source: 'PubMed',
            sampleCount: 6,
            latest: 14,
            mean: 10.5,
            sd: 2.1,
            anomaly: false,
          },
        ],
      });
    }
    if (method === 'POST' && (path.startsWith('/marketing/trends') || path.startsWith('/marketing/competitors'))) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/learning/trends')) {
      return sendJson(res, 200, {
        organizationId: ORG_ID,
        asOf: NOW,
        processed: 3,
        registryWindowCappedAt: 200,
        independentVerification: false,
        externalPublishingEnabled: false,
        topics: [
          {
            topic: 'MENA Diagnostic Guidelines',
            sector: 'Healthcare',
            evidenceCount: 3,
            recentSignals90Days: 3,
            distinctSourceHosts: 2,
            lastObservedAt: '2026-12-04T00:00:00.000Z',
            ageDays: 2,
            freshness: 'OBSERVED_WITHIN_90_DAYS',
            sourceCoverage: 'MULTIPLE_SOURCE_HOSTS',
            priority: 'RESEARCH_PRIORITY',
            evidence: [
              {
                signalId: 'sig-1',
                title: 'Regional Pulmonology Update',
                url: 'https://example.invalid/update',
                publishedAt: '2026-12-04',
              },
            ],
            inferenceAuthorized: false,
            marketShareVerified: false,
            marketSizingVerified: false,
          },
        ],
      });
    }
    if (is('GET', '/marketing/learning/watches')) {
      return sendJson(res, 200, {
        watches: [],
        automaticExecutionEnabled: false,
        externalAcquisitionEnabled: false,
      });
    }
    if (is('GET', '/marketing/learning/knowledge')) {
      return sendJson(res, 200, [
        {
          id: 'lk-1',
          sourceKey: 'clinical-brief',
          title: 'Clinical Evidence Summary 2026',
          status: 'REVIEWED',
          accessMode: 'AGENTS_AND_REVIEWERS',
          agentScope: ['MKT-SCI-001'],
        },
      ]);
    }
    if (is('GET', '/marketing/learning/memories')) {
      return sendJson(res, 200, []);
    }
    if (is('GET', '/marketing/learning/signals')) {
      return sendJson(res, 200, []);
    }
    if (is('GET', '/marketing/learning/proposals')) {
      return sendJson(res, 200, []);
    }
    if (method === 'POST' && path.startsWith('/marketing/learning/')) {
      return sendJson(res, 200, { id: `learn-${Date.now()}`, status: 'PENDING_REVIEW' });
    }

    if (is('GET', '/marketing/knowledge/documents')) {
      return sendJson(res, 200, {
        documents: [
          {
            id: 'kdoc-1',
            title: 'Clinical Evidence Summary 2026',
            status: 'REVIEWED',
            createdBy: 'sanctuary-admin',
            agentScope: ['MKT-SCI-001'],
            expiresAt: '2027-12-31T00:00:00.000Z',
          },
        ],
      });
    }
    if (is('GET', '/marketing/knowledge/documents/vault')) {
      return sendJson(res, 200, {
        documents: [
          {
            id: 'vdoc-1',
            name: 'respicare-spec.pdf',
            mime: 'application/pdf',
            size: 245000,
            status: 'REVIEWED',
            version: 1,
            review: { status: 'APPROVED', expiresAt: '2027-12-31T00:00:00.000Z' },
          },
        ],
      });
    }
    if (is('GET', '/marketing/knowledge/conflicts')) {
      return sendJson(res, 200, {
        facts: [],
        relations: [],
        sources: [{ id: 'kdoc-1', title: 'Clinical Evidence Summary 2026' }],
      });
    }
    if (is('GET', '/marketing/knowledge/studio')) {
      return sendJson(res, 200, {
        reviewQueue: 1,
        corpus: [
          {
            id: 'kdoc-1',
            title: 'Clinical Evidence Summary 2026',
            agentScope: ['MKT-SCI-001'],
            expiresAt: '2027-12-31T00:00:00.000Z',
          },
        ],
        teachingExamples: [],
        profiles: [],
        skills: [],
        conflictHolds: 0,
        windowCapped: false,
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/knowledge/')) {
      return sendJson(res, 200, { ok: true });
    }

    // ── Journey 06: AI & Governance ───────────────────────────────────────────
    if (is('GET', '/marketing/agents')) {
      return sendJson(res, 200, [
        {
          id: 'MKT-SCI-001',
          name: 'Scientific Content Specialist',
          capabilities: ['DRAFT_COPY', 'EVIDENCE_REVIEW'],
        },
        {
          id: 'MKT-OPS-001',
          name: 'Operations Specialist',
          capabilities: ['READINESS_AUDIT'],
        },
      ]);
    }
    if (is('GET', '/marketing/agents/sla')) {
      return sendJson(res, 200, {
        currency: 'USD',
        organizationCurrency: 'USD',
        rateDate: '2026-12-06',
        days: Number(url.searchParams.get('days') ?? 30),
        targetMinutes: 15,
        sampled: false,
        agents: [
          {
            agentId: 'MKT-SCI-001',
            name: 'Scientific Content Specialist',
            runs: 12,
            completed: 11,
            failed: 1,
            open: 0,
            stuck: 0,
            withinTarget: 11,
            missedTarget: 1,
            onTimeRate: 0.92,
            p50Ms: 240000,
            p95Ms: 620000,
            spend: { settledRuns: 11, estimatedMicros: '4200000' },
          },
        ],
        budget: { limitMicros: '50000000', reservedMicros: '1000000', spentMicros: '4200000' },
      });
    }
    if (is('GET', '/marketing/agents/workforce-runtime')) {
      return sendJson(res, 200, {
        days: Number(url.searchParams.get('days') ?? 30),
        canReadCost: true,
        agents: [
          {
            agentId: 'MKT-SCI-001',
            name: 'Scientific Content Specialist',
            recorded: 12,
            completed: 11,
            blocked: 0,
            failed: 1,
            running: 0,
            other: 0,
            cost: { settledRequests: 11, estimatedMicros: '4200000', verifiedMicros: '4100000' },
          },
        ],
      });
    }
    if (is('GET', '/marketing/agents/runtime-studio')) {
      return sendJson(res, 200, {
        roster: [
          { id: 'MKT-SCI-001', name: 'Scientific Content Specialist', capabilities: ['DRAFT_COPY'] },
        ],
        policies: [],
        rollouts: [],
        evaluations: [],
        skills: [],
        teaching: [],
        profiles: [{ id: 'prof-1', displayName: 'Clinical Writer', agentId: 'MKT-SCI-001' }],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/agents/')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/brain/wiring')) {
      return sendJson(res, 200, {
        createsAgents: false,
        agents: [
          { id: 'MKT-SCI-001', name: 'Scientific Content Specialist' },
          { id: 'MKT-OPS-001', name: 'Operations Specialist' },
        ],
        brains: [
          {
            id: 'brain-marketing',
            name: 'Marketing Brain',
            canonicalAgentName: 'MKT-BRAIN-001',
            hooks: [
              {
                id: 'hook-1',
                agentId: 'MKT-SCI-001',
                trigger: 'ON_REQUEST',
                blueprintIds: ['bp-campaign'],
                description: 'Draft clinical brief',
              },
            ],
          },
        ],
        coverage: [
          { id: 'E06', name: 'Campaign Strategy', state: 'WIRED', wired: true, hooks: ['hook-1'] },
        ],
        summary: { hooks: 1, targets: 1, wired: 1, partial: 0 },
      });
    }
    if (is('GET', '/marketing/brain/runs')) {
      return sendJson(res, 200, [
        {
          id: 'brun-1',
          status: 'COMPLETED',
          createdAt: '2026-12-06T09:00:00.000Z',
          updatedAt: '2026-12-06T09:04:00.000Z',
        },
      ]);
    }
    if (method === 'GET' && /^\/marketing\/brain\/runs\/[^/]+$/.test(path)) {
      return sendJson(res, 200, {
        id: path.split('/')[4],
        status: 'COMPLETED',
        steps: [{ id: 'st-1', name: 'Research', status: 'COMPLETED' }],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/brain/')) {
      return sendJson(res, 200, { id: 'brun-new', status: 'COMPLETED' });
    }

    if (is('GET', '/marketing/workforce')) {
      return sendJson(res, 200, {
        profiles: [
          {
            id: 'prof-1',
            version: 1,
            status: 'ACTIVE',
            agentId: 'MKT-SCI-001',
            displayName: 'Clinical Writer',
            instructions: 'Cite peer-reviewed sources only.',
            createdBy: 'sanctuary-admin',
          },
        ],
        examples: [],
        threads: [],
        messages: [],
        runs: [],
      });
    }
    if (is('GET', '/marketing/workforce/performance')) {
      return sendJson(res, 200, {
        stats: [
          {
            profileId: 'prof-1',
            name: 'Clinical Writer',
            prepared: 12,
            accepted: 11,
            costMicros: 4200000,
            source: 'INTERNAL',
          },
        ],
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/workforce')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/studio')) {
      return sendJson(res, 200, {
        drafts: [],
        releases: [],
        releasesVisible: true,
        runtime: {
          offlineDagExecutionEnabled: true,
          trustedSignerConfigured: false,
          signerKeyId: null,
        },
      });
    }
    if (is('GET', '/marketing/studio/runs')) {
      return sendJson(res, 200, { runs: [] });
    }
    if (is('GET', '/marketing/studio/kit-packages')) {
      return sendJson(res, 200, { packages: [], signerConfigured: false, signerKeyId: null });
    }
    if (method === 'POST' && path.startsWith('/marketing/studio')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/admin/users')) {
      if (isViewer) return sendJson(res, 403, { message: 'Forbidden' });
      return sendJson(res, 200, state.users);
    }
    if (is('POST', '/marketing/admin/users/invite')) {
      const invited = {
        id: `user-${state.users.length + 1}`,
        email: body.email ?? 'invited@sanctuary.invalid',
        role: 'MARKETING_MANAGER',
        roleKey: body.roleKey ?? 'marketing-manager',
        disabled: false,
        pending: true,
        lastSeen: null,
        brandScope: 'ALL',
        brandNames: [],
        invitedAt: new Date().toISOString(),
        invitationExpired: false,
      };
      state.users.push(invited);
      return sendJson(res, 201, invited);
    }
    if (is('GET', '/marketing/admin/roles')) {
      if (isViewer) return sendJson(res, 403, { message: 'Forbidden' });
      return sendJson(res, 200, { customRoles: [] });
    }
    if (is('GET', '/marketing/admin/org-structure')) {
      if (isViewer) return sendJson(res, 403, { message: 'Forbidden' });
      return sendJson(res, 200, {
        units: [
          {
            id: 'unit-1',
            name: 'Medical Marketing',
            kind: 'DEPARTMENT',
            parentId: null,
            managerUserId: 'sanctuary-admin',
            status: 'ACTIVE',
            version: 1,
            members: 3,
          },
        ],
        people: [
          {
            id: 'sanctuary-admin',
            email: 'admin@sanctuary.invalid',
            name: 'Admin User',
            role: 'ADMIN',
            orgUnitId: 'unit-1',
            managerUserId: null,
            disabled: false,
            lineManagerUserId: null,
          },
        ],
        delegations: [],
        unitKinds: ['DEPARTMENT', 'TEAM', 'REGION'],
      });
    }
    if (is('GET', '/marketing/admin/rules')) {
      if (isViewer) return sendJson(res, 403, { message: 'Forbidden' });
      return sendJson(res, 200, state.rules);
    }
    if (is('POST', '/marketing/admin/rules')) {
      const created = {
        id: `rule-${state.rules.length + 1}`,
        ruleId: `rule-${state.rules.length + 1}`,
        version: 1,
        name: body.name ?? 'New Approval Rule',
        objectType: body.objectType ?? 'CAMPAIGN',
        enabled: true,
        when: body.when ?? { minRisk: 'R1' },
        require: body.require ?? { permission: 'campaign:approve', approvals: 1, level: 1, approver: 'PERMISSION' },
      };
      state.rules.push(created);
      return sendJson(res, 201, created);
    }

    if (is('GET', '/marketing/admin/settings/claims-review')) {
      return sendJson(res, 200, { level: 'standard', reviewerRoles: [] });
    }

    if (is('GET', '/marketing/growth/revenue-brief')) {
      return sendJson(res, 200, {
        rows: [], windowDays: 30, bookedCalls: { tracked: false },
        nextSpend: { available: false }
      });
    }

    if (is('GET', '/marketing/admin/settings/schema')) {
      return sendJson(res, 200, { schema: SETTINGS_SCHEMA });
    }
    if (is('GET', '/marketing/admin/settings')) {
      const scope = url.searchParams.get('scope') ?? 'ORGANIZATION';
      const rawRef = url.searchParams.get('ref') ?? '';
      const ref = scope === 'USER' ? rawRef || actor.userId : rawRef;
      if (isViewer && scope !== 'USER') {
        return sendJson(res, 403, { message: 'Viewer cannot read organization settings' });
      }
      if (scope === 'USER' && ref !== actor.userId && isViewer) {
        return sendJson(res, 403, { message: 'Cannot read another user settings' });
      }
      const key = `${scope}:${ref}`;
      if (!state.settings[key]) {
        state.settings[key] = defaultSettings(scope);
        state.settingsVersions[key] = 1;
      }
      return sendJson(res, 200, {
        values: state.settings[key],
        version: state.settingsVersions[key] ?? 1,
        updatedAt: NOW,
        updatedBy: actor.userId,
      });
    }
    if (is('POST', '/marketing/admin/settings/update')) {
      const scope = body.scope ?? 'ORGANIZATION';
      const rawRef = body.ref ?? '';
      const ref = scope === 'USER' ? rawRef || actor.userId : rawRef;
      const key = `${scope}:${ref}`;
      if (!state.settings[key]) {
        state.settings[key] = defaultSettings(scope);
        state.settingsVersions[key] = 1;
      }
      const currentVersion = state.settingsVersions[key] ?? 1;
      if (typeof body.expectedVersion === 'number' && body.expectedVersion !== currentVersion) {
        return sendJson(res, 409, { message: 'Settings version conflict' });
      }
      const patch = body.patch && typeof body.patch === 'object' ? body.patch : {};
      state.settings[key] = { ...state.settings[key], ...patch };
      state.settingsVersions[key] = currentVersion + 1;
      state.auditRecords.unshift({
        id: `aud-${Date.now()}`,
        actorId: actor.userId,
        actorType: 'USER',
        action: 'SETTINGS_UPDATED',
        objectType: 'Settings',
        objectId: key,
        occurredAt: new Date().toISOString(),
        correlationId: `corr-${Date.now()}`,
      });
      return sendJson(res, 200, {
        values: state.settings[key],
        version: state.settingsVersions[key],
        updatedAt: new Date().toISOString(),
        updatedBy: actor.userId,
      });
    }
    if (is('GET', '/marketing/admin/sla/calendar')) {
      return sendJson(res, 200, {
        calendar: {
          version: 1,
          calendar: {
            timeZone: 'Africa/Cairo',
            windows: [{ weekday: 1, startMinute: 540, endMinute: 1020 }],
            holidays: [],
            market: 'EG',
            includeMarketObservances: true,
          },
        },
      });
    }
    if (is('GET', '/marketing/admin/subscription')) {
      return sendJson(res, 200, {
        entitlement: {
          plan: 'PILOT',
          seatLimit: 25,
          campaignLimit: 100,
          agentRunMonthlyLimit: 5000,
          version: 1,
          features: {},
        },
        occupied: state.users.length,
        campaignCount: state.campaigns.length,
      });
    }
    if (is('GET', '/marketing/admin/subscription/invoices')) {
      return sendJson(res, 200, { invoices: [] });
    }
    if (is('GET', '/marketing/admin/subscription/deletion')) {
      return sendJson(res, 200, { requests: [] });
    }
    if (is('GET', '/marketing/admin/subscription/portable-export')) {
      return sendJson(res, 200, { archives: [] });
    }

    if (is('GET', '/marketing/admin/integrations-overview')) {
      return sendJson(res, 200, {
        externalEffectsAuthorized: false,
        destinations: [
          {
            id: 'dest-1',
            provider: 'SIMULATED_SOCIAL',
            status: 'SIMULATION_ONLY',
            lastHealth: 'OK',
            simulated: true,
          },
        ],
        tools: [],
      });
    }
    if (is('GET', '/marketing/connections')) {
      return sendJson(res, 200, {
        catalog: [{ key: 'SIMULATED_SOCIAL', capability: 'SOCIAL_PUBLISH', verified: false }],
        connections: [],
      });
    }
    if (is('GET', '/marketing/ai-providers')) {
      return sendJson(res, 200, { mode: 'SIMULATION', budget: { limitUsd: 500, spentUsd: 42.5 } });
    }
    if (is('GET', '/marketing/integrations/live-connectors')) {
      return sendJson(res, 200, {
        externalEffectsAuthorized: false,
        connectors: [
          {
            id: 'meta-ads-read',
            name: 'Meta Ads Insights',
            family: 'ADS',
            effect: 'READ',
            serves: ['performance'],
            allowed: false,
            credentialConfigured: false,
            blocks: [{ code: 'DEPLOYMENT_EFFECTS_OFF', text: 'Deployment external effects are off' }],
          },
        ],
      });
    }
    if (is('GET', '/marketing/integrations')) {
      return sendJson(res, 200, []);
    }
    if (is('GET', '/marketing/integrations/catalog')) {
      return sendJson(res, 200, [
        { key: 'SIMULATED_SOCIAL', label: 'Simulated Social Sandbox', connectionLive: false },
      ]);
    }
    if (method === 'POST' && (path.startsWith('/marketing/integrations') || path.startsWith('/marketing/connections'))) {
      return sendJson(res, 200, { ok: true, destinationRef: 'internal:connected-destination/sanctuary' });
    }

    if (is('GET', '/marketing/admin/kits')) {
      return sendJson(res, 200, {
        kits: [
          {
            id: 'kit-pharma',
            name: 'Healthcare Marketing Kit',
            kind: 'INDUSTRY',
            version: 1,
            suggestedKpis: ['HCP Reach'],
            suggestedRequestTypes: ['Medical Review'],
          },
        ],
        fields: [],
        packages: [],
        services: [],
        subscription: {
          activeSeats: state.users.length,
          modelBudgetMicros: '50000000',
          spentMicros: '4200000',
          entitlementConfigured: true,
        },
      });
    }
    if (is('GET', '/marketing/admin/kits/installations')) {
      return sendJson(res, 200, {
        catalog: [{ id: 'kit-pharma', name: 'Healthcare Marketing Kit', version: 1 }],
        installations: [],
      });
    }
    if (is('GET', '/marketing/admin/imports')) {
      return sendJson(res, 200, {
        imports: [],
        fields: { CAMPAIGN: ['name', 'code'], LEAD: ['name', 'email'] },
      });
    }
    if (method === 'GET' && /^\/marketing\/custom-fields\/[^/]+$/.test(path)) {
      const objType = path.split('/')[3];
      return sendJson(res, 200, {
        definitions: [],
        objects: [{ id: 'camp-1', label: 'Q1 Respiratory Awareness', values: {}, version: 1 }],
        canEdit: true,
        label: objType,
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/custom-fields/')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/admin/audit')) {
      if (isViewer) return sendJson(res, 403, { message: 'Forbidden' });
      return sendJson(res, 200, { records: state.auditRecords, nextCursor: null });
    }
    if (is('GET', '/marketing/admin/audit/export')) {
      if (isViewer) return sendJson(res, 403, { message: 'Forbidden' });
      return sendJson(res, 200, {
        contentType: 'text/csv',
        csv: 'id,action\naud-1,WORKSPACE_LAYOUT_UPDATED\n',
        filename: 'audit.csv',
        truncated: false,
      });
    }
    if (method === 'POST' && path.startsWith('/marketing/admin/')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/quality/cases')) {
      return sendJson(res, 200, {
        cases: [
          {
            id: 'qc-1',
            kind: 'CAPA',
            title: 'Verify bilingual disclaimer placement',
            severity: 'MEDIUM',
            status: 'OPEN',
            description: 'Ensure Arabic footnote matches approved English version',
            dueAt: '2026-12-20T12:00:00.000Z',
            overdue: false,
            version: 1,
            createdBy: 'sanctuary-admin',
            nextStatuses: ['IN_PROGRESS', 'CLOSED'],
            sourceRef: 'mat-1',
          },
        ],
        summary: { open: 1, overdue: 0, safetyOpen: 0 },
        escalations: [],
      });
    }
    if (is('GET', '/marketing/quality/operations')) {
      return sendJson(res, 200, {
        cases: [
          {
            id: 'qc-1',
            version: 1,
            title: 'Verify bilingual disclaimer placement',
            status: 'OPEN',
            effectivenessDueAt: null,
            effectivenessReview: null,
          },
        ],
        procedure: [],
        campaigns: state.campaigns.map((c) => ({ id: c.id, name: c.name })),
        observedSources: ['MANUAL_EXPORT'],
      });
    }
    if (is('GET', '/marketing/work/reconciliation-schedules')) {
      return sendJson(res, 200, {
        schedules: [],
        campaigns: state.campaigns.map((c) => ({ id: c.id, name: c.name })),
      });
    }
    if (is('POST', '/marketing/quality/safety-intake')) {
      return sendJson(res, 201, { escalated: false, id: `safe-${Date.now()}` });
    }
    if (method === 'POST' && path.startsWith('/marketing/quality/')) {
      return sendJson(res, 200, { ok: true });
    }

    if (is('GET', '/marketing/command-center')) {
      return sendJson(res, 200, {
        asOf: NOW,
        health: 'HEALTHY',
        totals: { campaigns: state.campaigns.length, openIncidents: 0, activeRuns: 0 },
        incidentCoverage: { shown: 0, total: 0, truncated: false },
        workerFleet: {
          health: 'HEALTHY',
          active: 1,
          stale: 0,
          stopped: 0,
          lastHeartbeatAt: '2026-12-06T11:59:00.000Z',
          thresholdSeconds: 120,
        },
        incidents: [],
        brainRuns: [
          {
            id: 'brun-1',
            status: 'COMPLETED',
            currentAgentId: 'MKT-SCI-001',
            updatedAt: '2026-12-06T09:04:00.000Z',
          },
        ],
        modelBudget: {
          enabled: true,
          estimatedSpentMicros: '4200000',
          verifiedBilledMicros: '4100000',
          awaitingInvoiceCount: 0,
        },
        brand: { approved: true, version: 1 },
        learning: { topics: [] },
        controls: {
          externalPublishingEnabled: false,
          autonomousSkillPromotionEnabled: false,
          modelProviderEnabled: false,
        },
      });
    }
    if (method === 'GET' && /^\/marketing\/command-center\/incidents\/[^/]+$/.test(path)) {
      return sendJson(res, 200, { incidents: [], total: 0 });
    }
    if (method === 'POST' && path.startsWith('/marketing/command-center/')) {
      return sendJson(res, 200, { ok: true });
    }

    // ── Strict Unmatched Route Tracking (NEVER silently return 200 {}) ────────
    state.unmatchedRoutes.push({ method, path, query: url.search, actor: actor.userId });
    process.stderr.write(`[sanctuary-upstream] UNMATCHED ${method} ${path}${url.search}\n`);
    return sendJson(res, 404, {
      error: 'Mock route not implemented',
      method,
      path,
    });
  });

  server.listen(UPSTREAM_PORT, '127.0.0.1', () => {
    process.stdout.write(`Sanctuary mock upstream listening on http://127.0.0.1:${UPSTREAM_PORT}\n`);
  });
}
