<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import { downloadSettingsBackup, handleSettingsImport } from '$lib/client/settings-backup';
import { syncManager } from '$lib/client/sync-manager';
import { safeGetItem, safeSetItem } from '$lib/client/utils/safe-storage';
import SyncSetupModal from './SyncSetupModal.svelte';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import Toggle from './ui/Toggle.svelte';
import {
	IconAlertCircle,
	IconArrowLeft,
	IconCircleCheck,
	IconCloud,
	IconDatabase,
	IconDownload,
	IconLoader2,
	IconTrash,
	IconUpload,
} from '@tabler/icons-svelte';
import { IconLock } from '@tabler/icons-svelte';
import { getContext } from 'svelte';

// Get session from context
const session = getContext<ClientSession>('session');

// Sync toggle states
let syncSettings = $state(safeGetItem('syncSettings') !== 'false');
let syncReadHistory = $state(safeGetItem('syncReadHistory') !== 'false');
let isSyncingSettings = $state(false);
let isSyncingHistory = $state(false);

// Clear data states
let isClearing = $state(false);
let clearSuccess = $state(false);
let clearError = $state<string | null>(null);
let showClearConfirm = $state(false);

// Export data states
let isExporting = $state(false);
let exportError = $state<string | null>(null);

// Import data states
let isImporting = $state(false);
let importResult = $state<{ success: boolean; message: string } | null>(null);

// Sync setup wizard state
let showSyncSetup = $state(false);
let remoteSettingsForWizard = $state<Array<{ settingKey: string; settingValue: unknown }>>([]);

// Toggle sync settings
async function toggleSyncSettings() {
	syncSettings = !syncSettings;
	safeSetItem('syncSettings', syncSettings.toString());

	if (syncSettings && session?.loggedIn && session?.id) {
		const setupDone = safeGetItem(`syncSetupCompleted_${session.id}`);

		if (!setupDone) {
			// Check if remote has existing settings
			isSyncingSettings = true;
			try {
				const response = await fetch('/api/sync?since=1970-01-01T00:00:00Z', {
					credentials: 'include',
				});
				if (response.ok) {
					const data = await response.json();
					if (data.settings && data.settings.length > 0) {
						// Remote has settings — show wizard
						remoteSettingsForWizard = data.settings;
						isSyncingSettings = false;
						showSyncSetup = true;
						return;
					}
				}
			} catch {
				// If check fails, fall through to normal push
			} finally {
				isSyncingSettings = false;
			}
		}

		// No remote settings or setup already done — just push
		isSyncingSettings = true;
		try {
			await syncManager.sync(true, true);
			if (session?.id) safeSetItem(`syncSetupCompleted_${session.id}`, 'true');
		} finally {
			isSyncingSettings = false;
		}
	}
}

function onSyncSetupComplete() {
	showSyncSetup = false;
	if (session?.id) safeSetItem(`syncSetupCompleted_${session.id}`, 'true');
}

function onSyncSetupClose() {
	// User cancelled — revert the toggle
	showSyncSetup = false;
	syncSettings = false;
	safeSetItem('syncSettings', 'false');
}

// Toggle read history sync
async function toggleSyncReadHistory() {
	const wasEnabled = syncReadHistory;
	syncReadHistory = !syncReadHistory;
	safeSetItem('syncReadHistory', syncReadHistory.toString());

	if (syncReadHistory && !wasEnabled && session?.loggedIn && session?.id) {
		// If turning ON, sync both local and remote data
		isSyncingHistory = true;
		try {
			await syncManager.onReadHistorySyncEnabled();
		} finally {
			isSyncingHistory = false;
		}
	}
	// When turning OFF, don't reset sequence - just pause syncing
}

