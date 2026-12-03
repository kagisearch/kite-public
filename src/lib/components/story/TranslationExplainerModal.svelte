<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import { ALL_LANGUAGES } from '$lib/constants/languages';
import { createModalBehavior } from '$lib/utils/modalBehavior.svelte';
import { scrollLock } from '$lib/utils/scrollLock.js';
import { IconLanguage, IconX } from '@tabler/icons-svelte';
import Portal from 'svelte-portal';
import { fade, scale } from 'svelte/transition';

interface Props {
	visible: boolean;
	onClose: () => void;
	/** Target language code (e.g. 'et'). Looked up against ALL_LANGUAGES for the human name. */
	targetLanguageName?: string;
}

let { visible, onClose, targetLanguageName }: Props = $props();

const modal = createModalBehavior();

let dialogElement: HTMLElement | undefined = $state(undefined);
let closeButtonRef: HTMLElement | undefined = $state(undefined);
let previousActiveElement: Element | null = null;

const humanLanguageName = $derived.by(() => {
	if (!targetLanguageName) return null;
	const entry = ALL_LANGUAGES.find((l) => l.code === targetLanguageName);
	if (!entry) return targetLanguageName.toUpperCase();
	const m = entry.name.match(/\(([^)]+)\)/);
	return m?.[1] ?? entry.name;
});

// Bar fills for the illustration's two layers: a neutral "source" pass and the
// brand-purple "target" pass that the wavefront reveals over it.
const sourceBar = 'bg-graphite-300 dark:bg-graphite-600';
const targetBar = 'bg-purple-600 dark:bg-purple-400';
// Short language code shown on the "translated" pill (e.g. ET, PT-BR).
const targetCode = $derived((targetLanguageName ?? '').toUpperCase());

function handleKeydown(e: KeyboardEvent) {
	if (e.key === 'Escape') {
		onClose();
		return;
	}

	if (e.key === 'Tab' && dialogElement) {
		const focusableElements = Array.from(
			dialogElement.querySelectorAll(
				'button:not([disabled]), [href], input:not([disabled]), [tabindex="0"]',
			),
		) as HTMLElement[];

		if (focusableElements.length === 0) return;

		const first = focusableElements[0];
		const last = focusableElements[focusableElements.length - 1];

		if (e.shiftKey && document.activeElement === first) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && document.activeElement === last) {
			e.preventDefault();
			first.focus();
		}
	}
}

$effect(() => {
	if (typeof document === 'undefined') return;

	if (visible) {
		previousActiveElement = document.activeElement;
		scrollLock.lock();
		requestAnimationFrame(() => {
			closeButtonRef?.focus();
		});

		return () => {
			scrollLock.unlock();
			if (previousActiveElement && 'focus' in previousActiveElement) {
				(previousActiveElement as HTMLElement).focus();
			}
		};
	}
});
</script>

