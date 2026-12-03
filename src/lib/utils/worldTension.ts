/**
 * World Tension (chaos index) presentation helpers.
 *
 * The score is a 0-100 scale, not a temperature: the labels and the context
 * line deliberately avoid degrees, heat and fire wording (KNEWS-514).
 */

export type TensionLevel = 'calm' | 'normal' | 'elevated' | 'high' | 'severe';

/**
 * One level per story severity the pipeline rates (1 routine … 5 extreme):
 * the bands match SEVERITY_BANDS in backend/processing/chaos_index_generator.py,
 * so a label always means the same severity.
 */
export const TENSION_LEVELS: { level: TensionLevel; min: number; max: number }[] = [
	{ level: 'calm', min: 0, max: 25 },
	{ level: 'normal', min: 26, max: 40 },
	{ level: 'elevated', min: 41, max: 55 },
	{ level: 'high', min: 56, max: 75 },
	{ level: 'severe', min: 76, max: 100 },
];

export function getTensionLevel(score: number): TensionLevel {
	return TENSION_LEVELS.find((band) => score <= band.max)?.level ?? 'severe';
}

export type TensionContext =
	| { kind: 'lower'; percent: number }
	| { kind: 'higher'; percent: number }
	| { kind: 'typical' };

/** Fewer comparison days than this and "x% of days" stops meaning much. */
const MIN_COMPARISON_DAYS = 7;

/**
 * How a score sits against the days before it in `history`.
 *
 * Only earlier days count: the score's own day is never compared with itself,
 * and a past edition opened through time travel is not compared with days that
 * came after it. Returns null when there isn't enough history, or when the
 * score is older than the history window, where "the past month" would
 * describe the wrong month.
 */
export function getTensionContext(
	score: number,
	lastUpdated: string,
	history: ReadonlyArray<{ date: string; score: number }>,
): TensionContext | null {
	const updated = new Date(lastUpdated);
	if (Number.isNaN(updated.getTime())) return null;
	const day = updated.toISOString().slice(0, 10);

	const others = history.filter((h) => h.date.slice(0, 10) < day);
	if (others.length < MIN_COMPARISON_DAYS) return null;

	const newest = others.reduce((max, h) => (h.date > max ? h.date : max), others[0].date);
	const twoDaysMs = 2 * 86_400_000;
	if (updated.getTime() < new Date(newest).getTime() - twoDaysMs) return null;

	const lower = others.filter((h) => h.score < score).length;
	const higher = others.filter((h) => h.score > score).length;
	const higherShare = higher / others.length;
	const lowerShare = lower / others.length;

	if (higherShare >= 0.6) return { kind: 'lower', percent: Math.round(higherShare * 100) };
	if (lowerShare >= 0.6) return { kind: 'higher', percent: Math.round(lowerShare * 100) };
	return { kind: 'typical' };
}
