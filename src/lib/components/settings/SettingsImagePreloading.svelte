<script lang="ts">
import { imagePreloadingService } from '$lib/services/imagePreloadingService';
import { preloadingConfig } from '$lib/stores/preloadingConfig.svelte';
import SettingRow from './ui/SettingRow.svelte';
import SettingsSection from './ui/SettingsSection.svelte';
import Toggle from './ui/Toggle.svelte';
import { IconDatabase, IconPhoto } from '@tabler/icons-svelte';

// Get current cache stats
let cacheStats = $state(imagePreloadingService.getCacheStats());

// Update cache stats periodically
let statsInterval: ReturnType<typeof setInterval>;
$effect(() => {
	statsInterval = setInterval(() => {
		cacheStats = imagePreloadingService.getCacheStats();
	}, 1000);

	return () => clearInterval(statsInterval);
});
</script>

<SettingsSection title="Image Preloading (Debug)" icon={IconPhoto}>
	<SettingRow label="Enable image preloading" for="preloading-enabled">
		<Toggle
			id="preloading-enabled"
			checked={preloadingConfig.enabled}
			onChange={(checked) => preloadingConfig.setEnabled(checked)}
		/>
	</SettingRow>

	<SettingRow
		label="Enable on mobile devices"
		description="May increase data usage"
		for="preloading-mobile"
	>
		<Toggle
			id="preloading-mobile"
			checked={preloadingConfig.enableOnMobile}
			onChange={(checked) => preloadingConfig.setEnableOnMobile(checked)}
		/>
	</SettingRow>

	<SettingRow label="Category preload delay (ms)" for="category-delay" wide>
		<div class="flex w-full items-center gap-3 @2xl:w-64">
			<input
				id="category-delay"
				type="range"
				min="0"
				max="2000"
				step="100"
				value={preloadingConfig.categoryPreloadDelay}
				oninput={(e) => preloadingConfig.setCategoryPreloadDelay(parseInt(e.currentTarget.value))}
				aria-valuemin="0"
				aria-valuemax="2000"
				aria-valuenow={preloadingConfig.categoryPreloadDelay}
				aria-valuetext="{preloadingConfig.categoryPreloadDelay} milliseconds"
				class="min-w-0 flex-1 accent-purple-600"
			/>
			<span class="w-16 flex-none text-end text-xs text-primary-600 tabular-nums">
				{preloadingConfig.categoryPreloadDelay}ms
			</span>
		</div>
	</SettingRow>

	<!-- Preload Timeout (Desktop only) -->
	<SettingRow
		label="Desktop preload timeout (ms)"
		description="Cancels slow downloads after this time"
		for="preload-timeout"
		wide
	>
		<div class="flex w-full items-center gap-3 @2xl:w-64">
			<input
				id="preload-timeout"
				type="range"
				min="0"
				max="5000"
				step="500"
				value={preloadingConfig.preloadTimeout}
				oninput={(e) => preloadingConfig.setPreloadTimeout(parseInt(e.currentTarget.value))}
				aria-valuemin="0"
				aria-valuemax="5000"
				aria-valuenow={preloadingConfig.preloadTimeout}
				aria-valuetext={preloadingConfig.preloadTimeout === 0
					? 'Disabled'
					: `${preloadingConfig.preloadTimeout} milliseconds`}
				class="min-w-0 flex-1 accent-purple-600"
			/>
			<span class="w-16 flex-none text-end text-xs text-primary-600 tabular-nums">
				{preloadingConfig.preloadTimeout === 0
					? 'Disabled'
					: `${preloadingConfig.preloadTimeout}ms`}
			</span>
		</div>
	</SettingRow>

	<SettingRow label="Enable debug logging" for="debug-logging">
		<Toggle
			id="debug-logging"
			checked={preloadingConfig.debugLogging}
			onChange={(checked) => preloadingConfig.setDebugLogging(checked)}
		/>
	</SettingRow>
</SettingsSection>

<SettingsSection title="Cache Statistics" icon={IconDatabase}>
	<dl class="text-sm">
		<div class="flex justify-between gap-4 border-b border-primary-100 py-3">
			<dt class="text-primary-700">Cached images:</dt>
			<dd class="font-mono text-primary">{cacheStats.cachedCount}</dd>
		</div>
		<div class="flex justify-between gap-4 border-b border-primary-100 py-3">
			<dt class="text-primary-700">Downloading:</dt>
			<dd class="font-mono text-primary">{cacheStats.downloadingCount}</dd>
		</div>
		<div class="flex justify-between gap-4 border-b border-primary-100 py-3">
			<dt class="text-primary-700">Active preloads:</dt>
			<dd class="font-mono text-primary">{cacheStats.downloadingCount || 0}</dd>
		</div>
	</dl>

	<!-- Clear Cache Button -->
	<button
		onclick={() => {
			imagePreloadingService.clearCache();
			cacheStats = imagePreloadingService.getCacheStats();
		}}
		class="mt-4 rounded-full bg-red-600 px-4 py-1.5 text-sm text-white transition-colors hover:bg-red-700 focus-visible-ring"
	>
		Clear Image Cache
	</button>
</SettingsSection>
