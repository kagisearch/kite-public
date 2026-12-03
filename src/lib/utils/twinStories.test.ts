import type { Story, TwinStoryLink } from '$lib/types';
import { sameEventStories } from './twinStories';
import { describe, expect, it } from 'vitest';

const link = (id: string) => ({ cluster_id: id }) as TwinStoryLink;

describe('sameEventStories (KNEWS-522)', () => {
	it('lists the main story and the other angles', () => {
		const story = { main_story: link('main'), other_angles: [link('a'), link('b')] } as Story;

		expect(sameEventStories(story).map((l) => l.cluster_id)).toEqual(['main', 'a', 'b']);
	});

	it('is empty for a story on no other category', () => {
		expect(sameEventStories({} as Story)).toEqual([]);
	});
});
