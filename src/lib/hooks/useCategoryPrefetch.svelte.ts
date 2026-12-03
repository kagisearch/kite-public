import { browser } from '$app/environment';
import { isSpecialCategory } from '$lib/constants/categories';
import type { Category, Story } from '$lib/types';
import { untrack } from 'svelte';

// Upper bound on background fetches per round. A category's stories are
// ~40–150 KB gzipped, so the default 7 tabs cost well under 1 MB; users with
// dozens of tabs only get the ones nearest the current tab.
export const MAX_BACKGROUND_PREFETCH = 8;

interface CategoryPrefetchOptions {
	dataLoaded: boolean;
	isSinglePageMode: boolean;
	isLoadingCategory: boolean;
	orderedCategories: Category[];
	currentCategory: string;
	allCategoryStories: Record<string, Story[]>;
	categoryMap: Record<string, string>;
	loadingCategories: Record<string, true>;
	loadStoriesForCategory: (categoryId: string, opts?: { prefetch?: boolean }) => Promise<void>;
}

/**
 * Category ids to prefetch, nearest tab to `currentCategory` first,
 * alternating right/left so a swipe in either direction is warm.
 */
export function prefetchOrder(
	orderedIds: string[],
	currentCategory: string,
	limit = MAX_BACKGROUND_PREFETCH,
): string[] {
	const start = orderedIds.indexOf(currentCategory);
	if (start === -1) return [];
	const order: string[] = [];
	for (let d = 1; d < orderedIds.length && order.length < limit; d++) {
		for (const i of [start + d, start - d]) {
			const id = orderedIds[i];
			if (id && !isSpecialCategory(id) && order.length < limit) order.push(id);
		}
	}
	return order;
}

function isConstrainedConnection(): boolean {
	const connection = (
		navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
	).connection;
	return Boolean(connection?.saveData || connection?.effectiveType?.endsWith('2g'));
}

function whenIdle(callback: () => void): () => void {
	if (typeof requestIdleCallback === 'function') {
		const handle = requestIdleCallback(callback, { timeout: 2000 });
		return () => cancelIdleCallback(handle);
	}
	const handle = setTimeout(callback, 300);
	return () => clearTimeout(handle);
}

/**
 * Warms the story cache for the user's other tabs once the current one has
 * loaded, so the first switch to a category is as instant as the second
 * (KNEWS-493). Only the first-paint category ships in the SSR seed, and
 * hover-prefetch never fires on touch devices.
 */
export function useCategoryPrefetch(options: () => CategoryPrefetchOptions) {
	$effect(() => {
		const opts = options();
		if (!browser || !opts.dataLoaded || opts.isSinglePageMode || opts.isLoadingCategory) return;
		if (isConstrainedConnection()) return;

		// Re-run on tab switch and on batch/language reload (which replaces the
		// allCategoryStories object), but not every time a prefetch fills a key.
		const { allCategoryStories, categoryMap, loadingCategories } = opts;
		const queue = untrack(() =>
			// Order by visible tab position, then drop placeholder tabs (enabled
			// but absent from this batch) and warm ones before applying the cap.
			prefetchOrder(
				opts.orderedCategories.map((c) => c.id),
				opts.currentCategory,
				Number.POSITIVE_INFINITY,
			)
				.filter((id) => categoryMap[id] && !allCategoryStories[id] && !loadingCategories[id])
				.slice(0, MAX_BACKGROUND_PREFETCH),
		);
		if (queue.length === 0) return;

		let cancelled = false;
		const cancelIdle = whenIdle(async () => {
			// One at a time so a real click never queues behind a burst.
			for (const id of queue) {
				if (cancelled) return;
				await opts.loadStoriesForCategory(id, { prefetch: true });
			}
		});

		return () => {
			cancelled = true;
			cancelIdle();
		};
	});
}
