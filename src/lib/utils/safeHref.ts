/**
 * Links built from story data (feed article links, LLM-cited URLs, reports)
 * are attacker-influenced, and Svelte doesn't filter `href` schemes. A
 * `javascript:` or `data:` link would run on our origin when clicked
 * (KNEWS-563). Only http(s) links, resolved the way the browser resolves
 * them, are kept; anything else becomes `fallback`.
 */

const BASE = 'https://news.kagi.com/';

export function safeHref(url: string | null | undefined, fallback = '#'): string {
	if (typeof url !== 'string') return fallback;
	const trimmed = url.trim();
	if (!trimmed) return fallback;
	try {
		// Same parsing as the browser: strips tabs/newlines and leading
		// control characters, so `java\nscript:` is caught too. Relative
		// URLs resolve to our own origin.
		const { protocol } = new URL(trimmed, BASE);
		return protocol === 'http:' || protocol === 'https:' ? trimmed : fallback;
	} catch {
		return fallback;
	}
}

/** True when `url` is an absolute http(s) URL. */
export function isHttpUrl(url: string | null | undefined): boolean {
	if (typeof url !== 'string') return false;
	try {
		const { protocol } = new URL(url.trim());
		return protocol === 'http:' || protocol === 'https:';
	} catch {
		return false;
	}
}
