import type { Story, TwinStoryLink } from '$lib/types';

/**
 * The same event's stories in other categories today (KNEWS-522): the main
 * story and the other angles. Reading one marks them all read.
 */
export function sameEventStories(story: Story): TwinStoryLink[] {
	return [...(story.main_story ? [story.main_story] : []), ...(story.other_angles ?? [])];
}
