<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import { settingsLock } from '$lib/data/settings.svelte.js';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import Toggle from './ui/Toggle.svelte';
import { IconEyeOff, IconLock, IconLockOpen } from '@tabler/icons-svelte';
import { tick } from 'svelte';

/** PIN lock and the caregiver "Simplify Interface" options, split out of Account (KNEWS-531). */

// Settings lock state
let showSetPin = $state(false);
let newPin = $state('');
let confirmPin = $state('');
let pinSetError = $state('');

// The button each step swaps in, so keyboard focus stays in Settings when the
// one it was on disappears.
let setPinButton: HTMLButtonElement | undefined = $state();
let removePinButton: HTMLButtonElement | undefined = $state();
let newPinInput: HTMLInputElement | undefined = $state();

async function focusAfterUpdate(target: () => HTMLElement | undefined) {
	await tick();
	target()?.focus();
}

async function handleSetPin() {
	if (newPin.length < 4) {
		pinSetError = s('settings.lock.tooShort') || 'PIN must be at least 4 digits.';
		return;
	}
	if (newPin !== confirmPin) {
		pinSetError = s('settings.lock.mismatch') || 'PINs do not match.';
		return;
	}
	await settingsLock.setPin(newPin);
	newPin = '';
	confirmPin = '';
	pinSetError = '';
	showSetPin = false;
	focusAfterUpdate(() => removePinButton);
}

function handleRemovePin() {
	settingsLock.removePin();
	focusAfterUpdate(() => setPinButton);
}
</script>

<!-- Settings Lock Section -->
<SettingsSection
	title={s('settings.lock.sectionTitle') || 'Settings Lock'}
	icon={IconLock}
	description={s('settings.lock.sectionDescription') ||
		"Protect settings with a PIN so they can't be changed accidentally. Once set, a PIN is required to open settings. Ideal for setting up Kagi News on a shared or managed device."}
>
	{#if settingsLock.hasPin}
		<SettingRow
			label={s('settings.lock.enabled') || 'Settings lock is enabled'}
			description={s('settings.lock.enabledDescription') || 'A PIN is required to open settings.'}
		>
			{#snippet badge()}
				<IconLock
					size={16}
					class="flex-none text-green-600 dark:text-green-400"
					aria-hidden="true"
				/>
			{/snippet}
			<button
				type="button"
				bind:this={removePinButton}
				onclick={handleRemovePin}
				class="rounded-full px-3 py-1.5 text-sm text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring dark:text-red-400 dark:hover:bg-red-900/20"
			>
				{s('settings.lock.remove') || 'Remove PIN'}
			</button>
		</SettingRow>
	{:else if showSetPin}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				handleSetPin();
			}}
			class="space-y-3 py-4 sm:max-w-sm"
		>
			<div>
				<label for="new-pin" class="mb-1 block text-sm font-bold text-primary">
					{s('settings.lock.newPin') || 'New PIN (4-6 digits)'}
				</label>
				<!-- svelte-ignore a11y_autofocus -->
				<input
					id="new-pin"
					type="password"
					inputmode="numeric"
					pattern="[0-9]*"
					maxlength="6"
					bind:this={newPinInput}
					bind:value={newPin}
					class="w-full rounded-lg border border-primary-200 bg-input-bg px-3 py-2 text-sm text-primary focus:border-purple-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
					autofocus
				/>
			</div>
			<div>
				<label for="confirm-pin" class="mb-1 block text-sm font-bold text-primary">
					{s('settings.lock.confirmPin') || 'Confirm PIN'}
				</label>
				<input
					id="confirm-pin"
					type="password"
					inputmode="numeric"
					pattern="[0-9]*"
					maxlength="6"
					bind:value={confirmPin}
					class="w-full rounded-lg border border-primary-200 bg-input-bg px-3 py-2 text-sm text-primary focus:border-purple-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
				/>
			</div>
			{#if pinSetError}
				<p class="text-sm text-red-600 dark:text-red-400">{pinSetError}</p>
			{/if}
			<div class="flex gap-2 pt-1">
				<button
					type="button"
					onclick={() => {
						showSetPin = false;
						newPin = '';
						confirmPin = '';
						pinSetError = '';
						focusAfterUpdate(() => setPinButton);
					}}
					class="rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
				>
					{s('ui.cancel') || 'Cancel'}
				</button>
				<button
					type="submit"
					class="rounded-full bg-primary-850 px-4 py-1.5 text-sm text-primary-25 transition-colors hover:bg-purple-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
				>
					{s('settings.lock.setPin') || 'Set PIN'}
				</button>
			</div>
		</form>
	{:else}
		<div class="py-4">
			<button
				type="button"
				bind:this={setPinButton}
				onclick={() => {
					showSetPin = true;
					focusAfterUpdate(() => newPinInput);
				}}
				class="inline-flex items-center gap-2 rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
			>
				<IconLockOpen size={16} aria-hidden="true" />
				{s('settings.lock.enable') || 'Set a PIN Lock'}
			</button>
		</div>
	{/if}
</SettingsSection>

{#if settingsLock.hasPin}
	<!-- Managed mode options -->
	<SettingsSection
		title={s('settings.lock.managedOptions') || 'Simplify Interface'}
		icon={IconEyeOff}
		description={s('settings.lock.managedOptionsDescription') ||
			'Optionally hide buttons and features to create a cleaner reading experience. For example, when setting up Kagi News for a child or an older relative who just wants to read the news without distractions.'}
	>
		{#each [{ key: 'hideFontSize', labelKey: 'settings.lock.hideFontSize', fallback: 'Hide Font Size shortcut' }, { key: 'hideTimeTravel', labelKey: 'settings.lock.hideTimeTravel', fallback: 'Hide Time Travel' }, { key: 'hideSearch', labelKey: 'settings.lock.hideSearch', fallback: 'Hide Search' }, { key: 'hideChaosIndex', labelKey: 'settings.lock.hideChaosIndex', fallback: 'Hide Chaos Index' }, { key: 'hideShareButton', labelKey: 'settings.lock.hideShareButton', fallback: 'Hide Share button' }, { key: 'hideReportButton', labelKey: 'settings.lock.hideReportButton', fallback: 'Hide Report button' }, { key: 'hideCorrections', labelKey: 'settings.lock.hideCorrections', fallback: 'Hide correction history', defaultValue: true }, { key: 'disableKeyboardShortcuts', labelKey: 'settings.lock.disableKeyboardShortcuts', fallback: 'Disable keyboard shortcuts' }] as option}
			{@const active =
				settingsLock.managed[option.key] ??
				('defaultValue' in option ? option.defaultValue : false)}
			<SettingRow label={s(option.labelKey) || option.fallback} for="managed-{option.key}">
				<Toggle
					id="managed-{option.key}"
					checked={active}
					onChange={(checked) => settingsLock.setManagedOption(option.key, checked)}
				/>
			</SettingRow>
		{/each}
	</SettingsSection>
{/if}
