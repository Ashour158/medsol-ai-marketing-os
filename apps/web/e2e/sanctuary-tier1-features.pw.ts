import { createHash } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { seal, SESSION_COOKIE } from '../src/lib/marketing-auth';

const ORIGIN = 'https://127.0.0.1:3453';
const UPSTREAM = 'http://127.0.0.1:3219';
const ORG_ID = 'sanctuary-org';
const SESSION_ID = '22222222-2222-4222-8222-222222222222';
const BROWSER_ONLY_KEY = createHash('sha256')
  .update('Medsol Sanctuary E2E simulation only; never a production secret')
  .digest('base64url');

type Persona = 'admin' | 'viewer' | 'brand' | 'reviewer';
const TOKENS: Record<Persona, string> = {
  admin: 'sanctuary-admin-token',
  viewer: 'sanctuary-viewer-token',
  brand: 'sanctuary-brand-token',
  reviewer: 'sanctuary-reviewer-token',
};

async function resetMock(
  request: APIRequestContext,
  seed?: { locale?: 'en' | 'ar'; enableAcceptance?: boolean; usageEnabled?: boolean },
): Promise<void> {
  const res = await request.post(`${UPSTREAM}/__reset`, { data: seed ?? {} });
  expect(res.status()).toBe(200);
}

async function authAs(page: Page, persona: Persona): Promise<void> {
  process.env.MARKETING_SESSION_SECRET ||= BROWSER_ONLY_KEY;
  const cookie = await seal(
    {
      accessToken: TOKENS[persona],
      organizationId: ORG_ID,
      sessionId: SESSION_ID,
      expiresAt: Date.now() + 3_600_000,
    },
    3600,
  );
  await page.context().clearCookies();
  await page.context().addCookies([
    {
      name: SESSION_COOKIE,
      value: cookie,
      url: ORIGIN,
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    },
  ]);
}

interface PageWatch {
  api5xx: string[];
  api404: string[];
  pageErrors: string[];
  consoleErrors: string[];
}

function watchPage(page: Page): PageWatch {
  const log: PageWatch = { api5xx: [], api404: [], pageErrors: [], consoleErrors: [] };
  page.on('response', (res) => {
    const url = res.url();
    if (!url.includes('/api/')) return;
    const pathname = new URL(url).pathname;
    if (res.status() >= 500) {
      log.api5xx.push(`${res.status()} ${res.request().method()} ${pathname}`);
    } else if (res.status() === 404) {
      log.api404.push(`404 ${res.request().method()} ${pathname}`);
    }
  });
  page.on('pageerror', (err) => {
    log.pageErrors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      log.consoleErrors.push(msg.text());
    }
  });
  return log;
}

const DEFAULT_ENABLED_TABS: readonly string[] = [
  'home',
  'dashboards',
  'inbox',
  'tasks',
  'support',
  'company',
  'calendar',
  'campaigns',
  'strategy',
  'budget',
  'goals',
  'events',
  'field',
  'engagements',
  'journey',
  'content',
  'creative',
  'brand',
  'collateral',
  'media',
  'motion',
  'ugc',
  'localization',
  'templates',
  'compliance',
  'approvals',
  'social',
  'email',
  'ads',
  'web',
  'leads',
  'community',
  'performance',
  'reports',
  'readiness',
  'agents',
  'market-intelligence',
  'trends',
  'workforce',
  'knowledge',
  'workflows',
  'blueprints',
  'users',
  'rules',
  'settings',
  'integrations',
  'tab-management',
  'audit',
  'configuration',
  'operations',
  'quality',
];

const K5_HEADING_CONTRACTS: ReadonlyArray<{
  tab: string;
  heading: RegExp;
  exactH2?: string;
}> = [
  { tab: 'home', heading: /Home/ },
  { tab: 'dashboards', heading: /^Dashboards$/ },
  { tab: 'settings', heading: /Settings center/ },
  { tab: 'audit', heading: /Audit activity/ },
  { tab: 'users', heading: /Users|users/ },
  { tab: 'integrations', heading: /Integrations|integration/i },
  { tab: 'calendar', heading: /Marketing moments|Calendar|calendar/i },
  { tab: 'content', heading: /Content/ },
  { tab: 'inbox', heading: /Inbox|Notifications/ },
  { tab: 'reports', heading: /Reports/ },
  { tab: 'company', heading: /Company setup/, exactH2: 'Company setup' },
  { tab: 'brand', heading: /Brand & voice/ },
  { tab: 'compliance', heading: /Regulated review/ },
  { tab: 'trends', heading: /Trends & competitors/ },
  { tab: 'quality', heading: /Quality & safety/ },
  { tab: 'agents', heading: /AI agents and brains/ },
];

const SIMULATION_TABS: readonly string[] = [
  'journey',
  'social',
  'email',
  'ads',
  'web',
  'leads',
  'community',
  'workflows',
  'blueprints',
  'integrations',
];

const INTERNAL_TABS: readonly string[] = ['performance', 'reports'];

