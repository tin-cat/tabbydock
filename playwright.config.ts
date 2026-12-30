import { defineConfig, devices } from '@playwright/test';
import { EXAMPLES, FIXTURE, SITE } from './tests/browser/ports.ts';

const server = (file: string, port: number, path = '/') => ({ command: 'node ' + file, url: `http://localhost:${port}${path}`, env: { PORT: String(port) }, reuseExistingServer: false });

export default defineConfig({
	testDir: 'tests/browser',
	outputDir: 'node_modules/.cache/playwright',
	fullyParallel: true,
	reporter: 'line',
	timeout: 20_000,
	use: { baseURL: 'http://localhost:' + FIXTURE },
	webServer: [
		server('tests/browser/server.ts', FIXTURE, '/app/'),
		...Object.entries(EXAMPLES).map(([name, port]) => server(`examples/${name}/server.mjs`, port)),
		server('tests/browser/site.ts', SITE),
	],
	projects: [
		{ name: 'chromium', use: devices['Desktop Chrome'] },
		{ name: 'firefox', use: devices['Desktop Firefox'] },
		{ name: 'webkit', use: devices['Desktop Safari'] },
	],
});
