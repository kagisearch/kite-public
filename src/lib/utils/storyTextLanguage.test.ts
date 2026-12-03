import { storyTextLanguage } from './storyTextLanguage';
import { describe, expect, it } from 'vitest';

describe('storyTextLanguage (KNEWS-513)', () => {
	it('is the shown language for a translated story', () => {
		expect(storyTextLanguage({ sourceLanguage: 'es', selectedLanguage: 'en' })).toBe('en');
		expect(
			storyTextLanguage({
				sourceLanguage: 'es',
				selectedLanguage: 'en',
				translationAvailable: true,
			}),
		).toBe('en');
	});

	it('is the original while the translation is missing', () => {
		expect(
			storyTextLanguage({
				sourceLanguage: 'fr',
				selectedLanguage: 'en',
				translationAvailable: false,
			}),
		).toBe('fr');
	});

	it('ignores setting names in place of a language', () => {
		expect(storyTextLanguage({ sourceLanguage: 'es', selectedLanguage: 'default' })).toBe('es');
		expect(storyTextLanguage({ sourceLanguage: 'es', selectedLanguage: 'source' })).toBe('es');
	});

	it('falls back to the source language, then English', () => {
		expect(storyTextLanguage({ sourceLanguage: 'de' })).toBe('de');
		expect(storyTextLanguage({})).toBe('en');
	});
});
