<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import { syncSettingsWatcher } from '$lib/client/sync-settings-watcher.svelte';
import {
	cancelAllSettings,
	saveAllSettings,
	settingsLock,
	settingsModalState,
} from '$lib/data/settings.svelte.js';
import { ttsManager } from '$lib/stores/ttsManager.svelte';
import type { Category } from '$lib/types';
import { createModalBehavior } from '$lib/utils/modalBehavior.svelte';
import { scrollLock } from '$lib/utils/scrollLock.js';
import SettingsAbout from './settings/SettingsAbout.svelte';
import SettingsAccount from './settings/SettingsAccount.svelte';
import SettingsAppearance from './settings/SettingsAppearance.svelte';
import SettingsCategories from './settings/SettingsCategories.svelte';
import SettingsFilters from './settings/SettingsFilters.svelte';
import SettingsImagePreloading from './settings/SettingsImagePreloading.svelte';
import SettingsLanguage from './settings/SettingsLanguage.svelte';
import SettingsLock from './settings/SettingsLock.svelte';
import SettingsStories from './settings/SettingsStories.svelte';
import {
	IconChevronLeft,
	IconChevronRight,
	IconFilter,
	IconInfoCircle,
	IconLanguage,
	IconLayoutGrid,
	IconLock,
	IconNews,
	IconPalette,
	IconUserCircle,
	IconX,
} from '@tabler/icons-svelte';
import { useOverlayScrollbars } from 'overlayscrollbars-svelte';
import { getContext } from 'svelte';
import Portal from 'svelte-portal';
import { fade } from 'svelte/transition';

// Props
interface Props {
	visible?: boolean;
	categories?: Category[];
	onClose?: () => void;
	onShowAbout?: () => void;
}

let { visible = false, categories = [], onClose, onShowAbout }: Props = $props();

// Get session from context to check subscription
const session = getContext<ClientSession | null>('session');

// PIN lock state
let pinLocked = $state(true); // starts locked; unlocked when PIN verified or no PIN set
let pinInput = $state('');
let pinError = $state('');

// Forgot PIN math challenge state
let showForgotPin = $state(false);
let mathA = $state(0);
let mathB = $state(0);
let mathAnswer = $state('');
let mathError = $state('');

function generateMathChallenge() {
	mathA = Math.floor(Math.random() * 80) + 11; // 11–90
	mathB = Math.floor(Math.random() * 80) + 11; // 11–90
	mathAnswer = '';
	mathError = '';
}

function handleForgotPin() {
	generateMathChallenge();
	showForgotPin = true;
}

function handleMathSubmit() {
	if (!mathAnswer) return;
	const expected = mathA * mathB;
	if (Number.parseInt(mathAnswer, 10) === expected) {
		// Correct — remove PIN and unlock
		settingsLock.removePin();
		pinLocked = false;
		showForgotPin = false;
		mathAnswer = '';
		mathError = '';
	} else {
		mathError = s('settings.lock.mathWrong') || 'Incorrect answer. Try again.';
		generateMathChallenge();
	}
}

// Active tab state - use from settings modal state if provided
let activeTab = $state(settingsModalState.activeTab || 'appearance');

// Update activeTab when settingsModalState.activeTab changes
$effect(() => {
	if (settingsModalState.activeTab) {
		activeTab = settingsModalState.activeTab;
	}
});

// Debug mode - show preloading tab
let showPreloadingTab = $state(false);

// Load debug tab setting from localStorage
$effect(() => {
	if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
		const savedDebugTab = localStorage.getItem('kite-debug-preloading-tab');
		if (savedDebugTab === 'true') {
			showPreloadingTab = true;
		}
	}
});

// Expose debug method to enable preloading tab
if (typeof window !== 'undefined') {
	(window as any).kiteSettingsDebug = {
		enablePreloadingTab: () => {
			showPreloadingTab = true;
			// Save to localStorage for persistence
			if (typeof localStorage !== 'undefined') {
				localStorage.setItem('kite-debug-preloading-tab', 'true');
			}
			return true;
		},
		disablePreloadingTab: () => {
			showPreloadingTab = false;
			// Remove from localStorage
			if (typeof localStorage !== 'undefined') {
				localStorage.removeItem('kite-debug-preloading-tab');
			}
			return false;
		},
	};
}

