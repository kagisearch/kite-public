<script lang="ts" generics="T extends string">
/**
 * A single choice where each option needs a sentence to explain it: radio
 * rows with the description always visible, instead of a dropdown whose
 * options are only explained in a tooltip (KNEWS-531).
 */
let {
	value,
	options,
	name,
	labelledby,
	onChange,
}: {
	value: T;
	options: { value: T; label: string; description?: string }[];
	/** Radio group name, unique on the page. */
	name: string;
	labelledby?: string;
	onChange: (value: T) => void;
} = $props();
</script>

<div
	class="divide-y divide-primary-100 overflow-hidden rounded-xl border border-primary-200"
	role="radiogroup"
	aria-labelledby={labelledby}
>
	{#each options as option (option.value)}
		{@const selected = option.value === value}
		<div class="transition-colors {selected ? 'bg-primary-50' : 'bg-input-bg'}">
			<label
				class="flex cursor-pointer items-start gap-3 px-4 py-3 {selected
					? ''
					: 'hover:bg-primary-50'}"
			>
				<input
					type="radio"
					{name}
					value={option.value}
					checked={selected}
					onchange={() => onChange(option.value)}
					class="mt-0.5 h-4 w-4 flex-none cursor-pointer accent-purple-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
				/>
				<span class="min-w-0">
					<span class="block text-sm font-bold text-primary">{option.label}</span>
					{#if option.description}
						<span class="mt-0.5 block text-xs leading-[1.6] text-primary-600">
							{option.description}
						</span>
					{/if}
				</span>
			</label>
		</div>
	{/each}
</div>
