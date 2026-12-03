<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import { settingsModalState, themeSettings } from '$lib/data/settings.svelte.js';
import { keyboardNavigation } from '$lib/stores/keyboardNavigation.svelte';
import { language } from '$lib/stores/language.svelte';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import {
	IconChevronRight,
	IconCode,
	IconInfoCircle,
	IconKeyboard,
	IconMessage2,
} from '@tabler/icons-svelte';

interface Props {
	onShowAbout?: () => void;
}

let { onShowAbout }: Props = $props();

function showKeyboardShortcuts() {
	// Close settings modal first, then show keyboard help
	settingsModalState.isOpen = false;
	// Small delay to allow modal to close
	setTimeout(() => {
		keyboardNavigation.openHelp();
	}, 100);
}

function showAbout() {
	// Push /about to the URL
	window.history.pushState({}, '', '/about');
	if (onShowAbout) onShowAbout();
}

// Map Kite locale codes to App Store badge folder names
const localeToAppStoreBadge: Record<string, string> = {
	ar: 'AR',
	de: 'DE',
	en: 'US',
	es: 'ES',
	fr: 'FR',
	he: 'IL',
	hi: 'IN',
	it: 'IT',
	ja: 'JP',
	nl: 'NL',
	pt: 'PTPT',
	'pt-BR': 'PTBR',
	ru: 'RU',
	uk: 'UA',
	'zh-Hans': 'CN(SC)',
	'zh-Hant': 'HKTW(TC)',
};

// Google Play badges use locale codes directly (ar, de, en, etc.)
const supportedGooglePlayLocales = [
	'ar',
	'de',
	'en',
	'es',
	'fr',
	'he',
	'hi',
	'it',
	'ja',
	'nl',
	'pt',
	'pt-BR',
	'ru',
	'uk',
	'zh-Hans',
	'zh-Hant',
];

// Some locales have extra padding in their badge SVGs and need to be scaled up
const badgesWithExtraPadding = ['en', 'he', 'ja', 'ru'];

// Get the appropriate badges based on current locale and theme
const appStoreBadgeFolder = $derived(localeToAppStoreBadge[language.current] || 'US');
const appStoreBadgeVariant = $derived(themeSettings.theme === 'dark' ? 'white' : 'black');
const appStoreBadgePath = $derived(
	`/badges/app-store/${appStoreBadgeFolder}/${appStoreBadgeVariant}.svg`,
);

const googlePlayLocale = $derived(
	supportedGooglePlayLocales.includes(language.current) ? language.current : 'en',
);
const googlePlayBadgeExt = $derived(
	['pt', 'pt-BR', 'zh-Hans'].includes(googlePlayLocale) ? 'png' : 'svg',
);
const googlePlayBadgePath = $derived(
	`/badges/google-play/${googlePlayLocale}.${googlePlayBadgeExt}`,
);
const googlePlayNeedsScaling = $derived(badgesWithExtraPadding.includes(googlePlayLocale));
</script>

<SettingsSection title={s('settings.about.aboutKite') || 'About Kite'} icon={IconInfoCircle}>
	<!-- Intro: doggo, what Kite is, and a link to the About page -->
	<div class="flex items-start gap-4 border-b border-primary-100 py-4">
		<img src="/doggo_default.svg" alt="Kagi Doggo" class="size-16 flex-none object-contain" />
		<div class="min-w-0 flex-1">
			<p class="text-sm leading-relaxed text-primary-700">
				{s('settings.about.description') ||
					'Kite is a news aggregator that clusters stories from multiple sources, helping you see different perspectives on the same event. Available in 15+ languages with automatic translation.'}
			</p>
			<button
				onclick={showAbout}
				class="mt-2 inline-flex items-center gap-1 rounded text-sm font-medium text-accent-links transition-opacity hover:opacity-80 focus-visible-ring"
			>
				<span>{s('settings.about.learnMore') || 'Learn more'}</span>
				<IconChevronRight size={16} class="rtl:-scale-x-100" aria-hidden="true" />
			</button>
		</div>
	</div>

	<SettingRow
		label={s('settings.about.feedback') || 'Feedback'}
		description={s('settings.about.feedbackDescription') ||
			'Share ideas, report problems, and vote on what we build next'}
		wide
	>
		<a
			href="https://kagifeedback.org/t/kagi-news"
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex items-center gap-2 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus-visible-ring"
		>
			<IconMessage2 size={16} aria-hidden="true" />
			<span>{s('settings.about.openFeedback') || 'Open Kagi Feedback'}</span>
		</a>
	</SettingRow>

	<SettingRow
		label={s('settings.about.keyboardShortcuts') || 'Keyboard Shortcuts'}
		description={s('settings.about.keyboardDescription') ||
			'Navigate stories and categories using vim-style keyboard shortcuts'}
		wide
	>
		<button
			onclick={showKeyboardShortcuts}
			class="inline-flex items-center gap-2 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus-visible-ring"
		>
			<IconKeyboard size={16} aria-hidden="true" />
			<span>{s('settings.about.viewShortcuts') || 'View Keyboard Shortcuts'}</span>
			<kbd
				class="rounded border border-primary-200 px-1.5 py-px text-xs font-semibold text-primary-700"
				>?</kbd
			>
		</button>
	</SettingRow>

	<SettingRow
		label={s('settings.about.apiAccess') || 'API Access'}
		description={s('settings.about.apiDescription') ||
			'Access Kite news programmatically with our REST API'}
		wide
	>
		<a
			href="/api-docs"
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex items-center gap-2 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus-visible-ring"
		>
			<IconCode size={16} aria-hidden="true" />
			<span>{s('settings.about.viewApiDocs') || 'View API Documentation'}</span>
		</a>
	</SettingRow>

	<SettingRow
		label={s('settings.about.mobileApps') || 'Mobile Apps'}
		description={s('settings.about.mobileDescription') || 'Get Kite on your mobile device'}
		wide
	>
		<div class="flex flex-wrap items-center gap-3">
			<!-- iOS App Store Badge (localized + theme-aware) -->
			<a
				href="https://apps.apple.com/us/app/kagi-news/id6748314243"
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center rounded-lg transition-opacity hover:opacity-80 focus-visible-ring"
			>
				<img
					src={appStoreBadgePath}
					alt={s('settings.about.downloadIos') || 'Download on the App Store'}
					class="h-[40px] w-auto"
					style="min-width: 120px;"
				/>
			</a>

			<!-- Google Play Badge (localized) -->
			<a
				href="https://play.google.com/store/apps/details?id=com.kagi.news"
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center rounded-lg transition-opacity hover:opacity-80 focus-visible-ring"
			>
				<img
					src={googlePlayBadgePath}
					alt={s('settings.about.downloadAndroid') || 'Get it on Google Play'}
					class={googlePlayNeedsScaling ? 'h-[60px] w-auto' : 'h-[40px] w-auto'}
					style="min-width: 120px;"
				/>
			</a>
		</div>
	</SettingRow>
</SettingsSection>

<!-- Copyright -->
<p class="mt-6 border-t border-primary-100 pt-4 text-xs text-primary-600">
	© {new Date().getFullYear()} Kagi Inc.
</p>