// Modal behavior
const modal = createModalBehavior();

// OverlayScrollbars setup
let scrollableElement: HTMLElement | undefined = $state(undefined);
let [initialize, instance] = useOverlayScrollbars({
	defer: true,
	options: {
		scrollbars: {
			autoHide: 'leave',
			autoHideDelay: 100,
		},
	},
});

// Focus management
let dialogElement: HTMLElement | undefined = $state(undefined);
let closeButton: HTMLElement | undefined = $state(undefined);
let previousActiveElement: Element | null = null;

// Close settings
function handleClose() {
	settingsModalState.isOpen = false;
	if (onClose) onClose();
}

// Handle keyboard events for the modal
function handleModalKeydown(e: KeyboardEvent) {
	if (e.key === 'Escape') {
		handleClose();
		return;
	}

	// Focus trap on Tab
	if (e.key === 'Tab' && dialogElement) {
		const focusableSelectors = [
			'button:not([disabled]):not([tabindex="-1"])',
			'[href]:not([disabled])',
			'input:not([disabled])',
			'select:not([disabled])',
			'textarea:not([disabled])',
			'[tabindex="0"]:not([disabled])',
		];

		const focusableElements = Array.from(
			dialogElement.querySelectorAll(focusableSelectors.join(', ')),
		) as HTMLElement[];

		if (focusableElements.length === 0) return;

		const firstElement = focusableElements[0];
		const lastElement = focusableElements[focusableElements.length - 1];
		const activeElement = document.activeElement;

		// If focus is outside modal, bring it in
		if (!dialogElement.contains(activeElement)) {
			e.preventDefault();
			firstElement.focus();
			return;
		}

		if (e.shiftKey && activeElement === firstElement) {
			e.preventDefault();
			lastElement.focus();
		} else if (!e.shiftKey && activeElement === lastElement) {
			e.preventDefault();
			firstElement.focus();
		}
	}
}

// Reset PIN lock state when modal opens (not on every reactive change)
let wasVisible = false;
$effect(() => {
	if (visible && !wasVisible) {
		// Only lock on open, not when hasPin changes while already open
		pinLocked = settingsLock.hasPin;
		pinInput = '';
		pinError = '';
		showForgotPin = false;
		mathAnswer = '';
		mathError = '';
	}
	wasVisible = visible;
});

async function handlePinSubmit() {
	if (!pinInput) return;
	const valid = await settingsLock.verifyPin(pinInput);
	if (valid) {
		pinLocked = false;
		pinError = '';
		pinInput = '';
	} else {
		pinError = s('settings.lock.wrongPin') || 'Incorrect PIN. Please try again.';
		pinInput = '';
	}
}

// Handle visibility changes
$effect(() => {
	if (typeof document === 'undefined') return;

	if (visible) {
		// Stop all TTS playback when settings opens
		ttsManager.stopAll();

		// Store the previously active element
		previousActiveElement = document.activeElement;

		// Lock background scroll
		scrollLock.lock();

		// Focus the close button after modal renders
		requestAnimationFrame(() => closeButton?.focus());

		// Cleanup only runs when visible changes from true to false, or on destroy
		return () => {
			scrollLock.unlock();

			// Return focus to the previously active element
			if (previousActiveElement && 'focus' in previousActiveElement) {
				(previousActiveElement as HTMLElement).focus();
			}
		};
	}
});

// Initialize OverlayScrollbars
$effect(() => {
	if (scrollableElement) {
		initialize(scrollableElement);
	}
});

// Tab change handler
function changeTab(tabName: string) {
	activeTab = tabName;
	// Reset scroll position when changing tabs
	if (scrollableElement) {
		scrollableElement.scrollTop = 0;
		// Also reset OverlayScrollbars if initialized
		const osInstance = instance();
		if (osInstance) {
			osInstance.elements().viewport.scrollTop = 0;
		}
	}
}

