<script lang="ts">
import { page } from '$app/state';
import { s } from '$lib/client/localization.svelte';
import { languageSettings, settingsLock } from '$lib/data/settings.svelte.js';
import { UrlNavigationService } from '$lib/services/urlNavigationService';
import type { LocalizerFunction } from '$lib/types';
import ReportButton from '../ReportButton.svelte';
import ShareButton from '../ShareButton.svelte';

// Props
interface Props {
	story: any;
	onClose?: () => void;
	batchId?: string;
	batchDateSlug?: string | null;
	categoryId?: string;
	storyIndex?: number;
	isSharedView?: boolean;
	storyLocalizer?: LocalizerFunction;
}

let {
	story,
	onClose,
	batchId,
	batchDateSlug = null,
	categoryId,
	storyIndex,
	isSharedView = false,
	storyLocalizer = s, // Use regular localization if not provided
}: Props = $props();

// Get current navigation params from URL if not provided
const navigationParams = $derived.by(() => {
	if (batchId && categoryId && storyIndex !== undefined) {
		return {
			batchId,
			categoryId,
			storyIndex,
			dataLang: languageSettings.data,
		};
	}

	// Fall back to parsing from current URL
	const params = UrlNavigationService.parseUrl(page.url);
	return {
		batchId: params.batchId || batchId,
		categoryId: params.categoryId || categoryId,
		storyIndex: params.storyIndex ?? storyIndex,
		dataLang: params.dataLang || languageSettings.data,
	};
});
</script>

<div class="order-last mt-6 flex w-full items-center justify-center md:px-0">
	<!-- Left side: Share and Report Buttons -->
	<div class="flex-1 flex justify-start gap-2">
		{#if !settingsLock.getManagedOption('hideShareButton')}
			<ShareButton
				title={story.title}
				description={story.spoiler?.spoils
					? [s('story.spoiler.label', { work: story.spoiler.spoils }), story.spoiler.reason]
							.filter(Boolean)
							.join('. ')
					: story.short_summary}
				batchId={navigationParams.batchId || ''}
				categoryId={navigationParams.categoryId || ''}
				storyIndex={navigationParams.storyIndex}
				clusterId={story.cluster_number}
				languageCode={navigationParams.dataLang}
				class="text-primary-600 transition-all duration-200 hover:bg-primary-50"
			/>
		{/if}
		{#if story.id && !settingsLock.getManagedOption('hideReportButton')}
			<ReportButton
				clusterId={story.id}
				title={story.title}
				class="text-primary-600 transition-all duration-200 hover:bg-primary-50"
			/>
		{/if}
	</div>

	<!-- Center: Close Button -->
	{#if !isSharedView}
		<button
			onclick={onClose}
			aria-label={storyLocalizer('article.closeStory.aria') ||
				'Close story and return to category list'}
			class="focus:ring-opacity-75 rounded-lg bg-black px-6 py-3 font-semibold text-white transition-colors duration-200 ease-in-out hover:bg-zinc-800 focus:ring-2 focus:ring-focus-ring focus:outline-none"
		>
			{storyLocalizer('article.closeStory') || 'Close'}
		</button>
	{/if}

	<!-- Right side: Empty for balance -->
	<div class="flex-1"></div>
</div>
