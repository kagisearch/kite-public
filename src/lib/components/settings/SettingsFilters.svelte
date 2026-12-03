<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import Select from '$lib/components/Select.svelte';
import { getContentFilterPresetKeywords } from '$lib/data/knPrefs';
import { type FilterMode, type FilterScope, spoilerSettings } from '$lib/data/settings.svelte';
import { contentFilter } from '$lib/stores/contentFilter.svelte';
import { dataLanguage } from '$lib/stores/dataLanguage.svelte';
import SegmentedControl from './ui/SegmentedControl.svelte';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import Toggle from './ui/Toggle.svelte';
import {
	IconAdjustmentsHorizontal,
	IconAlertTriangle,
	IconDatabaseExport,
	IconDownload,
	IconEyeOff,
	IconFilter,
	IconPlus,
	IconTags,
	IconUpload,
	IconX,
} from '@tabler/icons-svelte';

// State
let newKeyword = $state('');
let inputElement = $state<HTMLInputElement>();
let showResetConfirm = $state(false);
let resetButtonElement = $state<HTMLButtonElement>();
let showImportConfirm = $state(false);
let importButtonElement = $state<HTMLButtonElement>();
let fileInputElement = $state<HTMLInputElement>();
let importWarning = $state<string | undefined>();
let pendingImportData = $state<string | undefined>();

// Get localized preset labels and tooltips
const localizedPresets = $derived(
	contentFilter.presets.map((preset) => {
		// Try to get translated label, fall back to original
		const translatedLabel = s(`settings.contentFilter.preset.${preset.id}`);
		const label =
			translatedLabel !== `settings.contentFilter.preset.${preset.id}`
				? translatedLabel
				: preset.label;

		// Only show tooltip if we have a translation for it
		const tooltipKey = `settings.contentFilter.preset.${preset.id}.tooltip`;
		const translatedTooltip = s(tooltipKey);
		const tooltip = translatedTooltip !== tooltipKey ? translatedTooltip : null;

		return {
			...preset,
			label,
			tooltip,
		};
	}),
);

// Add keyword
function addKeyword() {
	if (!newKeyword.trim()) return;

	// Split by commas and add all keywords
	const keywords = newKeyword
		.split(',')
		.map((k) => k.trim())
		.filter((k) => k);
	for (const k of keywords) {
		contentFilter.addCustomKeyword(k);
	}
	newKeyword = '';

	// Focus back on input
	inputElement?.focus();
}

// Handle enter key
function handleKeydown(event: KeyboardEvent) {
	if (event.key === 'Enter') {
		event.preventDefault();
		addKeyword();
	}
}

// Reset to defaults
function resetToDefaults() {
	contentFilter.reset();
	showResetConfirm = false;
}

// Handle clicks outside reset confirm
function handleOutsideClick(event: MouseEvent) {
	if (
		showResetConfirm &&
		resetButtonElement &&
		!resetButtonElement.contains(event.target as Node)
	) {
		const confirmEl = document.getElementById('reset-confirm-popup');
		if (confirmEl && !confirmEl.contains(event.target as Node)) {
			showResetConfirm = false;
		}
	}
}

// Listen for outside clicks
$effect(() => {
	if (showResetConfirm) {
		document.addEventListener('click', handleOutsideClick);
		return () => document.removeEventListener('click', handleOutsideClick);
	}
});

// Helper to get keywords for a preset in the current language
function getPresetKeywords(preset: any): string[] {
	return getContentFilterPresetKeywords(preset, dataLanguage.current);
}

// Check if we have custom keywords (not from presets)
const customKeywords = $derived.by(() => {
	// Get all keywords from active presets
	const presetKeywords = new Set<string>();
	for (const presetId of contentFilter.activePresets) {
		const preset = contentFilter.presets.find((p) => p.id === presetId);
		if (preset) {
			const keywords = getPresetKeywords(preset);
			for (const k of keywords) {
				presetKeywords.add(k);
			}
		}
	}

	// Return keywords that are not from presets
	return contentFilter.keywords.filter((k) => !presetKeywords.has(k));
});

