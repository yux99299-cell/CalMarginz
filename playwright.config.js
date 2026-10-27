import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
  testDir:'tests/e2e',testMatch:'**/*.spec.js',workers:1,retries:0,timeout:30000,
  expect:{timeout:7000},outputDir:'test-results',
  reporter:[['list'],['html',{outputFolder:'playwright-report',open:'never'}],['json',{outputFile:'test-results/results.json'}]],
  use:{baseURL:'https://127.0.0.1:4175',ignoreHTTPSErrors:true,trace:'retain-on-failure',screenshot:'only-on-failure',launchOptions:{executablePath:process.env.E2E_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']}},
  projects:[{name:'desktop-dark',use:{...devices['Desktop Chrome'],colorScheme:'dark'}},{name:'mobile-light',use:{...devices['Pixel 7'],colorScheme:'light'}}],
  webServer:{command:'npm run build && node scripts/e2e-server.mjs',url:'https://127.0.0.1:4175/__test/health',ignoreHTTPSErrors:true,reuseExistingServer:false,timeout:30000,gracefulShutdown:{signal:'SIGTERM',timeout:5000}},
});
