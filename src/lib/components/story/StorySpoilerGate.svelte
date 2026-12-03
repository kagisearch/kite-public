<script lang="ts">
/**
 * A story that spoils a show, film, book or game (KNEWS-570). Its headline is
 * already spoiler-free; this names what it spoils and, once the story is
 * open, holds back the real headline and the story until the reader asks.
 * The reason says what kind of plot point the story reveals and where, never
 * what happens, so it can show before the reveal.
 */
import { s } from '$lib/client/localization.svelte';
import { IconEyeOff } from '@tabler/icons-svelte';

interface Props {
	/** The work and the part it spoils, in the story's language. */
	spoils: string;
	/** Spoiler-free: what kind of plot point the story reveals, and where. */
	reason?: string;
	isExpanded?: boolean;
	/** The story is showing: the reader revealed it, or turned spoiler hiding off. */
	revealed?: boolean;
	onReveal?: () => void;
	/** Set when the reader revealed this story and can hide it again. */
	onHide?: () => void;
}

let { spoils, reason, isExpanded = false, revealed = false, onReveal, onHide }: Props = $props();

// "Contains spoilers for {work}": split around the placeholder, since word order differs by
// language, so the name can carry its own direction and weight.
const WORK = '\u0000';
const labelParts = $derived(
	(s('story.spoiler.label', { work: WORK }, true) ?? `Contains spoilers for ${WORK}`).split(WORK),
);
</script>

{#snippet label()}
	<IconEyeOff size={14} aria-hidden="true" class="me-1 inline-block align-[-2px]" />{labelParts[0]}
	<!-- dir-auto-ok: the name of a show, film or game, in the story's language rather than the interface's -->
	<span dir="auto" class="font-medium">{spoils}</span>{labelParts.slice(1).join('')}
{/snippet}

<!-- A quiet link after the label: reveal from the closed card, or hide again after a reveal. -->
{#snippet action(text: string, onclick: () => void)}
	<!-- nowrap: keep the dot with its link when the line wraps on a phone -->
	<span class="whitespace-nowrap"
		><span aria-hidden="true" class="me-1">·</span><button
			type="button"
			class="focus-visible-ring rounded underline underline-offset-2 hover:text-primary-700 dark:hover:text-primary-200"
			onclick={(e) => {
				e.stopPropagation();
				onclick();
			}}>{text}</button
		></span
	>
{/snippet}

{#if revealed}
	<p class="-mt-1 mb-2 text-sm text-primary-500 dark:text-primary-400">
		{@render label()}
		{#if onHide}
			{@render action(s('story.spoiler.hideAgain', {}, true) ?? 'Hide again', onHide)}
		{/if}
	</p>
{:else if isExpanded}
	<div
		class="mt-1 mb-3 flex flex-col items-start gap-3 rounded-lg border border-primary-100 bg-primary-25 px-4 py-3 text-sm text-primary-700 sm:flex-row sm:items-center"
		role="note"
	>
		<div class="flex min-w-0 flex-1 flex-col gap-1">
			<p>{@render label()}</p>
			{#if reason}
				<!-- dir-auto-ok: written in the story's language, which may differ from the interface's -->
				<p dir="auto" class="text-primary-500 dark:text-primary-400">{reason}</p>
			{/if}
		</div>
		<button
			type="button"
			class="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-zinc-800 focus:ring-2 focus:ring-focus-ring focus:outline-none"
			onclick={(e) => {
				e.stopPropagation();
				onReveal?.();
			}}
		>
			{s('story.spoiler.show', {}, true) ?? 'Show spoilers'}
		</button>
	</div>
{:else}
	<!-- Closed card: readers who know they want the story can reveal it without opening it first. -->
	<p class="-mt-1 mb-2 text-sm text-primary-500 dark:text-primary-400">
		{@render label()}
		{#if onReveal}
			{@render action(s('story.spoiler.show', {}, true) ?? 'Show spoilers', onReveal)}
		{/if}
	</p>
{/if}
