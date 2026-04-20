<script lang="ts">
	import type { Part, ManualIndex } from '$lib/types/manual';
	import { page } from '$app/state';
	import PagePreview from '$lib/components/PagePreview.svelte';
	import AddToCollection from '$lib/components/AddToCollection.svelte';
	import AddNote from '$lib/components/AddNote.svelte';
	import { buildRefTitleMap } from '$lib/utils/nav';
	import { isBookmarked } from '$lib/stores/bookmarks.svelte';
	import { hasNotes } from '$lib/stores/notes.svelte';
	import { partsState } from '$lib/stores/navstate.svelte';

	let { data } = $props();

	const parts = $derived(data.parts.parts as Part[]);
	const sectionIndex = $derived(data.parts.indexes.by_section as Record<string, string[]>);
	const manual = $derived(data.manual as ManualIndex);

	const logicalToPhysical = $derived.by(() => {
		const map: Record<string, number> = {};
		for (const [num, entry] of Object.entries(manual.pages)) {
			if (entry.logical_page) {
				map[entry.logical_page] = Number(num);
			}
		}
		return map;
	});

	const refTitles = $derived(buildRefTitleMap(manual.navigation));
	const sections = $derived(Object.keys(sectionIndex).sort());

	// Override store search if URL has ?q=
	let lastQ: string | null = $state(null);
	$effect(() => {
		const q = page.url.searchParams.get('q');
		if (q && q !== lastQ) {
			lastQ = q;
			partsState.search = q;
		}
	});

	let showBookmarkDialog = $state(false);
	let showNoteDialog = $state(false);

	const filtered = $derived.by(() => {
		let list: Part[] = parts;
		if (partsState.sectionFilter) {
			const namesInSection = new Set(sectionIndex[partsState.sectionFilter] ?? []);
			list = list.filter((p) => namesInSection.has(p.part_name));
		}
		if (partsState.search) {
			const q = partsState.search.toLowerCase();
			list = list.filter((p) =>
				p.part_name.toLowerCase().includes(q) ||
				p.connectors.some((c: string) => c.toLowerCase().includes(q))
			);
		}
		return list;
	});

	const selected = $derived(
		partsState.selectedName ? parts.find((p) => p.part_name === partsState.selectedName) ?? null : null
	);

	function openPreview(logicalPage: string) {
		const phys = logicalToPhysical[logicalPage];
		if (phys != null) {
			partsState.previewLogical = logicalPage;
			partsState.previewPhysical = phys;
		}
	}

	function closePreview() {
		partsState.previewLogical = null;
		partsState.previewPhysical = null;
	}
</script>

