import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './e2e',
    fullyParallel: false,
    retries: 0,
    timeout: 45_000,
    use: {
        baseURL: 'http://localhost:4174',
        headless: true,
    },
    webServer: {
        command: 'pnpm preview --port 4174 --strictPort',
        port: 4174,
        reuseExistingServer: false,
        timeout: 30_000,
    },
});
