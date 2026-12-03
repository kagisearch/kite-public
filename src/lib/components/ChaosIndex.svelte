<script lang="ts">
import { browser } from '$app/environment';
import { s } from '$lib/client/localization.svelte';
import { languageSettings } from '$lib/data/settings.svelte.js';
import { dataService } from '$lib/services/dataService';
import type { ChaosDriver } from '$lib/types';
import { createModalBehavior } from '$lib/utils/modalBehavior.svelte';
import { safeHref } from '$lib/utils/safeHref';
import { splitFirstSentence } from '$lib/utils/sentenceSplitter';
import { getTensionContext, getTensionLevel, TENSION_LEVELS } from '$lib/utils/worldTension';
import type { TensionLevel } from '$lib/utils/worldTension';
import type { Chart as ChartType } from 'chart.js/auto';
import { useOverlayScrollbars } from 'overlayscrollbars-svelte';
import Portal from 'svelte-portal';
import { fade } from 'svelte/transition';

// Props
interface Props {
	score: number;
	summary: string;
	lastUpdated: string;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	renderModal?: boolean;
}

let {
	score,
	summary,
	lastUpdated,
	open = $bindable(false),
	onOpenChange,
	renderModal = true,
}: Props = $props();

let showExplanation = $state(false);
let historicalData = $state<Array<{ date: string; score: number; summary: string }>>([]);
// Stories driving the score (KNEWS-514); fetched when the modal opens.
let drivers = $state<ChaosDriver[]>([]);
let driversLoadedFor: string | undefined;
let isLoadingHistory = $state(false);
let chartCanvas = $state<HTMLCanvasElement>();
let chartInstance: ChartType | null = null;
let ChartCtor: typeof import('chart.js/auto').default | null = null;
let scrollContainer = $state<HTMLElement>();

async function ensureChart() {
	if (ChartCtor) return ChartCtor;
	const [chartMod] = await Promise.all([
		import('chart.js/auto'),
		// chartjs-adapter-date-fns ships without types; side-effect-only
		import('chartjs-adapter-date-fns' as string),
	]);
	ChartCtor = chartMod.default;
	return ChartCtor;
}

// Modal behavior
const modal = createModalBehavior();

// Clear historical data cache when new chaos index data arrives
let lastKnownUpdate: string | undefined;
$effect.pre(() => {
	const currentUpdate = lastUpdated;
	if (lastKnownUpdate !== undefined && currentUpdate !== lastKnownUpdate) {
		// Clear cached data so it gets re-fetched next time modal opens
		historicalData = [];
		drivers = [];
		driversLoadedFor = undefined;
		// If modal is already open, trigger a refresh
		if (open && !isLoadingHistory) {
			refreshHistoricalData();
		}
		if (open) refreshDrivers();
	}
	lastKnownUpdate = currentUpdate;
});

// Fetch historical data
async function refreshHistoricalData() {
	isLoadingHistory = true;
	try {
		historicalData = await dataService.getChaosIndexHistory(languageSettings.data, 30);
	} catch (error) {
		console.error('Failed to load historical data:', error);
	} finally {
		isLoadingHistory = false;
	}
}

// Fetch the stories driving the current score. Batches from before drivers
// were recorded return none, and the section stays hidden.
async function refreshDrivers() {
	const language = languageSettings.getLanguageForAPI();
	const key = `${lastUpdated}|${language}`;
	if (driversLoadedFor === key) return;
	driversLoadedFor = key;
	try {
		const data = await dataService.loadChaosIndex(language);
		if (driversLoadedFor === key) drivers = data?.drivers ?? [];
	} catch (error) {
		console.error('Failed to load chaos index drivers:', error);
		if (driversLoadedFor === key) driversLoadedFor = undefined;
	}
}

// Initialize OverlayScrollbars
const [initializeScrollbar] = useOverlayScrollbars({
	defer: false,
	options: {
		scrollbars: {
			visibility: 'auto',
			autoHide: 'leave',
			autoHideDelay: 800,
		},
		overflow: {
			x: 'hidden',
		},
	},
});

