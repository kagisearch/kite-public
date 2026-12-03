<script lang="ts">
import { page } from '$app/state';
import { s } from '$lib/client/localization.svelte';
import Select from '$lib/components/Select.svelte';
import Tooltip from '$lib/components/Tooltip.svelte';
import { ON_DEMAND_LANGUAGES, SUPPORTED_LANGUAGES } from '$lib/constants/languages.js';
import { syncKnPrefsCookie } from '$lib/data/knPrefsCookie';
import { languageSettings, type SupportedLanguage, settings } from '$lib/data/settings.svelte.js';
import { dataReloadService } from '$lib/services/dataService.js';
import { categoryMetadataStore } from '$lib/stores/categoryMetadata.svelte';
import { readableLanguageOptions, withReadableLanguage } from '$lib/utils/readableLanguages';
import OptionList from '../ui/OptionList.svelte';
import SettingRow from '../ui/SettingRow.svelte';
import { IconInfoCircle, IconX } from '@tabler/icons-svelte';
import { tick } from 'svelte';

// Props
interface Props {
	showTooltip?: boolean;
	showLoadingSpinner?: boolean;
	showTranslateLink?: boolean;
	/** Settings: render the choices as a radio list, Custom's controls as rows under it. Onboarding keeps the dropdown. */
	settingRow?: boolean;
	/** Id of the heading that names the radio list in Settings. */
	labelledby?: string;
}

let {
	showTooltip = false,
	showLoadingSpinner = false,
	showTranslateLink = false,
	settingRow = false,
	labelledby,
}: Props = $props();

// Data Language options - only show default, source, and custom
const dataLanguageOptions = $derived([
	{
		value: 'default',
		label: s('settings.language.default') || 'Default',
	},
	{
		value: 'source',
		label: s('settings.language.source') || 'Source',
	},
	{
		value: 'custom',
		label: s('settings.language.custom') || 'Custom',
	},
]);

// Settings shows every choice with what it does, rather than a dropdown plus a tooltip
const dataLanguageChoices = $derived([
	{
		value: 'default',
		label: s('settings.language.default') || 'Default',
		description:
			s('settings.dataLanguage.defaultHelp') ||
			"Categories you've enabled, and those in a language your browser uses, are shown in their original language. Other country news, like a story you open from a link, is in English.",
	},
	{
		value: 'source',
		label: s('settings.language.source') || 'Source',
		description:
			s('settings.dataLanguage.sourceHelp') || 'Every story is shown in its original language.',
	},
	{
		value: 'custom',
		label: s('settings.language.custom') || 'Custom',
		description:
			s('settings.dataLanguage.customHelp') ||
			'Pick the languages you read. Stories in them stay in the original, the rest are translated.',
	},
]);

// Include on-demand languages when the feature flag is enabled
const allLanguages = $derived(
	page.data.onDemandTranslations
		? [...SUPPORTED_LANGUAGES, ...ON_DEMAND_LANGUAGES]
		: SUPPORTED_LANGUAGES,
);

// Available languages for custom preferences (exclude special values)
const availableLanguages = $derived(
	allLanguages
		.filter((lang) => lang.code !== 'default' && lang.code !== 'source' && lang.code !== 'custom')
		.map((lang) => ({
			value: lang.code,
			label: lang.name,
		})),
);

// "Languages I speak" also offers every category's source language, so a
// reader can keep Serbia or Czechia in the original (KNEWS-526)
const readableLanguages = $derived(
	readableLanguageOptions(
		availableLanguages,
		categoryMetadataStore.metadata.map((meta) => meta.sourceLanguage),
	),
);

const languageName = (code: string) =>
	readableLanguages
		.find((l) => l.value === code)
		?.label.replace(/\s*\([^)]*\)\s*$/, '')
		.trim() || code;

// What the selected option does; Custom explains itself in its panel
const helpText = $derived(
	languageSettings.data === 'default'
		? s('settings.dataLanguage.defaultHelp') ||
				"Categories you've enabled, and those in a language your browser uses, are shown in their original language. Other country news, like a story you open from a link, is in English."
		: languageSettings.data === 'source'
			? s('settings.dataLanguage.sourceHelp') || 'Every story is shown in its original language.'
			: '',
);

// Show custom language preferences UI when custom is selected
const showCustomPreferences = $derived(languageSettings.data === 'custom');

// Loading state
let isLoading = $state(false);

