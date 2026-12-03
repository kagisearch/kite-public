import { loadStoryThread, threadLanguage } from './storyThread';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('threadLanguage (KNEWS-502)', () => {
	it('uses the language the story is shown in', () => {
		expect(threadLanguage('de', 'default', 'en')).toBe('de');
	});

	it("falls back to the reader's interface language, not each story's own", () => {
		expect(threadLanguage(undefined, 'default', 'en')).toBe('en');
		expect(threadLanguage('default', 'default', 'fr')).toBe('fr');
		expect(threadLanguage('custom', 'custom', 'it')).toBe('it');
	});

	it('keeps originals for readers who chose original-language news', () => {
		expect(threadLanguage(undefined, 'source', 'en')).toBe('source');
	});
});

describe('loadStoryThread (KNEWS-502)', () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	const respond = (ok: boolean, stories: unknown[] = []) =>
		Promise.resolve({ ok, json: () => Promise.resolve({ stories }) } as Response);

	it('shares one request, then refetches once the result expires', async () => {
		vi.useFakeTimers();
		const fetchMock = vi.fn(() => respond(true));
		vi.stubGlobal('fetch', fetchMock);
		await Promise.all([loadStoryThread('a', 'en'), loadStoryThread('a', 'en')]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(5 * 60 * 1000 + 1);
		await loadStoryThread('a', 'en');
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('does not cache a failed request', async () => {
		const fetchMock = vi.fn(() => respond(false));
		vi.stubGlobal('fetch', fetchMock);
		expect(await loadStoryThread('b', 'en')).toEqual([]);
		await loadStoryThread('b', 'en');
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});
});
