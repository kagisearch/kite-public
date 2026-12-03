import { getTensionContext, getTensionLevel } from './worldTension';
import { describe, expect, it } from 'vitest';

function days(scores: number[], endDate = '2026-10-11'): { date: string; score: number }[] {
	const end = new Date(`${endDate}T00:00:00Z`).getTime();
	return scores.map((score, i) => ({
		date: new Date(end - (scores.length - 1 - i) * 86_400_000).toISOString(),
		score,
	}));
}

describe('getTensionLevel', () => {
	it('maps band edges to the right level', () => {
		expect(getTensionLevel(0)).toBe('calm');
		expect(getTensionLevel(25)).toBe('calm');
		expect(getTensionLevel(26)).toBe('normal');
		expect(getTensionLevel(40)).toBe('normal');
		expect(getTensionLevel(41)).toBe('elevated');
		expect(getTensionLevel(55)).toBe('elevated');
		expect(getTensionLevel(56)).toBe('high');
		expect(getTensionLevel(75)).toBe('high');
		expect(getTensionLevel(76)).toBe('severe');
		expect(getTensionLevel(100)).toBe('severe');
	});
});

describe('getTensionContext', () => {
	const today = '2026-10-12T12:00:00Z';

	it('says lower when most past days scored higher', () => {
		const history = days([50, 52, 55, 48, 60, 51, 53, 49, 30, 57]);
		expect(getTensionContext(40, today, history)).toEqual({ kind: 'lower', percent: 90 });
	});

	it('says higher when most past days scored lower', () => {
		const history = days([30, 32, 35, 38, 31, 33, 36, 70]);
		expect(getTensionContext(50, today, history)).toEqual({ kind: 'higher', percent: 88 });
	});

	it('says typical when the score sits in the middle', () => {
		const history = days([40, 45, 50, 55, 60, 42, 58, 50]);
		expect(getTensionContext(50, today, history)).toEqual({ kind: 'typical' });
	});

	it("excludes the score's own day from the comparison", () => {
		// Today's entry (score 90) would otherwise count as a day scoring higher.
		const history = days([30, 30, 30, 30, 30, 30, 30, 90], '2026-10-12');
		expect(getTensionContext(40, today, history)).toEqual({ kind: 'higher', percent: 100 });
	});

	it('ignores days after a past edition (time travel to yesterday)', () => {
		// Yesterday's score opened today: today's entry (90) came later and must not count.
		const history = days([30, 30, 30, 30, 30, 30, 30, 30, 90], '2026-10-12');
		expect(getTensionContext(40, '2026-10-11T12:00:00Z', history)).toEqual({
			kind: 'higher',
			percent: 100,
		});
	});

	it('returns null with too little history', () => {
		expect(getTensionContext(40, today, days([30, 40, 50]))).toBeNull();
	});

	it('returns null when the score predates the history window (time travel)', () => {
		const history = days([30, 30, 30, 30, 30, 30, 30, 30]);
		expect(getTensionContext(40, '2026-08-01T12:00:00Z', history)).toBeNull();
	});

	it('returns null for an unparseable timestamp', () => {
		expect(getTensionContext(40, 'not a date', days([30, 30, 30, 30, 30, 30, 30]))).toBeNull();
	});
});
