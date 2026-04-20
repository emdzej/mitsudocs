import { defineConfig } from '@playwright/test';

export default defineConfig({
	timeout: 120000,
	webServer: {
		command: 'pnpm run build && pnpm run preview --port 4173',
		port: 4173,
		reuseExistingServer: true,
		timeout: 60000
	},
	use: {
		baseURL: 'http://localhost:4173'
	}
});
