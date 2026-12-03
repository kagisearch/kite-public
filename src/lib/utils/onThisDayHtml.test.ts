import { sanitizeOnThisDayHtml } from './onThisDayHtml';
import { describe, expect, it } from 'vitest';

// Real entries from the 2026-11-25 edition.
const REAL = [
	'<i><a data-wiki-id="Reconquista" href="https://en.wikipedia.org/wiki/Reconquista" title="Reconquista">Reconquista</a></i>: The signing of the <a data-wiki-id="Treaty_of_Granada_(1491)" href="https://en.wikipedia.org/wiki/Treaty_of_Granada_(1491)" title="Treaty of Granada (1491)">Treaty of Granada</a> <i>(depicted)</i> effectively concluded the <b><a data-wiki-id="Granada_War" href="https://en.wikipedia.org/wiki/Granada_War" title="Granada War">Granada War</a></b> between <a data-wiki-id="Catholic_Monarchs_of_Spain" href="https://en.wikipedia.org/wiki/Catholic_Monarchs_of_Spain" title="Catholic Monarchs of Spain">Castile-Aragon</a> and the <a data-wiki-id="Emirate_of_Granada" href="https://en.wikipedia.org/wiki/Emirate_of_Granada" title="Emirate of Granada">Emirate of Granada</a>.',
	'<b><a href="https://en.wikipedia.org/wiki/Lope_de_Vega" data-wiki-id="Q165257" title="Lope de Vega">Lope de Vega</a></b> (Spanish Golden Age playwright) was born.',
	'<a data-wiki-id="Trunajaya_rebellion" href="https://en.wikipedia.org/wiki/Trunajaya_rebellion" title="Trunajaya rebellion">Trunajaya rebellion</a>: <a data-wiki-id="Mataram_Sultanate" href="https://en.wikipedia.org/wiki/Mataram_Sultanate" title="Mataram Sultanate">Mataram</a> and <a data-wiki-id="Dutch_East_India_Company" href="https://en.wikipedia.org/wiki/Dutch_East_India_Company" title="Dutch East India Company">Dutch</a> troops <b><a data-wiki-id="1678_Kediri_campaign" href="https://en.wikipedia.org/wiki/1678_Kediri_campaign" title="1678 Kediri campaign">successfully assaulted</a></b> the rebel stronghold of <a data-wiki-id="Kediri_(city)" href="https://en.wikipedia.org/wiki/Kediri_(city)" title="Kediri (city)">Kediri</a> in eastern <a data-wiki-id="Java" href="https://en.wikipedia.org/wiki/Java" title="Java">Java</a>.',
	'<b><a href="https://en.wikipedia.org/wiki/Andrew_Carnegie" data-wiki-id="Q484265" title="Andrew Carnegie">Andrew Carnegie</a></b> (Industrialist and philanthropist) was born.',
];

const LINK_CLASS = 'underline text-primary-800';
const REAL_CASES: Array<[number, string]> = REAL.map((html, i) => [i, html]);

/** Old rendering path: the components injected the class before every href. */
function legacyRender(html: string): string {
	return html.replace(/href=/g, `class="${LINK_CLASS}" href=`);
}

function dom(html: string): HTMLElement {
	const el = document.createElement('div');
	el.innerHTML = html;
	return el;
}

function anchors(html: string) {
	return [...dom(html).querySelectorAll('a')].map((a) => ({
		href: a.getAttribute('href'),
		id: a.getAttribute('data-wiki-id'),
		title: a.getAttribute('title'),
		cls: a.getAttribute('class'),
		text: a.textContent,
	}));
}