// Handle data language change
async function handleDataLanguageChange(newLanguage: string) {
	languageSettings.data = newLanguage as SupportedLanguage;
	settings.dataLanguage.save();
	syncKnPrefsCookie();

	if (showLoadingSpinner) {
		isLoading = true;
		try {
			// Reload all data for the new data language
			await dataReloadService.reloadData();
		} finally {
			isLoading = false;
		}
	}
}

function handleMainLanguageChange(value: string) {
	const current = languageSettings.contentLanguages;
	const newMainLanguage = value as SupportedLanguage;
	const oldMainLanguage = current[0];

	// Check if the new main language is already in the list
	const existingIndex = current.indexOf(newMainLanguage);

	if (existingIndex > 0) {
		// Swap: new main language becomes first, old main language takes its place
		const updated = [...current];
		updated[0] = newMainLanguage;
		updated[existingIndex] = oldMainLanguage;
		languageSettings.contentLanguages = updated;
	} else {
		// New language not in list, just replace the main language
		languageSettings.contentLanguages = [newMainLanguage, ...current.slice(1)];
	}

	triggerReloadIfNeeded();
}

// Language preferences management
function addLanguagePreference(langCode: string) {
	const current = languageSettings.contentLanguages;
	const updated = withReadableLanguage(current, langCode) as SupportedLanguage[];
	if (updated.length !== current.length) {
		languageSettings.contentLanguages = updated;
		triggerReloadIfNeeded();
	}
}

let spokenList: HTMLUListElement | undefined = $state();

/** Remove a chip and keep keyboard focus in the list: on the next chip's remove button, else the list. */
async function removeSpokenLanguage(langCode: string, index: number) {
	removeLanguagePreference(langCode);
	await tick();
	const buttons = spokenList?.querySelectorAll<HTMLButtonElement>('button');
	const next = buttons?.[Math.min(index - 1, buttons.length - 1)];
	(next ?? spokenList)?.focus();
}

function removeLanguagePreference(langCode: string) {
	const currentPrefs = languageSettings.contentLanguages;
	languageSettings.contentLanguages = currentPrefs.filter((lang) => lang !== langCode);
	triggerReloadIfNeeded();
}

async function triggerReloadIfNeeded() {
	if (showLoadingSpinner) {
		isLoading = true;
		try {
			await dataReloadService.reloadData();
		} finally {
			isLoading = false;
		}
	}
}

// Get languages not yet in "languages I speak" (exclude main language and already added ones).
// An empty list shows English as main, so English counts as added.
const listedLanguages = $derived<string[]>(
	languageSettings.contentLanguages.length ? languageSettings.contentLanguages : ['en'],
);
const availableToAdd = $derived(
	readableLanguages.filter((lang) => !listedLanguages.includes(lang.value)),
);

// Track selected language for adding
let selectedLanguageToAdd = $state<string>('');
</script>