const LEVEL_FALLBACKS: Record<TensionLevel, string> = {
	calm: 'Calm',
	normal: 'Normal',
	elevated: 'Elevated',
	high: 'High',
	severe: 'Severe',
};

const SCALE_FALLBACKS: Record<TensionLevel, string> = {
	calm: 'Diplomacy, elections, protests. Nothing is escalating.',
	normal: 'Some violence, or wars carrying on as they have been.',
	elevated: 'A war escalates, like a new front opening or a new country being hit.',
	high: 'A new war starts, or a major power fights another country directly. This happens a few days a year.',
	severe:
		'Nuclear powers fight each other, or weapons of mass destruction are used. Extremely rare.',
};

function levelLabel(level: TensionLevel): string {
	return s(`worldTension.level.${level}`, undefined, true) || LEVEL_FALLBACKS[level];
}

function scaleText(level: TensionLevel): string {
	return s(`worldTension.levelScale.${level}`, undefined, true) || SCALE_FALLBACKS[level];
}

const level = $derived(getTensionLevel(score));
const historyContext = $derived(getTensionContext(score, lastUpdated, historicalData));

function contextText(): string {
	const ctx = historyContext;
	if (!ctx) return '';
	if (ctx.kind === 'typical') {
		return s('worldTension.context.typical', undefined, true) || 'About average for the past month';
	}
	const view = { percent: String(ctx.percent) };
	if (ctx.kind === 'lower') {
		return (
			s('worldTension.context.lower', view, true) ||
			`Lower than ${ctx.percent}% of days in the past month`
		);
	}
	return (
		s('worldTension.context.higher', view, true) ||
		`Higher than ${ctx.percent}% of days in the past month`
	);
}

const LEVEL_DOT_COLORS: Record<TensionLevel, string> = {
	calm: 'bg-blue-500',
	normal: 'bg-green-500',
	elevated: 'bg-yellow-500',
	high: 'bg-orange-500',
	severe: 'bg-red-500',
};

// Get status color classes
// Keyed by level so the badge dot and bar match the legend's colours.
const LEVEL_GRADIENTS: Record<TensionLevel, string> = {
	calm: 'from-blue-500 to-cyan-500',
	normal: 'from-green-500 to-emerald-500',
	elevated: 'from-yellow-500 to-amber-500',
	high: 'from-orange-500 to-red-500',
	severe: 'from-red-500 to-red-700',
};

function getStatusColor(): string {
	return LEVEL_GRADIENTS[level];
}

// Handle click to show modal
async function handleClick() {
	open = true;
	onOpenChange?.(true);
	showExplanation = false;

	// Push ?view=chaos to URL for deep-linking and back button support
	if (browser) {
		const url = new URL(window.location.href);
		if (url.searchParams.get('view') !== 'chaos') {
			url.searchParams.set('view', 'chaos');
			window.history.pushState({}, '', url.pathname + url.search);
		}
	}

	refreshDrivers();

	// Load historical data if not cached
	if (!isLoadingHistory && historicalData.length === 0) {
		await refreshHistoricalData();
	}
}

// Handle close modal
function closeModal() {
	open = false;
	onOpenChange?.(false);
	showExplanation = false;
	if (chartInstance) {
		chartInstance.destroy();
		chartInstance = null;
	}

	// Remove ?view=chaos from URL (replace, not push, to avoid double-back)
	if (browser) {
		const url = new URL(window.location.href);
		if (url.searchParams.has('view')) {
			url.searchParams.delete('view');
			const newUrl = url.pathname + (url.search || '');
			history.replaceState(history.state, '', newUrl);
		}
	}
}

