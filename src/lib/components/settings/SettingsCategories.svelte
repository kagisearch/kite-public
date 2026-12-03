<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import Select from '$lib/components/Select.svelte';
import { categorySettings } from '$lib/data/settings.svelte.js';
import type { CategoryMetadata } from '$lib/services/categoryMetadataService';
import { categoryMetadataStore } from '$lib/stores/categoryMetadata.svelte';
import type { Category } from '$lib/types';
import { getCategoryDisplayName } from '$lib/utils/category';
import ContributeCategoryModal from './ContributeCategoryModal.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import {
	IconCategory,
	IconCheck,
	IconCircleCheck,
	IconSearch,
	IconWorld,
	IconX,
} from '@tabler/icons-svelte';
import { untrack } from 'svelte';
import { dndzone, TRIGGERS } from 'svelte-dnd-action';
import { flip } from 'svelte/animate';

// Contribute modal state
let showContributeModal = $state(false);

// Props
interface Props {
	categories?: Category[];
}

let { categories: allCategories = [] }: Props = $props();

// Track dragging state
let isDragging = $state(false);
let draggedItemId = $state<string | null>(null);

// Animation duration
const flipDurationMs = 200;

// Local state for drag and drop - only updated when not dragging
let enabledItems = $state<Array<{ id: string; name: string }>>([]);
let disabledItems = $state<Array<{ id: string; name: string }>>([]);

// Category filtering
let categoryFilter = $state('all');

// Search state
let searchQuery = $state('');

// Quick-jump letter filter
let letterFilter = $state<string | null>(null);

// Track container height to prevent shrinking when filtering
let disabledContainerRef = $state<HTMLElement | null>(null);
let containerMinHeight = $state<number>(320); // Default min height

// Capture natural height when showing all items (no filters)
$effect(() => {
	if (disabledContainerRef && categoryFilter === 'all' && !letterFilter && !searchQuery) {
		// Measure after DOM updates
		requestAnimationFrame(() => {
			if (disabledContainerRef) {
				const height = disabledContainerRef.scrollHeight;
				if (height > containerMinHeight) {
					containerMinHeight = height;
				}
			}
		});
	}
});

// Get all available letters from disabled items
const availableLetters = $derived.by(() => {
	const letters = new Set<string>();
	disabledItems.forEach((item) => {
		const displayName = getDisplayName(item);
		const firstLetter = displayName.charAt(0).toUpperCase();
		if (/[A-Z]/.test(firstLetter)) {
			letters.add(firstLetter);
		} else {
			letters.add('#');
		}
	});
	return Array.from(letters).sort();
});

// All possible letters for the quick-jump bar
const allLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// Filter options for the Select component
const filterOptions = $derived([
	{ value: 'all', label: s('settings.categories.types.all') || 'All' },
	{
		value: 'core',
		label: s('settings.categories.types.core') || 'Kagi Curated',
		icon: IconCheck,
		tooltip:
			s('settings.categories.coreTooltip') ||
			'Maintained by Kagi team. High quality, diverse perspectives.',
	},
	{
		value: 'community',
		label: s('settings.categories.types.community') || 'Community',
		icon: IconWorld,
		tooltip:
			s('settings.categories.communityTooltip') ||
			'Community-maintained feeds. May have fewer sources or perspectives.',
	},
]);

// Sync categories from props into the store when they change
$effect(() => {
	if (allCategories.length > 0) {
		untrack(() => {
			categorySettings.setAllCategories(allCategories);
			// Note: initWithDefaults() is NOT called here — DataLoader already handles
			// first-time setup. Calling it on every mount caused unnecessary saves that
			// could trigger sync and overwrite user changes (KNEWS-219).
			syncFromStore();
		});
	}
});

// Sync from store when not dragging
$effect(() => {
	// Explicitly track dependencies
	void categorySettings.enabled;
	void categorySettings.disabled;
	void categorySettings.temporaryCategory;

	if (!isDragging) {
		syncFromStore();
	}
});

