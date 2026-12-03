/**
 * On This Day entries arrive as HTML: Wikipedia's featured-feed markup and
 * backend-built lines whose names/descriptions come from an LLM, plus
 * LLM-translated versions of both. The components render it with {@html},
 * so it is reduced to the markup we actually produce (KNEWS-563):
 *
 *   <b>, <i>, and <a> with only href (https://*.wikipedia.org/...),
 *   data-wiki-id and title.
 *
 * An anchor without a usable href is kept when it has a data-wiki-id: the
 * backend strips href from translated entries whose article is missing in
 * the target language but keeps the id so the summary tooltip still works.
 * Any other tag, attribute, or link target is dropped and its text kept.
 * Stray `<`/`>` in text are escaped, so nothing else can become markup.
 */

// A `<` only starts a tag when a letter, `/` or `!` follows; `5 < 6` stays text.
const TAG = /<[/!a-zA-Z][^>]*>?/g;
const SIMPLE_TAG = /^<\/?(b|i|a)\s*>$/i;
const ANCHOR_OPEN = /^<a\s+([^>]*)>$/i;
const ATTRIBUTE = /([a-zA-Z-]+)\s*=\s*"([^"<>]*)"/g;
const WIKIPEDIA_URL = /^https:\/\/[a-z0-9-]+\.(?:m\.)?wikipedia\.org\//i;
const ALLOWED_ATTRIBUTES = new Set(['href', 'data-wiki-id', 'title']);

function escapeText(text: string): string {
	return text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function sanitizeAnchor(attributeSource: string, linkClass: string): string | null {
	const kept: string[] = [];
	let href: string | null = null;
	let hasWikiId = false;
	for (const [, rawName, value] of attributeSource.matchAll(ATTRIBUTE)) {
		const name = rawName.toLowerCase();
		if (!ALLOWED_ATTRIBUTES.has(name)) continue;
		if (name === 'href') {
			// A non-Wikipedia target is never kept as a link.
			if (WIKIPEDIA_URL.test(value)) href = value;
			continue;
		}
		if (name === 'data-wiki-id') hasWikiId = true;
		kept.push(`${name}="${value}"`);
	}
	if (!href && !hasWikiId) return null;
	const classAttribute = linkClass ? ` class="${linkClass}"` : '';
	const hrefAttribute = href ? ` href="${href}"` : '';
	return `<a${classAttribute}${hrefAttribute}${kept.map((a) => ` ${a}`).join('')}>`;
}

export function sanitizeOnThisDayHtml(html: string, linkClass = ''): string {
	if (!html) return '';
	let out = '';
	let lastIndex = 0;
	// Anchors we dropped: their closing tag must be dropped too.
	const anchorStack: boolean[] = [];

	for (const match of html.matchAll(TAG)) {
		out += escapeText(html.slice(lastIndex, match.index));
		lastIndex = match.index + match[0].length;
		const tag = match[0];

		const anchor = tag.match(ANCHOR_OPEN);
		if (anchor) {
			const safe = sanitizeAnchor(anchor[1], linkClass);
			anchorStack.push(safe !== null);
			if (safe) out += safe;
			continue;
		}

		const simple = tag.match(SIMPLE_TAG);
		if (simple) {
			const name = simple[1].toLowerCase();
			const closing = tag.startsWith('</');
			if (name === 'a') {
				if (closing) {
					if (anchorStack.pop()) out += '</a>';
				} else {
					anchorStack.push(false); // `<a>` without an href: not a link
				}
				continue;
			}
			out += closing ? `</${name}>` : `<${name}>`;
			continue;
		}
		// Anything else (script, img, event handlers, comments, broken tags)
		// is dropped.
	}

	out += escapeText(html.slice(lastIndex));
	// Close anything left open so the markup can't swallow the page.
	for (const open of anchorStack) if (open) out += '</a>';
	return out;
}
