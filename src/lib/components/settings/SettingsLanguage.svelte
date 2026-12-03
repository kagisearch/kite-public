<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import {
	categorySettings,
	type ReadingLevel,
	readingLevelSettings,
} from '$lib/data/settings.svelte';
import DataLanguageSelector from './snippets/DataLanguageSelector.svelte';
import LanguageSelector from './snippets/LanguageSelector.svelte';
import SegmentedControl from './ui/SegmentedControl.svelte';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import {
	IconBook,
	IconChevronDown,
	IconLanguage,
	IconNews,
	IconSparkles,
} from '@tabler/icons-svelte';
import { getContext } from 'svelte';

// Get session from context to check subscription
const session = getContext<ClientSession | null>('session');
const isSubscriber = $derived(session?.subscription === true);

// Reading level options for global setting
const globalReadingLevels: {
	value: ReadingLevel;
	labelKey: string;
	fallback: string;
	description: string;
}[] = [
	{
		value: 'normal',
		labelKey: 'settings.readingLevel.levels.default',
		fallback: 'Normal',
		description: 'Original text without simplification',
	},
	{
		value: 'simple',
		labelKey: 'settings.readingLevel.levels.simple',
		fallback: 'Simple',
		description: 'Clear and straightforward language (B1 level)',
	},
	{
		value: 'very-simple',
		labelKey: 'settings.readingLevel.levels.verySimple',
		fallback: 'Very Simple',
		description: 'Basic vocabulary and short sentences (A2 level)',
	},
];

// Reading level options for per-category (includes "Use Global" option)
const categoryReadingLevels: {
	value: ReadingLevel | 'use-global';
	labelKey: string;
	fallback: string;
	description: string;
}[] = [
	{
		value: 'use-global',
		labelKey: 'settings.readingLevel.levels.useGlobal',
		fallback: 'Global',
		description: 'Use the global reading level setting',
	},
	{
		value: 'normal',
		labelKey: 'settings.readingLevel.levels.default',
		fallback: 'Normal',
		description: 'Original text without simplification',
	},
	{
		value: 'simple',
		labelKey: 'settings.readingLevel.levels.simple',
		fallback: 'Simple',
		description: 'Clear and straightforward language (B1 level)',
	},
	{
		value: 'very-simple',
		labelKey: 'settings.readingLevel.levels.verySimple',
		fallback: 'Very Simple',
		description: 'Basic vocabulary and short sentences (A2 level)',
	},
];

// Segmented-control options; the sparkle marks the simplified levels
const globalLevelOptions = $derived(
	globalReadingLevels.map((level) => ({
		value: level.value,
		label: s(level.labelKey) || level.fallback,
		title: level.description,
		icon: level.value !== 'normal' ? IconSparkles : undefined,
	})),
);

const categoryLevelOptions = $derived(
	categoryReadingLevels.map((level) => ({
		value: level.value,
		label: s(level.labelKey) || level.fallback,
		title: level.description,
		icon: level.value !== 'normal' && level.value !== 'use-global' ? IconSparkles : undefined,
	})),
);

// Categories that don't support simplification
const unsimplifiableCategories = ['onthisday', 'comingup'];

// Get all enabled categories sorted by order (excluding unsimplifiable ones)
const enabledCategories = $derived.by(() => {
	const enabled = categorySettings.enabled;
	const order = categorySettings.order;
	const allCats = categorySettings.allCategories;

	// Filter to only enabled categories, excluding unsimplifiable ones
	const enabledCats = allCats.filter(
		(cat) => enabled.includes(cat.id) && !unsimplifiableCategories.includes(cat.id),
	);

	// Sort by order
	return enabledCats.sort((a, b) => {
		const aIndex = order.indexOf(a.id);
		const bIndex = order.indexOf(b.id);
		if (aIndex === -1) return 1;
		if (bIndex === -1) return -1;
		return aIndex - bIndex;
	});
});

// Get the current override for a category (or 'use-global' if no override)
function getCategoryOverride(categoryId: string): ReadingLevel | 'use-global' {
	const override = readingLevelSettings.getCategoryOverride(categoryId);
	return override || 'use-global';
}

// Set the reading level for a category
function setCategoryLevel(categoryId: string, level: ReadingLevel | 'use-global') {
	readingLevelSettings.setForCategory(categoryId, level);
}

// Count of categories with overrides
const overrideCount = $derived(readingLevelSettings.getCategoriesWithOverrides().length);

// Check if any simplification is enabled (global or any override)
const hasAnySimplification = $derived(
	readingLevelSettings.global !== 'normal' || overrideCount > 0,
);

