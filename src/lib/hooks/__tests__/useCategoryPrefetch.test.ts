import type { Category, Story } from '$lib/types';
import { prefetchOrder } from '../useCategoryPrefetch.svelte';
import CategoryPrefetchHarness from './CategoryPrefetchHarness.svelte';
import { render } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

type LoadStories = (categoryId: string, opts?: { prefetch?: boolean }) => Promise<void>;

const IDS = ['world', 'usa', 'business', 'tech', 'science', 'onthisday'];
const CATEGORIES: Category[] = IDS.map((id) => ({ id, name: id }));
const CATEGORY_MAP = Object.fromEntries(IDS.map((id) => [id, `uuid-${id}`]));

// No requestIdleCallback in JSDOM, so the hook falls back to a 300ms timer.
const flushIdle = () => new Promise((resolve) => setTimeout(resolve, 350));

describe('prefetchOrder', () => {
	it('orders nearest tabs first, right before left, skipping On This Day', () => {
		expect(prefetchOrder(IDS, 'business')).toEqual(['tech', 'usa', 'science', 'world']);
	});

	it('caps the number of categories', () => {
		expect(prefetchOrder(IDS, 'world', 2)).toEqual(['usa', 'business']);
	});

	it('returns nothing for an unknown current category', () => {
		expect(prefetchOrder(IDS, 'gaming')).toEqual([]);
	});
});

describe('useCategoryPrefetch', () => {
	let loadStoriesForCategory: Mock<LoadStories>;

	beforeEach(() => {
		loadStoriesForCategory = vi.fn<LoadStories>(async () => {});
	});

	function mount(props: Record<string, unknown> = {}) {
		return render(CategoryPrefetchHarness, {
			props: {
				currentCategory: 'world',
				orderedCategories: CATEGORIES,
				categoryMap: CATEGORY_MAP,
				loadStoriesForCategory,
				...props,
			},
		});
	}

	it('prefetches uncached tabs in prefetch mode once idle', async () => {
		mount({ allCategoryStories: { world: [{} as Story], tech: [{} as Story] } });
		expect(loadStoriesForCategory).not.toHaveBeenCalled();
		await flushIdle();

		expect(loadStoriesForCategory.mock.calls).toEqual([
			['usa', { prefetch: true }],
			['business', { prefetch: true }],
			['science', { prefetch: true }],
		]);
	});

	it('waits for the current category to finish loading', async () => {
		const view = mount({ isLoadingCategory: true });
		await flushIdle();
		expect(loadStoriesForCategory).not.toHaveBeenCalled();

		await view.rerender({ isLoadingCategory: false });
		await flushIdle();
		expect(loadStoriesForCategory).toHaveBeenCalledTimes(4);
	});

	it('skips enabled tabs that are not in the current batch', async () => {
		const { usa: _usa, business: _business, ...categoryMap } = CATEGORY_MAP;
		mount({ categoryMap });
		await flushIdle();

		expect(loadStoriesForCategory.mock.calls.map(([id]) => id)).toEqual(['tech', 'science']);
	});

	it('keeps visible tab distances when a neighbour is missing from the batch', async () => {
		// From business: tech (missing) is right+1, usa is left+1, science right+2.
		const { tech: _tech, ...categoryMap } = CATEGORY_MAP;
		mount({ currentCategory: 'business', categoryMap });
		await flushIdle();

		expect(loadStoriesForCategory.mock.calls.map(([id]) => id)).toEqual([
			'usa',
			'science',
			'world',
		]);
	});

	it('does nothing in single page mode, which loads every category itself', async () => {
		mount({ isSinglePageMode: true });
		await flushIdle();
		expect(loadStoriesForCategory).not.toHaveBeenCalled();
	});
});
