<script lang="ts">
import { browser } from '$app/environment';
import { replaceAppUrl } from '$lib/client/appUrl';
import { s } from '$lib/client/localization.svelte';
import { features } from '$lib/config/features';
import { type SearchResult, SearchService } from '$lib/services/search';
import type { Category, Story } from '$lib/types';
import { scrollLock } from '$lib/utils/scrollLock';
import SearchInput from './SearchInput.svelte';
import SearchResults from './SearchResults.svelte';
import { IconLoader2 } from '@tabler/icons-svelte';
import { untrack } from 'svelte';

interface Props {
	visible: boolean;
	allCategoryStories: Record<string, Story[]>;
	categories: Category[];
	currentCategory: string;
	/** Query to pre-fill and run when the modal opens (from a /search?q= URL). */
	initialQuery?: string;
	onInitialQueryUsed?: () => void;
	onClose: () => void;
	onSelectStory: (categoryId: string, story: Story, batchId?: string, batchDate?: string) => void;
}

let {
	visible,
	allCategoryStories,
	categories,
	initialQuery = '',
	onInitialQueryUsed,
	onClose,
	onSelectStory,
}: Props = $props();

// Initialize search service
let searchService: SearchService;
let searchInput = $state<SearchInput>();

// Local state
let searchState = $state({
	query: '',
	filters: [] as any[], // TODO: fix type
	results: [] as SearchResult[],
	localResults: [] as SearchResult[],
	historicalResults: [] as SearchResult[],
	isLoading: false,
	isSearchingHistorical: false,
	isLoadingMore: false,
	hasMore: false,
	selectedIndex: 0,
	localCount: 0,
	historicalCount: 0,
	totalCount: 0,
});

let filterSuggestions = $state<any[]>([]);
let filterSuggestionIndex = $state(0);
let showFilterSuggestions = $state(false);
let isLoadingBatch = $state(false);
let currentFilterContext = $state<any>(null);

// Initialize search service when categories change
$effect(() => {
	if (categories.length > 0) {
		if (!searchService) {
			searchService = new SearchService(categories);
		} else {
			searchService.updateCategories(categories);
		}
	}
});

// Initialize search service when visible
$effect(() => {
	if (visible && searchService) {
		// Clear search when opening
		searchService.clear();
		searchState.filters = [];
		searchState.query = '';

		// Reset loading state when modal opens
		isLoadingBatch = false;

		// Untracked: clearing the query after use must not re-run this effect.
		const prefill = untrack(() => initialQuery);

		// Focus input. The input binds after the first run, which re-runs this
		// effect, so the initial query is applied only once the element exists.
		const element = searchInput?.getElement();
		if (element) {
			if (prefill) element.textContent = prefill;
			setTimeout(() => {
				element.focus();
				if (prefill) placeCaretAtEnd(element);
			}, 0);

			// Consume the initial query (even an empty one) so reopening starts blank.
			untrack(() => {
				onInitialQueryUsed?.();
				if (prefill) handleInput(prefill, prefill.length);
			});
		}
	}
});

// Other categories load in the background after the first paint, so a search
// run right away (e.g. from a /search?q= link) only sees some of them. Re-run
// the current query whenever more stories arrive while the modal is open.
// Count stories, not keys: the DB seed can pre-create empty category arrays.
let searchedStoryCount = 0;
$effect(() => {
	let count = 0;
	for (const stories of Object.values(allCategoryStories)) count += stories?.length ?? 0;
	if (!visible) {
		searchedStoryCount = 0;
		return;
	}
	const grew = count > searchedStoryCount;
	searchedStoryCount = count;
	if (!grew) return;
	untrack(() => {
		if (!searchState.query) return;
		const text = searchInput?.getTextFromContentEditable() ?? '';
		if (text) handleInput(text, text.length);
	});
});

// Mirror the query into ?q= while the modal is open, so refresh and copied
// links bring the search back (KNEWS-558). replaceState, not pushState: typing
// must not fill the history. Debounced because Safari throws on rapid calls.
let urlSyncedWhileOpen = false;
$effect(() => {
	if (!browser) return;
	const query = visible ? searchState.query.trim() : '';
	if (!visible && !urlSyncedWhileOpen) return; // never strip a ?q= the page hasn't used yet
	urlSyncedWhileOpen = visible;

	const timer = setTimeout(
		() => {
			const url = new URL(window.location.href);
			if ((url.searchParams.get('q') ?? '') === query && (query || !url.searchParams.has('q'))) {
				return;
			}
			if (query) url.searchParams.set('q', query);
			else url.searchParams.delete('q');
			// replaceAppUrl, so Back/Forward (which restores page.state.appUrl,
			// KNEWS-512) brings the search back too.
			try {
				replaceAppUrl(url.pathname + url.search + url.hash);
			} catch {
				// Router not initialised yet; the URL just isn't mirrored this time.
			}
		},
		visible ? 300 : 0,
	);
	return () => clearTimeout(timer);
});

