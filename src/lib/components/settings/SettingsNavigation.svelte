<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import Select from '$lib/components/Select.svelte';
import { syncKnPrefsCookie } from '$lib/data/knPrefsCookie';
import {
	type CategoryHeaderPosition,
	categorySettings,
	displaySettings,
	type SinglePageMode,
	settings,
} from '$lib/data/settings.svelte.js';
import { experimental } from '$lib/stores/experimental.svelte.js';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import Toggle from './ui/Toggle.svelte';
import { IconLayoutNavbar } from '@tabler/icons-svelte';

/** How you move between categories: tabs or one page, and the mobile tab bar (KNEWS-531). */

// Single page mode
let currentSinglePageMode = $state<string>(categorySettings.singlePageMode);

// Category header position (mobile only)
let currentCategoryHeaderPosition = $state(displaySettings.categoryHeaderPosition as string);

// Sync category header position with store
$effect(() => {
	currentCategoryHeaderPosition = displaySettings.categoryHeaderPosition as string;
});

function handleCategoryHeaderPositionChange(position: string) {
	displaySettings.categoryHeaderPosition = position as CategoryHeaderPosition;
	settings.categoryHeaderPosition.save();
	syncKnPrefsCookie();
	currentCategoryHeaderPosition = position;
}

// Toggle handler for horizontal swiping
function toggleDisableCategorySwipe() {
	experimental.toggleFeature('disableCategorySwipe');
}

// Single page mode options
const singlePageModeOptions = $derived([
	{
		value: 'disabled',
		label: s('settings.categories.singlePageMode.disabled') || 'Tabs (default)',
		tooltip:
			s('settings.categories.singlePageMode.disabledTooltip') ||
			'Display stories in separate tabs for each category. Click tabs to switch between categories.',
	},
	{
		value: 'sequential',
		label: s('settings.categories.singlePageMode.sequential') || 'Single page - Sequential',
		tooltip:
			s('settings.categories.singlePageMode.sequentialTooltip') ||
			'Display all stories in one scrollable page. Stories are grouped by category - all stories from the first category, then all from the second, and so on.',
	},
	{
		value: 'mixed',
		label: s('settings.categories.singlePageMode.mixed') || 'Single page - Mixed',
		tooltip:
			s('settings.categories.singlePageMode.mixedTooltip') ||
			'Display all stories in one scrollable page. Stories are interleaved - first story from each category, then second story from each, and so on. Categories with fewer stories are skipped when exhausted.',
	},
	{
		value: 'random',
		label: s('settings.categories.singlePageMode.random') || 'Single page - Random',
		tooltip:
			s('settings.categories.singlePageMode.randomTooltip') ||
			'Display all stories in one scrollable page in random order. Get a serendipitous mix of topics and perspectives.',
	},
]);

// Sync single page mode with store
$effect(() => {
	currentSinglePageMode = categorySettings.singlePageMode;
});

// Single page mode change handler
function handleSinglePageModeChange(mode: string) {
	categorySettings.singlePageMode = mode as SinglePageMode;
	currentSinglePageMode = mode;
}
</script>

<SettingsSection
	title={s('settings.subsections.navigation') || 'Navigation'}
	icon={IconLayoutNavbar}
>
	<SettingRow
		label={s('settings.categories.singlePageMode.label') || 'Display Mode'}
		description={s('settings.categories.singlePageMode.description') ||
			'Choose how to display stories: in tabs (default), or all in a single page with different ordering options.'}
		class="md:border-b-0"
		wide
	>
		<Select
			bind:value={currentSinglePageMode}
			options={singlePageModeOptions}
			label={s('settings.categories.singlePageMode.label') || 'Display Mode'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={handleSinglePageModeChange}
		/>
	</SettingRow>

	<!-- Mobile only: category header position -->
	<SettingRow
		label={s('settings.categoryHeaderPosition.label') || 'Category Header Position'}
		description={s('settings.categoryHeaderPosition.description') ||
			'Choose where category tabs appear on mobile devices'}
		class="md:hidden"
		wide
	>
		<Select
			bind:value={currentCategoryHeaderPosition}
			options={[
				{
					value: 'bottom',
					label: s('settings.categoryHeaderPosition.bottom') || 'Bottom',
				},
				{
					value: 'top',
					label: s('settings.categoryHeaderPosition.top') || 'Top',
				},
			]}
			label={s('settings.categoryHeaderPosition.label') || 'Category Header Position'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={handleCategoryHeaderPositionChange}
		/>
	</SettingRow>

	<!-- Mobile only: disable category swipe -->
	<SettingRow
		label={s('settings.experimental.disableCategorySwipe.label') ||
			'Disable horizontal category swiping'}
		description={s('settings.experimental.disableCategorySwipe.description') ||
			'When enabled, horizontal swiping to change categories on mobile devices will be disabled.'}
		for="disable-category-swipe"
		labelId="label-disable-swipe"
		class="md:hidden"
	>
		<Toggle
			id="disable-category-swipe"
			checked={experimental.disableCategorySwipe}
			onChange={toggleDisableCategorySwipe}
		/>
	</SettingRow>
</SettingsSection>
