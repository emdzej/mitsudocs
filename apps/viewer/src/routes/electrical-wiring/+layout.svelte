<script lang="ts">
	import { page } from '$app/state';
	import BookmarksPopup from '$lib/components/BookmarksPopup.svelte';
	import NotesPopup from '$lib/components/NotesPopup.svelte';
	import { getCollections } from '$lib/stores/bookmarks.svelte';
	import { getNotes } from '$lib/stores/notes.svelte';
	import { highlightSettings, totalHighlightCount } from '$lib/stores/highlights.svelte';

	let { children } = $props();

	const tabs = [
		{ href: '/electrical-wiring', label: 'Documents' },
		{ href: '/electrical-wiring/connectors', label: 'Connectors' },
		{ href: '/electrical-wiring/parts', label: 'Parts' },
		{ href: '/electrical-wiring/fuses', label: 'Fuses & Relays' },
	];

	function isActive(href: string): boolean {
		const path: string = page.url.pathname;
		if (href === '/electrical-wiring') return path === '/electrical-wiring';
		return path.startsWith(href);
	}

	let showBookmarks = $state(false);
	let showNotes = $state(false);
	const totalBookmarks = $derived(getCollections().reduce((s, c) => s + c.items.length, 0));
	const totalNotes = $derived(getNotes().length);
	const totalHighlights = $derived(totalHighlightCount());
</script>

<div class="flex flex-col h-screen bg-slate-800 text-slate-100">
	<!-- Top nav -->
	<header class="flex items-center gap-1 px-3 py-1.5 bg-slate-900 border-b border-slate-600 shrink-0">
		<span class="text-sm font-bold mr-4 text-blue-400">MitsuDocs</span>
		{#each tabs as tab}
			<a
				href={tab.href}
				class="px-3 py-1 text-sm rounded transition-colors
					{isActive(tab.href) ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-700 hover:text-slate-200'}"
			>{tab.label}</a>
		{/each}
		<div class="flex-1"></div>
		<button
			class="px-2 py-1 text-sm rounded transition-colors relative
				{highlightSettings.visible ? 'text-yellow-400 hover:bg-slate-700' : 'text-slate-500 hover:bg-slate-700 hover:text-slate-400'}"
			onclick={() => highlightSettings.visible = !highlightSettings.visible}
			title="{highlightSettings.visible ? 'Hide' : 'Show'} highlights"
		>
			<svg class="w-4 h-4 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/>
			</svg>
			{#if totalHighlights > 0}
				<span class="absolute -top-1 -right-1 bg-yellow-500 text-black text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold">{totalHighlights}</span>
			{/if}
		</button>
		<button
			class="px-2 py-1 text-sm rounded transition-colors relative
				{showNotes ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-700 hover:text-slate-200'}"
			onclick={() => { showNotes = !showNotes; if (showNotes) showBookmarks = false; }}
			title="Notes"
		>
			<svg class="w-4 h-4 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
			</svg>
			{#if totalNotes > 0}
				<span class="absolute -top-1 -right-1 bg-blue-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">{totalNotes}</span>
			{/if}
		</button>
		<button
			class="px-2 py-1 text-sm rounded transition-colors relative
				{showBookmarks ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-700 hover:text-slate-200'}"
			onclick={() => { showBookmarks = !showBookmarks; if (showBookmarks) showNotes = false; }}
			title="Bookmarks"
		>
			<svg class="w-4 h-4 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
			</svg>
			{#if totalBookmarks > 0}
				<span class="absolute -top-1 -right-1 bg-blue-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">{totalBookmarks}</span>
			{/if}
		</button>
	</header>

	{#if showBookmarks}
		<BookmarksPopup onClose={() => showBookmarks = false} />
	{/if}

	{#if showNotes}
		<NotesPopup onClose={() => showNotes = false} />
	{/if}

	<!-- Page content -->
	<div class="flex-1 min-h-0">
		{@render children()}
	</div>
</div>
