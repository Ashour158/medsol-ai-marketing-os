import {defineConfig} from '@playwright/test';
import realStack from './playwright.staging.config';
/** K5 Day-4 launch acceptance on the same disposable real stack as R3-Y
 * (compiled Nest, production Next, NON-BYPASSRLS PostgreSQL, loopback JWKS). */
export default defineConfig({
 ...realStack,
 testMatch:'**/k5-launch-acceptance.pw.ts',
 reporter:[['list'],['json',{outputFile:'k5-playwright-report/k5-results.json'}]],
 outputDir:'k5-test-results',
 // Local sandboxes may pin a preinstalled Chromium; CI uses the default managed browser.
 use:{...realStack.use,...(process.env.PW_CHROMIUM_PATH?{launchOptions:{executablePath:process.env.PW_CHROMIUM_PATH}}:{})}
});
