<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	onMount(() => {
		goto('/electrical-wiring', { replaceState: true });
	});
</script>

<div class="flex items-center justify-center h-screen bg-slate-800 text-slate-400">
	Loading...
</div>
