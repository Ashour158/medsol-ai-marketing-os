import {defineConfig} from '@playwright/test';
import realStack from './playwright.staging.config';
/** Golden journey: the core campaign cycle through the real screens, with two people, on the K5 real stack. */
const servers=Array.isArray(realStack.webServer)?realStack.webServer:[];
export default defineConfig({
 ...realStack,
 testMatch:'**/golden-journey.pw.ts',
 webServer:servers,
 reporter:[['list']],
 outputDir:'golden-test-results',
 use:{...realStack.use,actionTimeout:10_000,...(process.env.PW_CHROMIUM_PATH?{launchOptions:{executablePath:process.env.PW_CHROMIUM_PATH}}:{})}
});
