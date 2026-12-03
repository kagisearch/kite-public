import type { SearchResult } from '$lib/services/search/types';
import SearchResults from '../search/SearchResults.svelte';
import { render } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';

vi.mock('overlayscrollbars-svelte', () => ({
	useOverlayScrollbars: () => [vi.fn(), vi.fn()],
}));

// jsdom has no scrollIntoView; the component scrolls the selected result into view.
Element.prototype.scrollIntoView = vi.fn();

/**
 * Story titles and summaries are LLM output from scraped articles. Search
 * highlighting must render them as text, never as markup (KNEWS-560).
 */
describe('SearchResults highlighting', () => {
	const PAYLOAD = '<img src=x onerror="window.__xss=1">';

	function renderWith(story: Partial<SearchResult['story']>, query: string) {
		const result = {
			story: { title: '', ...story },
			categoryId: 'world',
			categoryName: 'World',
		} as SearchResult;
		return render(SearchResults, {
			props: {
				results: [result],
				selectedIndex: 0,
				isLoading: false,
				isSearchingHistorical: false,
				query,
				totalCount: 1,
				onSelectResult: () => {},
			},
		});
	}

	it('renders markup in the title as text and still highlights the match', () => {
		const { container } = renderWith({ title: `Markets ${PAYLOAD} rally` }, 'rally');

		expect(container.querySelector('h3 img')).toBeNull();
		expect(container.querySelector('h3')?.textContent).toContain(PAYLOAD);
		expect(container.querySelector('h3 mark')?.textContent).toBe('rally');
	});

	it('renders markup in the snippet and summary as text', () => {
		const snippet = renderWith({ title: 'T', snippet: `Rates ${PAYLOAD} rose` }, 'rose');
		expect(snippet.container.querySelector('p img')).toBeNull();
		expect(snippet.container.querySelector('p mark')?.textContent).toBe('rose');

		const summary = renderWith({ title: 'T', short_summary: `Rates ${PAYLOAD} rose` }, '');
		expect(summary.container.querySelector('p img')).toBeNull();
		expect(summary.container.textContent).toContain(PAYLOAD);
	});
});
