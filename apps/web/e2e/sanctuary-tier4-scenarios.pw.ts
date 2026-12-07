import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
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
    if (res.url().includes('/api/') && (res.status() >= 500 || res.status() === 404)) {
      errors.push(`${res.status()} ${res.request().method()} ${new URL(res.url()).pathname}`);
    }
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

function walkTsxFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsxFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

const SHARED_MOUNTED_STUDIOS: readonly string[] = [
  'observance-calendar-studio.tsx',
  'creative-governance-studio.tsx',
  'synthetic-email-studio.tsx',
  'integration-governance-studio.tsx',
  'campaign-readiness-board.tsx',
  'operations-console.tsx',
  'market-intelligence-studio.tsx',
  'knowledge-fabric-studio.tsx',
  'memory-graph-studio.tsx',
  'performance-console.tsx',
  'editorial-calendar-studio.tsx',
  'social-discussion-triage-lab.tsx',
  'offline-campaign-journey-studio.tsx',
  'persistent-layered-design-studio.tsx',
  'synthetic-channel-plan-studio.tsx',
  'offline-revenue-scenario-studio.tsx',
  'synthetic-conversion-lab.tsx',
  'synthetic-experiment-studio.tsx',
  'synthetic-pricing-studio.tsx',
];

const DISALLOWED_DARK_BG = new Set<string>([
  'rgb(255, 255, 255)',
  'rgb(248, 250, 252)',
  'rgb(238, 242, 248)',
  'rgb(241, 245, 249)',
  'rgb(250, 252, 255)',
]);

