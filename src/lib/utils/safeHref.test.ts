import { isHttpUrl, safeHref } from './safeHref';
import { describe, expect, it } from 'vitest';

describe('safeHref', () => {
	it.each([
		'https://www.bbc.co.uk/news/world-1',
		'http://example.com/a?b=c#d',
		'/world/abc/slug',
		'#section',
		'?q=x',
	])('keeps %s', (url) => {
		expect(safeHref(url)).toBe(url);
	});

	it.each([
		'javascript:alert(1)',
		'JavaScript:alert(1)',
		' javascript:alert(1)',
		'java\nscript:alert(1)',
		'java\tscript:alert(1)',
		'\u0001javascript:alert(1)',
		'javascript://bbc.co.uk/%0aalert(1)',
		'data:text/html,<script>alert(1)</script>',
		'vbscript:msgbox(1)',
		'',
		null,
		undefined,
	])('rejects %j', (url) => {
		expect(safeHref(url)).toBe('#');
	});

	it('uses the given fallback', () => {
		expect(safeHref('javascript:x', '')).toBe('');
	});
});

describe('isHttpUrl', () => {
	it('accepts only absolute http(s) URLs', () => {
		expect(isHttpUrl('https://a.example/x')).toBe(true);
		expect(isHttpUrl('http://a.example')).toBe(true);
		expect(isHttpUrl('/relative')).toBe(false);
		expect(isHttpUrl('javascript:alert(1)')).toBe(false);
		expect(isHttpUrl('ftp://a.example')).toBe(false);
		expect(isHttpUrl(undefined)).toBe(false);
	});
});