describe('sanitizeOnThisDayHtml', () => {
	it.each(REAL_CASES)('renders real entry %i the same as before', (_i, html) => {
		const safe = sanitizeOnThisDayHtml(html, LINK_CLASS);
		const legacy = legacyRender(html);
		expect(dom(safe).textContent).toBe(dom(legacy).textContent);
		expect(anchors(safe)).toEqual(anchors(legacy));
		expect(dom(safe).querySelectorAll('b, i').length).toBe(
			dom(legacy).querySelectorAll('b, i').length,
		);
	});

	it.each([
		['script tag', '<script>alert(1)</script>Rome', 'alert(1)Rome'],
		['img onerror', 'Rome <img src=x onerror=alert(1)> falls', 'Rome  falls'],
		['svg onload', '<svg onload=alert(1)>Rome</svg>', 'Rome'],
		['event handler on b', '<b onclick="alert(1)">Rome</b>', 'Rome'],
	])('drops %s and keeps the text', (_label, html, text) => {
		const el = dom(sanitizeOnThisDayHtml(html));
		expect(el.querySelector('script, img, svg, [onclick], [onload], [onerror]')).toBeNull();
		expect(el.textContent).toBe(text);
	});

	it('keeps only allowed anchor attributes', () => {
		const html =
			'<a href="https://en.wikipedia.org/wiki/Rome" onmouseover="alert(1)" style="x" data-wiki-id="Rome" title="Rome">Rome</a>';
		expect(sanitizeOnThisDayHtml(html)).toBe(
			'<a href="https://en.wikipedia.org/wiki/Rome" data-wiki-id="Rome" title="Rome">Rome</a>',
		);
	});

	it.each([
		'javascript:alert(1)',
		'https://evil.example/wiki/Rome',
		'https://en.wikipedia.org.evil.example/x',
		'//en.wikipedia.org/wiki/Rome',
		'data:text/html,hello',
	])('unlinks non-Wikipedia href %s but keeps its text', (href) => {
		const el = dom(sanitizeOnThisDayHtml(`Before <a href="${href}">Rome</a> after`));
		expect(el.querySelector('a')).toBeNull();
		expect(el.textContent).toBe('Before Rome after');
	});

	it('stays inert when markup hides inside an attribute value', () => {
		const el = dom(
			sanitizeOnThisDayHtml('<a href="data:text/html,<script>alert(1)</script>">Rome</a>'),
		);
		expect(el.querySelector('a, script')).toBeNull();
	});

	it('an LLM name cannot break out of the title attribute', () => {
		// What the backend produced from name = 'X" onmouseover="alert(1)' before escaping.
		const html =
			'<b><a href="https://en.wikipedia.org/wiki/X" data-wiki-id="X" title="X" onmouseover="alert(1)">X</a></b> (poet) was born.';
		const el = dom(sanitizeOnThisDayHtml(html));
		expect(el.querySelector('[onmouseover]')).toBeNull();
		expect(el.querySelector('a')?.getAttribute('href')).toBe('https://en.wikipedia.org/wiki/X');
	});

	it('keeps comparison signs in text as text', () => {
		const el = dom(sanitizeOnThisDayHtml('Turnout 5 < 6 and 7 > 3'));
		expect(el.textContent).toBe('Turnout 5 < 6 and 7 > 3');
		expect(el.children.length).toBe(0);
	});

	it('keeps a tooltip-only anchor when the translated article is missing', () => {
		// localize_wikipedia_links drops href but keeps data-wiki-id.
		const html = '<a data-wiki-id="Q220" title="Rome">Roma</a> fondata';
		expect(sanitizeOnThisDayHtml(html, 'underline')).toBe(
			'<a class="underline" data-wiki-id="Q220" title="Rome">Roma</a> fondata',
		);
	});

	it('drops a bad href but keeps the tooltip id', () => {
		const el = dom(
			sanitizeOnThisDayHtml('<a href="javascript:alert(1)" data-wiki-id="Q220">Rome</a>'),
		);
		const a = el.querySelector('a');
		expect(a?.hasAttribute('href')).toBe(false);
		expect(a?.getAttribute('data-wiki-id')).toBe('Q220');
	});

	it('closes an anchor left open', () => {
		const out = sanitizeOnThisDayHtml('<a href="https://en.wikipedia.org/wiki/Rome">Rome');
		expect(out).toBe('<a href="https://en.wikipedia.org/wiki/Rome">Rome</a>');
	});

	it('handles empty input', () => {
		expect(sanitizeOnThisDayHtml('')).toBe('');
	});
});
