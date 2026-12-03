import { geocodeLocation } from './countryCoordinates';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('geocodeLocation caching', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('retries after a temporary 503 instead of caching the miss', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(new Response(null, { status: 503 }))
			.mockResolvedValueOnce(new Response(JSON.stringify({ lat: 1, lng: 2 })));
		vi.stubGlobal('fetch', fetchMock);

		expect(await geocodeLocation('Busytown')).toBeNull();
		expect(await geocodeLocation('Busytown')).toEqual({ lat: 1, lng: 2 });
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('remembers a definite not-found', async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response('null', { status: 404 }));
		vi.stubGlobal('fetch', fetchMock);

		expect(await geocodeLocation('Nowhere')).toBeNull();
		expect(await geocodeLocation('Nowhere')).toBeNull();
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});
