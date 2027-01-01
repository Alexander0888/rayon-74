import { defineConfig, devices } from '@playwright/test';

// Serve the built client over loopback so edits to source files or the
// interactive Vite page cannot restart the clock midway through a run.
const port = Number(process.env.RAYON_BENCHMARK_PORT || 5867);
const baseURL = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: './e2e', testMatch: ['benchmark.spec.js', 'visit-fps.spec.js', 'visit-depth.spec.js'],
  timeout: 100_000, workers: 1, reporter: 'list',
  use: { baseURL, trace: 'off', screenshot: 'off', reducedMotion: 'no-preference' },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 },
      ...(process.env.RAYON_RETINA && {viewport:{width:1512,height:982},deviceScaleFactor:2}),
      ...(process.platform === 'darwin' && { channel:'chromium', launchOptions:{args:['--use-angle=metal']} }),
    } },
    { name: 'phone', use: { ...devices['iPhone 13'], browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run build -- --mode benchmark-test --outDir .benchmark-check.local && ' +
      'npm run preview -- --outDir .benchmark-check.local --host 127.0.0.1 --port ' + port + ' --strictPort',
    url: baseURL,
    env: {
      VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '',
      VITE_BENCHMARK_CONTACT: '', VITE_BENCHMARK_RECIPIENTS: '',
      VITE_BENCHMARK_URL: '', VITE_BENCHMARK_PUBLISHABLE_KEY: '',
    },
    reuseExistingServer: false,
  },
});