// Close modal when browser back removes ?view=chaos
$effect(() => {
	if (!browser) return;

	const handlePopState = () => {
		const url = new URL(window.location.href);
		if (url.searchParams.get('view') !== 'chaos' && open) {
			open = false;
			onOpenChange?.(false);
			showExplanation = false;
			if (chartInstance) {
				chartInstance.destroy();
				chartInstance = null;
			}
		}
	};

	window.addEventListener('popstate', handlePopState);
	return () => window.removeEventListener('popstate', handlePopState);
});

// Auto-open when open prop is set externally (e.g., from ?view=chaos on page load)
$effect(() => {
	if (open && browser) {
		// Trigger data loading if modal was opened externally
		refreshDrivers();
		if (!isLoadingHistory && historicalData.length === 0) {
			refreshHistoricalData();
		}
	}
});

// Score-to-color mapping — smooth interpolation between thresholds
// Returns [r, g, b] for a given score so we can blend between adjacent thresholds.
const COLOR_STOPS: [number, [number, number, number]][] = [
	[0, [59, 130, 246]], // blue
	[20, [59, 130, 246]], // blue
	[30, [34, 197, 94]], // green
	[50, [251, 191, 36]], // yellow/amber
	[70, [251, 146, 60]], // orange
	[85, [239, 68, 68]], // red
	[100, [239, 68, 68]], // red
];

function getScoreRGB(value: number): [number, number, number] {
	for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
		const [lo, loColor] = COLOR_STOPS[i];
		const [hi, hiColor] = COLOR_STOPS[i + 1];
		if (value >= lo && value <= hi) {
			const t = hi === lo ? 0 : (value - lo) / (hi - lo);
			return [
				Math.round(loColor[0] + (hiColor[0] - loColor[0]) * t),
				Math.round(loColor[1] + (hiColor[1] - loColor[1]) * t),
				Math.round(loColor[2] + (hiColor[2] - loColor[2]) * t),
			];
		}
	}
	return COLOR_STOPS[COLOR_STOPS.length - 1][1];
}

// Same hues as LEVEL_DOT_COLORS (Tailwind 500s), for the chart's level zones.
const LEVEL_RGB: Record<TensionLevel, string> = {
	calm: '59, 130, 246',
	normal: '34, 197, 94',
	elevated: '234, 179, 8',
	high: '249, 115, 22',
	severe: '239, 68, 68',
};

// Each level's zone on the 0-100 axis: bands are whole numbers (26-40), so
// the borders sit halfway between them.
const LEVEL_ZONES = TENSION_LEVELS.map((band) => ({
	level: band.level,
	from: band.min === 0 ? 0 : band.min - 0.5,
	to: band.max === 100 ? 100 : band.max + 0.5,
}));

