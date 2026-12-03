<!-- This route handles URLs like /latest/categoryId/storyIndex -->

<script lang="ts">
import Page from '../../../+page.svelte';

let { data } = $props();
</script>

<!-- Page reads its data once, at setup: remount it for each navigation's data, even within this route (KNEWS-512). -->
{#key data}
	<Page {data} />
{/key}
