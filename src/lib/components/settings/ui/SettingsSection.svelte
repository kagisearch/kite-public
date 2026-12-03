<script lang="ts">
import type { IconSettings } from '@tabler/icons-svelte';
import type { Snippet } from 'svelte';

/** A titled group of setting rows inside a Settings tab, as in Translate (KNEWS-531). */
let {
	title,
	icon: Icon,
	description,
	headingId,
	actions,
	children,
}: {
	title: string;
	/** Id for the heading, so a control in the section can be named by it. */
	headingId?: string;
	icon?: typeof IconSettings;
	description?: string;
	/** Rendered at the end of the heading row, e.g. a reset link. */
	actions?: Snippet;
	children: Snippet;
} = $props();
</script>

<section class="mb-8 last:mb-0">
	<div class="flex items-center justify-between gap-4">
		<h3 id={headingId} class="flex items-center gap-2 text-base font-bold text-primary">
			{#if Icon}
				<Icon size={18} class="flex-none text-primary-600" aria-hidden="true" />
			{/if}
			{title}
		</h3>
		{@render actions?.()}
	</div>
	{#if description}
		<p class="mt-1 text-xs leading-[1.6] text-primary-600">{description}</p>
	{/if}
	<div class="mt-1">
		{@render children()}
	</div>
</section>
