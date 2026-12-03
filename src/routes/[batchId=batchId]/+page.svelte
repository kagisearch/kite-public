<!-- This route handles URLs like /batchId, /batchId/categoryId, /batchId/categoryId/storyIndex -->
<!-- It simply renders the main page component which will parse the URL -->

<script lang="ts">
import Page from '../+page.svelte';

let { data } = $props();
</script>

<!-- Page reads its data once, at setup: remount it for each navigation's data, even within this route (KNEWS-512). -->
{#key data}
	<Page {data} />
{/key}