test.describe('Sanctuary Tier 1 — 52-Tab Feature Coverage & K5 Contracts', () => {
  test('T1-1: all 51 default-enabled tabs render with visible heading, journey ribbon, zero 404/5xx/pageerror/console.error', async ({
    page,
    request,
  }) => {
    test.setTimeout(300_000);
    await resetMock(request);
    await authAs(page, 'admin');
    const log = watchPage(page);

    await page.goto('/app/home');
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    await expect(nav).toBeVisible();

    // K5-1 mandatory admin links immediately visible in Workspaces navigation
    for (const label of [
      'Dashboards',
      'Settings',
      'Audit trail',
      'Users & roles',
      'Approval rules',
      'Integrations',
    ]) {
      await expect(
        nav.getByRole('link', { name: new RegExp('^' + label) }),
        `K5-1 admin nav link "${label}" must be immediately visible`,
      ).toBeVisible();
    }

    const navHrefs = await nav
      .locator('a[href^="/app/"]')
      .evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''));
    expect(navHrefs.length).toBe(51);

    const blankTabs: string[] = [];
    const missingRibbon: string[] = [];

    for (const tabId of DEFAULT_ENABLED_TABS) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content')).toBeVisible();
      try {
        await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
          timeout: 8_000,
        });
      } catch {
        blankTabs.push(tabId);
      }

      if (tabId !== 'home') {
        const ribbonVisible = await page.locator('.sanc-journey-bar').isVisible().catch(() => false);
        if (!ribbonVisible) {
          missingRibbon.push(tabId);
        }
      }
      // Allow any async mount fetches to settle before moving to the next tab
      await page.waitForLoadState('networkidle').catch(() => undefined);
    }

    // Verify contextual next-step chip renders on representative non-home tabs
    await page.goto('/app/company');
    await expect(page.locator('.sanc-journey-bar .sanc-next-link')).toBeVisible();

    // Verify zero unmatched mock routes in upstream
    const stateRes = await request.get(`${UPSTREAM}/__state`);
    expect(stateRes.status()).toBe(200);
    const stateJson = (await stateRes.json()) as { unmatchedRoutes: unknown[] };

    expect(blankTabs, 'tabs without visible h2/h3 inside .alpha-content').toEqual([]);
    expect(missingRibbon, 'non-home tabs missing .sanc-journey-bar').toEqual([]);
    expect(log.api5xx, 'API 5xx errors across 51 tabs').toEqual([]);
    expect(log.api404, 'API 404 errors across 51 tabs').toEqual([]);
    expect(stateJson.unmatchedRoutes, 'unmatched mock upstream routes').toEqual([]);
    expect(log.pageErrors, 'uncaught pageerror events').toEqual([]);
    expect(log.consoleErrors, 'console.error messages').toEqual([]);
  });

  test('T1-2: tab #52 (acceptance) loads cleanly once enabled in organization layout', async ({
    page,
    request,
  }) => {
    await resetMock(request, { enableAcceptance: true });
    await authAs(page, 'admin');
    const log = watchPage(page);

    await page.goto('/app/acceptance');
    await expect(page.locator('.alpha-content')).toBeVisible();
    await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({ timeout: 8_000 });
    await expect(page.locator('.sanc-journey-bar')).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    const navCount = await nav.locator('a[href^="/app/"]').count();
    expect(navCount).toBe(52);
    await expect(nav.locator('a[href="/app/acceptance"]')).toBeVisible();

    const stateRes = await request.get(`${UPSTREAM}/__state`);
    const stateJson = (await stateRes.json()) as { unmatchedRoutes: unknown[] };

    expect(log.api5xx).toEqual([]);
    expect(log.api404).toEqual([]);
    expect(stateJson.unmatchedRoutes).toEqual([]);
    expect(log.pageErrors).toEqual([]);
    expect(log.consoleErrors).toEqual([]);
  });

  test('T1-3: all 16 exact K5 heading contracts are satisfied', async ({ page, request }) => {
    test.setTimeout(180_000);
    await resetMock(request);
    await authAs(page, 'admin');
    const log = watchPage(page);

    for (const contract of K5_HEADING_CONTRACTS) {
      await page.goto(`/app/${contract.tab}`, { waitUntil: 'domcontentloaded' });
      await expect(
        page.getByRole('heading', { name: contract.heading }).first(),
        `K5 heading contract failed on /app/${contract.tab} (expected ${contract.heading})`,
      ).toBeVisible({ timeout: 8_000 });

      if (contract.exactH2) {
        await expect(
          page.getByRole('heading', { name: contract.exactH2, exact: true, level: 2 }),
          `K5-pilot exact level-2 heading "${contract.exactH2}" missing on /app/${contract.tab}`,
        ).toBeVisible();
      }
    }

    expect(log.api5xx).toEqual([]);
    expect(log.api404).toEqual([]);
    expect(log.pageErrors).toEqual([]);
    expect(log.consoleErrors).toEqual([]);
  });

  test('T1-4: honest-status badges are visible on all 10 SIMULATION and 2 INTERNAL tabs', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    await resetMock(request);
    await authAs(page, 'admin');
    const log = watchPage(page);

    for (const tabId of SIMULATION_TABS) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content')).toBeVisible();
      const simTag = page.locator(
        '.alpha-content .ui-tag-simulation, .alpha-content .sanc-honest-badge',
      );
      await expect(
        simTag.first(),
        `SIMULATION tab /app/${tabId} must render an honest-status badge`,
      ).toBeVisible({ timeout: 8_000 });
      await expect(simTag.first()).toContainText(/simulat/i);
    }

    for (const tabId of INTERNAL_TABS) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content')).toBeVisible();
      const internalTag = page.locator(
        '.alpha-content .ui-tag-internal, .alpha-content .sanc-honest-badge',
      );
      await expect(
        internalTag.first(),
        `INTERNAL tab /app/${tabId} must render an honest-status badge`,
      ).toBeVisible({ timeout: 8_000 });
      await expect(internalTag.first()).toContainText(/internal/i);
    }

    expect(log.api5xx).toEqual([]);
    expect(log.api404).toEqual([]);
    expect(log.pageErrors).toEqual([]);
  });
});
