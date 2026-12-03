import { comingUpGroups } from './comingUp';
import { describe, expect, it } from 'vitest';

const EDITION = '2026-10-27T12:00:14.397Z';
const groups = (dates: string[]) =>
	comingUpGroups(dates, (date) => date, EDITION).map((group) => [group.key, group.items]);

describe('comingUpGroups', () => {
	it('gives each day of the coming week its own group', () => {
		expect(groups(['2026-10-28', '2026-10-29', '2026-10-28', '2026-11-03'])).toEqual([
			['2026-10-28', ['2026-10-28', '2026-10-28']],
			['2026-10-29', ['2026-10-29']],
			['2026-11-03', ['2026-11-03']],
		]);
	});

	it('groups later events by month, with month-only dates after the dated ones', () => {
		expect(groups(['2026-11', '2026-11-20', '2026-11-04', '2026-12-31'])).toEqual([
			['2026-11', ['2026-11-04', '2026-11-20', '2026-11']],
			['2026-12', ['2026-12-31']],
		]);
	});

	it('puts days first, then months, then years', () => {
		expect(groups(['2027', '2027-01', '2026-10-30']).map(([key]) => key)).toEqual([
			'2026-10-30',
			'2027-01',
			'2027',
		]);
	});

	it('keeps the order of events on the same date', () => {
		const items = [
			{ date: '2026-12', title: 'Big' },
			{ date: '2026-12', title: 'Small' },
		];
		const [group] = comingUpGroups(items, (item) => item.date, EDITION);
		expect(group.items.map((item) => item.title)).toEqual(['Big', 'Small']);
	});

	it('returns nothing for an unreadable edition date', () => {
		expect(comingUpGroups(['2026-10-28'], (date) => date, 'not a date')).toEqual([]);
	});
});
