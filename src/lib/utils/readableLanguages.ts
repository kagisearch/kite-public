/**
 * Options for Custom mode's "Languages I speak" (KNEWS-526). The picker's own
 * list only holds the languages we can translate into; a reader also needs to
 * say they read Serbian or Czech, so every category source language is
 * offered too, read from the category metadata instead of a hand-kept list.
 */

export interface LanguageOption {
	value: string;
	label: string;
}

/** Category codes ICU doesn't know (Greece is stored as `gr`). */
const DISPLAY_ALIASES: Record<string, string> = { gr: 'el' };

function displayName(locale: string, code: string): string | undefined {
	try {
		return new Intl.DisplayNames([locale], { type: 'language' }).of(code);
	} catch {
		return undefined;
	}
}

/**
 * "Native (English)", like the picker's own entries: "Српски (Serbian)".
 * Falls back to the English name alone, then to the code.
 */
export function languageLabel(code: string): string {
	const tag = DISPLAY_ALIASES[code] ?? code;
	const english = displayName('en', tag);
	if (!english || english === tag) return code;
	const native = displayName(tag, tag);
	if (!native || native === tag || native === english) return english;
	return `${native.charAt(0).toLocaleUpperCase(tag)}${native.slice(1)} (${english})`;
}

const baseOf = (code: string) => code.toLowerCase().split('-')[0];

/** A language's name in the UI locale ("Spanish", "Spanisch"), else in English, else the code. */
export function languageNameIn(code: string, locale: string): string {
	const tag = DISPLAY_ALIASES[baseOf(code)] ?? code;
	const name = displayName(locale, tag) ?? displayName('en', tag);
	return name && name !== tag ? name : code;
}

/**
 * The picker's options plus each category source language they don't cover.
 * The server matches base codes, so a source whose base is already offered
 * adds nothing (`sq-XK` under `sq`, `zh-HK` under `zh-Hans`). Added languages
 * are sorted by name after the picker's own.
 */
export function readableLanguageOptions(
	pickerOptions: LanguageOption[],
	sourceLanguages: (string | null | undefined)[],
): LanguageOption[] {
	const covered = new Set(
		pickerOptions.flatMap(({ value }) => [value.toLowerCase(), baseOf(value)]),
	);
	const sources = [...new Set(sourceLanguages.filter((code): code is string => !!code))].sort(
		(a, b) => a.length - b.length,
	);
	const added: LanguageOption[] = [];
	for (const code of sources) {
		if (covered.has(code.toLowerCase()) || covered.has(baseOf(code))) continue;
		covered.add(code.toLowerCase()).add(baseOf(code));
		added.push({ value: code, label: languageLabel(code) });
	}
	added.sort((a, b) => a.label.localeCompare(b.label));
	return [...pickerOptions, ...added];
}

/**
 * The list after adding a language the reader reads. An empty list shows
 * English as main, so English is saved first: otherwise the added language
 * would become the translation target, and adding English itself would save
 * nothing while the API still got `default`.
 */
export function withReadableLanguage(current: readonly string[], code: string): string[] {
	const list = current.length > 0 ? [...current] : ['en'];
	return list.includes(code) ? list : [...list, code];
}
