import { currentAppUrl, replaceAppUrl } from './appUrl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const page = vi.hoisted(() => ({
	url: new URL('https://news.kagi.com/world/latest'),
	state: {} as App.PageState,
}));
const replaceState = vi.hoisted(() => vi.fn());

vi.mock('$app/state', () => ({ page }));
vi.mock('$app/navigation', () => ({ replaceState }));

describe('appUrl (KNEWS-512)', () => {
	beforeEach(() => {
		page.url = new URL('https://news.kagi.com/world/latest');
		page.state = {};
		replaceState.mockReset();
	});

	it('remembers the shown URL in the history entry state', () => {
		replaceAppUrl('/middle_east/20261011110/putin-relays');
		expect(replaceState).toHaveBeenCalledWith('/middle_east/20261011110/putin-relays', {
			appUrl: '/middle_east/20261011110/putin-relays',
		});
	});

	it('is the loaded URL when nothing was shown since', () => {
		expect(currentAppUrl().href).toBe('https://news.kagi.com/world/latest');
	});

	it('is the shown URL after a shallow update, which page.url never reflects', () => {
		page.state = { appUrl: '/middle_east/20261011110/putin-relays?view=chaos' };
		expect(currentAppUrl().href).toBe(
			'https://news.kagi.com/middle_east/20261011110/putin-relays?view=chaos',
		);
	});
});
