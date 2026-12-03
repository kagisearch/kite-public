<script lang="ts">
import { s } from '$lib/client/localization.svelte';
import Tooltip from '$lib/components/Tooltip.svelte';
import type { SectionConfig } from '$lib/constants/sections';
import { sections } from '$lib/stores/sections.svelte.js';
import SettingsSection from '../ui/SettingsSection.svelte';
import Toggle from '../ui/Toggle.svelte';
import { IconCheck, IconGripVertical, IconListDetails } from '@tabler/icons-svelte';
import { dragHandle, dragHandleZone } from 'svelte-dnd-action';
import { flip } from 'svelte/animate';

// Props
interface Props {
	/** Settings shows the list as a titled section; onboarding brings its own heading. */
	showHeader?: boolean;
	showResetButton?: boolean;
}

let { showHeader = true, showResetButton = true }: Props = $props();

// Sections State
let sectionItems = $state<(SectionConfig & { id: string })[]>([]);
const flipDurationMs = 200;
let showResetConfirmation = $state(false);

// Initialize sections when store changes
$effect(() => {
	sectionItems = sections.list
		.sort((a, b) => a.order - b.order)
		.map((section) => ({ ...section, id: section.id }));
});

function handleSectionConsider(e: CustomEvent) {
	sectionItems = e.detail.items;
}

function handleSectionFinalize(e: CustomEvent) {
	sectionItems = e.detail.items;
	updateSectionOrder();
}

function updateSectionOrder() {
	sectionItems.forEach((section, index) => {
		sections.setOrder(section.id, index + 1);
	});
}

function toggleSection(sectionId: string) {
	sections.toggleSection(sectionId);
}

function resetToDefaults() {
	sections.reset();
	showResetConfirmation = true;
	setTimeout(() => {
		showResetConfirmation = false;
	}, 1000);
}

function getSectionName(id: string): string {
	const key = `section.${id}`;
	return s(key) || id.charAt(0).toUpperCase() + id.slice(1);
}

// Settings lists the sections as hairline-divided rows, like every other
// setting; onboarding keeps its cards. The row background keeps the dragged
// copy opaque.
const rowClass = $derived(
	showHeader
		? 'flex items-center justify-between gap-4 border-b border-primary-100 bg-modal-bg py-3 last:border-b-0'
		: 'flex items-center justify-between rounded-lg border border-primary-100 bg-white p-3 transition-colors hover:bg-primary-50 dark:bg-graphite-850',
);
</script>

{#snippet toggleAll()}
	<button
		class="flex-none rounded text-sm text-accent-links focus-visible-ring {showHeader
			? ''
			: 'me-2'}"
		onclick={() => sectionItems.map((section) => sections.toggleSection(section.id))}
		aria-label={s('settings.sections.toggleAll.aria') || 'Toggle all article sections on or off'}
	>
		{s('settings.sections.toggleAll') || 'Toggle All'}
	</button>
{/snippet}

{#snippet list()}
	<div
		class={showHeader ? '' : 'space-y-2'}
		use:dragHandleZone={{
			items: sectionItems,
			flipDurationMs,
			type: 'section',
			delayTouchStart: true,
			dropTargetStyle: {
				outline: 'rgba(59, 130, 246, 0.5) solid 2px',
				outlineOffset: '-1px',
				borderRadius: '0.5rem',
			},
		}}
		onconsider={handleSectionConsider}
		onfinalize={handleSectionFinalize}
	>
		{#each sectionItems as section (section.id)}
			<div animate:flip={{ duration: flipDurationMs }} class={rowClass}>
				<div class="flex min-w-0 items-center gap-3">
					<!-- Drag Handle (keyboard: Enter/Space to grab, arrows to move, Enter/Space to drop) -->
					<!-- Using div instead of button because button's native Enter/Space handling conflicts with dragHandle -->
					<div
						role="button"
						tabindex="0"
						class="cursor-grab touch-manipulation rounded p-1 text-primary-400 focus-visible-ring hover:text-primary-600 active:cursor-grabbing"
						use:dragHandle
						aria-label={s('settings.sections.dragHandle.aria') ||
							`Reorder ${getSectionName(section.id)} section. Press Enter to grab, arrow keys to move, Enter to drop.`}
						aria-roledescription="sortable"
					>
						<IconGripVertical size={16} aria-hidden="true" />
					</div>

					<!-- Section Name -->
					<span
						class="text-sm {showHeader ? 'font-bold text-primary' : 'font-medium text-primary-700'}"
					>
						{getSectionName(section.id)}
					</span>
				</div>

				<!-- Toggle Switch -->
				{#if section.id === 'sources'}
					<Tooltip
						text={s('settings.sections.sourcesRequired') ||
							'Sources are always shown to maintain transparency and credibility'}
						position="left"
					>
						<Toggle
							checked={true}
							onChange={() => {}}
							label={`${getSectionName(section.id)} (always enabled)`}
							disabled
						/>
					</Tooltip>
				{:else}
					<Toggle
						checked={section.enabled}
						onChange={() => toggleSection(section.id)}
						label={`${s('settings.sections.switch') || 'Enable/disable'} ${getSectionName(section.id)}`}
					/>
				{/if}
			</div>
		{/each}
	</div>
{/snippet}

{#snippet resetButton()}
	<div class="mt-4">
		{#if showResetConfirmation}
			<span class="flex items-center gap-2 py-1.5 text-sm text-green-600 dark:text-green-400">
				<IconCheck size={16} aria-hidden="true" />
				{s('settings.sections.orderReset') || 'Order reset!'}
			</span>
		{:else}
			<button
				onclick={resetToDefaults}
				class="rounded-full border border-primary-400 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary-50 focus-visible-ring"
				aria-label={s('settings.sections.resetOrder.aria') ||
					'Reset all sections to default order and visibility'}
			>
				{s('settings.sections.resetOrder') || 'Reset to Default Order'}
			</button>
		{/if}
	</div>
{/snippet}

{#if showHeader}
	<SettingsSection
		title={s('settings.sections.title') || 'Article Sections'}
		icon={IconListDetails}
		description={s('settings.sections.instructions') ||
			'Drag to reorder sections. Toggle to enable/disable.'}
		actions={toggleAll}
	>
		{@render list()}

		{#if showResetButton}
			{@render resetButton()}
		{/if}
	</SettingsSection>
{:else}
	<div>
		<div class="mb-3 flex items-center justify-between">
			<p class="text-xs text-primary-600">
				{s('settings.sections.instructions') ||
					'Drag to reorder sections. Toggle to enable/disable.'}
			</p>

			{@render toggleAll()}
		</div>

		{@render list()}

		{#if showResetButton}
			{@render resetButton()}
		{/if}
	</div>
{/if}
