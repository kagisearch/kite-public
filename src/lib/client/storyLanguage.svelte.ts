/**
 * The `lang` each category's stories load with. Under the Default content
 * language that depends on the category: its original when the reader follows
 * it or their browser lists its language, else English (KNEWS-532). The SSR
 * seed makes the same call from the kn_prefs cookie and Accept-Language.
 */
import { browser } from '$app/environment';
import { languageSettings, settings } from '$lib/data/settings.svelte';
import { categoryMetadataStore } from '$lib/stores/categoryMetadata.svelte';
import { defaultStoryLanguage, readerLanguages } from '$lib/utils/defaultStoryLanguage';
import { SvelteSet } from 'svelte/reactivity';

/** Categories the reader switched to their original with "Show original", this session. */
const shownInOriginal = new SvelteSet<string>();

const browserReaders = browser ? readerLanguages(navigator.languages ?? [navigator.language]) : [];

export function storyLanguageFor(categoryId: string): string {
	const lang = languageSettings.getLanguageForAPI();
	if (lang !== 'default') return lang;
	return defaultStoryLanguage({
		sourceLanguage: categoryMetadataStore.findById(categoryId)?.sourceLanguage,
		// The persisted tabs: a category opened from a link is only a temporary tab.
		followed:
			settings.enabledCategories.currentValue.includes(categoryId) ||
			shownInOriginal.has(categoryId),
		readers: browserReaders,
	});
}

/** Show a category in its original language for the rest of the session. */
export function showOriginal(categoryId: string): void {
	shownInOriginal.add(categoryId);
}
