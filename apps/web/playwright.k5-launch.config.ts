import {defineConfig} from '@playwright/test';
import realStack from './playwright.staging.config';
/** K5 Day-4 launch acceptance on the same disposable real stack as R3-Y
 * (compiled Nest, production Next, NON-BYPASSRLS PostgreSQL, loopback JWKS). */
const pilot=process.env.MARKETING_K5_PILOT==='1';
const accessibility=process.env.MARKETING_R7_ACCESSIBILITY==='1';
const servers=Array.isArray(realStack.webServer)?realStack.webServer:[];
export default defineConfig({
 ...realStack,
 testMatch:pilot?'**/k5-pilot-onboarding.pw.ts':accessibility?'**/r7-workspace-accessibility.pw.ts':['**/k5-launch-acceptance.pw.ts','**/r8-area-journeys.pw.ts'],
 webServer:servers.map(server=>({...server,env:{...server.env,
  ...(server.command.includes('local-https-proxy.mjs')?{MARKETING_K5_PILOT_CSP:'1'}:{}),
  ...(pilot?{
   MARKETING_K5_PILOT:'1',
   MARKETING_TENANT_RESOLUTION_MODE:'SIGNED_OIDC_CLAIM',
   MARKETING_BOOTSTRAP_ORGANIZATION_ID:'',
   MARKETING_SELF_SERVE_ONBOARDING_ENABLED:'true',
  }:{}),
 }})),
 reporter:[['list'],['json',{outputFile:pilot?'k5-pilot-report/k5-results.json':accessibility?'test-results/r7-accessibility/results.json':'k5-playwright-report/k5-results.json'}]],
 outputDir:pilot?'k5-pilot-test-results':accessibility?'test-results/r7-accessibility/browser':'k5-test-results',
 // Local sandboxes may pin a preinstalled Chromium; CI uses the default managed browser.
 use:{...realStack.use,...(process.env.PW_CHROMIUM_PATH?{launchOptions:{executablePath:process.env.PW_CHROMIUM_PATH}}:{})}
});
