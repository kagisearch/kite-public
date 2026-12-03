<!-- This route handles URLs like /world/202510191 (category with encoded batch, no article) -->

<script lang="ts">
import Page from '../../+page.svelte';

let { data } = $props();
</script>

<!-- Page reads its data once, at setup: remount it for each navigation's data, even within this route (KNEWS-512). -->
{#key data}
	<Page {data} />
{/key}