{#snippet dataLanguageTooltip()}
	<Tooltip
		text={s('settings.dataLanguage.tooltip') ||
			'Choose the language news stories are shown in.\n\n• Default: your enabled categories, and any in a language your browser uses, in the original; other country news in English\n• Source: every story in its original language\n• Custom: pick the languages you read. Stories in them stay in the original, the rest are translated into your main language'}
		position="bottom"
	>
		<button type="button" class="text-primary-400 hover:text-primary-600">
			<IconInfoCircle size={14} stroke={1.5} />
		</button>
	</Tooltip>
{/snippet}

{#snippet languagesISpeakTooltip(position: 'left' | 'bottom')}
	<Tooltip
		text={s('settings.language.languagesISpeakTooltip') ||
			'Select all languages you can read. Articles in these languages will be shown in their original form.'}
		{position}
	>
		<button type="button" class="text-primary-400 hover:text-primary-600">
			<IconInfoCircle size={14} stroke={1.5} />
		</button>
	</Tooltip>
{/snippet}

{#snippet spinner()}
	{#if showLoadingSpinner && isLoading}
		<div class="absolute right-3 top-2.5">
			<div
				class="animate-spin h-4 w-4 border-2 border-primary-200 border-t-accent-links rounded-full"
			></div>
		</div>
	{/if}
{/snippet}

{#snippet spokenLanguages()}
	<ul class="space-y-2">
		{#each languageSettings.contentLanguages as lang, index}
			{@const langInfo = readableLanguages.find((l) => l.value === lang)}
			{@const isMainLanguage = index === 0}
			<li
				class="flex items-center gap-2 border border-primary-100 bg-input-bg px-3 py-2 {settingRow
					? 'rounded-lg'
					: 'rounded'}"
			>
				<span class="flex-1 text-sm text-primary-700">
					{langInfo?.label || lang}
				</span>
				{#if isMainLanguage}
					<Tooltip
						text={s('settings.language.cannotRemoveMain') || 'Cannot remove your main language'}
						position="left"
					>
						<button
							type="button"
							disabled
							class="text-primary-200 cursor-not-allowed"
							aria-label="Cannot remove main language"
						>
							<IconX size={16} stroke={1.5} />
						</button>
					</Tooltip>
				{:else}
					<button
						type="button"
						onclick={() => removeLanguagePreference(lang)}
						class="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
						aria-label="Remove"
					>
						<IconX size={16} stroke={1.5} />
					</button>
				{/if}
			</li>
		{/each}
	</ul>

	{#if availableToAdd.length > 0}
		<div class="flex gap-2 mt-2">
			<Select
				value={selectedLanguageToAdd}
				options={[
					{
						value: '',
						label: s('settings.language.selectLanguage') || 'Select a language...',
					},
					...availableToAdd,
				]}
				onChange={(value: string) => {
					selectedLanguageToAdd = value;
					if (value) {
						addLanguagePreference(value);
						selectedLanguageToAdd = '';
					}
				}}
				className={settingRow ? 'w-full' : 'flex-1 min-w-[240px]'}
				height="h-10"
			/>
		</div>
	{:else}
		<p class="text-xs text-primary-600 mt-2">
			{s('settings.language.allLanguagesAdded') || 'All available languages have been added.'}
		</p>
	{/if}
{/snippet}

{#snippet customExplanation(className: string)}
	{#if languageSettings.contentLanguages.length > 0}
		{@const validPrefs = languageSettings.contentLanguages.filter(
			(lang) => lang !== 'default' && lang !== 'source' && lang !== 'custom',
		)}
		{@const mainLang = validPrefs[0]}
		{@const additionalLangs = validPrefs.slice(1)}
		{@const mainLangInfo = availableLanguages.find((l) => l.value === mainLang)}
		{@const mainLangName = mainLangInfo?.label.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'English'}

		<p class={className}>
			{#if additionalLangs.length === 0}
				{s('settings.language.customExplanationMainOnly', { mainLang: mainLangName }) ||
					`Articles in ${mainLangName} will be shown in the original language, all others translated into ${mainLangName}.`}
			{:else if additionalLangs.length === 1}
				{@const additionalLang = languageName(additionalLangs[0])}
				{s('settings.language.customExplanationTwoLangs', {
					mainLang: mainLangName,
					additionalLang,
				}) ||
					`Articles in ${mainLangName} or ${additionalLang} will be shown in the original language, all others translated into ${mainLangName}.`}
			{:else}
				{@const allSpeakNames = validPrefs.map(languageName)}
				{@const lastLang = allSpeakNames[allSpeakNames.length - 1]}
				{@const otherLangs = allSpeakNames.slice(0, -1).join(', ')}
				{s('settings.language.customExplanationMultipleLangs', {
					languages: otherLangs,
					lastLang,
					mainLang: mainLangName,
				}) ||
					`Articles in ${otherLangs}, or ${lastLang} will be shown in the original language, all others translated into ${mainLangName}.`}
			{/if}
		</p>
	{/if}
{/snippet}

{#snippet translateLink(className: string)}
	<a href="https://kagi.com/translate" target="_blank" class={className}>
		<span>{s('settings.language.poweredBy') || 'Translated with Kagi Translate'}</span>
		<img src="/svg/translate.svg" alt="Kagi Translate" class="ms-1 h-3 w-3" />
	</a>
{/snippet}

{#snippet spokenChips()}
	<ul
		bind:this={spokenList}
		tabindex="-1"
		class="mt-3 flex flex-wrap gap-2 focus:outline-none"
		aria-labelledby="languages-i-speak-label"
	>
		{#each listedLanguages as lang, index (lang)}
			<li
				class="inline-flex h-8 items-center gap-1 rounded-full border border-primary-200 bg-input-bg ps-3 text-sm text-primary {index ===
				0
					? 'pe-3'
					: 'pe-1.5'}"
			>
				{languageName(lang)}
				{#if index > 0}
					<button
						type="button"
						onclick={() => removeSpokenLanguage(lang, index)}
						class="rounded-full p-0.5 text-primary-600 hover:bg-primary-100 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
						aria-label="{s('settings.preferredSources.remove') || 'Remove'} {languageName(lang)}"
					>
						<IconX size={14} stroke={2} aria-hidden="true" />
					</button>
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

{#if settingRow}
	<div class="relative">
		<OptionList
			name="content-language"
			value={languageSettings.data as string}
			options={dataLanguageChoices}
			{labelledby}
			onChange={handleDataLanguageChange}
		/>
		{#if showLoadingSpinner && isLoading}
			<div class="absolute end-3 top-3.5">
				<div
					class="animate-spin h-4 w-4 border-2 border-primary-200 border-t-accent-links rounded-full"
				></div>
			</div>
		{/if}
	</div>

	<!-- Custom: what to translate into, and what to keep in the original -->
	{#if showCustomPreferences}
		<div class="mt-2">
			<SettingRow
				label={s('settings.language.mainLanguage') || 'Main Language'}
				description={s('settings.language.mainLanguageHelp') ||
					'Articles will be translated into this language when not in a language you speak.'}
				wide
			>
				<Select
					label={s('settings.language.mainLanguage') || 'Main Language'}
					hideLabel
					value={languageSettings.contentLanguages[0] || 'en'}
					options={availableLanguages}
					onChange={handleMainLanguageChange}
					className="w-full @2xl:w-64"
					height="h-10"
				/>
			</SettingRow>

			<SettingRow
				label={s('settings.language.languagesISpeak') || 'Languages I Speak'}
				labelId="languages-i-speak-label"
				description={s('settings.language.languagesISpeakTooltip') ||
					'Select all languages you can read. Articles in these languages will be shown in their original form.'}
				note={spokenChips}
				wide
			>
				{#if availableToAdd.length > 0}
					<Select
						value={selectedLanguageToAdd}
						options={[
							{
								value: '',
								label: s('settings.language.selectLanguage') || 'Select a language...',
							},
							...availableToAdd,
						]}
						label={s('settings.language.languagesISpeak') || 'Languages I Speak'}
						hideLabel
						searchable
						onChange={(value: string) => {
							selectedLanguageToAdd = value;
							if (value) {
								addLanguagePreference(value);
								selectedLanguageToAdd = '';
							}
						}}
						className="w-full @2xl:w-64"
						height="h-10"
					/>
				{:else}
					<p class="text-xs text-primary-600">
						{s('settings.language.allLanguagesAdded') || 'All available languages have been added.'}
					</p>
				{/if}
			</SettingRow>
		</div>
	{/if}

	{#if showTranslateLink}
		{@render translateLink(
			'mt-3 inline-flex items-center text-xs text-primary-600 hover:text-primary-700',
		)}
	{/if}
{:else}
	<div class="space-y-2">
		{#if showTooltip}
			<div class="flex items-center space-x-1 mb-1">
				<label for="data-language-select" class="text-sm font-medium text-primary-700">
					{s('settings.dataLanguage.label') || 'Content Language'}
				</label>
				{@render dataLanguageTooltip()}
			</div>
		{/if}

		<div class="relative">
			<Select
				id={showTooltip ? 'data-language-select' : undefined}
				value={languageSettings.data as string}
				options={dataLanguageOptions}
				label={!showTooltip ? s('settings.dataLanguage.label') || 'Content Language' : undefined}
				hideLabel={showTooltip}
				onChange={handleDataLanguageChange}
			/>
			{@render spinner()}
		</div>

		<!-- What the selected option does; Custom explains itself in its panel -->
		{#if helpText}
			<p class="text-xs text-primary-600">{helpText}</p>
		{/if}

		{#if showCustomPreferences}
			<div
				class="mt-4 space-y-3 rounded-lg border border-primary-100 bg-primary-25 dark:bg-graphite-850/50 p-4"
			>
				<div class="space-y-3">
					<div>
						<Select
							label={s('settings.language.mainLanguage') || 'Main Language'}
							value={languageSettings.contentLanguages[0] || 'en'}
							options={availableLanguages}
							onChange={handleMainLanguageChange}
							className="w-full"
							height="h-10"
						/>
						<p class="text-xs text-primary-600 mt-1">
							{s('settings.language.mainLanguageHelp') ||
								'Articles will be translated into this language when not in a language you speak.'}
						</p>
					</div>

					<div>
						<div class="flex items-center justify-between mb-2">
							<h4 class="text-sm font-medium text-primary-700">
								{s('settings.language.languagesISpeak') || 'Languages I Speak'}
							</h4>
							{@render languagesISpeakTooltip('left')}
						</div>

						{@render spokenLanguages()}

						{@render customExplanation(
							'text-xs text-primary-600 mt-3 pt-3 border-t border-primary-100',
						)}
					</div>
				</div>
			</div>
		{/if}

		{#if showTranslateLink}
			<div class="mt-1 flex items-center justify-end text-xs text-primary-600">
				{@render translateLink('flex items-center hover:text-primary-700')}
			</div>
		{/if}
	</div>
{/if}
