<script lang="ts">
import { browser } from '$app/environment';
import { afterNavigate, goto } from '$app/navigation';
import { page } from '$app/state';
import { currentAppUrl, replaceAppUrl } from '$lib/client/appUrl';
import { categorySettings, displaySettings, languageSettings } from '$lib/data/settings.svelte.js';
import { dataService } from '$lib/services/dataService';
import { type NavigationParams, UrlNavigationService } from '$lib/services/urlNavigationService';

interface Props {
	batchId: string;
	dateSlug?: string | null;
	batchCreatedAt?: string | null;
	categoryId: string;
	storyIndex?: number | null;
	stories?: any[]; // Array of stories for finding story by index
	isLatestBatch?: boolean;
	isSharedView?: boolean; // Make this a bindable prop
	onNavigate?: (params: NavigationParams) => void;
}

let {
	batchId = $bindable(),
	dateSlug = $bindable(null),
	batchCreatedAt = $bindable(null),
	categoryId = $bindable(),
	storyIndex = $bindable(null),
	stories = [],
	isLatestBatch = false,
	isSharedView = $bindable(false), // Bind to parent state
	onNavigate,
}: Props = $props();

// Track the last URL we've fully processed
let lastProcessedUrl = $state('');

// Build URL based on current state
// Language settings are stored in localStorage, not in URL
function buildUrl(params?: Partial<NavigationParams>): string {
	// Determine which batch identifier to use: dateSlug (if available) or UUID
	let batchIdentifier = params?.batchId !== undefined ? params.batchId : batchId;

	// Prefer date slug over UUID when available and not using /latest prefix
	if (dateSlug && !displaySettings.useLatestUrls) {
		batchIdentifier = dateSlug;
	}

	const targetStoryIndex = params?.storyIndex !== undefined ? params.storyIndex : storyIndex;

	// Get story data if we have a story index
	let story = null;
	if (targetStoryIndex !== null && targetStoryIndex !== undefined && stories.length > 0) {
		story = stories[targetStoryIndex];
		console.log('🔍 [HistoryManager] Looking up story:', {
			targetStoryIndex,
			storiesLength: stories.length,
			foundStory: story?.title,
			clusterId: story?.cluster_number,
		});
	}

	// In single page mode with no story on latest batch, don't include category in URL
	// But for historical batches or sequential mode, always include category
	const effectiveCategoryId = params?.categoryId !== undefined ? params.categoryId : categoryId;
	const isSinglePageMode = categorySettings.singlePageMode !== 'disabled';
	const isSequentialMode = categorySettings.singlePageMode === 'sequential';
	const shouldIncludeCategory =
		story !== null || !isSinglePageMode || !isLatestBatch || isSequentialMode;

	const navigationParams: NavigationParams = {
		batchId: batchIdentifier,
		batchDateSlug: dateSlug || undefined,
		categoryId: shouldIncludeCategory ? effectiveCategoryId : undefined,
		storyIndex: targetStoryIndex,
		// Include story data for new URL format
		clusterId: story?.cluster_number,
		storyTitle: story?.title,
		// Preserve shared view state
		isShared: params?.isShared !== undefined ? params.isShared : isSharedView,
	};

	// Use /latest URLs for the actual latest batch
	// isLatestBatch already indicates whether we're on the latest batch or not
	const useLatestPrefix = isLatestBatch;

	return UrlNavigationService.buildUrl(
		navigationParams,
		undefined, // No language in URL
		useLatestPrefix,
		batchCreatedAt,
	);
}

// Preserve overlay query params (e.g. ?view=chaos) that live outside the navigation model
function preserveOverlayParams(newUrl: string): string {
	const viewParam = new URL(window.location.href).searchParams.get('view');
	if (viewParam) {
		const separator = newUrl.includes('?') ? '&' : '?';
		return `${newUrl}${separator}view=${viewParam}`;
	}
	return newUrl;
}

// Update URL without triggering navigation
export function updateUrl(params?: Partial<NavigationParams>) {
	if (!browser) return;

	// Bail out before SvelteKit's router has finished init. updateUrl is
	// called from external hooks (useSinglePageMode, useStoryToggle) that
	// can't easily wait for routerReady themselves; if any of those calls
	// fires during hydration and replaceState throws, the throw propagates
	// out of _hydrate() and SvelteKit NEVER sets started=true. Every
	// subsequent updateUrl call (including click handlers) then fails
	// forever with "Cannot call replaceState before router is initialized".
	// HistoryManager's own URL-sync $effect re-runs when routerReady flips
	// true and re-emits the correct URL state, so dropping this early call
	// is harmless — the URL converges to the right value once the router is
	// ready.
	if (!routerReady) return;

	// Update isSharedView immediately if provided in params
	if (params?.isShared !== undefined) {
		isSharedView = params.isShared;
	}

	const newUrl = preserveOverlayParams(buildUrl(params));
	const currentUrl = UrlNavigationService.getFullUrl(currentAppUrl());

	// Only update if URL actually changed.
	// (DON'T update lastProcessedUrl here — let the effect handle it.)
	if (newUrl !== currentUrl) {
		replaceAppUrl(newUrl);
	}
}