// What the chosen default level means, under the picker
function levelHint(level: ReadingLevel): string {
	switch (level) {
		case 'very-simple':
			return (
				s('settings.readingLevel.info.verySimpleDescription') ||
				'Basic vocabulary and short sentences (A2). Ideal for language learners.'
			);
		case 'simple':
			return (
				s('settings.readingLevel.info.simpleDescription') ||
				'Clear language at an intermediate level (B1). Good for general readers.'
			);
		default:
			return (
				s('settings.readingLevel.global.description') ||
				'This applies to all categories unless you set a specific level below.'
			);
	}
}
// Per-category reading levels fold away until asked for; they start open when
// some are set, and the reader can still fold them.
let showCategoryLevels = $state(readingLevelSettings.getCategoriesWithOverrides().length > 0);
</script>

<SettingsSection
	title={s('settings.subsections.localization') || 'Language & Region'}
	icon={IconLanguage}
>
	<LanguageSelector showLoadingSpinner={true} settingRow />
</SettingsSection>

<SettingsSection
	title={s('settings.dataLanguage.label') || 'Content Language'}
	icon={IconNews}
	headingId="content-language-heading"
>
	<div class="mt-3">
		<DataLanguageSelector
			showLoadingSpinner={true}
			showTranslateLink={true}
			settingRow
			labelledby="content-language-heading"
		/>
	</div>
</SettingsSection>

<SettingsSection
	title={s('settings.readingLevel.title') || 'Reading Level'}
	icon={IconBook}
	description={isSubscriber
		? s('settings.readingLevel.info.howItWorks') ||
			'When you open a story, the content will be automatically simplified to your chosen reading level. You can still manually change the level for any story.'
		: undefined}
>
	{#snippet actions()}
		{#if isSubscriber && hasAnySimplification}
			<button
				onclick={() => readingLevelSettings.resetAll()}
				class="text-sm text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
			>
				{s('settings.readingLevel.resetAll') || 'Reset all'}
			</button>
		{/if}
	{/snippet}

	{#if isSubscriber}
		<SettingRow
			label={s('settings.readingLevel.global.label') || 'Default Reading Level'}
			description={levelHint(readingLevelSettings.global)}
			labelId="reading-level-global-label"
			wide
		>
			<SegmentedControl
				value={readingLevelSettings.global}
				options={globalLevelOptions}
				labelledby="reading-level-global-label"
				onChange={(value) => (readingLevelSettings.global = value)}
			/>
		</SettingRow>

		<SettingRow
			label={s('settings.readingLevel.categories.label') || 'Category Overrides'}
			description={s('settings.readingLevel.categories.description') ||
				'Override the default level for specific categories. Categories set to "Global" will use your default setting above.'}
			labelId="reading-level-categories-label"
		>
			{#snippet badge()}
				{#if overrideCount > 0}
					<span
						class="rounded-full bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-700 tabular-nums"
						>{overrideCount}</span
					>
				{/if}
			{/snippet}
			<button
				type="button"
				onclick={() => (showCategoryLevels = !showCategoryLevels)}
				aria-expanded={showCategoryLevels}
				aria-controls="reading-level-categories"
				aria-labelledby="reading-level-categories-label"
				class="rounded-full p-1.5 text-primary-600 hover:bg-primary-50 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
			>
				<IconChevronDown
					size={20}
					class="transition-transform {showCategoryLevels ? 'rotate-180' : ''}"
					aria-hidden="true"
				/>
			</button>
		</SettingRow>

		{#if showCategoryLevels}
			<div id="reading-level-categories" class="ps-4">
				{#if overrideCount > 0}
					<div class="flex justify-end pt-2">
						<button
							onclick={() => readingLevelSettings.clearAllOverrides()}
							class="text-sm text-primary-600 hover:text-primary-700"
						>
							{s('settings.readingLevel.clearOverrides') || 'Clear overrides'}
						</button>
					</div>
				{/if}
				{#if enabledCategories.length === 0}
					<p class="py-4 text-sm text-primary-600 italic">
						{s('settings.readingLevel.noCategories') ||
							'No categories enabled. Enable categories in the Categories tab.'}
					</p>
				{:else}
					{#each enabledCategories as category}
						{@const currentOverride = getCategoryOverride(category.id)}
						<SettingRow label={category.name} labelId="reading-level-{category.id}-label" wide>
							<SegmentedControl
								value={currentOverride}
								options={categoryLevelOptions}
								labelledby="reading-level-{category.id}-label"
								onChange={(value) => setCategoryLevel(category.id, value)}
							/>
						</SettingRow>
					{/each}
				{/if}
			</div>
		{/if}
	{:else}
		<p class="mt-1 text-xs leading-[1.6] text-primary-600">
			{s('settings.readingLevel.subscriberOnly') ||
				'Reading level simplification is available for Kagi subscribers. Upgrade to automatically simplify articles to your preferred reading level.'}
		</p>
		<a
			href="https://kagi.com/settings?p=billing"
			target="_blank"
			rel="noopener noreferrer"
			class="mt-3 inline-flex items-center rounded-full border border-primary-400 px-4 py-1.5 text-sm whitespace-nowrap text-primary transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
		>
			{s('settings.readingLevel.upgrade') || 'Upgrade to Kagi'}
		</a>
	{/if}
</SettingsSection>