// Scroll active tab into view (for mobile horizontal tabs)
function scrollTabIntoView(tabId: string) {
	if (!tabsContainer) return;
	const tabElement = tabsContainer.querySelector(`#tab-${tabId}`) as HTMLElement;
	if (tabElement) {
		tabElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
	}
}

// Handle keyboard navigation for tabs
function handleTabKeydown(e: KeyboardEvent) {
	const currentIndex = tabs.findIndex((t) => t.id === activeTab);
	let newIndex = currentIndex;

	switch (e.key) {
		case 'ArrowRight':
		case 'ArrowDown':
			e.preventDefault();
			newIndex = (currentIndex + 1) % tabs.length;
			break;
		case 'ArrowLeft':
		case 'ArrowUp':
			e.preventDefault();
			newIndex = (currentIndex - 1 + tabs.length) % tabs.length;
			break;
		case 'Home':
			e.preventDefault();
			newIndex = 0;
			break;
		case 'End':
			e.preventDefault();
			newIndex = tabs.length - 1;
			break;
		default:
			return;
	}

	if (newIndex !== currentIndex) {
		const newTab = tabs[newIndex];
		changeTab(newTab.id);
		// Focus and scroll the new tab into view
		setTimeout(() => {
			const tabElement = tabsContainer?.querySelector(`#tab-${newTab.id}`) as HTMLElement;
			if (tabElement) {
				tabElement.focus();
				scrollTabIntoView(newTab.id);
			}
		}, 0);
	}
}

// Desktop navigation: roving tabindex, the arrow keys move focus and selection,
// Home/End jump to the ends (same as Translate's Settings).
let navButtons = $state<Record<string, HTMLButtonElement>>({});
function handleNavKeydown(e: KeyboardEvent) {
	const ids = tabs.map((tab) => tab.id);
	const index = ids.indexOf(activeTab);
	if (index === -1) return;
	let next = index;
	if (e.key === 'ArrowDown') next = (index + 1) % ids.length;
	else if (e.key === 'ArrowUp') next = (index - 1 + ids.length) % ids.length;
	else if (e.key === 'Home') next = 0;
	else if (e.key === 'End') next = ids.length - 1;
	else return;
	e.preventDefault();
	changeTab(ids[next]);
	navButtons[ids[next]]?.focus();
}

// Tab scroll state for showing gradient indicators (mobile)
let tabsContainer: HTMLElement | undefined = $state(undefined);
let canScrollLeft = $state(false);
let canScrollRight = $state(false);

// Animated tab indicator
let tabIndicatorStyle = $state('width: 0; left: 0;');

function updateTabIndicator() {
	if (!tabsContainer) return;
	const activeButton = tabsContainer.querySelector(`#tab-${activeTab}`) as HTMLElement;
	if (!activeButton) return;
	const containerRect = tabsContainer.getBoundingClientRect();
	const buttonRect = activeButton.getBoundingClientRect();
	const isRtl = document.documentElement.dir === 'rtl';
	if (isRtl) {
		const rightOffset = containerRect.right - buttonRect.right + tabsContainer.scrollLeft;
		tabIndicatorStyle = `width: ${buttonRect.width}px; right: ${rightOffset}px; left: auto;`;
	} else {
		const leftOffset = buttonRect.left - containerRect.left + tabsContainer.scrollLeft;
		tabIndicatorStyle = `width: ${buttonRect.width}px; left: ${leftOffset}px;`;
	}
}

// Update indicator when tab changes
$effect(() => {
	if (tabsContainer && visible && activeTab) {
		requestAnimationFrame(updateTabIndicator);
	}
});

function updateScrollIndicators() {
	if (!tabsContainer) return;
	canScrollLeft = tabsContainer.scrollLeft > 0;
	canScrollRight =
		tabsContainer.scrollLeft < tabsContainer.scrollWidth - tabsContainer.clientWidth - 1;
}

function scrollTabs(direction: 'left' | 'right') {
	if (!tabsContainer) return;
	const scrollAmount = 150;
	tabsContainer.scrollBy({
		left: direction === 'left' ? -scrollAmount : scrollAmount,
		behavior: 'smooth',
	});
}

