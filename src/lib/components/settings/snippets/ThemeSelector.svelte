<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import { settings, themeSettings } from '$lib/data/settings.svelte.js';
import SegmentedControl from '../ui/SegmentedControl.svelte';
import { IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-svelte';

let {
	/** Settings renders the label in its own row; onboarding shows it here. */
	hideLabel = false,
	labelledby,
}: { hideLabel?: boolean; labelledby?: string } = $props();

type Theme = 'system' | 'light' | 'dark';

const options = $derived([
	{
		value: 'system' as Theme,
		label: s('settings.theme.system') || 'System Default',
		icon: IconDeviceDesktop,
	},
	{ value: 'dark' as Theme, label: s('settings.theme.dark') || 'Dark', icon: IconMoon },
	{ value: 'light' as Theme, label: s('settings.theme.light') || 'Light', icon: IconSun },
]);

function handleChange(value: Theme) {
	themeSettings.theme = value;
	settings.theme.save();
}
</script>

{#if hideLabel}
	<SegmentedControl
		value={themeSettings.theme as Theme}
		{options}
		{labelledby}
		label={s('settings.theme.label') || 'Theme'}
		onChange={handleChange}
	/>
{:else}
	<div class="flex flex-col space-y-2">
		<span class="text-sm font-medium text-primary-700" id="theme-label">
			{s('settings.theme.label') || 'Theme'}
		</span>
		<SegmentedControl
			value={themeSettings.theme as Theme}
			{options}
			labelledby="theme-label"
			onChange={handleChange}
		/>
	</div>
{/if}
