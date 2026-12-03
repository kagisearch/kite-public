import type { Story } from '$lib/types';

/**
 * The language a story's text is in: the language it's shown in, unless its
 * translation isn't there yet and the text is still the original. Reading tools
 * (simplification, flashcards, speech) work on this text, so they need this,
 * not `sourceLanguage` (KNEWS-513).
 */
export function storyTextLanguage(
	story: Partial<Pick<Story, 'selectedLanguage' | 'sourceLanguage' | 'translationAvailable'>>,
): string {
	const shown = story.selectedLanguage;
	// File mode can leave a setting name here rather than a language code.
	const isSetting = shown === 'default' || shown === 'source' || shown === 'custom';
	if (shown && !isSetting && story.translationAvailable !== false) return shown;
	return story.sourceLanguage || 'en';
}
