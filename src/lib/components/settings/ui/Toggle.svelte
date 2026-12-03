<script lang="ts">
import { IconCheck } from '@tabler/icons-svelte';

/**
 * Switch, matching the Kagi Design System 2.0 `Toggle` and Translate's
 * Settings (KNEWS-531): a 48x24 pill, grey when off and purple when on, whose
 * white thumb shows a check when on.
 */
let {
	checked,
	onChange,
	id,
	label,
	labelledby,
	disabled = false,
}: {
	checked: boolean;
	onChange: (checked: boolean) => void;
	id?: string;
	/** Accessible name, when no visible label is linked via `labelledby` or `for`. */
	label?: string;
	labelledby?: string;
	disabled?: boolean;
} = $props();

const trackClass = $derived(
	disabled
		? checked
			? 'bg-purple-300/60'
			: 'bg-primary-200'
		: checked
			? 'bg-purple-600'
			: 'bg-primary-400',
);
</script>

<span class="relative inline-flex h-6 w-12 flex-none rounded-full transition-colors {trackClass}">
	<button
		type="button"
		role="switch"
		{id}
		aria-checked={checked}
		aria-label={labelledby ? undefined : label}
		aria-labelledby={labelledby}
		{disabled}
		class="h-full w-full rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring {disabled
			? 'cursor-not-allowed'
			: 'cursor-pointer'}"
		onclick={() => {
			if (!disabled) onChange(!checked);
		}}
	>
		<!-- One fixed-size thumb that only slides, as in Translate: resizing it
		     mid-transition made its shadow flicker. -->
		<span
			class="absolute start-[3px] top-[3px] flex h-[18px] w-[18px] items-center justify-center rounded-full bg-input-bg text-primary-800 shadow-[0_0_4px_rgba(0,0,0,0.25)] transition-transform duration-200 ease-in-out {checked
				? 'translate-x-6 rtl:-translate-x-6'
				: 'translate-x-0'}"
			aria-hidden="true"
		>
			<IconCheck
				size={12}
				stroke={2.5}
				class="transition-opacity duration-200 {checked ? 'opacity-100' : 'opacity-0'}"
			/>
		</span>
	</button>
</span>
