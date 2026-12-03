/**
 * The URL the reader is on, and shallow updates to it.
 *
 * Category and story changes update the address bar with SvelteKit's shallow
 * `replaceState`, which leaves `page.url` at the URL the page was loaded with.
 * After a real navigation away (e.g. a followed link), Back loads that original
 * URL again, so the category and open story the reader left were lost. The URL
 * we show rides along in `page.state`, which SvelteKit restores on Back/Forward,
 * and HistoryManager then loads it (KNEWS-512).
 */
import { replaceState } from '$app/navigation';
import { page } from '$app/state';

/** Show `url` without navigating, and remember it for Back/Forward. */
export function replaceAppUrl(url: string): void {
	replaceState(url, { appUrl: url });
}

/** The URL last shown for this history entry, else the URL the page loaded with. */
export function currentAppUrl(): URL {
	return page.state.appUrl ? new URL(page.state.appUrl, page.url) : page.url;
}
