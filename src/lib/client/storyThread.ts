/**
 * A story's thread ("The story so far", KNEWS-502), fetched once per story and
 * language and shared by the header's "Update to" link and the section.
 */
import type { StoryThreadEntry } from '$lib/types';

/** Links for a new edition are written a few minutes after it is published, so results expire. */
const TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { at: number; pending: Promise<StoryThreadEntry[]> }>();

/**
 * The language to ask for headlines in: the language the story is shown in when
 * the server told us, else the reader's interface language. Stories can arrive
 * without a concrete `selectedLanguage` (e.g. "default" mode), and the server's
 * fallback is each earlier story's own language, which put Hebrew headlines in an
 * English thread. Only readers who chose original-language news get originals.
 */
export function threadLanguage(
	selectedLanguage: string | null | undefined,
	dataLanguage: string,
	uiLanguage: string,
): string {
	const concrete = (code: string | null | undefined) =>
		!!code && code !== 'default' && code !== 'source' && code !== 'custom';
	if (concrete(selectedLanguage)) return selectedLanguage as string;
	if (dataLanguage === 'source') return 'source';
	return uiLanguage;
}

export function loadStoryThread(storyId: string, language: string): Promise<StoryThreadEntry[]> {
	const key = `${storyId}|${language}`;
	const cached = cache.get(key);
	if (cached && Date.now() - cached.at < TTL_MS) return cached.pending;
	const entry: { at: number; pending: Promise<StoryThreadEntry[]> } = {
		at: Date.now(),
		pending: Promise.resolve([]),
	};
	const forget = () => {
		// Failures aren't cached: reopening the story retries.
		if (cache.get(key) === entry) cache.delete(key);
		return [];
	};
	entry.pending = fetch(
		`/api/stories/${encodeURIComponent(storyId)}/thread?lang=${encodeURIComponent(language)}`,
	)
		.then((response) => (response.ok ? response.json() : null))
		.then((data: { stories?: StoryThreadEntry[] } | null) =>
			data ? (data.stories ?? []) : forget(),
		)
		// The thread is an extra: a failed load just leaves it out.
		.catch(forget);
	cache.set(key, entry);
	const pending = entry.pending;
	return pending;
}
