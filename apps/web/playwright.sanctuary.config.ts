import { defineConfig, devices } from '@playwright/test';
import { createHash } from 'node:crypto';

const browserOnlyKey = createHash('sha256')
  .update('Medsol Sanctuary E2E simulation only; never a production secret')
  .digest('base64url');
process.env.MARKETING_SESSION_SECRET = browserOnlyKey;

const tenantGuid = '11111111-1111-4111-8111-111111111111';
const upstreamUrl = 'http://127.0.0.1:3219';
const nextUrl = 'http://127.0.0.1:3110';
const origin = 'https://127.0.0.1:3453';

export default defineConfig({
  testDir: './e2e',
  testMatch: ['**/sanctuary-tier*.pw.ts'],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'sanctuary-playwright-report' }],
    ['json', { outputFile: 'sanctuary-playwright-report/sanctuary-results.json' }],
  ],
  outputDir: 'sanctuary-test-results',
  use: {
    ...devices['Desktop Chrome'],
    browserName: 'chromium',
    baseURL: origin,
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(process.env.PW_CHROMIUM_PATH
      ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } }
      : {}),
  },
  webServer: [
    {
      command: 'node e2e/fixtures/sanctuary-workspace-upstream.mjs',
      url: `${upstreamUrl}/__health`,
      timeout: 30_000,
      reuseExistingServer: false,
      env: { ...process.env, SANCTUARY_UPSTREAM_PORT: '3219' },
    },
    {
      command: 'pnpm exec next start --hostname 127.0.0.1 --port 3110',
      url: nextUrl,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        MARKETING_SESSION_SECRET: browserOnlyKey,
        MARKETING_API_INTERNAL_URL: upstreamUrl,
        MARKETING_PUBLIC_ORIGIN: origin,
        MARKETING_BOOTSTRAP_ORGANIZATION_ID: 'sanctuary-org',
        MARKETING_ENTRA_TENANT_ID: tenantGuid,
        MARKETING_OIDC_ISSUER: `https://login.microsoftonline.com/${tenantGuid}/v2.0`,
        MARKETING_OIDC_CLIENT_ID: 'sanctuary-e2e-ui',
        MARKETING_ENTRA_API_SCOPE: 'api://medsol-sanctuary/marketing',
        MARKETING_AUTH_MODE: 'oidc',
        MARKETING_ENTRA_CLIENT_SECRET: '',
        MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE: '6000',
        MARKETING_SELF_SERVE_ONBOARDING_ENABLED: 'true',
      },
    },
    {
      command: 'node e2e/fixtures/sanctuary-workspace-upstream.mjs --https-proxy',
      url: `${origin}/api/health`,
      ignoreHTTPSErrors: true,
      timeout: 40_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        MARKETING_K5_PILOT_CSP: '1',
        SANCTUARY_HTTPS_PORT: '3453',
        SANCTUARY_NEXT_PORT: '3110',
      },
    },
  ],
});