function placeCaretAtEnd(element: HTMLElement) {
	const selection = window.getSelection();
	if (!selection) return;
	const range = document.createRange();
	range.selectNodeContents(element);
	range.collapse(false);
	selection.removeAllRanges();
	selection.addRange(range);
}

// Handle scroll lock
$effect(() => {
	if (!browser) return;

	if (visible) {
		scrollLock.lock();
		return () => scrollLock.unlock();
	}
});

// Platform detection for keyboard shortcuts
const isMac = $derived(
	browser &&
		(('userAgentData' in navigator && (navigator as any).userAgentData?.platform === 'macOS') ||
			navigator.userAgent.toUpperCase().indexOf('MAC') >= 0),
);

async function handleInput(text: string, cursorPosition: number) {
	if (!searchService) return;

	const result = searchService.updateFromInput(text, cursorPosition);

	// Update filter suggestions and context (only if filters are enabled)
	if (features.searchFilters) {
		filterSuggestions = result.suggestions;
		currentFilterContext = result.context;
		showFilterSuggestions = filterSuggestions.length > 0;
		filterSuggestionIndex = 0;
	}

	// Update local state
	const state = searchService.getState();
	searchState.query = state.query;
	searchState.filters = state.filters;

	// Clear historical search state when query changes
	searchState.isSearchingHistorical = false;
	searchState.historicalCount = 0;
	searchState.historicalResults = [];
	searchState.totalCount = 0;

	// Execute search
	if (state.query || state.filters.some((f) => f.isValid)) {
		try {
			searchState.isLoading = true;

			// Start search with progressive updates
			searchService
				.executeSearch(
					allCategoryStories,
					categories,
					undefined,
					(localResults: SearchResult[], count: number) => {
						searchState.results = localResults;
						searchState.localResults = localResults;
						searchState.localCount = count;
						searchState.selectedIndex = 0;
						searchState.isLoading = false;
					},
					() => {
						searchState.isSearchingHistorical = true;
					},
					(historicalResults: SearchResult[], count: number) => {
						searchState.isSearchingHistorical = false;
						searchState.historicalResults = historicalResults;
						searchState.historicalCount = count;
						// Get combined results from service
						const state = searchService.getState();
						searchState.results = state.results;
						searchState.totalCount = state.totalCount;
						searchState.hasMore = state.hasMore;
					},
					() => {
						searchState.isSearchingHistorical = false;
					},
				)
				.catch((error) => {
					if (error?.name !== 'AbortError') {
						console.error('Search failed:', error);
					}
					searchState.isLoading = false;
				});
		} catch (error) {
			if (error instanceof Error && error.name !== 'AbortError') {
				console.error('Search failed:', error);
			}
			searchState.isLoading = false;
			searchState.isSearchingHistorical = false;
		}
	} else {
		// Clear results and cancel any in-flight searches
		searchService.clear();
		searchState.results = [];
		searchState.localResults = [];
		searchState.historicalResults = [];
		searchState.hasMore = false;
		searchState.selectedIndex = 0;
		searchState.isSearchingHistorical = false;
		searchState.isLoading = false;
		searchState.localCount = 0;
		searchState.historicalCount = 0;
		searchState.totalCount = 0;
	}
}

function handleKeyDown(event: KeyboardEvent) {
	// Filter suggestions take priority when visible
	if (showFilterSuggestions) {
		handleFilterKeyboard(event);
	} else {
		handleSearchKeyboard(event);
	}
}

function handleFilterKeyboard(event: KeyboardEvent) {
	switch (event.key) {
		case 'ArrowDown':
			event.preventDefault();
			event.stopPropagation();
			// Stop at the last suggestion, don't loop
			filterSuggestionIndex = Math.min(filterSuggestionIndex + 1, filterSuggestions.length - 1);
			break;

		case 'ArrowUp':
			event.preventDefault();
			event.stopPropagation();
			// Stop at the first suggestion, don't loop
			filterSuggestionIndex = Math.max(filterSuggestionIndex - 1, 0);
			break;

		case 'Enter':
		case 'Tab': {
			event.preventDefault();
			event.stopPropagation();
			const selected = filterSuggestions[filterSuggestionIndex];
			if (selected && searchService) {
				handleApplySuggestion(selected);
			}
			break;
		}

		case 'Escape':
			event.preventDefault();
			showFilterSuggestions = false;
			break;
	}
}