function syncFromStore() {
	// Filter out temporary category from enabled list - it should only appear in disabled
	enabledItems = categorySettings.enabled
		.filter((categoryId) => categoryId !== categorySettings.temporaryCategory)
		.map((categoryId) => {
			const category = categorySettings.allCategories.find((cat) => cat.id === categoryId);
			// Fallback to metadata if category not in current batch
			if (!category) {
				const metadata = categoryMetadataStore.findById(categoryId);
				return {
					id: categoryId,
					name: metadata?.displayName || categoryId,
				};
			}
			return {
				id: categoryId,
				name: category.name,
			};
		});

	// Temporary category should appear in disabled list
	const disabledCategoryIds = categorySettings.temporaryCategory
		? [...categorySettings.disabled, categorySettings.temporaryCategory]
		: categorySettings.disabled;

	disabledItems = disabledCategoryIds
		.filter((categoryId, index, self) => self.indexOf(categoryId) === index) // Remove duplicates
		.map((categoryId) => {
			const category = categorySettings.allCategories.find((cat) => cat.id === categoryId);
			// Fallback to metadata if category not in current batch
			if (!category) {
				const metadata = categoryMetadataStore.findById(categoryId);
				return {
					id: categoryId,
					name: metadata?.displayName || categoryId,
				};
			}
			return {
				id: categoryId,
				name: category.name,
			};
		})
		.sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)));
}

// Get category type for filtering (core or community)
function getCategoryType(categoryId: string): 'core' | 'community' {
	// Skip shadow placeholder items created by the drag library
	if (categoryId.startsWith('id:dnd-shadow-placeholder')) {
		return 'community';
	}

	const metadata = categoryMetadataStore.findById(categoryId);
	if (!metadata) {
		// Don't spam warnings for common categories that might not be in metadata
		if (categoryMetadataStore.isLoaded) {
			console.warn(`No metadata found for category: ${categoryId}`);
		}
		return 'community';
	}
	return metadata.isCore ? 'core' : 'community';
}

// Check if category is core (maintained by Kagi)
function isCoreCategory(categoryId: string): boolean {
	const metadata = categoryMetadataStore.findById(categoryId);
	return metadata?.isCore ?? false;
}

// Helper to get display name with metadata lookup from global store
function getDisplayName(category: Category | { id: string; name: string }): string {
	const metadata = categoryMetadataStore.findById(category.id);
	if (!metadata) {
		// Fallback: return the name directly if no metadata found
		return category.name;
	}
	return getCategoryDisplayName(category as Category, metadata);
}

// Check if category matches search query and letter filter
function matchesSearch(category: { id: string; name: string }): boolean {
	const displayName = getDisplayName(category);

	// Check letter filter
	if (letterFilter) {
		const firstLetter = displayName.charAt(0).toUpperCase();
		const categoryLetter = /[A-Z]/.test(firstLetter) ? firstLetter : '#';
		if (categoryLetter !== letterFilter) return false;
	}

	// Check search query
	if (!searchQuery.trim()) return true;
	const query = searchQuery.toLowerCase().trim();
	return displayName.toLowerCase().includes(query) || category.id.toLowerCase().includes(query);
}

// Count categories by type for filter labels
function getCategoryCounts() {
	const counts = {
		all: disabledItems.length,
		core: 0,
		community: 0,
	};

	disabledItems.forEach((item) => {
		const isCore = isCoreCategory(item.id);
		if (isCore) {
			counts.core++;
		} else {
			counts.community++;
		}
	});

	return counts;
}

// Update filter options with counts
const filterOptionsWithCounts = $derived.by(() => {
	const counts = getCategoryCounts();
	return filterOptions.map((option) => ({
		...option,
		label:
			option.value === 'all'
				? `${s('settings.categories.allCategories') || 'All'} (${counts.all})`
				: `${option.label} (${counts[option.value as keyof typeof counts] || 0})`,
	}));
});

// Drag handlers for enabled zone
function handleEnabledConsider(e: CustomEvent) {
	const { trigger, id } = e.detail.info;
	if (trigger === TRIGGERS.DRAG_STARTED) {
		isDragging = true;
		draggedItemId = id;
	}
	enabledItems = e.detail.items;
}

