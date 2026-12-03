import { storyLanguageFor } from '$lib/client/storyLanguage.svelte';
import { isSpecialCategory } from '$lib/constants/categories';
import type { Category } from '$lib/types';
import { categorySwipeHandler } from '$lib/utils/categorySwipeHandler';
import { untrack } from 'svelte';

interface PageEffectsOptions {
	dataLoaded: boolean;
	orderedCategories: Category[];
	currentCategory: string;
	temporaryCategory: string | null;
	lastLoadedCategory: string;
	loadStoriesForCategory: (categoryId: string, opts?: { prefetch?: boolean }) => Promise<void>;
	loadedStoryLanguage: (categoryId: string) => string | undefined;
	handleCategoryChange: (category: string, updateUrl: boolean) => void;
	setCurrentCategory: (category: string) => void;
}

/**
 * Manages page-level reactive effects
 */
export function usePageEffects(options: () => PageEffectsOptions) {
	// Category initialization and swipe handling
	$effect(() => {
		const opts = options();
		if (!opts.dataLoaded) return;

		// Initialize category if needed
		if (
			opts.orderedCategories.length > 0 &&
			!opts.orderedCategories.find((cat) => cat.id === opts.currentCategory) &&
			!(opts.temporaryCategory && opts.currentCategory === opts.temporaryCategory)
		) {
			opts.setCurrentCategory(opts.orderedCategories[0].id);
			return;
		}

		// Update swipe handler
		if (opts.orderedCategories.length > 0) {
			categorySwipeHandler.updateState(
				opts.orderedCategories,
				opts.currentCategory,
				(category: string) => opts.handleCategoryChange(category, true),
			);
		}

		// Load stories if category is valid and not already loaded
		// Skip if lastLoadedCategory matches - this prevents redundant loads after initial data load
		if (
			opts.currentCategory &&
			opts.currentCategory !== opts.lastLoadedCategory &&
			opts.orderedCategories.find((cat) => cat.id === opts.currentCategory)
		) {
			opts.loadStoriesForCategory(opts.currentCategory);
		}
	});

	// Reload the current category when the language it shows in differs from the
	// one its cached stories were loaded in under the Default content language:
	// the reader added it as a tab or picked "Show original" (KNEWS-532), possibly
	// on an earlier visit whose choice the server-rendered seed doesn't know.
	// Other language settings reload the whole batch.
	$effect(() => {
		const { dataLoaded, currentCategory } = options();
		if (!dataLoaded || !currentCategory || isSpecialCategory(currentCategory)) return;
		const lang = storyLanguageFor(currentCategory);
		untrack(() => {
			const opts = options();
			const loaded = opts.loadedStoryLanguage(currentCategory);
			const switched = (code: string | undefined) => code === 'default' || code === 'en';
			if (loaded !== lang && switched(loaded) && switched(lang)) {
				opts.loadStoriesForCategory(currentCategory);
			}
		});
	});
}
