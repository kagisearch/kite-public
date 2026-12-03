import { highlightSegments, snippetSegments } from './searchHighlight';
import { describe, expect, it } from 'vitest';

describe('highlightSegments', () => {
	it('marks case-insensitive matches and keeps original casing', () => {
		expect(highlightSegments('Rain in Spain', 'ain')).toEqual([
			{ text: 'R', match: false },
			{ text: 'ain', match: true },
			{ text: ' in Sp', match: false },
			{ text: 'ain', match: true },
		]);
	});

	it('returns the whole text unmarked without a query', () => {
		expect(highlightSegments('Hello', '')).toEqual([{ text: 'Hello', match: false }]);
	});

	it('returns nothing for empty text', () => {
		expect(highlightSegments('', 'x')).toEqual([]);
	});

	it('keeps markup in story text as literal text', () => {
		const title = 'Markets <img src=x onerror=alert(1)> rally';
		const segments = highlightSegments(title, 'rally');
		expect(segments.map((s) => s.text).join('')).toBe(title);
		expect(segments.at(-1)).toEqual({ text: 'rally', match: true });
	});
});

describe('snippetSegments', () => {
	it('strips citation markers', () => {
		const text = snippetSegments('Prices rose [source:1] sharply', '')
			.map((s) => s.text)
			.join('');
		expect(text).toBe('Prices rose sharply');
	});

	it('centers on the match with ellipses', () => {
		const long = `${'word '.repeat(40)}needle ${'tail '.repeat(40)}`;
		const segments = snippetSegments(long, 'needle');
		const text = segments.map((s) => s.text).join('');
		expect(text.startsWith('...')).toBe(true);
		expect(text.endsWith('...')).toBe(true);
		expect(segments.filter((s) => s.match)).toEqual([{ text: 'needle', match: true }]);
	});

	it('truncates to maxLength when there is no match', () => {
		const text = snippetSegments('a'.repeat(300), 'zzz')
			.map((s) => s.text)
			.join('');
		expect(text).toHaveLength(150);
	});
});
