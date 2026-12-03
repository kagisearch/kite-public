<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import { languageSettings } from '$lib/data/settings.svelte.js';
import { categoryMetadataStore } from '$lib/stores/categoryMetadata.svelte.js';
import { contentFilter } from '$lib/stores/contentFilter.svelte';
import { language } from '$lib/stores/language.svelte';
import type { ComingUpEvent, TwinStoryLink } from '$lib/types';
import { getCategoryDisplayName } from '$lib/utils/category';
import { comingUpGroups } from '$lib/utils/comingUp';
import { shouldFilterText } from '$lib/utils/contentFilter';
import { safeHref } from '$lib/utils/safeHref';
import IconCalendarEvent from '@tabler/icons-svelte/icons/calendar-event';

/** Coming Up (KNEWS-555): the upcoming events the edition's stories mention. */
interface Props {
	batchId: string;
	/** When the edition was published (ISO); events are grouped relative to it */
	batchCreatedAt: string;
}

let { batchId, batchCreatedAt }: Props = $props();

/** Events shown per group before "Show more" */
const GROUP_LIMIT = 8;

let events = $state<ComingUpEvent[] | null>(null);
let failed = $state(false);
let expandedGroups = $state(new Set<string>());
let expandedEvents = $state(new Set<string>());
let revealed = $state(new Set<string>());

// The reader's content-language setting, a preference list in custom mode: story headlines follow it.
const lang = $derived(languageSettings.getLanguageForAPI());

$effect(() => {
	const url = `/api/batches/${encodeURIComponent(batchId)}/comingup?lang=${encodeURIComponent(lang)}`;
	let current = true;
	events = null;
	failed = false;
	fetch(url)
		.then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
		.then((data: { events: ComingUpEvent[] }) => {
			if (current) events = data.events ?? [];
		})
		.catch(() => {
			if (current) failed = true;
		});
	return () => {
		current = false;
	};
});

const filtered = $derived.by(() => {
	const all = (events ?? []).map((event) => {
		const text = [event.title, ...event.stories.map((story) => story.title)].join(' ');
		const { matchedKeywords } = shouldFilterText(text, contentFilter.keywords);
		return { event, matchedKeywords };
	});
	if (!contentFilter.isActive || contentFilter.filterMode !== 'hide') return all;
	return all.filter((item) => item.matchedKeywords.length === 0);
});
const hiddenCount = $derived((events?.length ?? 0) - filtered.length);
const blurredCount = $derived(
	contentFilter.isActive && contentFilter.filterMode === 'blur'
		? filtered.filter((item) => item.matchedKeywords.length > 0).length
		: 0,
);

const groups = $derived(comingUpGroups(filtered, (item) => item.event.date, batchCreatedAt));

const locale = $derived(language.currentLocale || 'en');
const dayFormat = $derived(
	new Intl.DateTimeFormat(locale, {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC',
	}),
);
const monthFormat = $derived(
	new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
);
const shortDayFormat = $derived(
	new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }),
);

/** `date` formatted, or as it is when it is not a real date (formatting one would throw). */
function formatDate(format: Intl.DateTimeFormat, date: string): string {
	const parsed = new Date(`${date}T00:00:00Z`);
	return Number.isNaN(parsed.getTime()) ? date : format.format(parsed);
}

function groupHeading(key: string): string {
	if (key.length === 10) return formatDate(dayFormat, key);
	if (key.length === 7) return formatDate(monthFormat, `${key}-01`);
	return key;
}

function categoryName(story: TwinStoryLink): string {
	const metadata = categoryMetadataStore.findById(story.category_id);
	const category = { id: story.category_id, name: story.category_name };
	return metadata ? getCategoryDisplayName(category, metadata) : story.category_name;
}

function eventKey(event: ComingUpEvent): string {
	return `${event.date}|${event.title}`;
}

function toggle(set: Set<string>, key: string): Set<string> {
	const next = new Set(set);
	if (next.has(key)) next.delete(key);
	else next.add(key);
	return next;
}
</script>

