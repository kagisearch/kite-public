import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://svelte.dev/docs/kit/integrations
	// for more information about preprocessors
	preprocess: vitePreprocess(),

	kit: {
		adapter: adapter(),
		csrf: {
			// Form POSTs must come from our own pages (KNEWS-562). ORIGIN is
			// kite.kagi.com, which redirects to news.kagi.com where the site is
			// actually served, so list both instead of disabling the check.
			trustedOrigins: ['https://news.kagi.com', 'https://kite.kagi.com'],
		},
		version: {
			pollInterval: 300000,
		},
	},
};

export default config;
