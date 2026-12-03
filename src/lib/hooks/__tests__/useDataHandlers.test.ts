import type { Story } from '$lib/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loadStories = vi.fn();
vi.mock('$lib/services/dataService', () => ({ dataService: { loadStories } }));
// The `lang` each category loads with (KNEWS-532), per test.
const storyLang: Record<string, string> = {};
vi.mock('$lib/client/storyLanguage.svelte', () => ({
	storyLanguageFor: (categoryId: string) => storyLang[categoryId] ?? 'default',
}));

const { useDataHandlers } = await import('../useDataHandlers.svelte');

const story = (title: string) => ({ title }) as Story;

function setup() {
	const state = {
		categoryMap: { world: 'uuid-world', usa: 'uuid-usa', tech: 'uuid-tech' },
		currentBatchId: 'batch-1',
		allCategoryStories: {} as Record<string, Story[]>,
		loadingCategories: {} as Record<string, true>,
		stories: [] as Story[],
		lastLoadedCategory: 'world',
		isLoadingCategory: false,
		totalReadCount: 0,
		lastUpdated: '',
	};
	// Only the fields and helpers loadStoriesForCategory touches.
	type Args = Parameters<typeof useDataHandlers>;
	const handlers = useDataHandlers(
		state as unknown as Args[0],
		{ s: (key: string) => key } as unknown as Args[1],
	);
	return { state, load: handlers.loadStoriesForCategory, loaded: handlers.loadedStoryLanguage };
}

