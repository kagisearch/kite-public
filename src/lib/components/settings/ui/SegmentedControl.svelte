<script lang="ts" generics="T extends string">
import type { IconSettings } from '@tabler/icons-svelte';

/**
 * A single-choice group, the Kagi Design System 2.0 `Button set` used by
 * Translate's Settings (KNEWS-531): one bordered 32px group with dividers, the
 * chosen option filled. Where the Settings content is narrow it spans the row
 * with equal options, drops the icons and lets a long label wrap. Keyboard use
 * is a radio group's: one tab stop, arrow keys move the choice.
 */
let {
	value,
	options,
	label,
	labelledby,
	onChange,
}: {
	value: T;
	options: { value: T; label: string; title?: string; icon?: typeof IconSettings }[];
	/** Accessible name for the group, when no visible label is linked via `labelledby`. */
	label?: string;
	labelledby?: string;
	onChange: (value: T) => void;
} = $props();

const buttons: HTMLButtonElement[] = $state([]);
// The tab stop: the chosen option, or the first when none is chosen.
const focusIndex = $derived(
	Math.max(
		0,
		options.findIndex((option) => option.value === value),
	),
);

function handleKeydown(event: KeyboardEvent) {
	const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl';
	const last = options.length - 1;
	let index: number;
	switch (event.key) {
		case 'ArrowDown':
			index = focusIndex === last ? 0 : focusIndex + 1;
			break;
		case 'ArrowUp':
			index = focusIndex === 0 ? last : focusIndex - 1;
			break;
		case 'ArrowRight':
		case 'ArrowLeft': {
			const forward = (event.key === 'ArrowRight') !== rtl;
			index = forward
				? focusIndex === last
					? 0
					: focusIndex + 1
				: focusIndex === 0
					? last
					: focusIndex - 1;
			break;
		}
		case 'Home':
			index = 0;
			break;
		case 'End':
			index = last;
			break;
		default:
			return;
	}
	event.preventDefault();
	onChange(options[index].value);
	buttons[index]?.focus();
}
</script>

<div
	class="flex min-h-8 w-full overflow-hidden rounded-xl border border-primary-400 @2xl:inline-flex @2xl:h-8 @2xl:w-auto"
	role="radiogroup"
	tabindex="-1"
	aria-label={labelledby ? undefined : label}
	aria-labelledby={labelledby}
	onkeydown={handleKeydown}
>
	{#each options as option, index (option.value)}
		{@const selected = option.value === value}
		{@const Icon = option.icon}
		<button
			type="button"
			role="radio"
			aria-checked={selected}
			tabindex={index === focusIndex ? 0 : -1}
			bind:this={buttons[index]}
			title={option.title}
			class="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-[5px] border-primary-400 px-2 py-1.5 text-center text-xs leading-tight transition-colors not-first:border-s focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring @2xl:flex-none @2xl:px-6 @2xl:py-0 @2xl:whitespace-nowrap {selected
				? 'bg-primary-700 text-primary-25'
				: 'bg-input-bg text-primary-800 hover:bg-primary-50'}"
			onclick={() => onChange(option.value)}
		>
			{#if Icon}<Icon
					size={18}
					stroke={1.5}
					class="flex-none @max-2xl:hidden"
					aria-hidden="true"
				/>{/if}
			{option.label}
		</button>
	{/each}
</div>
