<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import Select from '$lib/components/Select.svelte';
import FaviconImage from '$lib/components/common/FaviconImage.svelte';
import {
	displaySettings,
	type MapsProvider,
	type StoryExpandMode,
	type StoryOpenMode,
	settings,
} from '$lib/data/settings.svelte.js';
import { experimental } from '$lib/stores/experimental.svelte.js';
import { preferredSources } from '$lib/stores/preferredSources.svelte.js';
import SectionsList from './snippets/SectionsList.svelte';
import StoryCountSlider from './snippets/StoryCountSlider.svelte';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import Toggle from './ui/Toggle.svelte';
import { IconCheck, IconNews, IconPin, IconX } from '@tabler/icons-svelte';

// Story expand mode options for display
const storyExpandModeOptions = $derived([
	{
		value: 'always',
		label: s('settings.storyExpandMode.always') || 'Always expand all',
	},
	{
		value: 'doubleClick',
		label: s('settings.storyExpandMode.doubleClick') || 'Double-click to expand all',
	},
	{
		value: 'never',
		label: s('settings.storyExpandMode.never') || 'Never expand all',
	},
]);

// Story open mode options for display
const storyOpenModeOptions = $derived([
	{
		value: 'multiple',
		label: s('settings.storyOpenMode.multiple') || 'Multiple stories',
	},
	{
		value: 'single',
		label: s('settings.storyOpenMode.single') || 'One story at a time',
	},
]);

// Maps provider options
const mapsProviderOptions = $derived([
	{
		value: 'auto',
		label: s('settings.mapsProvider.auto') || 'Auto',
	},
	{
		value: 'kagi',
		label: s('settings.mapsProvider.kagi') || 'Kagi Maps',
	},
	{
		value: 'google',
		label: s('settings.mapsProvider.google') || 'Google Maps',
	},
	{
		value: 'openstreetmap',
		label: s('settings.mapsProvider.openstreetmap') || 'OpenStreetMap',
	},
	{
		value: 'apple',
		label: s('settings.mapsProvider.apple') || 'Apple Maps',
	},
]);

// Local state for story settings
let currentStoryExpandMode = $state(displaySettings.storyExpandMode as string);
let currentStoryOpenMode = $state(displaySettings.storyOpenMode as string);
let currentMapsProvider = $state(displaySettings.mapsProvider as string);

// Sync local state with stores
$effect(() => {
	currentStoryExpandMode = displaySettings.storyExpandMode as string;
});

$effect(() => {
	currentStoryOpenMode = displaySettings.storyOpenMode as string;
});

$effect(() => {
	currentMapsProvider = displaySettings.mapsProvider as string;
});

function handleStoryExpandModeChange(mode: string) {
	displaySettings.storyExpandMode = mode as StoryExpandMode;
	settings.storyExpandMode.save();
	currentStoryExpandMode = mode;
}

function handleStoryOpenModeChange(mode: string) {
	displaySettings.storyOpenMode = mode as StoryOpenMode;
	settings.storyOpenMode.save();
	currentStoryOpenMode = mode;
}

function handleMapsProviderChange(provider: string) {
	displaySettings.mapsProvider = provider as MapsProvider;
	settings.mapsProvider.save();
	currentMapsProvider = provider;
}

// --- Pinned Sources State ---
let showSourcesClearConfirmation = $state(false);

function handleClearSources() {
	preferredSources.clear();
	showSourcesClearConfirmation = true;
	setTimeout(() => {
		showSourcesClearConfirmation = false;
	}, 1000);
}

function handleRemoveSource(domain: string) {
	preferredSources.removePreferred(domain);
}
</script>

