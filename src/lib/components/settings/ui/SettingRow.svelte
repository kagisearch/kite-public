<script lang="ts">
import type { Snippet } from 'svelte';

/**
 * One setting: label and description on the left, its control on the right,
 * rows divided by hairlines. Same anatomy as Translate's Settings (KNEWS-531).
 */
let {
	label,
	description,
	for: controlId,
	labelId,
	badge,
	note,
	wide = false,
	class: className = '',
	children,
}: {
	label: string;
	description?: string;
	/** The control's id, so clicking the label operates it. */
	for?: string;
	/** Id for the label text, for controls named with `aria-labelledby`. */
	labelId?: string;
	/** Rendered after the label, e.g. a beta marker. */
	badge?: Snippet;
	/** Rendered under the description, e.g. a hint or a warning. */
	note?: Snippet;
	/**
	 * A wide control (dropdown, segmented picker, buttons) moves under the text
	 * where the Settings content is narrow; a switch stays beside it.
	 */
	wide?: boolean;
	/** Extra classes, e.g. `max-md:hidden` for a desktop-only setting. */
	class?: string;
	children: Snippet;
} = $props();
</script>

<div
	class="flex gap-4 border-b border-primary-100 py-4 last:border-b-0 @2xl:items-center @2xl:justify-between @2xl:gap-8 {wide
		? 'flex-col @2xl:flex-row'
		: 'items-center justify-between'} {className}"
>
	<div class="min-w-0 flex-1">
		<svelte:element
			this={controlId ? 'label' : 'p'}
			for={controlId}
			id={labelId}
			class="flex items-center gap-2 text-sm font-bold text-primary"
		>
			{label}
			{@render badge?.()}
		</svelte:element>
		{#if description}
			<p class="mt-1 text-xs leading-[1.6] text-primary-600">{description}</p>
		{/if}
		{@render note?.()}
	</div>
	<div class="flex flex-none items-center {wide ? '@max-2xl:w-full' : ''}">
		{@render children()}
	</div>
</div>