function handleSearchKeyboard(event: KeyboardEvent) {
	switch (event.key) {
		case 'Enter':
			event.preventDefault();
			if (searchState.results[searchState.selectedIndex]) {
				handleSelectResult(searchState.results[searchState.selectedIndex]);
			}
			break;

		case 'ArrowDown':
			event.preventDefault();
			if (searchState.results.length > 0) {
				// Stop at the last item, don't loop
				searchState.selectedIndex = Math.min(
					searchState.selectedIndex + 1,
					searchState.results.length - 1,
				);
			}
			break;

		case 'ArrowUp':
			event.preventDefault();
			if (searchState.results.length > 0) {
				// Stop at the first item, don't loop
				searchState.selectedIndex = Math.max(searchState.selectedIndex - 1, 0);
			}
			break;

		case 'Backspace':
			// Backspace is handled naturally by the contenteditable
			break;

		case 'Escape':
			event.preventDefault();
			if (!isLoadingBatch) {
				onClose();
			}
			break;
	}
}

function handleApplySuggestion(suggestion: any) {
	if (!searchService || !currentFilterContext) return;

	// For filter type suggestions (e.g., "cat" -> "category:"), just replace the text
	if (suggestion.isFilterType) {
		const element = searchInput?.getElement();
		if (element) {
			// Replace the partial text with the filter type
			const text = element.textContent || '';
			const newText = text.replace(/\b\w+$/, suggestion.value);
			element.textContent = newText;

			// Place cursor at the end
			const range = document.createRange();
			const sel = window.getSelection();
			range.selectNodeContents(element);
			range.collapse(false);
			sel?.removeAllRanges();
			sel?.addRange(range);
		}
	} else {
		// Add the filter to the state
		const newFilter = {
			type: currentFilterContext.type,
			value: suggestion.value,
			display: suggestion.display || suggestion.value,
			isValid: true,
		};

		searchState.filters = [...searchState.filters, newFilter];

		// Clear the filter text from the input
		const element = searchInput?.getElement();
		if (element) {
			const text = element.textContent || '';
			// Remove the filter pattern (e.g., "category:wor")
			const newText = text.replace(/\b(category|date|from|to):\S*\s*$/i, '');
			element.textContent = newText;

			// Place cursor at the end
			const range = document.createRange();
			const sel = window.getSelection();
			range.selectNodeContents(element);
			range.collapse(false);
			sel?.removeAllRanges();
			sel?.addRange(range);
		}

		// Update search service state
		searchService.state.filters = searchState.filters;

		// Execute search with the new filter
		executeSearchWithCurrentState();
	}

	// Clear suggestions
	showFilterSuggestions = false;
	filterSuggestions = [];
	currentFilterContext = null;
	filterSuggestionIndex = 0;
}

function handleRemoveFilter(index: number) {
	// Remove the filter at the specified index
	searchState.filters = searchState.filters.filter((_, i) => i !== index);

	// Update search service state
	if (searchService) {
		searchService.state.filters = searchState.filters;
	}

	// Re-execute search
	executeSearchWithCurrentState();
}

function executeSearchWithCurrentState() {
	if (!searchService) return;

	// Execute search with current query and filters
	if (searchState.query || searchState.filters.some((f) => f.isValid)) {
		try {
			searchState.isLoading = true;

			searchService
				.executeSearch(
					allCategoryStories,
					categories,
					undefined,
					(localResults: SearchResult[], count: number) => {
						searchState.results = localResults;
						searchState.localResults = localResults;
						searchState.localCount = count;
						searchState.selectedIndex = 0;
						searchState.isLoading = false;
					},
					() => {
						searchState.isSearchingHistorical = true;
					},
					(historicalResults: SearchResult[], count: number) => {
						searchState.isSearchingHistorical = false;
						searchState.historicalResults = historicalResults;
						searchState.historicalCount = count;
						const state = searchService.getState();
						searchState.results = state.results;
						searchState.totalCount = state.totalCount;
						searchState.hasMore = state.hasMore;
					},
					() => {
						searchState.isSearchingHistorical = false;
					},
				)
				.catch((error) => {
					if (error?.name !== 'AbortError') {
						console.error('Search failed:', error);
					}
					searchState.isLoading = false;
				});
		} catch (error) {
			console.error('Search failed:', error);
			searchState.isLoading = false;
			searchState.isSearchingHistorical = false;
		}
	} else {
		searchState.results = [];
		searchState.localResults = [];
		searchState.historicalResults = [];
		searchState.hasMore = false;
		searchState.selectedIndex = 0;
	}
}

async function handleLoadMore() {
	if (!searchService || searchState.isLoadingMore) return;

	searchState.isLoadingMore = true;

	try {
		await searchService.loadMoreResults();

		// Update state with new results after loading
		const state = searchService.getState();
		searchState.results = state.results;
		searchState.hasMore = state.hasMore;
		searchState.totalCount = state.totalCount;
		searchState.historicalCount = state.totalCount;
	} catch (error) {
		console.error('Failed to load more results:', error);
	} finally {
		searchState.isLoadingMore = false;
	}
}

