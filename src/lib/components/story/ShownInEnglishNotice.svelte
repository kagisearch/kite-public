<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import { showOriginal } from '$lib/client/storyLanguage.svelte';
import { languageSettings } from '$lib/data/settings.svelte.js';
import { language } from '$lib/stores/language.svelte.js';
import type { Story } from '$lib/types';
import { languageNameIn } from '$lib/utils/readableLanguages';

interface Props {
	stories: Story[];
	categoryId: string;
}

let { stories, categoryId }: Props = $props();

// Under the Default content language a category the reader doesn't follow is
// shown in English (KNEWS-532). Read from the stories themselves, so the
// server-rendered page and the client agree.
const originalLanguage = $derived(
	languageSettings.data === 'default'
		? stories.find(
				(story) =>
					story.selectedLanguage === 'en' &&
					!!story.sourceLanguage &&
					!story.sourceLanguage.toLowerCase().startsWith('en'),
			)?.sourceLanguage
		: undefined,
);
</script>

{#if originalLanguage}
	{@const languageName = languageNameIn(originalLanguage, language.currentLocale)}
	<p class="mb-4 text-sm text-primary-600">
		{s('stories.translatedToEnglish') || 'Translated into English.'}
		<button
			type="button"
			class="underline underline-offset-2 hover:text-primary-800"
			onclick={() => showOriginal(categoryId)}
		>
			{s('stories.showOriginalLanguage', { language: languageName }) || `Show in ${languageName}`}
		</button>
	</p>
{/if}
