import { defineConfig } from '@playwright/test'

export default defineConfig({
    testDir: './e2e',
    testMatch: '**/demo.e2e.ts',
    workers: 1,
    fullyParallel: false,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 1 : 0,
    timeout: 45_000,
    expect: { timeout: 10_000 },
    outputDir: 'test-results-demo',
    reporter: [['list'], ['html', { outputFolder: 'playwright-report-demo', open: 'never' }]],
    use: { browserName: 'chromium', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
    projects: [
        { name: 'desktop-demo', use: { viewport: { width: 1366, height: 900 } } },
        { name: 'celular-demo', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    ],
})