function handleEnabledFinalize(e: CustomEvent) {
	const { trigger } = e.detail.info;
	const isDroppedTrigger =
		trigger === TRIGGERS.DROPPED_INTO_ZONE || trigger === TRIGGERS.DROPPED_INTO_ANOTHER;

	// Return early if not a dropped trigger (e.g. a click event when disabling a category)
	// This ensures stale data is not used in the other events.
	if (!isDroppedTrigger) {
		return;
	}

	isDragging = false;
	draggedItemId = null;

	const newItems = e.detail.items;

	// Extract the new enabled categories in their drag order
	const newEnabled = newItems.map((item: any) => item.id);

	// Save the temporary category ID before we modify anything
	const tempCategoryId = categorySettings.temporaryCategory;

	// If the temporary category was enabled, clear the temporary flag FIRST
	// We do this BEFORE setEnabled so syncFromStore() doesn't filter it out
	if (tempCategoryId && newEnabled.includes(tempCategoryId)) {
		categorySettings.clearTemporaryFlag();
	}

	// Update enabled/disabled states
	// This will handle adding the category to enabled list
	categorySettings.setEnabled(newEnabled);

	// Update the global order to preserve the exact drag order within enabled categories
	// Build new order: enabled categories in drag order + disabled categories in original order
	const currentDisabled = categorySettings.disabled;
	const disabledInOrder = categorySettings.order.filter((id) => currentDisabled.includes(id));

	// Merge enabled (in new order) with disabled (in old order)
	// For now, put enabled first, then disabled - this preserves the drag order
	const newOrder = [...newEnabled, ...disabledInOrder];
	categorySettings.setOrder(newOrder);
}

// Drag handlers for disabled zone
function handleDisabledConsider(e: CustomEvent) {
	const { trigger, id } = e.detail.info;
	if (trigger === TRIGGERS.DRAG_STARTED) {
		isDragging = true;
		draggedItemId = id;
	}
	// Only update if we have valid items to avoid undefined errors
	if (e.detail?.items) {
		disabledItems = e.detail.items;
	}
}

function handleDisabledFinalize(e: CustomEvent) {
	const { trigger } = e.detail.info;
	const isDroppedTrigger =
		trigger === TRIGGERS.DROPPED_INTO_ZONE || trigger === TRIGGERS.DROPPED_INTO_ANOTHER;

	// Return early if not a dropped trigger (e.g. a click event when disabling a category)
	// This ensures stale data is not used in the other events.
	if (!isDroppedTrigger) {
		return;
	}

	isDragging = false;
	draggedItemId = null;

	// Check if we have valid items to avoid undefined errors
	if (!e.detail?.items) {
		return;
	}

	const newItems = e.detail.items;

	// Extract the new disabled categories in their drag order
	const newDisabled = newItems.map((item: any) => item.id);

	// When working with filtered items, we need to preserve the order of categories
	// that aren't currently visible in the filter
	const hiddenDisabled = disabledItems
		.filter((item) => {
			const categoryType = getCategoryType(item.id);
			return categoryFilter !== 'all' && categoryType !== categoryFilter;
		})
		.map((item) => item.id);

	// Combine visible reordered items with hidden items (maintain their original order)
	const allDisabled = [...newDisabled, ...hiddenDisabled];

	// Update enabled/disabled states
	categorySettings.setDisabled(allDisabled);

	// Update the global order to preserve the exact drag order within disabled categories
	const currentEnabled = categorySettings.enabled;
	const enabledInOrder = categorySettings.order.filter((id) => currentEnabled.includes(id));

	// Merge enabled (in old order) with disabled (in new order)
	const newOrder = [...enabledInOrder, ...allDisabled];
	categorySettings.setOrder(newOrder);
}

// Click handlers for toggling categories
function handleEnabledClick(categoryId: string) {
	// Prevent disabling the last category
	if (enabledItems.length > 1) {
		// Move from enabled to disabled
		categorySettings.disableCategory(categoryId);
	}
}

function handleDisabledClick(categoryId: string) {
	// Move from disabled to enabled
	categorySettings.enableCategory(categoryId);
}
</script>

<SettingsSection
	title={s('settings.categories.enabled') || 'Enabled Categories'}
	icon={IconCircleCheck}
	description={s('settings.categories.instructions') ||
		'Drag to reorder categories or click to enable/disable them.'}