// Clear all synced data
async function clearAllData() {
	if (!session?.loggedIn || !session?.id) {
		clearError =
			s('settings.sync.clear.errorNotLoggedIn') || 'You must be logged in to clear synced data';
		showClearConfirm = false;
		return;
	}

	showClearConfirm = false;

	isClearing = true;
	clearError = null;
	clearSuccess = false;

	try {
		// Auto-download a backup before clearing
		downloadSettingsBackup();

		const response = await fetch('/api/sync/clear', {
			method: 'POST',
			credentials: 'include',
			headers: {
				'Content-Type': 'application/json',
			},
		});

		if (!response.ok) {
			throw new Error(
				(s('settings.sync.clear.errorFailed') || 'Failed to clear data') +
					`: ${response.statusText}`,
			);
		}

		clearSuccess = true;

		// Reset sync states
		syncSettings = false;
		syncReadHistory = false;
		safeSetItem('syncSettings', 'false');
		safeSetItem('syncReadHistory', 'false');

		// Clear local sync metadata
		if (session?.id) {
			localStorage.removeItem(`lastSync_${session.id}`);
			localStorage.removeItem(`lastReadHistorySequence_${session.id}_${syncManager.deviceId}`);
			localStorage.removeItem(`kite_initial_sync_complete_${session.id}`);
		}
	} catch (error) {
		console.error('Failed to clear data:', error);
		clearError =
			error instanceof Error
				? error.message
				: s('settings.sync.clear.errorFailed') || 'Failed to clear data';
	} finally {
		isClearing = false;
	}
}

// Import settings from backup file
async function importSettings() {
	isImporting = true;
	importResult = null;
	try {
		importResult = await handleSettingsImport();
	} finally {
		isImporting = false;
	}
}

// Reset to default view
function resetView() {
	showClearConfirm = false;
	clearSuccess = false;
	clearError = null;
}

// Export synced data
async function exportData() {
	if (!session?.loggedIn || !session?.id) {
		exportError =
			s('settings.sync.export.errorNotLoggedIn') || 'You must be logged in to export synced data';
		return;
	}

	isExporting = true;
	exportError = null;

	try {
		const response = await fetch('/api/sync/export', {
			method: 'GET',
			credentials: 'include',
			headers: {
				'Content-Type': 'application/json',
			},
		});

		if (!response.ok) {
			throw new Error(s('settings.sync.export.errorFailed') || 'Failed to export data');
		}

		const data = await response.json();

		// Create a blob and download it
		const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `kagi-news-sync-data-${new Date().toISOString().split('T')[0]}.json`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	} catch (error) {
		console.error('Failed to export data:', error);
		exportError =
			error instanceof Error
				? error.message
				: s('settings.sync.export.errorFailed') || 'Failed to export data';
	} finally {
		isExporting = false;
	}
}
</script>

