<script lang="ts">
import type { Category, Story } from '$lib/types';
import { useCategoryPrefetch } from '../useCategoryPrefetch.svelte';

interface Props {
	currentCategory: string;
	isLoadingCategory?: boolean;
	isSinglePageMode?: boolean;
	orderedCategories: Category[];
	allCategoryStories?: Record<string, Story[]>;
	categoryMap: Record<string, string>;
	loadStoriesForCategory: (categoryId: string, opts?: { prefetch?: boolean }) => Promise<void>;
}

let {
	currentCategory,
	isLoadingCategory = false,
	isSinglePageMode = false,
	orderedCategories,
	allCategoryStories = {},
	categoryMap,
	loadStoriesForCategory,
}: Props = $props();

useCategoryPrefetch(() => ({
	dataLoaded: true,
	isSinglePageMode,
	isLoadingCategory,
	orderedCategories,
	currentCategory,
	allCategoryStories,
	categoryMap,
	loadingCategories: {},
	loadStoriesForCategory,
}));
</script>

<div data-testid="category-prefetch-harness"></div>
