import { env } from '$env/dynamic/public';
import type { RequestHandler } from './$types';

/**
 * OpenSearch description, so browsers can offer "Add Kagi News as a search
 * engine" (KNEWS-558). Points at the /search?q= URL.
 *
 * Served at /opensearch rather than /opensearch.xml: nginx sends root-level
 * .xml paths to the RSS feed block, which forces an RSS content type.
 */
export const GET: RequestHandler = () => {
	const base = (env.PUBLIC_SHARE_URL || 'https://news.kagi.com').replace(/\/$/, '');
	const body = `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/" xmlns:moz="http://www.mozilla.org/2006/browser/search/">
	<ShortName>Kagi News</ShortName>
	<Description>Search Kagi News stories</Description>
	<InputEncoding>UTF-8</InputEncoding>
	<Image width="32" height="32" type="image/x-icon">${base}/favicon.ico</Image>
	<Url type="text/html" method="get" template="${base}/search?q={searchTerms}" />
	<moz:SearchForm>${base}/search</moz:SearchForm>
</OpenSearchDescription>
`;
	return new Response(body, {
		headers: {
			'Content-Type': 'application/opensearchdescription+xml; charset=utf-8',
			'Cache-Control': 'public, max-age=86400',
		},
	});
};