<section class="py-4" aria-labelledby="coming-up-heading">
	<h2 id="coming-up-heading" class="sr-only">
		{s('category.comingUp', undefined, true) ?? 'Coming Up'}
	</h2>
	<p class="mb-6 text-sm text-primary-600">
		{s('comingUp.intro', undefined, true) ??
			'Scheduled events mentioned in this edition’s stories.'}
	</p>

	{#if failed}
		<p class="text-sm text-primary-600">
			{s('comingUp.error', undefined, true) ??
				'Coming Up could not be loaded. Try again in a moment.'}
		</p>
	{:else if events === null}
		<div class="space-y-6" aria-busy="true">
			{#each [0, 1, 2] as _}
				<div class="space-y-3">
					<div class="h-6 w-48 animate-pulse rounded bg-primary-100"></div>
					<div class="h-4 w-3/4 animate-pulse rounded bg-primary-100"></div>
					<div class="h-4 w-2/3 animate-pulse rounded bg-primary-100"></div>
				</div>
			{/each}
		</div>
	{:else if groups.length === 0 && hiddenCount > 0}
		<p class="text-sm text-primary-600">
			{s('contentFilter.hiddenCount', undefined, true)?.replace('{count}', String(hiddenCount)) ??
				`${hiddenCount} item(s) hidden by content filters`}
		</p>
	{:else if groups.length === 0}
		<p class="text-sm text-primary-600">
			{s('comingUp.empty', undefined, true) ?? 'No upcoming events in this edition.'}
		</p>
	{:else}
		{#each groups as group (group.key)}
			{@const expanded = expandedGroups.has(group.key)}
			{@const shown = expanded ? group.items : group.items.slice(0, GROUP_LIMIT)}
			<div class="mb-8">
				<h3 class="mb-3 text-xl font-bold text-[var(--color-header)]">
					{groupHeading(group.key)}
				</h3>
				<ul class="space-y-4">
					{#each shown as { event, matchedKeywords } (eventKey(event))}
						{@const key = eventKey(event)}
						{@const blurred =
							contentFilter.isActive &&
							contentFilter.filterMode === 'blur' &&
							matchedKeywords.length > 0 &&
							!revealed.has(key)}
						{@const [first, ...others] = event.stories}
						<li class="relative">
							<!-- inert + aria-hidden: blurred links stay out of the tab order and screen readers until revealed -->
							<div
								class="transition-all duration-200 {blurred ? 'pointer-events-none blur-lg' : ''}"
								inert={blurred}
								aria-hidden={blurred ? 'true' : undefined}
							>
								<p class="flex items-baseline gap-2 font-semibold text-primary-800">
									<IconCalendarEvent
										size={16}
										aria-hidden="true"
										class="shrink-0 self-center text-[var(--color-header)]"
									/>
									{#if group.key.length < 10}
										<span class="shrink-0 text-sm font-medium text-primary-500 tabular-nums">
											{event.date.length === 10
												? formatDate(shortDayFormat, event.date)
												: (s('comingUp.dateTbc', undefined, true) ?? 'Date TBC')}
										</span>
									{/if}
									<span>{event.title}</span>
								</p>
								<div class="mt-1 ps-6 text-sm">
									<a
										href={safeHref(first.url)}
										class="focus-visible-ring rounded text-primary-500 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-200"
									>
										{categoryName(first)}:
										<!-- dir-auto-ok: a story headline, which may be in another language than the page -->
										<span dir="auto" class="underline underline-offset-2">{first.title}</span>
									</a>
									{#if others.length > 0}
										{#if expandedEvents.has(key)}
											<ul class="mt-1 space-y-1">
												{#each others as story (story.url)}
													<li>
														<a
															href={safeHref(story.url)}
															class="focus-visible-ring rounded text-primary-500 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-200"
														>
															{categoryName(story)}:
															<!-- dir-auto-ok: a story headline, which may be in another language than the page -->
															<span dir="auto" class="underline underline-offset-2"
																>{story.title}</span
															>
														</a>
													</li>
												{/each}
											</ul>
										{:else}
											<button
												type="button"
												class="focus-visible-ring ms-1 rounded text-primary-600 hover:text-primary-800"
												onclick={() => (expandedEvents = toggle(expandedEvents, key))}
											>
												{s('comingUp.moreStories', { count: String(others.length) }, true) ??
													`+${others.length} more`}
											</button>
										{/if}
									{/if}
								</div>
							</div>
							{#if blurred}
								<button
									type="button"
									class="focus-visible-ring absolute inset-0 z-10 flex items-center justify-center gap-2 rounded"
									onclick={() => (revealed = new Set([...revealed, key]))}
								>
									<span class="text-sm font-medium text-primary-700">
										{s('contentFilter.filteredBecause', undefined, true) ?? 'Hidden due to filter:'}
									</span>
									<span
										class="rounded bg-white/50 px-2 py-0.5 text-xs font-semibold text-primary-800 dark:bg-black/30"
									>
										{matchedKeywords[0]}
									</span>
								</button>
							{/if}
						</li>
					{/each}
				</ul>
				{#if group.items.length > GROUP_LIMIT}
					<button
						type="button"
						class="focus-visible-ring mt-3 rounded text-sm font-medium text-primary-600 hover:text-primary-800"
						aria-expanded={expanded}
						onclick={() => (expandedGroups = toggle(expandedGroups, group.key))}
					>
						{expanded
							? (s('comingUp.showFewer', undefined, true) ?? 'Show fewer')
							: (s(
									'comingUp.showMore',
									{ count: String(group.items.length - GROUP_LIMIT) },
									true,
								) ?? `Show ${group.items.length - GROUP_LIMIT} more`)}
					</button>
				{/if}
			</div>
		{/each}

		{#if contentFilter.isActive && contentFilter.showFilteredCount && hiddenCount + blurredCount > 0}
			<p class="mt-4 text-center text-sm text-primary-600">
				{#if hiddenCount > 0}
					{s('contentFilter.hiddenCount', undefined, true)?.replace(
						'{count}',
						String(hiddenCount),
					) ?? `${hiddenCount} item(s) hidden by content filters`}
				{:else}
					{s('contentFilter.blurredCount', undefined, true)?.replace(
						'{count}',
						String(blurredCount),
					) ?? `${blurredCount} item(s) blurred by content filters`}
				{/if}
			</p>
		{/if}
	{/if}
</section>
