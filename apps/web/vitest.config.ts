import react from '@vitejs/plugin-react';
import {defineConfig} from 'vitest/config';

/**
 * Two projects, one suite.
 *
 * The node project is everything that already passed: 88 files of pure logic, formatters, mappers and guards. It keeps
 * the node environment because three of those files call fileURLToPath(new URL(..., import.meta.url)) and, under jsdom,
 * import.meta.url is an http URL and the scheme check throws.
 *
 * The dom project is every test that needs a document: *.test.tsx, *.dom.test.ts and *.dom.test.tsx. It runs jsdom with
 * globals, which is what gives @testing-library/react its automatic cleanup between tests; there is deliberately no
 * setup file, because adding one would make cleanup a thing somebody has to remember.
 *
 * Written as inline projects because vitest 4 removed test.environmentMatchGlobs, and as one config because a second
 * config file is a second place for the two environments to disagree.
 */
const DOM_TESTS=['**/*.test.tsx','**/*.dom.test.ts','**/*.dom.test.tsx'];

export default defineConfig({
 plugins:[react()],
 test:{
  projects:[
   {extends:true,test:{name:'node',environment:'node',include:['src/**/*.test.ts'],exclude:['**/node_modules/**',...DOM_TESTS]}},
   {extends:true,test:{name:'dom',environment:'jsdom',include:DOM_TESTS,exclude:['**/node_modules/**'],globals:true}},
  ],
 },
});