async function handleSelectResult(result: SearchResult) {
	try {
		if (result.batchId) {
			isLoadingBatch = true;
		}

		await onSelectStory(result.categoryId, result.story, result.batchId, result.batchDate);

		// Only close modal if not loading batch (current results)
		// Historical results will close the modal after loading completes
		if (!result.batchId) {
			onClose();
		}
	} catch (error) {
		console.error('Error selecting story:', error);
		isLoadingBatch = false;
	}
}

// Cleanup
$effect(() => {
	return () => {
		if (searchService) {
			searchService.destroy();
		}
	};
});
</script>

{#if visible}
	<div
		class="fixed inset-0 z-modal flex items-start justify-center pt-20 px-4"
		ontouchmove={(e) => e.preventDefault()}
		style="touch-action: none;"
	>
		<!-- Backdrop -->
		<button
			class="absolute inset-0 bg-black/20 dark:bg-black/40 {isLoadingBatch
				? 'cursor-not-allowed'
				: ''}"
			onclick={() => {
				if (!isLoadingBatch) {
					onClose();
				}
			}}
			aria-label={s('search.close_search') || 'Close search'}
			disabled={isLoadingBatch}
		></button>

		<!-- Search Modal -->
		<div
			class="relative bg-modal-bg rounded-lg shadow-2xl w-full max-w-2xl h-[70vh] flex flex-col overflow-hidden {isLoadingBatch
				? 'pointer-events-none'
				: ''}"
			ontouchmove={(e) => e.stopPropagation()}
			style="touch-action: pan-y;"
		>
			<!-- Loading Overlay for Historical Results -->
			{#if isLoadingBatch}
				<div
					class="absolute inset-0 bg-white/80 dark:bg-graphite-950/80 backdrop-blur-sm z-50 flex items-center justify-center"
				>
					<div class="text-center">
						<IconLoader2 class="size-8 text-accent-links animate-spin mx-auto mb-4" />
						<p class="text-sm text-primary-600">
							{s('search.loading_historical_data') || 'Loading historical data...'}
						</p>
					</div>
				</div>
			{/if}
			<!-- Search Input -->
			<div class="border-b border-primary-100">
				<SearchInput
					bind:this={searchInput}
					filters={searchState.filters}
					suggestions={filterSuggestions}
					selectedSuggestionIndex={filterSuggestionIndex}
					isLoading={searchState.isLoading}
					onInput={handleInput}
					onKeydown={handleKeyDown}
					onApplySuggestion={handleApplySuggestion}
					onRemoveFilter={handleRemoveFilter}
				/>
			</div>

			<!-- Search Results -->
			<SearchResults
				results={searchState.results}
				selectedIndex={searchState.selectedIndex}
				isLoading={searchState.isLoading}
				isSearchingHistorical={searchState.isSearchingHistorical}
				isLoadingMore={searchState.isLoadingMore}
				hasMore={searchState.hasMore}
				query={searchState.query}
				totalCount={searchState.totalCount || searchState.results.length}
				localCount={searchState.localCount}
				historicalCount={searchState.historicalCount}
				onSelectResult={handleSelectResult}
				onLoadMore={handleLoadMore}
			/>

			<!-- Keyboard Shortcuts Help (hidden on mobile) -->
			<div
				class="hidden sm:block px-4 py-2 border-t border-primary-50 bg-primary-25 dark:bg-graphite-800/50"
			>
				<div class="flex items-center justify-between text-xs text-primary-600">
					<div class="flex items-center gap-4">
						<span class="flex items-center gap-1">
							<kbd class="px-1.5 py-0.5 bg-primary-100 dark:bg-graphite-700 rounded text-xs">↑↓</kbd
							>
							{s('search.navigate') || 'navigate'}
						</span>
						<span class="flex items-center gap-1">
							<kbd class="px-1.5 py-0.5 bg-primary-100 dark:bg-graphite-700 rounded text-xs"
								>Enter</kbd
							>
							{s('search.select') || 'select'}
						</span>
						<span class="flex items-center gap-1">
							<kbd class="px-1.5 py-0.5 bg-primary-100 dark:bg-graphite-700 rounded text-xs"
								>Esc</kbd
							>
							{s('search.close') || 'close'}
						</span>
					</div>
					<span class="flex items-center gap-1">
						<kbd class="px-1.5 py-0.5 bg-primary-100 dark:bg-graphite-700 rounded text-xs">
							{isMac ? '⌘' : 'Ctrl'}
						</kbd>
						<span>+</span>
						<kbd class="px-1.5 py-0.5 bg-primary-100 dark:bg-graphite-700 rounded text-xs"> K </kbd>
						{s('search.search') || 'search'}
					</span>
				</div>
			</div>
		</div>
	</div>
{/if}