$effect(() => {
	if (tabsContainer && visible) {
		updateScrollIndicators();
		tabsContainer.addEventListener('scroll', updateScrollIndicators);
		// Also check on resize
		const resizeObserver = new ResizeObserver(() => {
			updateScrollIndicators();
			updateTabIndicator();
		});
		resizeObserver.observe(tabsContainer);
		window.addEventListener('resize', updateTabIndicator);
		return () => {
			tabsContainer?.removeEventListener('scroll', updateScrollIndicators);
			resizeObserver.disconnect();
			window.removeEventListener('resize', updateTabIndicator);
		};
	}
});

// Tab configuration with icons
const tabs = $derived([
	{
		id: 'appearance',
		labelKey: 'settings.tabs.appearance',
		fallback: 'Appearance',
		icon: IconPalette,
	},
	{ id: 'language', labelKey: 'settings.tabs.language', fallback: 'Language', icon: IconLanguage },
	{
		id: 'categories',
		labelKey: 'settings.tabs.categories',
		fallback: 'Categories',
		icon: IconLayoutGrid,
	},
	{ id: 'stories', labelKey: 'settings.tabs.stories', fallback: 'Stories', icon: IconNews },
	{ id: 'filters', labelKey: 'settings.tabs.filters', fallback: 'Filters', icon: IconFilter },
	{ id: 'account', labelKey: 'settings.tabs.account', fallback: 'Account', icon: IconUserCircle },
	{ id: 'lock', labelKey: 'settings.lock.sectionTitle', fallback: 'Settings Lock', icon: IconLock },
	{ id: 'about', labelKey: 'settings.tabs.about', fallback: 'About', icon: IconInfoCircle },
	...(showPreloadingTab
		? [{ id: 'preloading', labelKey: '', fallback: 'Preloading (Debug)', icon: IconInfoCircle }]
		: []),
]);
</script>