<SettingsSection title={s('settings.subsections.storyDisplay') || 'Story Display'} icon={IconNews}>
	<SettingRow
		label={s('settings.storyCount.label') || 'Stories per category'}
		for="story-count-range"
		wide
	>
		<StoryCountSlider hideLabel />
	</SettingRow>

	<SettingRow
		label={s('settings.storyOpenMode.label') || 'Story Open Mode'}
		description={s('settings.storyOpenMode.description') ||
			'Choose whether to allow multiple stories open at once or only one'}
		wide
	>
		<Select
			bind:value={currentStoryOpenMode}
			options={storyOpenModeOptions}
			label={s('settings.storyOpenMode.label') || 'Story Open Mode'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={handleStoryOpenModeChange}
		/>
	</SettingRow>

	<SettingRow
		label={s('settings.storyExpandMode.label') || 'Story Expand Mode'}
		description={s('settings.storyExpandMode.description') ||
			'Choose how stories expand in a category'}
		wide
	>
		<Select
			bind:value={currentStoryExpandMode}
			options={storyExpandModeOptions}
			label={s('settings.storyExpandMode.label') || 'Story Expand Mode'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={handleStoryExpandModeChange}
		/>
	</SettingRow>

	<SettingRow
		label={s('settings.mapsProvider.label') || 'Maps Provider'}
		description={s('settings.mapsProvider.description') ||
			'Choose which maps service to use for location links'}
		wide
	>
		<Select
			bind:value={currentMapsProvider}
			options={mapsProviderOptions}
			label={s('settings.mapsProvider.label') || 'Maps Provider'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={handleMapsProviderChange}
		/>
	</SettingRow>

	<SettingRow
		label={s('settings.experimental.chaosIndex.label') || 'Show World Tension Index'}
		description={s('settings.experimental.chaosIndex.description') ||
			"Show a daily 0–100 score of global tension, based on today's World news."}
		for="show-chaos-index"
	>
		<Toggle
			id="show-chaos-index"
			checked={experimental.showChaosIndex}
			onChange={() => experimental.toggleFeature('showChaosIndex')}
		/>
	</SettingRow>
</SettingsSection>

<!-- Article Sections - using shared component -->
<SectionsList />

{#snippet clearSources()}
	{#if preferredSources.list.length > 0}
		{#if showSourcesClearConfirmation}
			<span class="flex flex-none items-center gap-2 text-sm text-green-600 dark:text-green-400">
				<IconCheck size={16} aria-hidden="true" />
				{s('settings.preferredSources.cleared') || 'Cleared!'}
			</span>
		{:else}
			<button
				onclick={handleClearSources}
				class="flex-none rounded text-sm text-accent-links focus-visible-ring"
			>
				{s('settings.preferredSources.clearAll') || 'Clear all pinned sources'}
			</button>
		{/if}
	{/if}
{/snippet}

<SettingsSection
	title={s('settings.preferredSources.title') || 'Pinned Sources'}
	icon={IconPin}
	description={s('settings.preferredSources.description') ||
		"Pinned sources appear first in each story's source list. Click the pin icon on any source to add it here."}
	actions={clearSources}
>
	{#if preferredSources.list.length === 0}
		<div
			class="mt-3 rounded-xl border border-dashed border-primary-200 px-4 py-8 text-center text-sm text-primary-600"
		>
			{s('settings.preferredSources.empty') ||
				'No pinned sources yet. Open a story, click on a source, and use the pin icon to add it here.'}
		</div>
	{:else}
		<div>
			{#each preferredSources.list as domain}
				<div
					class="flex items-center justify-between gap-4 border-b border-primary-100 py-3 last:border-b-0"
				>
					<div class="flex min-w-0 items-center gap-3">
						<FaviconImage {domain} alt="{domain} favicon" class="h-5 w-5 flex-none rounded-sm" />
						<span class="truncate text-sm font-bold text-primary">
							{domain}
						</span>
					</div>
					<button
						onclick={() => handleRemoveSource(domain)}
						class="flex-none rounded-full p-1.5 text-primary-600 transition-colors hover:bg-primary-50 hover:text-red-600 focus-visible-ring"
						aria-label={s('settings.preferredSources.remove') ||
							`Remove ${domain} from pinned sources`}
					>
						<IconX class="h-4 w-4" />
					</button>
				</div>
			{/each}
		</div>
	{/if}
</SettingsSection>