<div>
	<!-- Sync Section -->
	<SettingsSection title={s('settings.sync.toggles.title') || 'Sync Preferences'} icon={IconCloud}>
		<p class="text-xs leading-[1.6] whitespace-pre-line text-primary-600">
			{s('settings.sync.info.description') ||
				'Kagi News can sync your settings and read history across all your devices. This data is stored securely on Kagi servers and associated with your account.\n\nYour synced data is not used for any other purpose, not shared with anyone, and is solely stored to provide the sync service to you. You have full control over what gets synced and can delete your data at any time.'}
		</p>

		{#if session?.loggedIn && session?.id}
			<div class="mt-1">
				<!-- Settings Sync -->
				<SettingRow
					label={s('settings.sync.settings.label') || 'Sync Settings'}
					description={s('settings.sync.settings.description') ||
						'Font size, story count, and other preferences'}
					for="sync-settings-toggle"
					labelId="label-sync-settings"
				>
					{#snippet badge()}
						{#if isSyncingSettings}
							<IconLoader2 class="h-4 w-4 animate-spin text-yellow-600" aria-hidden="true" />
						{/if}
					{/snippet}
					<span
						class="inline-flex"
						title={!syncSettings
							? s('settings.sync.settings.enableInfo') ||
								'When enabled, your current settings will be uploaded and shared across all your devices'
							: ''}
					>
						<Toggle
							id="sync-settings-toggle"
							checked={syncSettings}
							labelledby="label-sync-settings"
							disabled={isSyncingSettings}
							onChange={() => toggleSyncSettings()}
						/>
					</span>
				</SettingRow>

				<!-- Read History Sync -->
				<SettingRow
					label={s('settings.sync.readHistory.label') || 'Sync Read History'}
					description={s('settings.sync.readHistory.description') ||
						"Stories you've read across all categories"}
					for="sync-history-toggle"
					labelId="label-sync-history"
				>
					{#snippet badge()}
						{#if isSyncingHistory}
							<IconLoader2 class="h-4 w-4 animate-spin text-yellow-600" aria-hidden="true" />
						{/if}
					{/snippet}
					<span
						class="inline-flex"
						title={!syncReadHistory
							? s('settings.sync.readHistory.enableInfo') ||
								'When enabled, your read history will be uploaded and synced across all your devices'
							: ''}
					>
						<Toggle
							id="sync-history-toggle"
							checked={syncReadHistory}
							labelledby="label-sync-history"
							disabled={isSyncingHistory}
							onChange={() => toggleSyncReadHistory()}
						/>
					</span>
				</SettingRow>
			</div>

			<!-- Mobile App Note -->
			<div class="mt-2 rounded-xl border border-primary-100 bg-primary-50 p-4">
				<p class="text-sm text-primary-600">
					<strong class="text-primary">{s('settings.sync.mobileApp.title') || 'Note:'}</strong>
					{' '}
					{s('settings.sync.mobileApp.description') ||
						"Native iOS and Android apps currently do not support syncing. Sync works on web browsers (including PWA). We'll be adding native app support soon."}
				</p>
			</div>
		{:else}
			<!-- Not Logged In Message -->
			<div class="mt-4 rounded-xl border border-primary-100 bg-primary-50 p-6 text-center">
				<IconLock size={40} stroke={1.5} class="mx-auto text-primary-400" aria-hidden="true" />
				<h4 class="mt-2 text-sm font-bold text-primary">
					{s('settings.sync.notLoggedIn.title') || 'Sign In Required'}
				</h4>
				<p class="mt-1 text-sm text-primary-600">
					{s('settings.sync.notLoggedIn.description') ||
						'Sign in to your Kagi account to sync your settings and read history across devices.'}
				</p>
				<div class="mt-4">
					<a
						href="https://kagi.com/signin"
						class="inline-flex items-center rounded-full bg-primary-850 px-4 py-1.5 text-sm text-primary-25 transition-colors hover:bg-purple-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
					>
						{s('settings.sync.notLoggedIn.signIn') || 'Sign In'}
					</a>
				</div>
			</div>
		{/if}
	</SettingsSection>

	{#if session?.loggedIn && session?.id}
		<!-- Clear Data Section -->
		<SettingsSection
			title={s('settings.sync.clear.title') || 'Data Management'}
			icon={IconDatabase}
		>
			{#if isClearing}
				<!-- Loading state -->
				<div class="flex flex-col items-center justify-center gap-3 py-8">
					<IconLoader2 size={28} class="animate-spin text-primary-600" aria-hidden="true" />
					<p class="text-sm text-primary-600">
						{s('settings.sync.clear.deleting') || 'Deleting your data...'}
					</p>
				</div>
			{:else if showClearConfirm}
				<!-- Confirmation view -->
				<div class="mt-3 space-y-3 rounded-xl border border-primary-100 bg-primary-50 p-4">
					<p class="text-sm font-bold text-primary">
						{s('settings.sync.clear.confirmTitle') || 'Delete All Synced Data?'}
					</p>
					<p class="text-sm text-primary-700">
						{s('settings.sync.clear.confirmMessage') ||
							'This will permanently delete all your synced settings and read history from Kagi servers. Your local data will remain intact.'}
					</p>
					<p class="text-xs text-red-600 dark:text-red-400">
						{s('settings.sync.clear.confirmWarning') || 'This action cannot be undone.'}
					</p>
					<div class="flex flex-wrap gap-2 pt-1">
						<button
							type="button"
							onclick={() => (showClearConfirm = false)}
							class="rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
						>
							{s('ui.cancel') || 'Cancel'}
						</button>
						<button
							type="button"
							onclick={clearAllData}
							class="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-1.5 text-sm text-white transition-colors hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
						>
							<IconTrash size={14} aria-hidden="true" />
							{s('settings.sync.clear.confirmButton') || 'Delete'}
						</button>
					</div>
				</div>
			{:else if clearSuccess}
				<!-- Success message -->
				<div class="space-y-3 py-3">
					<div class="flex items-center gap-2 text-green-600 dark:text-green-400">
						<IconCircleCheck size={20} class="flex-none" aria-hidden="true" />
						<p class="text-sm">
							{s('settings.sync.clear.success') || 'All synced data has been deleted successfully.'}
						</p>
					</div>
					<button
						type="button"
						onclick={resetView}
						class="inline-flex items-center gap-1.5 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
					>
						<IconArrowLeft size={14} aria-hidden="true" />
						{s('ui.back') || 'Back'}
					</button>
				</div>
			{:else if clearError}
				<!-- Error message -->
				<div class="space-y-3 py-3">
					<div class="flex items-start gap-2">
						<IconAlertCircle
							size={20}
							class="mt-0.5 flex-none text-red-600 dark:text-red-400"
							aria-hidden="true"
						/>
						<p class="text-sm text-red-600 dark:text-red-400">
							{clearError}
						</p>
					</div>
					<button
						type="button"
						onclick={resetView}
						class="inline-flex items-center gap-1.5 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
					>
						<IconArrowLeft size={14} aria-hidden="true" />
						{s('ui.back') || 'Back'}
					</button>
				</div>
			{:else}
				<!-- Default view -->
				<p class="text-xs leading-[1.6] text-primary-600">
					{s('settings.sync.clear.description') ||
						'You are in control of your data. Export or delete your cloud data at any time. Deletion does not affect local data.'}
				</p>

				<div class="mt-4 flex flex-wrap gap-2">
					<button
						type="button"
						onclick={exportData}
						disabled={isExporting}
						class="inline-flex items-center gap-2 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50"
					>
						{#if isExporting}
							<IconLoader2 size={16} class="animate-spin" aria-hidden="true" />
							{s('settings.sync.export.exporting') || 'Exporting...'}
						{:else}
							<IconDownload size={16} aria-hidden="true" />
							{s('settings.sync.export.button') || 'Export Data'}
						{/if}
					</button>

					<button
						type="button"
						onclick={importSettings}
						disabled={isImporting}
						class="inline-flex items-center gap-2 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50"
					>
						{#if isImporting}
							<IconLoader2 size={16} class="animate-spin" aria-hidden="true" />
							{s('settings.sync.import.importing') || 'Importing...'}
						{:else}
							<IconUpload size={16} aria-hidden="true" />
							{s('settings.sync.import.button') || 'Import Settings'}
						{/if}
					</button>

					<button
						type="button"
						onclick={() => (showClearConfirm = true)}
						class="inline-flex items-center gap-2 rounded-full border border-red-600 px-4 py-1.5 text-sm text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring dark:border-red-400 dark:text-red-400 dark:hover:bg-red-900/20"
					>
						<IconTrash size={16} aria-hidden="true" />
						{s('settings.sync.clear.button') || 'Clear All Synced Data'}
					</button>
				</div>

				{#if exportError}
					<div class="mt-3 text-sm text-red-600 dark:text-red-400">
						{exportError}
					</div>
				{/if}

				{#if importResult}
					<div
						class="mt-3 text-sm {importResult.success
							? 'text-green-600 dark:text-green-400'
							: 'text-red-600 dark:text-red-400'}"
					>
						{importResult.message}
					</div>
				{/if}
			{/if}
		</SettingsSection>
	{/if}
</div>

<SyncSetupModal
	isOpen={showSyncSetup}
	onClose={onSyncSetupClose}
	onComplete={onSyncSetupComplete}
	remoteSettings={remoteSettingsForWizard}
/>
