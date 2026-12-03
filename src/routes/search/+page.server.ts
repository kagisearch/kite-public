import type { PageServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';

// Stable search URL for external callers (Kagi bangs, browser search engines):
// /search?q=foo lands on the home page with the search modal open and the
// query already run (KNEWS-558). The modal itself lives on every page, so this
// route only forwards the query.
export const load: PageServerLoad = ({ url }) => {
	const q = url.searchParams.get('q')?.trim() ?? '';
	redirect(302, q ? `/?q=${encodeURIComponent(q)}` : '/?q=');
};
