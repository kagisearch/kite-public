import { defaultStoryLanguage, readerLanguages } from './defaultStoryLanguage';
import { describe, expect, it } from 'vitest';

describe('readerLanguages (KNEWS-532)', () => {
	it('reads base codes from browser tags, once each', () => {
		expect(readerLanguages(['en-US', 'en', 'es'])).toEqual(['en', 'es']);
	});

	it('skips empty tags and the wildcard', () => {
		expect(readerLanguages([])).toEqual([]);
		expect(readerLanguages(['', null, undefined, '*'])).toEqual([]);
	});

	it('covers the category codes browsers spell differently', () => {
		expect(readerLanguages(['el-GR'])).toEqual(['el', 'gr']);
		expect(readerLanguages(['ar'])).toEqual(['ar', 'arq']);
		expect(readerLanguages(['sr', 'hr'])).toEqual(['sr', 'cnr', 'hr']);
		expect(readerLanguages(['nb-NO'])).toEqual(['nb', 'no']);
	});
});

describe('defaultStoryLanguage (KNEWS-532)', () => {
	const english = readerLanguages(['en-US']);

	it('keeps a followed category in its original, whatever the browser says', () => {
		expect(defaultStoryLanguage({ sourceLanguage: 'sr', followed: true, readers: english })).toBe(
			'default',
		);
	});

	it('shows a category the reader neither follows nor reads in English', () => {
		expect(defaultStoryLanguage({ sourceLanguage: 'es', followed: false, readers: english })).toBe(
			'en',
		);
	});

	it('keeps a category in its original when the browser lists its language', () => {
		const readers = readerLanguages(['en-US', 'es-MX']);
		expect(defaultStoryLanguage({ sourceLanguage: 'es', followed: false, readers })).toBe(
			'default',
		);
		expect(
			defaultStoryLanguage({ sourceLanguage: 'gr', followed: false, readers: ['el', 'gr'] }),
		).toBe('default');
		expect(
			defaultStoryLanguage({ sourceLanguage: 'zh-Hans', followed: false, readers: ['zh'] }),
		).toBe('default');
	});

	it('leaves English and unknown-language categories as they are', () => {
		expect(defaultStoryLanguage({ sourceLanguage: 'en', followed: false, readers: [] })).toBe(
			'default',
		);
		expect(defaultStoryLanguage({ sourceLanguage: null, followed: false, readers: [] })).toBe(
			'default',
		);
	});
});
