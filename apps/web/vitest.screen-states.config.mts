/** Runs the shared screen-state render proofs in src/features/shared/screen-states.render.checks.tsx.
 * The plain `vitest run` cannot import a .tsx module here because apps/web/tsconfig.json sets jsx:"preserve", so
 * this config turns the automatic JSX runtime on for those checks only. It runs no other test file.
 * Re-run: pnpm --filter @medsol/web exec vitest run --config vitest.screen-states.config.mts
 * When a repo-wide vitest config lands with the same jsx setting, delete this file and rename the checks to
 * screen-states.render.test.tsx so that `pnpm -r test` picks them up. */
import {defineConfig} from "vitest/config";
export default defineConfig({
 oxc:{jsx:{runtime:"automatic"}},
 test:{include:["src/features/shared/**/*.render.checks.tsx"],environment:"node"},
});
