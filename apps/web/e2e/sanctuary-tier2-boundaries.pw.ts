import {WORKSPACE_TABS} from "@medsol/contracts";
import {workspaceDestinations} from "./fixtures/workspace-destinations";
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

const SIX_JOURNEY_REPS: readonly string[] = [
  'home',
  'dashboards',
  'company',
  'budget',
  'brand',
  'content',
  'approvals',
  'social',
  'performance',
  'reports',
  'settings',
  'operations',
];

const DISALLOWED_DARK_BACKGROUNDS = new Set<string>([
  'rgb(255, 255, 255)',
  'rgb(248, 250, 252)',
  'rgb(238, 242, 248)',
  'rgb(241, 245, 249)',
  'rgb(250, 252, 255)',
  'rgb(238, 242, 247)',
]);

test.describe('Sanctuary Tier 2 — Boundaries, Themes, RTL, Mobile, RBAC & CSP', () => {
  test('T2-1: strict pilot CSP header is enforced on /api/health', async ({ request }) => {
    const res = await request.get(`${ORIGIN}/api/health`);
    expect(res.status()).toBe(200);
    const csp = res.headers()['content-security-policy'] ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  test('T2-2: light and dark mode computed-color audit across all 6 journeys catches hardcoded white surfaces', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    await resetMock(request);
    await authAs(page, 'admin');

    await page.goto('/app/home');
    await expect(page.locator('.alpha-content')).toBeVisible();

    // Activate dark mode via the shell theme toggle
    await page.evaluate(() => {
      window.localStorage.setItem('medsol-theme', 'dark');
      document.documentElement.dataset.theme = 'dark';
    });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    const violations: string[] = [];

    for (const tabId of SIX_JOURNEY_REPS) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });
      await page.waitForLoadState('networkidle').catch(() => undefined);

      const badSurfaces = await page.locator('.alpha-content').evaluate((root, disallowedList) => {
        const disallowed = new Set(disallowedList);
        const found: string[] = [];
        const nodes = root.querySelectorAll(
          'section, article, table, thead, th, td, input, select, textarea, .alpha-card, .ui-card, .sanc-card, div',
        );
        for (const el of nodes) {
          const rect = el.getBoundingClientRect();
          if (rect.width < 24 || rect.height < 16) continue;
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
            continue;
          }
          if (disallowed.has(style.backgroundColor)) {
            const cls = typeof el.className === 'string' ? el.className.trim().slice(0, 40) : '';
            found.push(`${el.tagName.toLowerCase()}${cls ? '.' + cls.replace(/\s+/g, '.') : ''}=${style.backgroundColor}`);
            if (found.length >= 5) break;
          }
        }
        return found;
      }, [...DISALLOWED_DARK_BACKGROUNDS]);

      for (const hit of badSurfaces) {
        violations.push(`/app/${tabId}: ${hit}`);
      }
    }

    // Verify light toggle switches back cleanly
    const themeBtn = page.getByRole('button', { name: 'Toggle theme' });
    await themeBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    expect(
      violations,
      'Hardcoded light/white surfaces detected in dark mode across 6 journeys',
    ).toEqual([]);
  });

  test('T2-3: Arabic RTL mode sets dir="rtl", zero horizontal overflow, and mirrors .sanc-dir-icon', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    await resetMock(request, { locale: 'ar' });
    await authAs(page, 'admin');

    const rtlTabs = ['home', 'dashboards', 'company', 'content', 'approvals', 'reports', 'settings'];
    const overflowHits: string[] = [];

    for (const tabId of rtlTabs) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      if (overflow.scrollWidth > overflow.innerWidth + 2) {
        overflowHits.push(
          `/app/${tabId}: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`,
        );
      }
    }

    // Check .sanc-dir-icon mirroring on /app/company (journey next-step arrow or home icon)
    await page.goto('/app/company');
    await expect(page.locator('.alpha-content')).toBeVisible();
    const dirIconCount = await page.locator('.sanc-dir-icon').count();
    expect(dirIconCount, 'Expected at least one .sanc-dir-icon directional icon for RTL mirroring').toBeGreaterThan(0);

    const transform = await page
      .locator('.sanc-dir-icon')
      .first()
      .evaluate((el) => window.getComputedStyle(el).transform);
    expect(transform, '.sanc-dir-icon must be horizontally mirrored in RTL').toMatch(
      /matrix\(-1,\s*0,\s*0,\s*1/,
    );

    expect(overflowHits, 'Horizontal overflow detected in Arabic RTL').toEqual([]);
  });

  test('T2-4: mobile 390x844 viewport maintains scrollWidth <= 392 across all 6 journeys', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    await resetMock(request);
    await authAs(page, 'admin');
    await page.setViewportSize({ width: 390, height: 844 });

    const mobileTabs = ['home', 'company', 'content', 'approvals', 'reports', 'settings'];
    const overflowHits: string[] = [];

    for (const tabId of mobileTabs) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });
      await page.waitForLoadState('networkidle').catch(() => undefined);

      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      if (scrollWidth > 392) {
        overflowHits.push(`/app/${tabId}: scrollWidth=${scrollWidth} (limit 392)`);
      }
    }

    expect(overflowHits, 'Mobile 390px horizontal overflow violations').toEqual([]);
  });

  test('T2-5: Viewer RBAC denial (K5-3) hides admin links, shows access alert, refuses org mutations', async ({
    page,
    request,
  }) => {
    await resetMock(request);
    await authAs(page, 'viewer');

    await page.goto('/app/home');
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    await expect(nav).toBeVisible();

    for (const label of ['Users & roles', 'Audit trail', 'Approval rules']) {
      await expect(nav.getByRole('link', { name: new RegExp('^' + label) })).toHaveCount(0);
    }

    await page.goto('/app/settings?panel=rules');
    await expect(page.locator('section[role=alert]')).toBeVisible();
    await expect(page.locator('section[role=alert]')).toContainText("You don't have access");

    // Verify server-side RBAC enforcement through BFF
    const orgWriteStatus = await page.evaluate(async () => {
      const r = await fetch('/api/marketing/admin/settings/update', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          scope: 'ORGANIZATION',
          ref: '',
          patch: { 'org.displayName': 'Unauthorized viewer write' },
          expectedVersion: 1,
        }),
      });
      return r.status;
    });
    expect(orgWriteStatus).toBe(403);

    const ownWriteStatus = await page.evaluate(async () => {
      const r = await fetch('/api/marketing/admin/settings/update', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          scope: 'USER',
          ref: '',
          patch: { 'user.locale': 'ar' },
          expectedVersion: 1,
        }),
      });
      return r.status;
    });
    expect(ownWriteStatus).toBe(200);
  });

  test('T2-6: Brand-scoped user sees exact 4 allowed tabs and redirects away from disallowed routes', async ({
    page,
    request,
  }) => {
    await resetMock(request);
    await authAs(page, 'brand');

    await page.goto('/app/inbox');
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    await expect(nav).toBeVisible();

    const hrefs = await nav
      .locator('a[href^="/app/"]')
      .evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? '').sort());

    expect(hrefs).toEqual(['/app/approvals', '/app/campaigns', '/app/content', '/app/inbox']);

    // Direct navigation to disallowed /app/settings redirects to an allowed tab
    await page.goto('/app/settings');
    await expect(page).toHaveURL(/\/app\/(approvals|campaigns|content|inbox)$/);
  });

  test('T2-7: Cmd+K command palette handles empty query, Arabic query, >80-char query, and keyboard navigation', async ({
    page,
    request,
  }) => {
    await resetMock(request);
    await authAs(page, 'admin');

    await page.goto('/app/home');
    await expect(page.locator('.alpha-content')).toBeVisible();

    // Open command palette via trigger button
    await page.locator('.sanc-cmd-trigger').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const input = dialog.locator('input[type="search"]');
    await expect(input).toBeFocused();

    // Empty query shows non-empty quick-jump matches
    const initialCount = await dialog.locator('.sanc-cmd-item').count();
    expect(initialCount).toBeGreaterThan(0);

    // Arabic query "الموافقات" matches Approvals
    await input.fill('الموافقات');
    await expect(dialog.locator('.sanc-cmd-item[href="/app/approvals"]')).toBeVisible();

    // >80-char gibberish query yields empty state with 0 matches
    await input.fill('x'.repeat(88));
    await expect(dialog.locator('.sanc-cmd-item')).toHaveCount(0);
    await expect(dialog).toContainText(/No matching workspace|لا توجد نتائج/);

    // Keyboard focus moves through matches and returns to the exact approval result.
    await input.fill('Approvals');
    await expect(dialog.locator('.sanc-cmd-item[href="/app/approvals"]')).toBeVisible();
    await expect(dialog.locator('.sanc-cmd-item[href="/app/approvals"]')).toHaveAttribute('aria-selected','true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await expect(dialog.locator('.sanc-cmd-item[href="/app/approvals"]')).toHaveAttribute('aria-selected','true');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/app\/approvals/);
  });

  test('T2-8: acceptance tab is disabled by default and shows disabled alert', async ({
    page,
    request,
  }) => {
    await resetMock(request);
    await authAs(page, 'admin');

    await page.goto('/app/home');
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    const paths=await workspaceDestinations(page);
    expect(paths).toHaveLength(WORKSPACE_TABS.filter(tab=>tab.defaultEnabled).length);
    expect(paths).not.toContain('/app/acceptance');

    await page.goto('/app/acceptance');
    const alert = page.locator('section[role=alert]');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/Disabled by administrator/i);
  });
});