// Export configuration
function exportConfig() {
	const config = contentFilter.exportConfig();
	const blob = new Blob([config], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `kite-content-filters-${new Date().toISOString().split('T')[0]}.json`;
	a.click();
	URL.revokeObjectURL(url);
}

// Handle file selection
function handleFileSelect(event: Event) {
	const input = event.target as HTMLInputElement;
	const file = input.files?.[0];
	if (!file) return;

	const reader = new FileReader();
	reader.onload = (e) => {
		const content = e.target?.result as string;
		// Pre-validate the import
		const result = contentFilter.importConfig(content);
		if (result.errorKey) {
			alert(s(result.errorKey) || result.errorKey);
			return;
		}

		// Store the data and show confirmation
		pendingImportData = content;
		importWarning = result.warningKey ? s(result.warningKey) || result.warningKey : undefined;
		showImportConfirm = true;
	};
	reader.readAsText(file);
}

// Confirm import
function confirmImport() {
	if (pendingImportData) {
		contentFilter.importConfig(pendingImportData);
		showImportConfirm = false;
		pendingImportData = undefined;
		importWarning = undefined;
		// Reset file input
		if (fileInputElement) fileInputElement.value = '';
	}
}

// Handle clicks outside import confirm
function handleImportOutsideClick(event: MouseEvent) {
	if (
		showImportConfirm &&
		importButtonElement &&
		!importButtonElement.contains(event.target as Node)
	) {
		const confirmEl = document.getElementById('import-confirm-popup');
		if (confirmEl && !confirmEl.contains(event.target as Node)) {
			showImportConfirm = false;
			pendingImportData = undefined;
			importWarning = undefined;
			if (fileInputElement) fileInputElement.value = '';
		}
	}
}

// Listen for import outside clicks
$effect(() => {
	if (showImportConfirm) {
		document.addEventListener('click', handleImportOutsideClick);
		return () => document.removeEventListener('click', handleImportOutsideClick);
	}
});

const filterModeOptions = $derived<{ value: FilterMode; label: string; title: string }[]>([
	{
		value: 'hide',
		label: s('settings.contentFilter.mode.hide') || 'Hide completely',
		title:
			s('settings.contentFilter.mode.hideDescription') || 'Filtered stories are removed from view',
	},
	{
		value: 'blur',
		label: s('settings.contentFilter.mode.blur') || 'Blur with warning',
		title:
			s('settings.contentFilter.mode.blurDescription') ||
			'Stories are blurred and can be revealed on click',
	},
]);

const secondaryButton =
	'inline-flex items-center gap-2 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring';
const primaryButton =
	'inline-flex items-center gap-2 rounded-full bg-primary-850 px-4 py-1.5 text-sm text-primary-25 transition-colors hover:bg-purple-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring';
const chipClass =
	'inline-flex items-center gap-1 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-sm text-primary-700';
</script>

<p class="mb-6 text-sm leading-[1.6] text-primary-600">
	{s('settings.contentFilter.tab.description') ||
		'Customize your news feed by filtering out topics you prefer not to see. Use presets for common filters or create your own custom keywords.'}
</p>

<!-- Spoilers (KNEWS-570) -->
<SettingsSection title={s('settings.spoilers.title') || 'Spoilers'} icon={IconEyeOff}>
	<SettingRow
		label={s('settings.spoilers.hide.label') || 'Hide spoilers'}
		description={s('settings.spoilers.hide.description') ||
			'Stories that reveal the plot of a show, film, book or game get a spoiler-free headline and stay hidden until you choose to see them.'}
		for="hide-spoilers"
	>
		<Toggle
			id="hide-spoilers"
			checked={!spoilerSettings.show}
			onChange={(hide) => spoilerSettings.set(!hide)}
		/>
	</SettingRow>
</SettingsSection>

<!-- Preset Filters -->
<SettingsSection
	title={s('settings.contentFilter.presets.label') || 'Filter Presets'}
	icon={IconFilter}
	description={s('settings.contentFilter.presets.description') ||
		'Select one or more preset filters to quickly hide common topics'}
>
	{#snippet actions()}
		<a
			href="https://github.com/kagisearch/kite-public"
			target="_blank"
			class="flex-none text-sm text-accent-links hover:underline"
		>
			{s('settings.contentFilter.contribute') || 'Add more filters'}
		</a>
	{/snippet}
	{#each localizedPresets as preset}
		<SettingRow
			label={preset.label}
			description={preset.tooltip ?? undefined}
			for="content-filter-preset-{preset.id}"
		>
			<Toggle
				id="content-filter-preset-{preset.id}"
				checked={contentFilter.isPresetActive(preset.id)}
				onChange={() => contentFilter.togglePreset(preset.id, dataLanguage.current)}
			/>
		</SettingRow>
	{/each}
</SettingsSection>

<!-- Custom Keywords -->
<SettingsSection
	title={s('settings.contentFilter.keywords.label') || 'Custom Keywords'}
	icon={IconTags}
	description={s('settings.contentFilter.keywords.description') ||
		'Add your own keywords to filter, separated by commas'}
>
	<div class="mt-3 flex gap-2">
		<input
			bind:this={inputElement}
			id="keyword-input"
			type="text"
			bind:value={newKeyword}
			onkeydown={handleKeydown}
			aria-label={s('settings.contentFilter.keywords.label') || 'Custom Keywords'}
			placeholder={s('settings.contentFilter.keywords.placeholder') ||
				'e.g., celebrity name, topic'}
			class="min-w-0 flex-1 rounded-lg border border-primary-200 bg-input-bg px-3 py-2 text-sm text-primary placeholder:text-primary-400 focus:border-purple-600 focus:outline-none"
		/>
		<button
			onclick={addKeyword}
			disabled={!newKeyword.trim()}
			class="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-primary-850 text-primary-25 transition-colors hover:bg-purple-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:bg-primary-200 disabled:text-primary-400"
		>
			<IconPlus size={20} />
		</button>
	</div>

	<!-- Active Filters -->
	{#if contentFilter.keywords.length > 0}
		<div class="mt-5">
			<h4 class="mb-3 text-sm font-bold text-primary">
				{s('settings.contentFilter.activeFilters') || 'Active Filters'}
			</h4>

			<!-- Preset Keywords (grouped by preset) -->
			{#each contentFilter.activePresets as presetId}
				{@const preset = localizedPresets.find((p) => p.id === presetId)}
				{#if preset}
					<div class="mb-3">
						<div class="mb-1.5 text-xs text-primary-600">
							{preset.label}:
						</div>
						<div class="flex flex-wrap gap-2">
							{#each getPresetKeywords(preset) as keyword}
								<span class={chipClass}>
									{keyword}
								</span>
							{/each}
						</div>
					</div>
				{/if}
			{/each}

			<!-- Custom Keywords -->
			{#if customKeywords.length > 0}
				<div class="mb-3">
					<div class="mb-1.5 text-xs text-primary-600">
						{s('settings.contentFilter.customKeywords') || 'Custom'}:
					</div>
					<div class="flex flex-wrap gap-2">
						{#each customKeywords as keyword}
							<span class={chipClass}>
								{keyword}
								<button
									onclick={() => contentFilter.removeKeyword(keyword)}
									class="ms-1 rounded-full text-primary-600 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
									aria-label="Remove {keyword}"
								>
									<IconX size={16} />
								</button>
							</span>
						{/each}
					</div>
				</div>
			{/if}

			<button
				onclick={() => contentFilter.clearKeywords()}
				class="mt-1 text-sm text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
			>
				{s('settings.contentFilter.clearAll') || 'Clear all filters'}
			</button>
		</div>
	{/if}
</SettingsSection>

<!-- Filter Behaviour: mode, scope, count -->
<SettingsSection
	title={s('settings.contentFilter.behavior.label') || 'Filter Behavior'}
	icon={IconAdjustmentsHorizontal}
>
	<SettingRow
		label={s('settings.contentFilter.mode.label') || 'Filter Mode'}
		description={s('settings.contentFilter.mode.description') ||
			'Choose how filtered content is handled'}
		labelId="label-filter-mode"
		wide
	>
		{#snippet note()}
			<p class="mt-1 text-xs leading-[1.6] text-primary-600">
				{filterModeOptions.find((o) => o.value === contentFilter.filterMode)?.title}
			</p>
		{/snippet}
		<SegmentedControl
			value={contentFilter.filterMode}
			options={filterModeOptions}
			labelledby="label-filter-mode"
			onChange={(mode) => contentFilter.setFilterMode(mode)}
		/>
	</SettingRow>

	<SettingRow
		label={s('settings.contentFilter.scope.label') || 'Filter Scope'}
		description={s('settings.contentFilter.scope.description') ||
			'Choose which parts of stories to check for keywords'}
		wide
	>
		<Select
			value={contentFilter.filterScope}
			options={[
				{
					value: 'title',
					label: s('settings.contentFilter.scope.title') || 'Title only',
				},
				{
					value: 'summary',
					label: s('settings.contentFilter.scope.summary') || 'Title and summary',
				},
				{
					value: 'all',
					label: s('settings.contentFilter.scope.all') || 'All content',
				},
			]}
			label={s('settings.contentFilter.scope.label') || 'Filter Scope'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={(value: string) => contentFilter.setFilterScope(value as FilterScope)}
		/>
	</SettingRow>

	<SettingRow
		label={s('settings.contentFilter.showCount.label') || 'Show Filtered Count'}
		description={s('settings.contentFilter.showCount.description') ||
			'Display number of filtered stories in each category'}
		for="show-count"
		labelId="label-show-count"
	>
		<Toggle
			id="show-count"
			checked={contentFilter.showFilteredCount}
			onChange={(checked) => contentFilter.setShowFilteredCount(checked)}
		/>
	</SettingRow>
</SettingsSection>

<!-- Export/Import -->
<SettingsSection
	title={s('settings.contentFilter.exportImport.title') || 'Backup & Restore'}
	icon={IconDatabaseExport}
	description={s('settings.contentFilter.exportImport.description') ||
		'Export your filter settings to a file or import from a previous backup'}
>
	<div class="relative mt-3 flex flex-wrap gap-2">
		<button onclick={exportConfig} class={secondaryButton}>
			<IconDownload size={16} />
			{s('settings.contentFilter.export') || 'Export Settings'}
		</button>
		<button
			bind:this={importButtonElement}
			onclick={() => fileInputElement?.click()}
			class={secondaryButton}
		>
			<IconUpload size={16} />
			{s('settings.contentFilter.import') || 'Import Settings'}
		</button>
		<input
			bind:this={fileInputElement}
			type="file"
			accept=".json"
			onchange={handleFileSelect}
			class="hidden"
		/>

		<!-- Import Confirmation Popup -->
		{#if showImportConfirm}
			<div
				id="import-confirm-popup"
				class="absolute start-0 bottom-full z-50 mb-2 animate-in fade-in slide-in-from-bottom-1"
			>
				<div
					class="w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-primary-100 bg-modal-bg p-4 shadow-lg"
				>
					<h5 class="mb-2 text-sm font-bold text-primary">
						{s('settings.contentFilter.importConfirm.title') || 'Import Settings?'}
					</h5>
					<p class="mb-2 text-sm text-primary-700">
						{s('settings.contentFilter.importConfirm.warning') ||
							'This will replace all current filter settings.'}
					</p>
					{#if importWarning}
						<div
							class="mb-3 flex items-start gap-2 rounded-lg border border-yellow-200 bg-yellow-50 p-2 text-xs text-yellow-800 dark:border-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300"
						>
							<IconAlertTriangle size={14} class="mt-px flex-none" aria-hidden="true" />
							<p>{importWarning}</p>
						</div>
					{/if}
					<p class="mb-4 text-xs leading-[1.6] text-primary-600">
						{s('settings.contentFilter.importConfirm.backup') ||
							'Tip: Export your current settings first to create a backup.'}
					</p>
					<div class="flex justify-end gap-2">
						<button
							onclick={() => {
								showImportConfirm = false;
								if (fileInputElement) fileInputElement.value = '';
							}}
							class={secondaryButton}
						>
							{s('common.cancel') || 'Cancel'}
						</button>
						<button onclick={confirmImport} class={primaryButton}>
							{s('settings.contentFilter.importConfirm.action') || 'Import'}
						</button>
					</div>
				</div>
			</div>
		{/if}
	</div>

	<!-- Reset -->
	<div class="relative mt-5 border-t border-primary-100 pt-4">
		<button
			bind:this={resetButtonElement}
			onclick={() => (showResetConfirm = !showResetConfirm)}
			class="inline-flex items-center rounded-full border border-red-600 px-4 py-1.5 text-sm text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring dark:border-red-400 dark:text-red-400 dark:hover:bg-red-950/40"
		>
			{s('settings.contentFilter.reset') || 'Reset to Defaults'}
		</button>

		<!-- Floating Confirmation -->
		{#if showResetConfirm}
			<div
				id="reset-confirm-popup"
				class="absolute start-0 bottom-full z-50 mb-2 animate-in fade-in slide-in-from-bottom-1"
			>
				<div
					class="w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-primary-100 bg-modal-bg p-4 shadow-lg"
				>
					<p class="mb-4 text-sm text-primary-700">
						{s('settings.contentFilter.resetModal.description') ||
							'This will clear all filters and reset settings to defaults.'}
					</p>
					<div class="flex justify-end gap-2">
						<button onclick={() => (showResetConfirm = false)} class={secondaryButton}>
							{s('common.cancel') || 'Cancel'}
						</button>
						<button
							onclick={resetToDefaults}
							class="inline-flex items-center rounded-full bg-red-600 px-4 py-1.5 text-sm text-white transition-colors hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
						>
							{s('common.reset') || 'Reset'}
						</button>
					</div>
				</div>
			</div>
		{/if}
	</div>
</SettingsSection>
