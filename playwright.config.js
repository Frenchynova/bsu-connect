import {defineConfig} from '@playwright/test';

const port=process.env.BSU_TEST_PORT || '4377';
const baseURL=`http://127.0.0.1:${port}`;

export default defineConfig({
  testDir:'tests/browser',
  outputDir:`test-results/${port}`,
  workers:1,
  use:{baseURL,viewport:{width:390,height:844},reducedMotion:'reduce',trace:'retain-on-failure',launchOptions:{timeout:12000}},
  projects:['chromium','firefox','webkit'].map(browserName=>({name:browserName,use:{browserName}})),
  webServer:{
    command:'node server.js --demo',
    url:baseURL+'/api/me',
    env:{PORT:port,HOST:'127.0.0.1',NO_BROWSER:'1'},
    timeout:15000
  }
});