<div class="flex h-full">
	<!-- Sidebar: parts list -->
	<aside class="w-80 shrink-0 flex flex-col border-r border-slate-600">
		<div class="p-3 border-b border-slate-600 space-y-2">
			<h2 class="text-sm font-bold">Parts <span class="font-normal text-slate-400">({filtered.length})</span></h2>
			<input
				type="text"
				bind:value={partsState.search}
				placeholder="Search by name or connector..."
				class="w-full px-2 py-1 text-sm bg-slate-700 border border-slate-500 rounded focus:outline-none focus:border-slate-400"
			/>
			<div class="flex gap-1 flex-wrap">
				<button
					class="px-2 py-0.5 text-xs rounded {partsState.sectionFilter === '' ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
					onclick={() => partsState.sectionFilter = ''}
				>All</button>
				{#each sections as s}
					<button
						class="px-2 py-0.5 text-xs rounded {partsState.sectionFilter === s ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
						onclick={() => partsState.sectionFilter = s}
					>{s}</button>
				{/each}
			</div>
		</div>
		<div class="flex-1 overflow-y-auto">
			{#each filtered as part}
				<button
					class="w-full text-left px-3 py-2 text-sm border-b border-slate-700 hover:bg-slate-700 transition-colors
						{selected?.part_name === part.part_name ? 'bg-blue-900/40' : ''}"
					onclick={() => { partsState.selectedName = part.part_name; closePreview(); }}
				>
					<div class="text-slate-200">{part.part_name}</div>
					<div class="text-xs text-slate-400 mt-0.5">
						{part.connectors.join(', ')} &middot; Section {part.sections.join(', ')}
					</div>
				</button>
			{/each}
		</div>
	</aside>

	<!-- Detail panel -->
	<div class="flex-1 min-w-0 flex {partsState.previewPhysical != null ? 'flex-row' : ''}">
		<div class="{partsState.previewPhysical != null ? 'w-1/2 shrink-0 border-r border-slate-600' : 'flex-1'} overflow-y-auto p-6">
			{#if selected}
				<div class="max-w-3xl">
					<div class="flex items-center gap-2">
						<h2 class="text-xl font-bold">{selected.part_name}</h2>
						<button
							class="w-6 h-6 flex items-center justify-center rounded hover:bg-slate-600 transition-colors
								{isBookmarked('electrical-wiring-part', selected.part_name) ? 'text-yellow-400' : 'text-slate-400 hover:text-slate-300'}"
							onclick={() => showBookmarkDialog = true}
							title="Bookmark this part"
						>
							<svg class="w-4 h-4" viewBox="0 0 24 24" fill="{isBookmarked('electrical-wiring-part', selected.part_name) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
						</button>
						<button
							class="w-6 h-6 flex items-center justify-center rounded hover:bg-slate-600 transition-colors
								{hasNotes('electrical-wiring-part', selected.part_name) ? 'text-blue-400' : 'text-slate-400 hover:text-slate-300'}"
							onclick={() => showNoteDialog = true}
							title="Notes"
						>
							<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
						</button>
					</div>
					<p class="text-xs text-slate-400 mt-1">
						Section {selected.sections.join(', ')}
					</p>

					<!-- Connectors -->
					<div class="mt-6">
						<h3 class="text-sm font-semibold text-slate-300 mb-2">Connectors</h3>
						<div class="flex flex-wrap gap-1">
							{#each selected.connectors as c}
								<a
									href="/electrical-wiring/connectors?q={encodeURIComponent(c)}"
									class="px-2 py-1 text-xs rounded bg-slate-700 border border-slate-600 hover:bg-slate-600 hover:border-slate-400 font-mono"
								>{c}</a>
							{/each}
						</div>
					</div>

					<!-- Linked pages -->
					<div class="mt-6 grid grid-cols-2 gap-6">
						<div>
							<h3 class="text-sm font-semibold text-slate-300 mb-2">Circuit Diagram Pages</h3>
							{#if selected.circuit_pages.length}
								<div class="flex flex-wrap gap-1">
									{#each selected.circuit_pages as p}
										<button
											onclick={() => openPreview(p)}
											title={refTitles[p] ?? ''}
											class="px-2 py-1 text-xs rounded transition-colors
												{partsState.previewLogical === p ? 'bg-blue-600 border border-blue-500 text-white' : 'bg-slate-700 border border-slate-600 hover:bg-slate-600 hover:border-slate-400'}"
										>{p}</button>
									{/each}
								</div>
							{:else}
								<span class="text-xs text-slate-400">None</span>
							{/if}
						</div>
						<div>
							<h3 class="text-sm font-semibold text-slate-300 mb-2">Wiring Harness Pages</h3>
							{#if selected.wiring_pages.length}
								<div class="flex flex-wrap gap-1">
									{#each selected.wiring_pages as p}
										<button
											onclick={() => openPreview(p)}
											title={refTitles[p] ?? ''}
											class="px-2 py-1 text-xs rounded transition-colors
												{partsState.previewLogical === p ? 'bg-blue-600 border border-blue-500 text-white' : 'bg-slate-700 border border-slate-600 hover:bg-slate-600 hover:border-slate-400'}"
										>{p}</button>
									{/each}
								</div>
							{:else}
								<span class="text-xs text-slate-400">None</span>
							{/if}
						</div>
					</div>
				</div>
			{:else}
				<div class="flex items-center justify-center h-full text-slate-400">
					Select a part from the list
				</div>
			{/if}
		</div>

		<!-- Page preview panel -->
		{#if partsState.previewPhysical != null && partsState.previewLogical != null}
			<div class="flex-1 min-w-0">
				<PagePreview
					logicalPage={partsState.previewLogical}
					physicalPage={partsState.previewPhysical}
					pages={manual.pages}
					imageBase="/data/electrical_wiring/1994"
					onClose={closePreview}
				/>
			</div>
		{/if}
	</div>
</div>

{#if showBookmarkDialog && selected}
	<AddToCollection
		type="electrical-wiring-part"
		ref={selected.part_name}
		defaultTitle={selected.part_name}
		onClose={() => showBookmarkDialog = false}
	/>
{/if}

{#if showNoteDialog && selected}
	<AddNote
		type="electrical-wiring-part"
		ref={selected.part_name}
		defaultTitle={selected.part_name}
		onClose={() => showNoteDialog = false}
	/>
{/if}