function deferred<T>() {
	let resolve!: (v: T) => void;
	let reject!: (e: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

describe('loadStoriesForCategory', () => {
	beforeEach(() => {
		loadStories.mockReset();
		for (const key of Object.keys(storyLang)) delete storyLang[key];
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	it('refetches on click when the prefetch it joined failed', async () => {
		const { state, load } = setup();
		const prefetchRequest = deferred();
		loadStories.mockReturnValueOnce(prefetchRequest.promise).mockResolvedValueOnce({
			stories: [story('usa story')],
			readCount: 0,
			timestamp: 0,
		});

		const prefetch = load('usa', { prefetch: true });
		const click = load('usa');
		prefetchRequest.reject(new Error('network'));
		await Promise.all([prefetch, click]);

		expect(loadStories).toHaveBeenCalledTimes(2);
		expect(state.stories).toEqual([story('usa story')]);
		expect(state.isLoadingCategory).toBe(false);
	});

	it('does not refetch when the joined prefetch found a category with no stories', async () => {
		const { state, load } = setup();
		loadStories.mockResolvedValueOnce({ stories: [], readCount: 0, timestamp: 0 });

		await Promise.all([load('usa', { prefetch: true }), load('usa')]);

		expect(loadStories).toHaveBeenCalledTimes(1);
		expect(state.stories).toEqual([]);
		expect(state.isLoadingCategory).toBe(false);
	});

	it('does not overwrite the view when the user switched tabs mid-fetch', async () => {
		const { state, load } = setup();
		const usaRequest = deferred();
		const techRequest = deferred();
		loadStories.mockReturnValueOnce(usaRequest.promise).mockReturnValueOnce(techRequest.promise);

		const usa = load('usa');
		const tech = load('tech');
		usaRequest.resolve({ stories: [story('usa story')], readCount: 0, timestamp: 0 });
		await usa;

		// usa landed after the switch: cached, but tech's skeleton stays up.
		expect(state.allCategoryStories.usa).toEqual([story('usa story')]);
		expect(state.stories).toEqual([]);
		expect(state.isLoadingCategory).toBe(true);

		techRequest.resolve({ stories: [story('tech story')], readCount: 0, timestamp: 0 });
		await tech;
		expect(state.stories).toEqual([story('tech story')]);
		expect(state.isLoadingCategory).toBe(false);
	});

	it('loads a category in the language chosen for it', async () => {
		const { load } = setup();
		storyLang.usa = 'en';
		loadStories.mockResolvedValueOnce({
			stories: [story('usa story')],
			readCount: 0,
			timestamp: 0,
		});

		await load('usa');

		expect(loadStories).toHaveBeenCalledWith('batch-1', 'uuid-usa', expect.any(Number), 'en');
	});

	it('reports the language a category was loaded in', async () => {
		const { load, loaded } = setup();
		storyLang.usa = 'en';
		loadStories.mockResolvedValueOnce({
			stories: [story('usa story')],
			readCount: 0,
			timestamp: 0,
		});

		expect(loaded('usa')).toBeUndefined();
		await load('usa');
		expect(loaded('usa')).toBe('en');
	});

	it('reports the language being requested while a load is in flight', async () => {
		const { load, loaded } = setup();
		storyLang.usa = 'en';
		const first = deferred<{ stories: Story[]; readCount: number; timestamp: number }>();
		loadStories.mockReturnValueOnce(first.promise);

		const pending = load('usa');
		expect(loaded('usa')).toBe('en');
		first.resolve({ stories: [story('usa story')], readCount: 0, timestamp: 0 });
		await pending;
		expect(loaded('usa')).toBe('en');
	});

	it('stops loading when the language changes mid-request and nothing replaces it', async () => {
		const { state, load } = setup();
		storyLang.usa = 'en';
		const first = deferred<{ stories: Story[]; readCount: number; timestamp: number }>();
		loadStories.mockReturnValueOnce(first.promise);

		const pending = load('usa');
		storyLang.usa = 'default';
		first.resolve({ stories: [story('in English')], readCount: 0, timestamp: 0 });
		await pending;

		expect(state.isLoadingCategory).toBe(false);
		expect(state.loadingCategories.usa).toBeUndefined();
		expect(state.allCategoryStories.usa).toBeUndefined();
	});

	it('leaves loading to the request that replaced one in another language', async () => {
		const { state, load } = setup();
		storyLang.usa = 'en';
		const first = deferred<{ stories: Story[]; readCount: number; timestamp: number }>();
		const second = deferred<{ stories: Story[]; readCount: number; timestamp: number }>();
		loadStories.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

		const pendingFirst = load('usa');
		storyLang.usa = 'default';
		const pendingSecond = load('usa');
		first.resolve({ stories: [story('in English')], readCount: 0, timestamp: 0 });
		await pendingFirst;
		expect(state.isLoadingCategory).toBe(true);

		second.resolve({ stories: [story('original')], readCount: 0, timestamp: 0 });
		await pendingSecond;
		expect(state.isLoadingCategory).toBe(false);
		expect(state.stories).toEqual([story('original')]);
	});

	it('reloads a cached category when its language changes, and keeps it otherwise', async () => {
		const { state, load } = setup();
		storyLang.usa = 'en';
		loadStories
			.mockResolvedValueOnce({ stories: [story('in English')], readCount: 0, timestamp: 0 })
			.mockResolvedValueOnce({ stories: [story('original')], readCount: 0, timestamp: 0 });

		await load('usa');
		await load('usa');
		expect(loadStories).toHaveBeenCalledTimes(1);

		storyLang.usa = 'default';
		await load('usa');
		expect(loadStories).toHaveBeenCalledTimes(2);
		expect(state.stories).toEqual([story('original')]);
	});

	it('drops a response in a language the category no longer shows in', async () => {
		const { state, load } = setup();
		storyLang.usa = 'en';
		const english = deferred();
		loadStories
			.mockReturnValueOnce(english.promise)
			.mockResolvedValueOnce({ stories: [story('original')], readCount: 0, timestamp: 0 });

		const first = load('usa');
		storyLang.usa = 'default';
		const second = load('usa');
		await second;
		english.resolve({ stories: [story('in English')], readCount: 0, timestamp: 0 });
		await first;

		expect(state.allCategoryStories.usa).toEqual([story('original')]);
		expect(state.stories).toEqual([story('original')]);
		expect(state.isLoadingCategory).toBe(false);
	});
});