test.describe('Sanctuary Tier 4 — Real-World User Scenarios & Static Hygiene', () => {
  test('T4-A: Marketer Campaign Launch end-to-end multi-tab flow (Journeys 01 -> 05)', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    await resetMock(request);
    await authAs(page, 'admin');
    const errors = watchErrors(page);

    // 1. Start on Home
    await page.goto('/app/home');
    await expect(page.getByRole('heading', { name: /Home/ }).first()).toBeVisible();

    // 2. Company Setup: K5-pilot draft -> submit -> independent reviewer approve
    await page.goto('/app/company');
    await expect(
      page.getByRole('heading', { name: 'Company setup', exact: true, level: 2 }),
    ).toBeVisible();
    await page.getByLabel('Company name', { exact: true }).fill('MedSol Sanctuary Pilot');
    await page
      .getByLabel('What you do', { exact: true })
      .fill('Evidence-backed clinical diagnostics education for regional specialists.');
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Draft saved.' })).toBeVisible();

    await page.getByRole('button', { name: 'Submit for approval', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Sent for approval.' })).toBeVisible();

    // Switch to independent reviewer for maker != checker approval
    await authAs(page, 'reviewer');
    await page.goto('/app/company');
    await expect(
      page.getByRole('heading', { name: 'Company setup', exact: true, level: 2 }),
    ).toBeVisible();
    await page.getByRole('button', { name: /^Approve version \d+$/ }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Approved. Agents now use this version.' }),
    ).toBeVisible();

    // Switch back to admin to continue campaign launch flow
    await authAs(page, 'admin');

    // 3. Goals (#quarterly-objectives hash) -> Campaigns -> Content
    await page.goto('/app/goals#quarterly-objectives');
    await expect(page.locator('#quarterly-objectives')).toBeVisible({ timeout: 8_000 });

    await page.goto('/app/campaigns');
    await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible();

    await page.goto('/app/content');
    await expect(page.getByRole('heading', { name: /Content/ }).first()).toBeVisible();

    // 4. Approvals -> Readiness -> Social (honest simulation badge)
    await page.goto('/app/approvals');
    await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible();

    await page.goto('/app/readiness');
    await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible();

    await page.goto('/app/social');
    await expect(
      page.locator('.alpha-content .ui-tag-simulation, .alpha-content .sanc-honest-badge').first(),
    ).toBeVisible();

    // 5. Dashboards view switching
    await page.goto('/app/dashboards');
    await expect(page.getByRole('heading', { name: /^Dashboards$/ }).first()).toBeVisible();
    const dashTabs = page.locator('.alpha-content [role="tab"], .alpha-content .sanc-subtabs button');
    if ((await dashTabs.count()) >= 2) {
      await dashTabs.nth(1).click();
    }
    await expect(page.locator('.alpha-content')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('T4-B: Admin Governance & 6-Journey Navigation Configuration flow', async ({
    page,
    request,
  }) => {
    test.setTimeout(150_000);
    await resetMock(request);
    await authAs(page, 'admin');
    const errors = watchErrors(page);

    // 1. Tab Management: verify 6-journey grouping markers, enable acceptance, save, reload
    await page.goto('/app/tab-management');
    await expect(page.getByRole('heading', { name: /Tabs & navigation/i }).first()).toBeVisible();
    const journeyGroupHeaders = page.locator(
      '.alpha-content .sanc-journey-dot, .alpha-content [data-journey-group]',
    );
    expect(
      await journeyGroupHeaders.count(),
      'TabManagement must group rows by the 6 Sanctuary journeys (not legacy 8 groups)',
    ).toBeGreaterThanOrEqual(6);

    const acceptanceBox = page.getByLabel('Show Release acceptance');
    await acceptanceBox.check();
    await page.getByRole('button', { name: /Save navigation/i }).click();
    await expect(page.locator('.alpha-content')).toContainText(/Saved\./i);

    await page.reload();
    await expect(page.getByLabel('Show Release acceptance')).toBeChecked();

    // 2. Visit newly enabled /app/acceptance + governance tabs
    for (const tabId of ['acceptance', 'users', 'settings', 'integrations', 'audit']) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });
    }

    expect(errors).toEqual([]);
  });

  test('T4-C: Arabic Executive RTL + Dark Mode multi-tab review', async ({ page, request }) => {
    test.setTimeout(180_000);
    await resetMock(request);
    await authAs(page, 'admin');
    const errors = watchErrors(page);

    // Switch to Arabic via real Settings UI -> "My preferences" -> "My language" -> ar -> Save
    await page.goto('/app/settings');
    await expect(page.getByRole('heading', { name: /Settings center/ }).first()).toBeVisible();

    const myPrefsBtn = page.getByRole('button', { name: /My preferences|Personal/i }).first();
    await expect(myPrefsBtn).toBeVisible();
    await myPrefsBtn.click();

    const langSelect = page.getByLabel(/My language/i);
    await expect(langSelect).toBeVisible();
    await langSelect.selectOption('ar');
    await page.getByRole('button', { name: /Save changes/i }).click();

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

    // Enable Dark Mode
    await page.evaluate(() => {
      window.localStorage.setItem('medsol-theme', 'dark');
      document.documentElement.dataset.theme = 'dark';
    });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Verify Arabic labels present in sidebar navigation
    const nav = page.getByRole('navigation', { name: 'Workspaces' });
    await expect(nav).toContainText('الموافقات');

    const reviewTabs = ['home', 'dashboards', 'approvals', 'budget', 'reports', 'settings'];
    const layoutIssues: string[] = [];

    for (const tabId of reviewTabs) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });
      await page.waitForLoadState('networkidle').catch(() => undefined);

      const check = await page.evaluate((disallowedList) => {
        const disallowed = new Set(disallowedList);
        const issues: string[] = [];
        if (document.documentElement.dir !== 'rtl') issues.push('dir!=rtl');
        if (document.documentElement.scrollWidth > window.innerWidth + 2) {
          issues.push(
            `overflow:${document.documentElement.scrollWidth}>${window.innerWidth}`,
          );
        }
        const root = document.querySelector('.alpha-content');
        if (root) {
          for (const el of root.querySelectorAll('section, article, table, input, select, textarea, .alpha-card, .ui-card, .sanc-card')) {
            const rect = el.getBoundingClientRect();
            if (rect.width < 24 || rect.height < 16) continue;
            const bg = window.getComputedStyle(el).backgroundColor;
            if (disallowed.has(bg)) {
              issues.push(`light-bg:${el.tagName.toLowerCase()}=${bg}`);
              break;
            }
          }
        }
        return issues;
      }, [...DISALLOWED_DARK_BG]);

      for (const issue of check) {
        layoutIssues.push(`/app/${tabId}: ${issue}`);
      }
    }

    expect(layoutIssues, 'Arabic RTL + Dark Mode violations').toEqual([]);
    expect(errors).toEqual([]);
  });

  test('T4-D: Automated Sanctuary Static Hygiene Audit (H1-H5) across all mounted workspace TSX', async ({
    page,
    request,
  }) => {
    const webSrcDir = resolve(process.cwd(), 'src');
    const files: string[] = [
      ...walkTsxFiles(join(webSrcDir, 'app', 'app')),
      ...walkTsxFiles(join(webSrcDir, 'features')),
      ...walkTsxFiles(join(webSrcDir, 'components', 'sanctuary')),
      ...SHARED_MOUNTED_STUDIOS.map((f) => join(webSrcDir, 'app', f)).filter((p) =>
        existsSync(p),
      ),
    ];
    expect(files.length, 'Expected mounted workspace TSX files to scan').toBeGreaterThan(100);

    const h1WsPanel: string[] = [];
    const h2LightHex: string[] = [];
    const h3PhysicalRtl: string[] = [];
    const h4TrancheHeadings: string[] = [];

    const lightHexPattern =
      /(?:style=\{\{[^}]*|(?:background|color|border|borderTop|borderBottom|borderInlineStart|borderBlockStart|accentColor|fill|stroke)\s*[:=]\s*["'`][^"'`]*)#(?:fff(?:fff)?|f8fafc|eef2f8|eef2f7|fafcff|f1f5f9|fef3c7|e2e8f0|dbe4ed|d1d5db|cbd5e1|ccd|fca5a5|124d83|145287|172b40|0f172a|334155|475569|64748b|075985|b91c1c|9b1c1c|a11b30|b3261e|7f1d1d|166534|15803d|047857|087c83|92400e|b45309|8a4b00|1d4ed8|2563eb|7c3aed|52667b)\b/i;

    const physicalRtlPattern =
      /\b(marginLeft|marginRight|paddingLeft|paddingRight|borderLeft|borderRight)\b|textAlign\s*:\s*["'](left|right)["']|align=["'](left|right)["']/;

    const trancheHeadingPattern =
      /<(h[1-4]|summary)\b[^>]*>[^<]*(R3-H|R3-I|R2 publication sandbox)/i;

    for (const file of files) {
      const rel = relative(webSrcDir, file);
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);

      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i] ?? '';
        const loc = `${rel}:${i + 1}`;

        // H1: Undefined .ws-panel class reference
        if (/\bws-panel\b/.test(line)) {
          h1WsPanel.push(loc);
        }

        // H2: Hardcoded light-only hex in inline style/SVG (excluding documented false-positive allowlist)
        const isAllowlistedHexLine =
          /context\.fillStyle\s*=/.test(line) ||
          /useState\(["']#[0-9a-f]{3,6}["']\)/i.test(line) ||
          /\bvalue=["']#[0-9a-f]{3,6}["']/i.test(line) ||
          /\?\?\s*["']#[0-9a-f]{3,6}["']/i.test(line) ||
          (rel.endsWith('persistent-layered-design-studio.tsx') && /accent\s*:\s*["']#/.test(line));
        if (!isAllowlistedHexLine && lightHexPattern.test(line)) {
          h2LightHex.push(loc);
        }

        // H3: Physical RTL CSS properties in TSX
        if (physicalRtlPattern.test(line)) {
          h3PhysicalRtl.push(loc);
        }

        // H4: Visible heading/summary tranche-code leakage (aria-label preserved for legacy `/` tests)
        if (trancheHeadingPattern.test(line)) {
          h4TrancheHeadings.push(loc);
        }
      }
    }

    // H5: Runtime concise copy check on representative tabs
    await resetMock(request);
    await authAs(page, 'admin');
    const h5CopyViolations: string[] = [];
    for (const tabId of ['home', 'dashboards', 'company', 'brand', 'tab-management', 'settings']) {
      await page.goto(`/app/${tabId}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({
        timeout: 8_000,
      });

      const found = await page.evaluate(() => {
        const issues: string[] = [];
        const heroSub = document.querySelector('.alpha-content .sanc-page-hero-sub');
        if (heroSub) {
          const words = (heroSub.textContent ?? '').trim().split(/\s+/).filter(Boolean).length;
          if (words > 12) issues.push(`hero-sub ${words} words (>12)`);
        }
        const firstH2 = document.querySelector('.alpha-content h2');
        const nextP = firstH2?.nextElementSibling;
        if (nextP && nextP.tagName === 'P' && !nextP.getAttribute('role')) {
          const text = (nextP.textContent ?? '').trim();
          const words = text.split(/\s+/).filter(Boolean).length;
          if (/No live posting, email sending/i.test(text)) {
            issues.push('boilerplate "No live posting, email sending" intro');
          } else if (words > 25) {
            issues.push(`intro paragraph ${words} words (>25)`);
          }
        }
        return issues;
      });
      for (const issue of found) {
        h5CopyViolations.push(`/app/${tabId}: ${issue}`);
      }
    }

    expect(h1WsPanel, `H1 (.ws-panel references: ${h1WsPanel.length})`).toEqual([]);
    expect(
      h2LightHex.slice(0, 30),
      `H2 (hardcoded light-only hex lines: ${h2LightHex.length} total, showing first 30)`,
    ).toEqual([]);
    expect(h3PhysicalRtl, `H3 (physical RTL properties: ${h3PhysicalRtl.length})`).toEqual([]);
    expect(
      h4TrancheHeadings,
      `H4 (visible heading/summary tranche codes: ${h4TrancheHeadings.length})`,
    ).toEqual([]);
    expect(h5CopyViolations, `H5 (verbose intro copy: ${h5CopyViolations.length})`).toEqual([]);
  });
});
