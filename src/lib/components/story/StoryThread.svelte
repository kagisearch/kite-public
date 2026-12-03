<script lang="ts">
/**
 * "The story so far": earlier stories on the same event (KNEWS-502).
 * Loaded when the story opens. Shown from two earlier stories up: with one, the
 * header's "Update to" link already says it.
 */
import { s } from '$lib/client/localization.svelte';
import { loadStoryThread, threadLanguage } from '$lib/client/storyThread';
import { languageSettings } from '$lib/data/settings.svelte.js';
import type { LocalizerFunction, StoryThreadEntry } from '$lib/types';
import { safeHref } from '$lib/utils/safeHref';

interface Props {
	storyId: string;
	/** The language the story is shown in (`selectedLanguage`), when known. */
	language?: string;
	storyLocalizer?: LocalizerFunction;
}

let { storyId, language, storyLocalizer = s }: Props = $props();

/** Shown before "Show more". */
const INITIAL = 4;
/** Fewer earlier stories than this: the header link is enough. */
const MIN_ENTRIES = 2;

let entries = $state<StoryThreadEntry[]>([]);
let showAll = $state(false);

$effect(() => {
	let current = true;
	entries = [];
	showAll = false;
	loadStoryThread(
		storyId,
		threadLanguage(language, languageSettings.data, languageSettings.ui),
	).then((loaded) => {
		if (current) entries = loaded;
	});
	return () => {
		current = false;
	};
});

const visible = $derived(showAll ? entries : entries.slice(0, INITIAL));

function formatDate(iso: string): string {
	const date = new Date(iso);
	const sameYear = date.getFullYear() === new Date().getFullYear();
	try {
		return new Intl.DateTimeFormat(languageSettings.ui, {
			month: 'short',
			day: 'numeric',
			...(sameYear ? {} : { year: 'numeric' }),
		}).format(date);
	} catch {
		return date.toISOString().slice(0, 10);
	}
}
</script>

{#if entries.length >= MIN_ENTRIES}
	<section class="mt-6">
		<h3 class="mb-2 text-xl font-semibold text-primary-800">
			{storyLocalizer('section.storySoFar')}
		</h3>
		<ol class="space-y-2" role="list">
			{#each visible as entry (entry.url)}
				<li class="flex items-baseline gap-3">
					<time
						datetime={entry.date}
						class="w-16 flex-shrink-0 text-sm tabular-nums text-gray-500 dark:text-gray-400"
					>
						{formatDate(entry.date)}
					</time>
					<!-- dir-auto-ok: each earlier headline falls back to its own source language when
					     that edition has no translation, so it can be in a different script from the
					     story it sits under and resolves its own direction. -->
					<a
						href={safeHref(entry.url)}
						dir="auto"
						class="focus-visible-ring rounded text-primary-600 underline underline-offset-2 hover:text-primary-800 dark:text-primary-400 dark:hover:text-primary-200"
					>
						{entry.title}
					</a>
				</li>
			{/each}
		</ol>
		{#if entries.length > INITIAL}
			<button
				type="button"
				class="focus-visible-ring mt-2 rounded text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
				aria-expanded={showAll}
				onclick={() => (showAll = !showAll)}
			>
				{showAll
					? storyLocalizer('section.storySoFar.showLess')
					: storyLocalizer('section.storySoFar.showMore', {
							count: String(entries.length - INITIAL),
						})}
			</button>
		{/if}
	</section>
{/if}
