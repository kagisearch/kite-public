<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import Select from '$lib/components/Select.svelte';
import { syncKnPrefsCookie } from '$lib/data/knPrefsCookie';
import {
	displaySettings,
	type FontFamily,
	type FontSize,
	type LayoutWidth,
	settings,
} from '$lib/data/settings.svelte.js';
import { experimental } from '$lib/stores/experimental.svelte.js';
import SettingsNavigation from './SettingsNavigation.svelte';
import ThemeSelector from './snippets/ThemeSelector.svelte';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import Toggle from './ui/Toggle.svelte';
import { IconPalette, IconSparkles } from '@tabler/icons-svelte';

// Font size options for display
const fontSizeOptions = $derived([
	{ value: 'xs', label: s('settings.fontSize.xs') || 'Extra Small' },
	{ value: 'small', label: s('settings.fontSize.small') || 'Small' },
	{ value: 'normal', label: s('settings.fontSize.normal') || 'Normal' },
	{ value: 'large', label: s('settings.fontSize.large') || 'Large' },
	{ value: 'xl', label: s('settings.fontSize.xl') || 'Extra Large' },
]);

// Font family options
const fontFamilyOptions = $derived([
	{ value: 'default', label: s('settings.fontFamily.default') || 'System (Default)' },
	{
		value: 'atkinson',
		label: s('settings.fontFamily.atkinson') || 'Atkinson Hyperlegible Next',
	},
	{
		value: 'fast',
		label: s('settings.fontFamily.fast') || 'Fast Sans (faster reading)',
	},
	{
		value: 'opendyslexic',
		label: s('settings.fontFamily.opendyslexic') || 'OpenDyslexic',
	},
]);

// Layout width options
const layoutWidthOptions = $derived([
	{
		value: 'normal',
		label: s('settings.layoutWidth.normal') || 'Normal (732px)',
	},
	{
		value: 'wide',
		label: s('settings.layoutWidth.wide') || 'Wide (1024px)',
	},
	{
		value: 'full',
		label: s('settings.layoutWidth.full') || 'Full Width',
	},
]);

// Local state that syncs with stores
let currentFontSize = $state(displaySettings.fontSize as string);
let currentFontFamily = $state(displaySettings.fontFamily as string);
let currentLayoutWidth = $state(displaySettings.layoutWidth as string);

// Sync local state with stores
$effect(() => {
	currentFontSize = displaySettings.fontSize as string;
});

$effect(() => {
	currentFontFamily = displaySettings.fontFamily as string;
});

$effect(() => {
	currentLayoutWidth = displaySettings.layoutWidth as string;
});

// Font size change handler
function handleFontSizeChange(newSize: string) {
	displaySettings.fontSize = newSize as FontSize;
	settings.fontSize.save();
	syncKnPrefsCookie();
	currentFontSize = newSize;
}

function handleFontFamilyChange(newFamily: string) {
	displaySettings.fontFamily = newFamily as FontFamily;
	settings.fontFamily.save();
	currentFontFamily = newFamily;
}

function handleLayoutWidthChange(width: string) {
	displaySettings.layoutWidth = width as LayoutWidth;
	settings.layoutWidth.save();
	syncKnPrefsCookie();
	currentLayoutWidth = width;
}

// Toggle handlers for experimental features
function toggleArticleIcons() {
	experimental.toggleFeature('showArticleIcons');
}

function toggleCategoryIcons() {
	experimental.toggleFeature('showCategoryIcons');
}
</script>

<SettingsSection title={s('settings.subsections.display') || 'Display'} icon={IconPalette}>
	<SettingRow label={s('settings.theme.label') || 'Theme'} labelId="appearance-theme-label" wide>
		<ThemeSelector hideLabel labelledby="appearance-theme-label" />
	</SettingRow>

	<SettingRow label={s('settings.fontSize.label') || 'Text Size'} wide>
		<Select
			bind:value={currentFontSize}
			options={fontSizeOptions}
			label={s('settings.fontSize.label') || 'Text Size'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={handleFontSizeChange}
		/>
	</SettingRow>

	<!-- Desktop only: phones always use the full width -->
	<SettingRow
		label={s('settings.layoutWidth.label') || 'Layout Width'}
		description={s('settings.layoutWidth.description') ||
			'Choose how wide the content area should be on larger screens'}
		class="max-md:hidden"
		wide
	>
		<Select
			bind:value={currentLayoutWidth}
			options={layoutWidthOptions}
			label={s('settings.layoutWidth.label') || 'Layout Width'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={handleLayoutWidthChange}
		/>
	</SettingRow>

	<SettingRow
		label={s('settings.fontFamily.label') || 'Font'}
		description={s('settings.fontFamily.description') ||
			'Atkinson Hyperlegible is optimized for low-vision readers. OpenDyslexic is designed for readers with dyslexia.'}
		wide
	>
		<Select
			bind:value={currentFontFamily}
			options={fontFamilyOptions}
			label={s('settings.fontFamily.label') || 'Font'}
			hideLabel
			className="w-full @2xl:w-64"
			onChange={handleFontFamilyChange}
		/>
	</SettingRow>
</SettingsSection>

<SettingsNavigation />

<SettingsSection
	title={s('settings.subsections.visualEnhancements') || 'Visual Enhancements'}
	icon={IconSparkles}
>
	<SettingRow
		label={s('settings.experimental.articleIcons.label') || 'Show Article Icons'}
		description={s('settings.experimental.articleIcons.description') ||
			'Display emoji icons next to article titles to provide visual context.'}
		for="show-article-icons"
	>
		<Toggle
			id="show-article-icons"
			checked={experimental.showArticleIcons}
			onChange={toggleArticleIcons}
		/>
	</SettingRow>

	<SettingRow
		label={s('settings.experimental.categoryIcons.label') || 'Show Category Icons'}
		description={s('settings.experimental.categoryIcons.description') ||
			'Display icons next to category labels for better visual identification.'}
		for="show-category-icons"
	>
		<Toggle
			id="show-category-icons"
			checked={experimental.showCategoryIcons}
			onChange={toggleCategoryIcons}
		/>
	</SettingRow>
</SettingsSection>
