/**
 * Coming Up (KNEWS-555): group upcoming events for display.
 *
 * Events in the week after the edition get a group per day; later ones a
 * group per month, where events dated only by month ("2026-11") follow the
 * dated ones; events dated only by year get a group per year, last.
 */

/** Days after the edition that get a group of their own. */
export const DAY_GROUP_DAYS = 7;

export interface ComingUpGroup<T> {
	/** "2026-10-28" (a day), "2026-11" (a month) or "2027" (a year) */
	key: string;
	items: T[];
}

function groupKey(date: string, lastDay: string): string {
	if (date.length === 10 && date <= lastDay) return date;
	return date.length >= 7 ? date.slice(0, 7) : date;
}

export function comingUpGroups<T>(
	items: T[],
	dateOf: (item: T) => string,
	editionCreatedAt: string,
): ComingUpGroup<T>[] {
	const edition = new Date(editionCreatedAt);
	if (Number.isNaN(edition.getTime())) return [];
	const lastDay = new Date(edition.getTime() + DAY_GROUP_DAYS * 86_400_000)
		.toISOString()
		.slice(0, 10);

	const groups = new Map<string, T[]>();
	for (const item of items) {
		const key = groupKey(dateOf(item), lastDay);
		const group = groups.get(key);
		if (group) group.push(item);
		else groups.set(key, [item]);
	}
	// Days, then months, then years; each in date order.
	const rank = (key: string) => (key.length === 10 ? 0 : key.length === 7 ? 1 : 2);
	return [...groups]
		.sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
		.map(([key, group]) => ({
			key,
			// Stable sort: dated events in date order, undated ones after them, each keeping their order.
			items: group.sort((a, b) => {
				const [da, db] = [dateOf(a), dateOf(b)];
				return Number(da.length < 10) - Number(db.length < 10) || da.localeCompare(db);
			}),
		}));
}