{#if visible}
	<Portal>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			class="fixed inset-0 z-modal flex items-center justify-center bg-overlay"
			onclick={(e) => modal.handleBackdropClick(e, handleClose)}
			onkeydown={handleModalKeydown}
			role="dialog"
			aria-modal="true"
			aria-labelledby="settings-title"
			tabindex="-1"
			transition:fade={{ duration: modal.getTransitionDuration() }}
		>
			<div
				bind:this={dialogElement}
				class="flex h-full w-full flex-col bg-modal-bg shadow-lg md:h-[min(800px,90vh)] md:max-w-[1040px] md:rounded-xl md:border md:border-primary-100 md:p-6"
				role="document"
				transition:fade={{ duration: modal.getTransitionDuration() }}
			>
				{#if pinLocked}
					<!-- PIN Lock Screen -->
					<div class="flex flex-1 flex-col items-center justify-center p-8">
						<div class="w-full max-w-xs space-y-6 text-center">
							<svg
								class="mx-auto h-16 w-16 text-primary-400"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
								/>
							</svg>
							{#if showForgotPin}
								<!-- Math challenge to reset PIN -->
								<div>
									<h2 class="text-lg font-semibold text-primary">
										{s('settings.lock.forgotTitle') || 'Reset PIN'}
									</h2>
									<p class="mt-1 text-sm text-primary-600">
										{s('settings.lock.mathDescription') || 'Solve this to reset your PIN:'}
									</p>
								</div>
								<p class="text-2xl font-bold text-primary">
									{mathA} &times; {mathB} = ?
								</p>
								<form
									onsubmit={(e) => {
										e.preventDefault();
										handleMathSubmit();
									}}
									class="space-y-3"
								>
									<input
										type="text"
										inputmode="numeric"
										pattern="[0-9]*"
										bind:value={mathAnswer}
										placeholder={s('settings.lock.mathPlaceholder') || 'Your answer'}
										class="w-full rounded-lg border border-primary-200 bg-white px-4 py-3 text-center text-lg focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-focus-ring dark:bg-graphite-800 dark:text-primary"
										autofocus
									/>
									{#if mathError}
										<p class="text-sm text-red-600 dark:text-red-400">{mathError}</p>
									{/if}
									<button
										type="submit"
										class="w-full rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-purple-700 transition-colors focus:outline-none focus:ring-2 focus:ring-focus-ring"
									>
										{s('settings.lock.mathSubmit') || 'Submit'}
									</button>
								</form>
								<button
									onclick={() => {
										showForgotPin = false;
									}}
									class="text-sm text-primary-600 hover:text-primary-700"
								>
									{s('settings.lock.backToPin') || 'Back to PIN'}
								</button>
							{:else}
								<!-- Normal PIN entry -->
								<div>
									<h2 class="text-lg font-semibold text-primary">
										{s('settings.lock.title') || 'Settings Locked'}
									</h2>
									<p class="mt-1 text-sm text-primary-600">
										{s('settings.lock.description') || 'Enter your PIN to access settings.'}
									</p>
								</div>
								<form
									onsubmit={(e) => {
										e.preventDefault();
										handlePinSubmit();
									}}
									class="space-y-3"
								>
									<input
										type="password"
										inputmode="numeric"
										pattern="[0-9]*"
										maxlength="6"
										bind:value={pinInput}
										placeholder={s('settings.lock.placeholder') || 'Enter PIN'}
										class="w-full rounded-lg border border-primary-200 bg-white px-4 py-3 text-center text-lg tracking-widest focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-focus-ring dark:bg-graphite-800 dark:text-primary"
										autofocus
									/>
									{#if pinError}
										<p class="text-sm text-red-600 dark:text-red-400">{pinError}</p>
									{/if}
									<button
										type="submit"
										class="w-full rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-purple-700 transition-colors focus:outline-none focus:ring-2 focus:ring-focus-ring"
									>
										{s('settings.lock.unlock') || 'Unlock'}
									</button>
								</form>
								<button
									onclick={handleForgotPin}
									class="text-sm text-primary-600 hover:text-primary-700"
								>
									{s('settings.lock.forgot') || 'Forgot PIN?'}
								</button>
								<button
									onclick={handleClose}
									class="text-sm text-primary-600 hover:text-primary-700"
								>
									{s('ui.cancel') || 'Cancel'}
								</button>
							{/if}
						</div>
					</div>
				{:else}
					<header class="shrink-0 p-4 md:p-0">
						<div class="flex w-full items-center justify-between max-md:mb-3">
							<h2 id="settings-title" class="font-lufga text-2xl font-medium text-primary">
								{s('header.settings') || 'Settings'}
							</h2>
							<button
								bind:this={closeButton}
								onclick={handleClose}
								class="cursor-pointer rounded-md p-2 text-primary-600 hover:bg-primary-50 hover:text-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
								aria-label={s('ui.close') || 'Close'}
							>
								<IconX size={24} aria-hidden="true" />
							</button>
						</div>

						<!-- Mobile: horizontal tabs -->
						<div class="relative md:hidden">
							<!-- svelte-ignore a11y_interactive_supports_focus -->
							<div
								bind:this={tabsContainer}
								class="scrollbar-hide overflow-x-auto border-b border-[#B7B7BB]"
								role="tablist"
								aria-labelledby="settings-title"
								onkeydown={handleTabKeydown}
								onscroll={updateTabIndicator}
							>
								<div class="relative flex min-w-max">
									<!-- Animated indicator bar -->
									<div
										class="absolute bottom-0 h-[3px] bg-yellow transition-all duration-100"
										style={tabIndicatorStyle}
										aria-hidden="true"
									></div>
									{#each tabs as tab (tab.id)}
										<button
											onclick={() => changeTab(tab.id)}
											class="flex items-center gap-2 px-4 py-2 text-sm transition-colors focus-visible-ring whitespace-nowrap {activeTab ===
											tab.id
												? 'text-primary font-bold'
												: 'text-primary-800 font-normal hover:text-primary'}"
											aria-selected={activeTab === tab.id}
											aria-controls="settings-content"
											role="tab"
											id="tab-{tab.id}"
											tabindex={activeTab === tab.id ? 0 : -1}
										>
											{s(tab.labelKey) || tab.fallback}
										</button>
									{/each}
								</div>
							</div>
							<!-- Left scroll button with gradient fade -->
							{#if canScrollLeft}
								<button
									onclick={() => scrollTabs('left')}
									class="absolute left-0 top-0 bottom-0 flex items-center pl-1 pr-4 bg-linear-to-r from-white via-white to-transparent dark:from-graphite-950 dark:via-graphite-950 text-primary-600 hover:text-primary focus-visible-ring rounded-r"
									aria-label="Scroll tabs left"
								>
									<IconChevronLeft size={16} aria-hidden="true" />
								</button>
							{/if}
							<!-- Right scroll button with gradient fade -->
							{#if canScrollRight}
								<button
									onclick={() => scrollTabs('right')}
									class="absolute right-0 top-0 bottom-0 flex items-center pr-1 pl-4 bg-linear-to-l from-white via-white to-transparent dark:from-graphite-950 dark:via-graphite-950 text-primary-600 hover:text-primary focus-visible-ring rounded-l"
									aria-label="Scroll tabs right"
								>
									<IconChevronRight size={16} aria-hidden="true" />
								</button>
							{/if}
						</div>
					</header>

					<div class="flex min-h-0 w-full flex-1 flex-col md:mt-6 md:flex-row md:gap-8 md:p-1">
						<!-- Desktop: left navigation, the Kagi Design System 2.0 sidebar-item
						     used by Translate's Settings (KNEWS-531) -->
						<nav
							class="hidden md:flex md:min-h-0 md:w-52 md:shrink-0 md:flex-col md:overflow-y-auto"
							aria-labelledby="settings-title"
						>
							<div
								class="flex flex-col gap-1"
								role="tablist"
								aria-orientation="vertical"
								tabindex="-1"
								onkeydown={handleNavKeydown}
							>
								{#each tabs as tab (tab.id)}
									{@const Icon = tab.icon}
									{@const active = activeTab === tab.id}
									<button
										type="button"
										role="tab"
										id="settings-nav-{tab.id}"
										bind:this={navButtons[tab.id]}
										aria-selected={active}
										aria-controls="settings-content"
										tabindex={active ? 0 : -1}
										onclick={() => changeTab(tab.id)}
										class="flex min-h-10 w-full flex-none cursor-pointer items-center gap-1.5 rounded-xl py-1.5 ps-2 pe-1 text-start text-base leading-tight transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-inset {active
											? 'bg-primary-300/20 font-medium text-primary'
											: 'text-primary-800 hover:bg-primary-300/20 hover:text-primary'}"
									>
										<Icon size={20} class="flex-none" aria-hidden="true" />
										<!-- Wraps rather than cutting off a long translation -->
										<span class="min-w-0">{s(tab.labelKey) || tab.fallback}</span>
									</button>
								{/each}
							</div>
						</nav>

						<!-- Tab Content -->
						<main
							bind:this={scrollableElement}
							class="@container min-h-0 min-w-0 flex-1 overflow-auto p-4 md:p-0 md:pe-4"
							id="settings-content"
							aria-labelledby="tab-{activeTab}"
							data-overlayscrollbars-initialize
						>
							{#if activeTab === 'appearance'}
								<SettingsAppearance />
							{:else if activeTab === 'language'}
								<SettingsLanguage />
							{:else if activeTab === 'categories'}
								<SettingsCategories {categories} />
							{:else if activeTab === 'stories'}
								<SettingsStories />
							{:else if activeTab === 'filters'}
								<SettingsFilters />
							{:else if activeTab === 'account'}
								<SettingsAccount />
							{:else if activeTab === 'lock'}
								<SettingsLock />
							{:else if activeTab === 'about'}
								<SettingsAbout {onShowAbout} />
							{:else if activeTab === 'preloading'}
								<SettingsImagePreloading />
							{/if}
						</main>
					</div>
				{/if}
			</div>
		</div>
	</Portal>
{/if}