{#if visible}
	<Portal>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			class="fixed inset-0 z-modal flex items-center justify-center bg-black/60 dark:bg-black/80 p-4"
			onclick={(e) => modal.handleBackdropClick(e, onClose)}
			onkeydown={handleKeydown}
			role="dialog"
			aria-modal="true"
			aria-labelledby="translation-explainer-title"
			tabindex="-1"
			transition:fade={{ duration: modal.getTransitionDuration() }}
		>
			<div
				bind:this={dialogElement}
				class="w-full max-w-lg max-h-[90vh] bg-modal-bg rounded-xl shadow-2xl overflow-y-auto"
				role="document"
				transition:scale={{ duration: modal.getTransitionDuration(), start: 0.95, opacity: 0 }}
			>
				<div class="flex items-center justify-between p-4 border-b border-primary-100">
					<div class="flex items-center gap-2">
						<IconLanguage size={20} class="text-purple-600 dark:text-purple-400" />
						<h2 id="translation-explainer-title" class="text-lg font-semibold text-primary">
							{s('translation.explainer.title') || 'On-demand translation'}
						</h2>
					</div>
					<button
						bind:this={closeButtonRef}
						onclick={onClose}
						class="p-1.5 text-primary-400 hover:text-primary-600 rounded-lg hover:bg-primary-50 focus-visible-ring"
						aria-label={s('ui.close') || 'Close'}
					>
						<IconX size={20} />
					</button>
				</div>

				<!-- A miniature Kagi News story used purely as an illustration. Two
					 identical layers are stacked: a neutral "source" pass underneath and
					 the brand-purple "target" pass on top. One wavefront sweeps top to
					 bottom, revealing the purple layer the way on-demand SSE fills the
					 real fields in, then softly dissolves back and loops. -->
				{#snippet storyCard(translated: boolean)}
					{@const bar = translated ? targetBar : sourceBar}
					<div
						class="ti-surface absolute inset-0 flex flex-col gap-3 rounded-xl border border-primary-100 bg-primary-25 p-4 dark:bg-primary-50"
					>
						<!-- Title -->
						<div class="h-2.5 w-[72%] rounded-full {bar}"></div>

						<!-- Short summary -->
						<div class="space-y-1.5">
							<div class="h-1.5 w-full rounded-full {bar}"></div>
							<div class="h-1.5 w-[82%] rounded-full {bar}"></div>
						</div>

						<!-- Highlights -->
						<div class="space-y-2">
							<div class="text-[8px] font-semibold uppercase tracking-wider text-primary-400">
								{s('section.highlights') || 'Highlights'}
							</div>
							<div class="flex items-center gap-2">
								<div class="h-1 w-1 flex-none rounded-full bg-primary-300"></div>
								<div class="h-1 w-[88%] rounded-full {bar}"></div>
							</div>
							<div class="flex items-center gap-2">
								<div class="h-1 w-1 flex-none rounded-full bg-primary-300"></div>
								<div class="h-1 w-[80%] rounded-full {bar}"></div>
							</div>
							<div class="flex items-center gap-2">
								<div class="h-1 w-1 flex-none rounded-full bg-primary-300"></div>
								<div class="h-1 w-[64%] rounded-full {bar}"></div>
							</div>
						</div>

						<!-- Perspectives -->
						<div class="space-y-2">
							<div class="text-[8px] font-semibold uppercase tracking-wider text-primary-400">
								{s('section.perspectives') || 'Perspectives'}
							</div>
							<div class="grid grid-cols-2 gap-2">
								<div
									class="space-y-1.5 rounded-md border border-primary-100 bg-primary-50 p-2 dark:bg-primary-70"
								>
									<div class="h-1 w-full rounded-full {bar}"></div>
									<div class="h-1 w-[70%] rounded-full {bar}"></div>
								</div>
								<div
									class="space-y-1.5 rounded-md border border-primary-100 bg-primary-50 p-2 dark:bg-primary-70"
								>
									<div class="h-1 w-full rounded-full {bar}"></div>
									<div class="h-1 w-[60%] rounded-full {bar}"></div>
								</div>
							</div>
						</div>

						<!-- Language pill: muted on the source pass, brand-purple on the target pass -->
						<div
							class="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold {translated
								? 'bg-purple-600 text-white dark:bg-purple-500'
								: 'bg-primary-100 text-primary-400'}"
						>
							<IconLanguage size={10} stroke={2} />
							<!-- The source pill holds a bar as wide as the code, so the two pills
								 line up and the dissolve shows no ghost of the wider one. -->
							{#if targetCode}<span
									class={translated ? '' : 'rounded-sm bg-primary-200 text-transparent'}
									>{targetCode}</span
								>{/if}
						</div>
					</div>
				{/snippet}

				<div class="flex justify-center px-5 pt-6 pb-3" aria-hidden="true">
					<div class="ti-stage relative h-[224px] w-[340px] max-w-full">
						<!-- Source pass (underneath) -->
						{@render storyCard(false)}
						<!-- Target pass, revealed by the wavefront -->
						<div class="ti-overlay absolute inset-0">
							{@render storyCard(true)}
						</div>
						<!-- The sweeping wavefront edge -->
						<div class="ti-wavefront"></div>
					</div>
				</div>

				<div class="px-5 pb-5 space-y-3 text-sm text-primary-600">
					<p>
						{s('translation.explainer.pretranslated') ||
							'Languages with established readership (English, Italian, French, German, Spanish, Chinese, Japanese, and others) get every story pre-translated during batch processing.'}
					</p>
					<p>
						{#if humanLanguageName}
							{s('translation.explainer.onDemandLang', { lang: humanLanguageName }) ||
								`Smaller-readership languages like ${humanLanguageName} use on-demand translation. Titles are still pre-translated so the list is browseable. Full content translates when a reader opens a story.`}
						{:else}
							{s('translation.explainer.onDemand') ||
								'Smaller-readership languages use on-demand translation. Titles are still pre-translated so the list is browseable. Full content translates when a reader opens a story.'}
						{/if}
					</p>
					<p>
						{s('translation.explainer.networkEffect') ||
							'Translations are cached for future readers. As a language gains readership, it joins the pre-translated set.'}
					</p>
				</div>
			</div>
		</div>
	</Portal>
{/if}

<style>
.ti-stage {
	--ti-dur: 6.4s;
}

/* The purple "translated" layer sits directly on top of the source layer and is
 * wiped in from top to bottom (clip-path), then dissolved back out (opacity) so
 * the loop has no hard reset — it reads as: source → translating → translated →
 * (gently) source again. Both animations share one duration so they stay locked. */
.ti-overlay {
	clip-path: inset(0 0 100% 0);
	animation:
		ti-reveal var(--ti-dur) ease-in-out infinite,
		ti-dissolve var(--ti-dur) ease-in-out infinite;
	will-change: clip-path, opacity;
}

@keyframes ti-reveal {
	0%,
	14% {
		clip-path: inset(0 0 100% 0);
	}
	60%,
	100% {
		clip-path: inset(0 0 0% 0);
	}
}

@keyframes ti-dissolve {
	0%,
	80% {
		opacity: 1;
	}
	92%,
	100% {
		opacity: 0;
	}
}

/* A soft luminous line that rides the reveal edge as it travels down — the same
 * visual language as the live .kite-translating-shimmer sweep in app.css. Its
 * top% animates over the identical 14%–60% window with the same easing as the
 * reveal, so the glow stays glued to the clip edge. */
.ti-wavefront {
	position: absolute;
	left: 1rem;
	right: 1rem;
	top: 0;
	height: 2px;
	border-radius: 9999px;
	background: linear-gradient(
		90deg,
		transparent,
		var(--color-purple-400) 30%,
		var(--color-purple-300) 50%,
		var(--color-purple-400) 70%,
		transparent
	);
	box-shadow: 0 0 12px 1px rgba(108, 94, 220, 0.55);
	opacity: 0;
	transform: translateY(-50%);
	animation: ti-wavefront var(--ti-dur) ease-in-out infinite;
	will-change: top, opacity;
}

@keyframes ti-wavefront {
	0%,
	14% {
		top: 0%;
		opacity: 0;
	}
	20% {
		opacity: 1;
	}
	54% {
		opacity: 1;
	}
	60%,
	100% {
		top: 100%;
		opacity: 0;
	}
}

@media (prefers-reduced-motion: reduce) {
	/* No sweep — just present the finished translated state. */
	.ti-overlay {
		clip-path: inset(0 0 0% 0);
		opacity: 1;
		animation: none;
	}
	.ti-wavefront {
		display: none;
	}
}
</style>