// Navigate to new URL with history entry
export function navigateTo(params: Partial<NavigationParams>) {
	if (!browser) return;

	const newUrl = preserveOverlayParams(buildUrl(params));

	// Only navigate if URL actually changed
	if (newUrl !== lastProcessedUrl) {
		lastProcessedUrl = newUrl;
		goto(newUrl);
	}
}

// Track when SvelteKit's router has settled its first navigation. Calls to
// $app/navigation's replaceState/goto throw "Cannot call ... before router
// is initialized" if they fire during initial hydration before the router's
// internal `started` flag is set. onMount fires too early — the router init
// completes in a follow-up microtask. afterNavigate fires *after* the first
// navigation (including the initial page load) settles, which is exactly
// when replaceState becomes safe to call.
let routerReady = $state(false);
// The URL each navigation landed on, captured once per navigation: our own
// shallow URL updates in between aren't navigations.
let navigatedUrl = $state<URL | null>(null);
afterNavigate((navigation) => {
	routerReady = true;
	const shown = currentAppUrl();
	// Back/Forward loads the URL this history entry was first loaded with, not the
	// category or story the reader last saw there (page.state). Load that one,
	// the same way as opening it from a link (KNEWS-512).
	if (navigation.type === 'popstate' && shown.href !== page.url.href) {
		const url = shown.pathname + shown.search;
		void goto(url, { replaceState: true, noScroll: true, keepFocus: true, state: { appUrl: url } });
		return;
	}
	navigatedUrl = shown;
});

// Handle initial page load and browser navigation
$effect(() => {
	if (!browser || !routerReady || !navigatedUrl) return;

	const url = navigatedUrl;
	const urlString = UrlNavigationService.getFullUrl(url);

	// Build what we EXPECT the URL to be based on current state
	const expectedUrl = buildUrl();

	// If the page URL matches what we expect, we're in sync - nothing to do
	if (urlString === expectedUrl || urlString === lastProcessedUrl) {
		return;
	}

	// This is a real navigation (from browser back/forward or external)
	lastProcessedUrl = urlString;

	// Parse the URL
	const params = UrlNavigationService.parseUrl(url);

	// Update shared view state from URL
	const hasStory =
		(params.storyIndex !== null && params.storyIndex !== undefined) ||
		(params.clusterId !== null && params.clusterId !== undefined);

	if (params.isShared && hasStory) {
		isSharedView = true;
	} else if (params.isShared && !hasStory) {
		// If shared=1 but no story, clean it from URL
		isSharedView = false;
		const cleanUrl = new URL(url);
		cleanUrl.searchParams.delete('shared');
		const cleanedUrlString = cleanUrl.pathname + cleanUrl.search;
		lastProcessedUrl = cleanedUrlString;
		replaceAppUrl(cleanedUrlString);
		return; // Don't call onNavigate for this cleanup
	} else {
		isSharedView = false;
	}

	// Notify parent component about navigation
	const hasParams =
		params.batchId !== undefined ||
		params.categoryId !== undefined ||
		params.storyIndex !== undefined ||
		params.clusterId !== undefined ||
		params.dataLang !== undefined ||
		params.isShared !== undefined;

	if (hasParams && onNavigate) {
		onNavigate(params);
	}
});

// Track previous props to detect actual changes
let previousBatchId = $state<string>();
let previousCategoryId = $state<string>();
let previousStoryIndex = $state<number | null>();
let previousIsLatestBatch = $state<boolean>();

// Track previous values including stories count for format normalization
let previousStoriesCount = $state(0);

// Update URL when props change (but only call updateUrl, which is idempotent)
$effect(() => {
	if (!browser || !routerReady) return;

	// Only update URL if props actually changed
	const batchChanged = batchId !== previousBatchId;
	const categoryChanged = categoryId !== previousCategoryId;
	const storyChanged = storyIndex !== previousStoryIndex;
	const latestBatchChanged = isLatestBatch !== previousIsLatestBatch;
	const storiesLoaded = stories.length > 0 && previousStoriesCount === 0;

	if (batchChanged || categoryChanged || storyChanged || latestBatchChanged || storiesLoaded) {
		previousBatchId = batchId;
		previousCategoryId = categoryId;
		previousStoryIndex = storyIndex;
		previousIsLatestBatch = isLatestBatch;
		previousStoriesCount = stories.length;

		// Don't update URL on initial stories load if we already have a story in the URL
		// This prevents overwriting article URLs with category URLs when loading from a direct link
		if (storiesLoaded && !storyChanged && !batchChanged && !categoryChanged) {
			const parsedUrl = UrlNavigationService.parseUrl(currentAppUrl());
			// Use != null (loose equality) to catch both null and undefined
			const hasStoryInUrl = parsedUrl.storyIndex != null || parsedUrl.clusterId != null;

			if (hasStoryInUrl || isSharedView) {
				// Don't update URL - keep the original story URL or shared view state
				return;
			}
		}

		// Update URL to reflect current state
		// updateUrl() is idempotent - it won't do anything if the URL is already correct
		updateUrl();
	}
});
</script>
