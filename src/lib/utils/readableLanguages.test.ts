import { languageLabel, readableLanguageOptions, withReadableLanguage } from './readableLanguages';
import { describe, expect, it } from 'vitest';

const picker = [
	{ value: 'en', label: 'English (English)' },
	{ value: 'pt-BR', label: 'Português Brasileiro (Brazilian Portuguese)' },
	{ value: 'zh-Hans', label: '简体中文 (Simplified Chinese)' },
	{ value: 'nb', label: 'Norsk bokmål (Norwegian Bokmål)' },
];

describe('languageLabel (KNEWS-526)', () => {
	it('names a language natively with its English name', () => {
		expect(languageLabel('sr')).toBe('Српски (Serbian)');
		expect(languageLabel('cs')).toBe('Čeština (Czech)');
	});

	it('knows Greece is stored as gr', () => {
		expect(languageLabel('gr')).toBe('Ελληνικά (Greek)');
	});

	it('falls back to the code for an unknown language', () => {
		expect(languageLabel('zzz')).toBe('zzz');
	});
});

describe('readableLanguageOptions (KNEWS-526)', () => {
	it('adds category languages the picker lacks, after its own', () => {
		const options = readableLanguageOptions(picker, ['sr', 'en', 'cs', undefined, 'sr']);
		expect(options.slice(0, picker.length)).toEqual(picker);
		expect(options.slice(picker.length).map((o) => o.value)).toEqual(['cs', 'sr']);
	});

	it('skips a source whose base language is already offered', () => {
		const values = readableLanguageOptions(picker, ['pt', 'zh-HK', 'sq-XK', 'sq']).map(
			(o) => o.value,
		);
		expect(values).not.toContain('pt');
		expect(values).not.toContain('zh-HK');
		expect(values).toContain('sq');
		expect(values).not.toContain('sq-XK');
	});

	it('keeps a regional source when its base has no category', () => {
		const values = readableLanguageOptions(picker, ['sq-XK']).map((o) => o.value);
		expect(values).toContain('sq-XK');
	});

	it('offers Norwegian stored as no beside Bokmål', () => {
		const values = readableLanguageOptions(picker, ['no']).map((o) => o.value);
		expect(values).toContain('no');
	});

	it('is the picker alone before metadata loads', () => {
		expect(readableLanguageOptions(picker, [])).toEqual(picker);
	});
});

describe('withReadableLanguage (KNEWS-526)', () => {
	it('keeps English as main when adding to an empty list', () => {
		expect(withReadableLanguage([], 'sr')).toEqual(['en', 'sr']);
	});

	it('saves English when it is picked from an empty list', () => {
		expect(withReadableLanguage([], 'en')).toEqual(['en']);
	});

	it('appends to an existing list once', () => {
		expect(withReadableLanguage(['it'], 'sr')).toEqual(['it', 'sr']);
		expect(withReadableLanguage(['it', 'sr'], 'sr')).toEqual(['it', 'sr']);
	});
});
