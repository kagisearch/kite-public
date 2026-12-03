/**
 * Search-result highlighting.
 *
 * Returns plain-text segments instead of an HTML string so the caller renders
 * them as text nodes. Story titles and summaries are LLM output built from
 * scraped articles, so they must never reach the DOM as markup.
 */

export interface HighlightSegment {
	text: string;
	match: boolean;
}

/** Split `text` into segments, marking case-insensitive occurrences of `query`. */
export function highlightSegments(text: string, query: string): HighlightSegment[] {
	if (!text) return [];
	if (!query) return [{ text, match: false }];

	const lowerText = text.toLowerCase();
	const lowerQuery = query.toLowerCase();
	const segments: HighlightSegment[] = [];
	let lastIndex = 0;
	let index = lowerText.indexOf(lowerQuery);

	while (index !== -1) {
		if (index > lastIndex) segments.push({ text: text.slice(lastIndex, index), match: false });
		segments.push({ text: text.slice(index, index + query.length), match: true });
		lastIndex = index + query.length;
		index = lowerText.indexOf(lowerQuery, lastIndex);
	}

	if (lastIndex < text.length) segments.push({ text: text.slice(lastIndex), match: false });
	return segments;
}

/** Remove citation markers like `[source:1]` and normalize whitespace. */
function removeCitations(text: string): string {
	return text
		.replace(/\[[^\]]+\]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

/** Excerpt of `text` centered on the first match of `query`, as highlight segments. */
export function snippetSegments(
	text: string,
	query: string,
	maxLength: number = 150,
): HighlightSegment[] {
	if (!text) return [];
	const cleanText = removeCitations(text);

	if (!query) {
		const snippet = cleanText.slice(0, maxLength) + (cleanText.length > maxLength ? '...' : '');
		return highlightSegments(snippet, '');
	}

	const queryIndex = cleanText.toLowerCase().indexOf(query.toLowerCase());
	let snippet: string;

	if (queryIndex === -1) {
		snippet = cleanText.slice(0, maxLength);
	} else {
		let start = Math.max(0, queryIndex - 50);
		let end = Math.min(cleanText.length, queryIndex + query.length + 100);

		// Adjust to word boundaries
		if (start > 0) {
			const spaceIndex = cleanText.indexOf(' ', start);
			if (spaceIndex > 0 && spaceIndex < start + 20) start = spaceIndex;
		}
		if (end < cleanText.length) {
			const spaceIndex = cleanText.indexOf(' ', end);
			if (spaceIndex > 0 && spaceIndex < end + 20) end = spaceIndex;
		}

		snippet = cleanText.slice(start, end);
		if (start > 0) snippet = `...${snippet}`;
		if (end < cleanText.length) snippet = `${snippet}...`;
	}

	return highlightSegments(snippet, query);
}