function getScoreColor(value: number, alpha: number = 1): string {
	const [r, g, b] = getScoreRGB(value);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Create or update chart
async function createChart() {
	if (!chartCanvas || historicalData.length < 2) return;

	const Chart = await ensureChart();
	if (!chartCanvas) return;

	if (chartInstance) {
		chartInstance.destroy();
	}

	const isDark = document.documentElement.classList.contains('dark');
	const ctx = chartCanvas.getContext('2d')!;
	const scores = historicalData.map((d) => d.score);

	// Faint level zones behind the line: the level is decided first and the
	// score placed inside its band, so a jump usually means a change of level.
	const levelZones = {
		id: 'tensionLevelZones',
		beforeDatasetsDraw(chart: ChartType) {
			const { ctx: c, chartArea, scales } = chart;
			c.save();
			for (const zone of LEVEL_ZONES) {
				const top = scales.y.getPixelForValue(zone.to);
				const bottom = scales.y.getPixelForValue(zone.from);
				c.fillStyle = `rgba(${LEVEL_RGB[zone.level]}, ${isDark ? 0.09 : 0.1})`;
				c.fillRect(chartArea.left, top, chartArea.right - chartArea.left, bottom - top);
			}
			c.restore();
		},
	};

	chartInstance = new Chart(chartCanvas, {
		type: 'line',
		data: {
			labels: historicalData.map((d) => new Date(d.date)),
			datasets: [
				{
					label: s('worldTension.title') || 'World Tension',
					data: scores,
					borderColor: getScoreColor(scores[0] || score),
					backgroundColor: 'transparent',
					fill: false,
					tension: 0.35,
					pointRadius: historicalData.length <= 10 ? 3 : 0,
					pointHoverRadius: 5,
					pointBackgroundColor: scores.map((v) => getScoreColor(v)),
					pointBorderColor: scores.map((v) => getScoreColor(v, 0.8)),
					pointBorderWidth: 1,
					pointHoverBackgroundColor: scores.map((v) => getScoreColor(v)),
					borderWidth: 2.5,
				},
			],
		},
		options: {
			responsive: true,
			maintainAspectRatio: false,
			interaction: {
				mode: 'index',
				intersect: false,
			},
			plugins: {
				legend: {
					display: false,
				},
				tooltip: {
					backgroundColor: isDark ? 'rgba(31, 41, 55, 0.95)' : 'rgba(255, 255, 255, 0.95)',
					titleColor: isDark ? '#e5e7eb' : '#1f2937',
					bodyColor: isDark ? '#e5e7eb' : '#1f2937',
					borderColor: isDark ? '#374151' : '#e5e7eb',
					borderWidth: 1,
					padding: 10,
					cornerRadius: 8,
					displayColors: false,
					callbacks: {
						title: (context) => {
							const timestamp = context[0].parsed.x;
							if (timestamp === null) return '';
							const date = new Date(timestamp);
							return date.toLocaleDateString('en-US', {
								month: 'short',
								day: 'numeric',
								year: 'numeric',
							});
						},
						label: (context) => {
							const value = context.parsed.y;
							const title = s('worldTension.title') || 'World Tension';
							return value === null
								? title
								: `${title}: ${value}/100 · ${levelLabel(getTensionLevel(value))}`;
						},
					},
				},
			},
			scales: {
				x: {
					type: 'time',
					time: {
						unit: 'day',
						displayFormats: {
							day: 'MMM d',
						},
					},
					grid: {
						display: false,
					},
					ticks: {
						color: isDark ? '#6b7280' : '#9ca3af',
						maxRotation: 0,
						autoSkipPadding: 12,
						font: { size: 10 },
					},
					border: {
						display: false,
					},
				},
				y: {
					min: 0,
					max: 100,
					grid: {
						display: false,
					},
					ticks: {
						color: isDark ? '#6b7280' : '#9ca3af',
						callback: (value) => `${value}`,
						font: { size: 10 },
						stepSize: 25,
					},
					border: {
						display: false,
					},
				},
			},
		},
		plugins: [levelZones],
	});

	// Apply gradient after chart is created and layout is computed
	const chartArea = chartInstance.chartArea;
	if (chartArea && scores.length >= 2) {
		const width = chartArea.right - chartArea.left;
		const meta = chartInstance.getDatasetMeta(0);
		const gradient = ctx.createLinearGradient(chartArea.left, 0, chartArea.right, 0);
		for (let i = 0; i < scores.length; i++) {
			const px = meta.data[i]?.x ?? chartArea.left + (i / (scores.length - 1)) * width;
			const stop = Math.max(0, Math.min(1, (px - chartArea.left) / width));
			gradient.addColorStop(stop, getScoreColor(scores[i]));
		}
		chartInstance.data.datasets[0].borderColor = gradient;
		chartInstance.update('none');
	}
}

// Update chart when data changes
$effect(() => {
	if (historicalData.length >= 2 && open && chartCanvas) {
		setTimeout(createChart, 100);
	}
});

// Apply scroll lock
$effect(() => {
	if (open) {
		return modal.applyScrollLock();
	}
});

// Initialize OverlayScrollbars when modal opens
$effect(() => {
	if (open && scrollContainer) {
		initializeScrollbar(scrollContainer);
	}
});

// Toggle explanation
function toggleExplanation() {
	showExplanation = !showExplanation;
}
</script>

<svelte:window onkeydown={(e) => modal.handleKeydown(e, open, closeModal)} />

<!-- Icon Button -->
{#if score > 0}
	<button
		onclick={handleClick}
		class="flex items-center gap-1.5 rounded-md ps-1.5 pe-0 py-2 sm:px-1.5 md:px-2 md:py-1.5 text-sm font-medium text-primary-600 transition-colors hover:bg-primary-50"
		style="font-size: var(--text-sm, 0.875rem)"
		title="{s('worldTension.title') || 'World Tension'}: {score}/100 · {levelLabel(level)}"
		aria-label="Show world tension details"
	>
		<!-- Simple status dot -->
		<div class="h-2 w-2 rounded-full bg-gradient-to-r {getStatusColor()}"></div>

		<!-- Text - hide description on mobile to prevent wrapping -->
		<span class="whitespace-nowrap" style="font-size: var(--text-sm, 0.875rem)">
			{score}<span class="hidden sm:inline">&nbsp;· {levelLabel(level)}</span>
		</span>
	</button>
{/if}

<!-- Modal (only rendered by one instance to avoid stacking backdrops) -->
{#if open && renderModal}
	<Portal>
		<div
			class="fixed inset-0 z-modal flex items-end justify-center bg-black/50 md:items-center md:p-4"
			onclick={(e) => modal.handleBackdropClick(e, closeModal)}
			onkeydown={(e) => e.key === 'Escape' && closeModal()}
			role="dialog"
			aria-modal="true"
			aria-labelledby="chaos-title"
			tabindex="-1"
			transition:fade={{ duration: modal.getTransitionDuration() }}
		>
			<div
				class="relative flex h-full w-full flex-col overflow-hidden bg-modal-bg shadow-xl md:h-auto md:max-h-[90vh] md:max-w-md md:rounded-lg"
			>
				<!-- Header -->
				<div
					class="flex flex-shrink-0 items-center justify-between border-b border-primary-100 px-6 py-4"
				>
					<h3 id="chaos-title" class="text-lg font-semibold text-primary">
						{s('worldTension.title') || 'Global Stability Index'}
					</h3>
					<button
						onclick={closeModal}
						class="rounded-md p-1 text-primary-400 transition-colors hover:bg-primary-50 hover:text-primary-600"
						aria-label="Close dialog"
					>
						<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M6 18L18 6M6 6l12 12"
							/>
						</svg>
					</button>
				</div>

				<!-- Content -->
				<main
					bind:this={scrollContainer}
					class="flex-1 overflow-y-auto p-6 md:min-h-[718px]"
					data-overlayscrollbars-initialize
				>
					{#if !showExplanation}
						<!-- Current Status -->
						<div class="mb-6">
							<div class="flex items-baseline gap-3">
								<span class="text-4xl font-bold tabular-nums text-primary"
									>{score}<span class="text-lg font-medium text-primary-400">/100</span></span
								>
								<span class="text-lg font-medium text-primary-600">{levelLabel(level)}</span>
							</div>
							{#if historyContext}
								<p class="mt-1 text-sm font-medium text-primary-700">{contextText()}</p>
							{/if}
							<p class="mt-1 text-sm text-primary-600">
								{s('worldTension.updated') || 'Updated'}
								{new Date(lastUpdated).toLocaleDateString('en-US', {
									month: 'short',
									day: 'numeric',
									hour: 'numeric',
									minute: '2-digit',
								})}
							</p>
						</div>

						<!-- Progress Bar -->
						<div class="mb-6">
							<div class="relative h-2 w-full overflow-hidden rounded-full bg-primary-100">
								<div
									class="absolute inset-0 bg-gradient-to-r from-blue-500 via-yellow-500 to-red-500 opacity-30"
								></div>
								<div
									class="absolute start-0 h-full bg-gradient-to-r {getStatusColor()} transition-all duration-200"
									style="width: {score}%"
								></div>
								<div
									class="absolute h-full w-0.5 bg-primary-900 dark:bg-white"
									style="inset-inline-start: {score}%"
								></div>
							</div>
							<div class="mt-1 flex justify-between text-xs text-primary-600">
								<span>0</span>
								<span>50</span>
								<span>100</span>
							</div>
						</div>

						<!-- Summary -->
						{@const [firstSentence, restText] = splitFirstSentence(summary)}
						<div class="mb-6 rounded-lg bg-primary-25 p-5 dark:bg-graphite-800/50">
							<div class="space-y-2">
								<p class="text-base font-medium leading-relaxed text-primary" dir="auto">
									{firstSentence}
								</p>
								{#if restText}
									<p class="text-sm leading-relaxed text-primary-600" dir="auto">
										{restText}
									</p>
								{/if}
							</div>
						</div>

						<!-- Stories driving the score -->
						{#if drivers.length > 0}
							<div class="mb-6">
								<h4 class="mb-2 text-sm font-medium text-primary-700">
									{s('worldTension.driversTitle') || "What's driving it"}
								</h4>
								<ul class="space-y-1.5">
									{#each drivers as driver (driver.url)}
										<li>
											<a
												href={safeHref(driver.url)}
												onclick={closeModal}
												dir="auto"
												class="focus-visible-ring rounded text-sm leading-snug text-primary-600 underline underline-offset-2 hover:text-primary-800 dark:hover:text-primary-200"
												>{driver.title}</a
											>
										</li>
									{/each}
								</ul>
							</div>
						{/if}

						<!-- Historical Chart -->
						{#if historicalData.length >= 2}
							<div class="mb-6">
								<h4 class="mb-3 text-sm font-medium text-primary-700">
									{s('worldTension.trendTitle') || '30-Day Trend'}
								</h4>
								<div class="relative h-40 rounded-lg bg-primary-25 p-4 dark:bg-graphite-800/50">
									<canvas bind:this={chartCanvas} class="absolute inset-0"></canvas>
								</div>
							</div>
						{:else if isLoadingHistory}
							<div class="mb-6 animate-pulse">
								<div class="mb-3 h-4 w-24 rounded bg-primary-100"></div>
								<div class="h-40 rounded-lg bg-primary-25 p-4 dark:bg-graphite-800/50">
									<!-- Skeleton Y-axis labels + grid lines -->
									<div class="flex h-full items-end gap-1">
										<!-- Y-axis labels -->
										<div class="flex h-full flex-col justify-between pb-5">
											<div class="h-2.5 w-6 rounded bg-primary-100"></div>
											<div class="h-2.5 w-6 rounded bg-primary-100"></div>
											<div class="h-2.5 w-6 rounded bg-primary-100"></div>
										</div>
										<!-- Chart area with line shape -->
										<div class="relative flex-1 h-full">
											<!-- Horizontal grid lines -->
											<div class="absolute inset-x-0 top-0 border-t border-primary-100"></div>
											<div class="absolute inset-x-0 top-1/2 border-t border-primary-100"></div>
											<div class="absolute inset-x-0 bottom-5 border-t border-primary-100"></div>
											<!-- Skeleton line shape -->
											<svg
												class="absolute inset-0 w-full h-[calc(100%-20px)]"
												preserveAspectRatio="none"
												viewBox="0 0 200 80"
											>
												<polyline
													points="0,50 25,45 50,55 75,40 100,48 125,35 150,42 175,38 200,44"
													fill="none"
													stroke="currentColor"
													stroke-width="2.5"
													stroke-linecap="round"
													stroke-linejoin="round"
													class="text-primary-100"
												/>
											</svg>
											<!-- X-axis date labels -->
											<div class="absolute inset-x-0 bottom-0 flex justify-between">
												<div class="h-2.5 w-8 rounded bg-primary-100"></div>
												<div class="h-2.5 w-8 rounded bg-primary-100"></div>
												<div class="h-2.5 w-8 rounded bg-primary-100"></div>
												<div class="h-2.5 w-8 rounded bg-primary-100"></div>
											</div>
										</div>
									</div>
								</div>
							</div>
						{/if}

						<!-- Learn More Button -->
						<div class="text-center">
							<button
								onclick={toggleExplanation}
								class="text-sm text-primary-600 hover:text-primary-700"
							>
								{s('worldTension.whatIsThis') || 'What is this?'}
							</button>
						</div>
					{:else}
						<!-- Explanation -->
						<div>
							<button
								onclick={toggleExplanation}
								class="mb-4 text-sm text-primary-600 hover:text-primary-700"
							>
								← Back
							</button>

							<div class="space-y-5">
								<!-- Scale Section -->
								<div>
									<h4 class="mb-2 text-sm font-medium text-primary-700">
										{s('worldTension.scaleTitle') || 'A 0–100 scale, not a temperature'}
									</h4>
									<ul class="space-y-1.5 text-sm">
										{#each TENSION_LEVELS as band (band.level)}
											<li class="flex items-baseline gap-2">
												<span
													class="h-2 w-2 shrink-0 translate-y-[-1px] rounded-full {LEVEL_DOT_COLORS[
														band.level
													]}"
												></span>
												<span class="w-14 shrink-0 tabular-nums text-primary-500"
													>{band.min}–{band.max}</span
												>
												<span class="text-primary-600">
													<span class="block font-medium text-primary-700"
														>{levelLabel(band.level)}</span
													>
													{scaleText(band.level)}
												</span>
											</li>
										{/each}
									</ul>
								</div>

								<!-- Methodology Section -->
								<div class="border-t border-primary-100 pt-4">
									<h4 class="mb-2 text-sm font-medium text-primary-700">
										{s('worldTension.howCalculated') || "How it's calculated"}
									</h4>
									<p class="text-sm text-primary-600">
										{s('worldTension.methodologyIntro') ||
											"Every edition, an AI model reads the World headlines and picks the one to three stories that matter most. It rates each one from 1 (routine) to 5 (extreme). The highest rating decides the level, and the model then picks a score within that level's range."}
									</p>
								</div>

								<!-- Factors Section -->
								<div>
									<p class="mb-2 text-sm font-medium text-primary-700">
										{s('worldTension.factorsTitle') || 'How it rates stories'}
									</p>
									<ul class="space-y-2 text-sm text-primary-600">
										<li class="flex gap-2">
											<span class="text-primary-400">1.</span>
											<span
												>{s('worldTension.factor.novelty') ||
													'It rates what happened today, not the background. A war that carries on as it has been counts as a 2, not as an escalation.'}</span
											>
										</li>
										<li class="flex gap-2">
											<span class="text-primary-400">2.</span>
											<span
												>{s('worldTension.factor.worstCase') ||
													'Threats, troop movements and sanctions stay low until force is actually used.'}</span
											>
										</li>
										<li class="flex gap-2">
											<span class="text-primary-400">3.</span>
											<span
												>{s('worldTension.factor.reversibility') ||
													'Only a direct conflict between nuclear powers, or the use of weapons of mass destruction, reaches the top of the scale.'}</span
											>
										</li>
										<li class="flex gap-2">
											<span class="text-primary-400">4.</span>
											<span
												>{s('worldTension.factor.scope') ||
													"Each edition is scored three times and the middle result is kept, so a single borderline call can't swing the number."}</span
											>
										</li>
									</ul>
								</div>

								<!-- Why Section -->
								<div class="border-t border-primary-100 pt-4">
									<h4 class="mb-2 text-sm font-medium text-primary-700">
										{s('worldTension.consistencyTitle') || 'Why this exists'}
									</h4>
									<p class="text-sm text-primary-600">
										{s('worldTension.consistencyText') ||
											'With alarming headlines and a 24/7 news cycle, it can feel like the world is always on fire. This index is meant to put the day in proportion. Most days are calmer than the headlines make them feel.'}
									</p>
								</div>
							</div>
						</div>
					{/if}
				</main>
			</div>
		</div>
	</Portal>
{/if}
