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

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('response', (res) => {
    if (res.url().includes('/api/') && res.status() >= 500) {
      errors.push(`${res.status()} ${res.request().method()} ${new URL(res.url()).pathname}`);
    }
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

test.describe('Sanctuary Tier 3 — Cross-Feature Pairwise Interactions', () => {
  test('T3-1: contextual journey handoff chips navigate cleanly across all 6 journeys', async ({
    page,
    request,
  }) => {
    test.setTimeout(150_000);
    await resetMock(request);
    await authAs(page, 'admin');
    const errors = watchErrors(page);

    // 1 representative tab per Sanctuary journey (01..06)
    const journeyStarts = ['tasks', 'brand', 'campaigns', 'events', 'social', 'creative'];

    for (const startTab of journeyStarts) {
      await page.goto(`/app/${startTab}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });

      const nextChip = page.locator('.sanc-journey-bar .sanc-next-link');
      await expect(
        nextChip,
        `Contextual next-step chip missing on /app/${startTab}`,
      ).toBeVisible();

      const targetHref = await nextChip.getAttribute('href');
      expect(targetHref, `Next-step chip on /app/${startTab} must link to /app/*`).toMatch(
        /^\/app\/[a-z0-9-]+$/,
      );
      expect(targetHref).not.toBe(`/app/${startTab}`);

      await nextChip.click();
      await expect(page).toHaveURL(new URL(targetHref!,page.url()).href);
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });
    }

    expect(errors).toEqual([]);
  });

  test('T3-2: SubTabPills switching across composite tabs in all 6 journeys + #quarterly-objectives hash', async ({
    page,
    request,
  }) => {
    test.setTimeout(150_000);
    await resetMock(request);
    await authAs(page, 'admin');
    const errors = watchErrors(page);

    // Direct hash navigation to /app/goals#quarterly-objectives must reveal #quarterly-objectives
    await page.goto('/app/goals#quarterly-objectives', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#quarterly-objectives')).toBeVisible({ timeout: 8_000 });

    // Composite tabs (1 per journey: inbox, budget, content, email, knowledge, settings)
    const compositeTabs = ['inbox', 'budget', 'content', 'email', 'knowledge', 'settings'];
    const missingPills: string[] = [];

    for (const tabId of compositeTabs) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });

      const pills = page.locator('.alpha-content .sanc-subtabs [role="tab"], .alpha-content [role="tablist"] [role="tab"]');
      const count = await pills.count();
      if (count < 2) {
        missingPills.push(`/app/${tabId} (found ${count} SubTabPills)`);
        continue;
      }

      // Click second sub-tab pill and verify aria-selected toggles cleanly
      const secondPill = pills.nth(1);
      await secondPill.click();
      await expect(secondPill).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('.alpha-content')).toBeVisible();
    }

    expect(
      missingPills,
      'Composite tabs missing Sanctuary SubTabPills ([role="tablist"] [role="tab"])',
    ).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('T3-3: ActionDrawer opens and closes cleanly on representative create/customize surfaces', async ({
    page,
    request,
  }) => {
    await resetMock(request);
    await authAs(page, 'admin');
    const errors = watchErrors(page);

    const drawerChecks: ReadonlyArray<{ tab: string; trigger: RegExp }> = [
      { tab: 'dashboards', trigger: /Customize/i },
      { tab: 'campaigns', trigger: /New campaign|\+ Campaign/i },
      { tab: 'users', trigger: /Invite user|\+ Invite/i },
    ];

    for (const check of drawerChecks) {
      await page.goto(`/app/${check.tab}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });

      const triggerBtn = page
        .locator('.alpha-content')
        .getByRole('button', { name: check.trigger })
        .first();
      await expect(
        triggerBtn,
        `ActionDrawer trigger ${check.trigger} missing on /app/${check.tab}`,
      ).toBeVisible();
      await triggerBtn.click();

      const drawer = page.locator('.sanc-drawer, [role="dialog"].sanc-drawer-panel').first();
      await expect(drawer, `ActionDrawer did not open on /app/${check.tab}`).toBeVisible();

      const closeBtn = drawer.getByRole('button', { name: /Close|Cancel|Done/i }).first();
      await expect(closeBtn).toBeVisible();
      await closeBtn.click();
      await expect(drawer).toHaveCount(0);
    }

    expect(errors).toEqual([]);
  });

  test('T3-4: TabManagement layout edit (enable acceptance) saves and persists across reload', async ({
    page,
    request,
  }) => {
    await resetMock(request);
    await authAs(page, 'admin');
    const errors = watchErrors(page);

    await page.goto('/app/tab-management');
    await expect(page.getByRole('heading', { name: /Tabs & navigation/i }).first()).toBeVisible();

    const showAcceptance = page.getByLabel('Show Release acceptance');
    await expect(showAcceptance).toBeVisible();
    await expect(showAcceptance).not.toBeChecked();

    await showAcceptance.check();
    const saveBtn = page.getByRole('button', { name: /Save navigation/i });
    await expect(saveBtn).toBeEnabled();
    await saveBtn.click();
    await expect(page.locator('.alpha-content')).toContainText(/Saved\./i);

    // Reload and verify layout persisted in upstream and nav now includes Release acceptance
    await page.reload();
    await expect(page.getByLabel('Show Release acceptance')).toBeChecked();
    await expect(
      page.getByRole('navigation', { name: 'Settings sections' }).locator('a[href="/app/settings?panel=acceptance"]'),
    ).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('T3-5: sidebar filter auto-expands matching journeys and Collapse all / Expand all toggles sections', async ({
    page,
    request,
  }) => {
    await resetMock(request);
    await authAs(page, 'admin');
    const errors = watchErrors(page);

    await page.goto('/app/home');
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    await expect(nav).toBeVisible();

    // Collapse all / Expand all toggle inside sidebar
    const collapseToggle = nav.getByRole('button', { name: /Collapse all|Expand all/i });
    await expect(
      collapseToggle,
      'Sidebar must expose a manual "Collapse all / Expand all" toggle button',
    ).toBeVisible();

    await collapseToggle.click();
    const closedCount = await nav.locator('details.sanc-journey:not([open])').count();
    expect(closedCount).toBeGreaterThan(0);

    // Typing into the sidebar filter must auto-expand the matching journey
    const filterInput = nav.locator('input.ui-nav-filter');
    await filterInput.fill('Approvals');
    await expect(nav.locator('a[href="/app/approvals"]')).toBeVisible();

    // Clear filter and click Expand all
    await filterInput.fill('');
    const expandToggle = nav.getByRole('button', { name: /Expand all/i });
    if (await expandToggle.isVisible()) {
      await expandToggle.click();
    }
    const openCount = await nav.locator('details.sanc-journey[open]').count();
    expect(openCount).toBe(6);

    expect(errors).toEqual([]);
  });
});