>
	<div
		class="mt-3 flex min-h-[40px] flex-wrap gap-2 rounded-xl border-2 border-dashed p-3"
		class:border-primary-200={!isDragging}
		class:border-transparent={isDragging}
		use:dndzone={{
			items: enabledItems,
			flipDurationMs,
			type: 'category',
			dropTargetStyle: {
				outline: 'rgba(59, 130, 246, 0.5) solid 2px',
				outlineOffset: '-2px',
				borderRadius: '0.5rem',
			},
			morphDisabled: true,
			dragDisabled: enabledItems.length === 1,
		}}
		onconsider={handleEnabledConsider}
		onfinalize={handleEnabledFinalize}
	>
		{#each enabledItems as category, index (`enabled-${category.id}-${index}`)}
			{@const isCore = isCoreCategory(category.id)}
			<div
				animate:flip={{ duration: flipDurationMs }}
				class="group inline-flex items-center gap-1.5 rounded-lg border border-purple-600/40 bg-purple-600/10 px-3 py-1.5 text-sm font-medium text-accent-links transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring
					{draggedItemId === category.id ? 'opacity-50' : ''}
					{enabledItems.length === 1
					? 'cursor-not-allowed opacity-75'
					: 'cursor-grab hover:bg-purple-600/20 active:cursor-grabbing'}"
				title={enabledItems.length === 1
					? s('settings.categories.lastCategory') || 'Cannot disable the last category'
					: s('settings.categories.disable') || 'Click to disable, drag to reorder'}
				role="button"
				tabindex={enabledItems.length === 1 ? -1 : 0}
				aria-disabled={enabledItems.length === 1}
				aria-label={enabledItems.length === 1
					? `${getDisplayName(category)} - last category, cannot disable`
					: `${getDisplayName(category)} - click to disable or drag to reorder`}
				onclick={(e) => {
					e.stopPropagation();
					e.preventDefault();
					if (enabledItems.length > 1) {
						handleEnabledClick(category.id);
					}
				}}
				onkeydown={(e) => {
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						e.stopPropagation();
						if (enabledItems.length > 1) {
							handleEnabledClick(category.id);
						}
					}
				}}
				onmousedown={(e) => {
					if (enabledItems.length === 1) {
						e.stopPropagation();
					}
				}}
			>
				<span class="select-none">
					{getDisplayName(category)}
				</span>
			</div>
		{/each}
		{#if enabledItems.length === 0}
			<div class="text-sm text-primary-600">
				{s('settings.categories.noEnabled') || 'No enabled categories'}
			</div>
		{/if}
	</div>
</SettingsSection>

<SettingsSection
	title={s('settings.categories.disabled') || 'Available Categories'}
	icon={IconCategory}
>
	{#snippet actions()}
		<div class="w-48 flex-none">
			<Select
				bind:value={categoryFilter}
				options={filterOptionsWithCounts}
				label={s('settings.categories.filterByType') || 'Filter'}
				hideLabel
				placeholder={s('settings.categories.filterPlaceholder') || 'All'}
				className="text-xs"
				height="h-8"
				onChange={(value: string) => {
					categoryFilter = value;
				}}
			/>
		</div>
	{/snippet}

	<div class="mt-3 mb-3 space-y-3">
		<!-- Search input -->
		<div class="relative">
			<IconSearch
				size={16}
				class="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-primary-600"
				aria-hidden="true"
			/>
			<input
				type="text"
				bind:value={searchQuery}
				placeholder={s('settings.categories.searchPlaceholder') || 'Search categories...'}
				class="h-10 w-full rounded-lg border border-primary-400 bg-input-bg ps-9 pe-9 text-sm text-primary placeholder-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
			/>
			{#if searchQuery}
				<button
					type="button"
					onclick={() => (searchQuery = '')}
					class="absolute end-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-primary-600 hover:bg-primary-50 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
					aria-label={s('ui.clear') || 'Clear search'}
				>
					<IconX size={16} aria-hidden="true" />
				</button>
			{/if}
		</div>

		<!-- Quick-jump letter bar -->
		<div class="flex flex-wrap justify-center gap-0.5">
			<button
				type="button"
				onclick={() => (letterFilter = null)}
				class="cursor-pointer rounded-lg px-1.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring
					{letterFilter === null
					? 'bg-primary-700 text-primary-25'
					: 'text-primary-600 hover:bg-primary-50 hover:text-primary-800'}"
				aria-pressed={letterFilter === null}
			>
				All
			</button>
			{#each allLetters as letter}
				{@const hasItems = availableLetters.includes(letter)}
				<button
					type="button"
					onclick={() => (letterFilter = letterFilter === letter ? null : letter)}
					disabled={!hasItems}
					class="size-6 rounded-lg text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring
						{letterFilter === letter
						? 'bg-primary-700 text-primary-25'
						: hasItems
							? 'cursor-pointer text-primary-600 hover:bg-primary-50 hover:text-primary-800'
							: 'cursor-not-allowed text-primary-200'}"
					aria-pressed={letterFilter === letter}
				>
					{letter}
				</button>
			{/each}
		</div>
	</div>

	<!-- Always use dndzone, dynamic min-height to prevent shrinking when filtering -->
	<div
		bind:this={disabledContainerRef}
		class="flex flex-wrap content-start gap-2 rounded-xl border-2 border-dashed p-3"
		style="min-height: {containerMinHeight}px"
		class:border-primary-200={!isDragging}
		class:border-transparent={isDragging}
		use:dndzone={{
			items: disabledItems,
			flipDurationMs,
			type: 'category',
			dropTargetStyle: {
				outline: 'rgba(156, 163, 175, 0.5) solid 2px',
				outlineOffset: '-2px',
				borderRadius: '0.5rem',
			},
			morphDisabled: true,
		}}
		onconsider={handleDisabledConsider}
		onfinalize={handleDisabledFinalize}
	>
		{#each disabledItems as category, index (`disabled-${category.id}-${index}`)}
			{@const isCore = isCoreCategory(category.id)}
			{@const matchesTypeFilter =
				categoryFilter === 'all' || (categoryFilter === 'core' ? isCore : !isCore)}
			{@const isFiltered = !matchesTypeFilter || !matchesSearch(category)}
			{@const isBeingDragged = draggedItemId === category.id}
			<div
				animate:flip={{ duration: flipDurationMs }}
				class="group inline-flex cursor-grab items-center gap-1.5 rounded-lg border border-primary-200 bg-input-bg px-3 py-1.5 text-sm font-medium text-primary-800 transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring active:cursor-grabbing
					{isBeingDragged ? 'opacity-50' : ''}"
				style={isFiltered && !isBeingDragged
					? 'position: absolute; left: -9999px; opacity: 0; pointer-events: none;'
					: ''}
				title={s('settings.categories.enable') || 'Click to enable, drag to reorder'}
				role="button"
				tabindex={isFiltered ? -1 : 0}
				aria-label={`${getDisplayName(category)} - click to enable or drag to reorder`}
				onclick={(e) => {
					e.stopPropagation();
					e.preventDefault();
					handleDisabledClick(category.id);
				}}
				onkeydown={(e) => {
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						e.stopPropagation();
						handleDisabledClick(category.id);
					}
				}}
				onmousedown={(e) => e.stopPropagation()}
			>
				<span class="select-none">
					{getDisplayName(category)}
				</span>
			</div>
		{/each}
		{#if disabledItems.length === 0}
			<div class="pointer-events-none text-sm text-primary-600 select-none">
				{s('settings.categories.noDisabled') || 'All categories enabled'}
			</div>
		{:else if disabledItems.every((item) => !matchesSearch(item))}
			<div class="pointer-events-none text-sm text-primary-600 select-none">
				{#if searchQuery}
					{s('settings.categories.noSearchResults') || 'No categories match your search'}
				{:else if letterFilter}
					{s('settings.categories.noLetterResults') ||
						`No categories starting with "${letterFilter}"`}
				{:else}
					{s('settings.categories.noFiltered') || 'No categories match the current filter'}
				{/if}
			</div>
		{/if}
	</div>

	<div class="mt-4 flex justify-center">
		<button
			type="button"
			onclick={() => (showContributeModal = true)}
			class="cursor-pointer rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
		>
			{s('settings.categories.contribute') || '+ Contribute a category'}
		</button>
	</div>
</SettingsSection>

<ContributeCategoryModal
	visible={showContributeModal}
	onClose={() => (showContributeModal = false)}
/>
