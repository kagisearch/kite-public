/**
 * The Default content language (KNEWS-532): a category is shown in its original
 * language when the reader follows it (it is one of their tabs) or reads its
 * language (their browser lists it), and in English otherwise. A Serbian
 * reader's Serbia tab stays in Serbian whatever their browser says, while an
 * English reader who follows a link to a Mexico story gets it in English.
 */

/**
 * Source-language codes our categories use that browsers spell differently
 * (Greece is stored as `gr`, Algeria as `arq`, Montenegro as `cnr`).
 */
const READER_ALIASES: Record<string, string[]> = {
	el: ['gr'],
	ar: ['arq'],
	sr: ['cnr'],
	hr: ['cnr'],
	bs: ['cnr'],
	nb: ['no'],
	nn: ['no'],
};

const baseOf = (code: string) => code.toLowerCase().split('-')[0];

/**
 * The languages a reader reads, from browser language tags ("en-US", "sr"):
 * lowercase base codes plus the category codes they cover.
 */
export function readerLanguages(tags: readonly (string | null | undefined)[]): string[] {
	const codes = new Set<string>();
	for (const tag of tags) {
		const base = tag ? baseOf(tag) : '';
		if (!base || base === '*') continue;
		codes.add(base);
		for (const alias of READER_ALIASES[base] ?? []) codes.add(alias);
	}
	return [...codes];
}

/**
 * The `lang` to load a category's stories with under Default: 'default' (its
 * original) or 'en' (its English translation, falling back to the original for
 * stories without one). A category whose language is unknown stays original.
 */
export function defaultStoryLanguage(opts: {
	sourceLanguage: string | null | undefined;
	followed: boolean;
	readers: readonly string[];
}): 'default' | 'en' {
	if (!opts.sourceLanguage || opts.followed) return 'default';
	const source = baseOf(opts.sourceLanguage);
	return source === 'en' || opts.readers.includes(source) ? 'default' : 'en';
}
