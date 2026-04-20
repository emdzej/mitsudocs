<script lang="ts">
	import type { Connector, ConnectorPinout, ManualIndex } from '$lib/types/manual';
	import { page } from '$app/state';
	import PagePreview from '$lib/components/PagePreview.svelte';
	import AddToCollection from '$lib/components/AddToCollection.svelte';
	import AddNote from '$lib/components/AddNote.svelte';
	import { buildRefTitleMap } from '$lib/utils/nav';
	import { isBookmarked } from '$lib/stores/bookmarks.svelte';
	import { hasNotes } from '$lib/stores/notes.svelte';
	import { connState } from '$lib/stores/navstate.svelte';

	let { data } = $props();

	const connectors = $derived(data.connectors.connectors as Connector[]);
	const pinouts = $derived(data.pinouts.connectors as Record<string, ConnectorPinout>);
	const manual = $derived(data.manual as ManualIndex);

	// Build logical -> physical lookup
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

	// Sections for filter
	const sections = $derived([...new Set(connectors.map((c) => c.section))].sort());

	// Override store search if URL has ?q=
	let lastQ: string | null = $state(null);
	$effect(() => {
		const q = page.url.searchParams.get('q');
		if (q && q !== lastQ) {
			lastQ = q;
			connState.search = q;
		}
	});

	let showBookmarkDialog = $state(false);
	let showNoteDialog = $state(false);

	const filtered = $derived.by(() => {
		let list: Connector[] = connectors;
		if (connState.sectionFilter) {
			list = list.filter((c) => c.section === connState.sectionFilter);
		}
		if (connState.search) {
			const q = connState.search.toLowerCase();
			list = list.filter((c) =>
				c.connector_no.toLowerCase().includes(q) ||
				c.parts_name.toLowerCase().includes(q)
			);
		}
		return list;
	});

	const selected = $derived(
		connState.selectedNo ? connectors.find((c) => c.connector_no === connState.selectedNo) ?? null : null
	);

	const selectedPinout = $derived.by(() => {
		if (!selected) return null;
		return pinouts[selected.connector_no] ?? null;
	});

	function openPreview(logicalPage: string) {
		const phys = logicalToPhysical[logicalPage];
		if (phys != null) {
			connState.previewLogical = logicalPage;
			connState.previewPhysical = phys;
		}
	}

	function closePreview() {
		connState.previewLogical = null;
		connState.previewPhysical = null;
	}

	// Wire colour display helper
	const COLOUR_MAP: Record<string, string> = {
		B: 'Black', W: 'White', R: 'Red', G: 'Green',
		Y: 'Yellow', L: 'Blue', O: 'Orange', P: 'Pink',
		V: 'Violet', Br: 'Brown', Lg: 'Light Green',
		Sb: 'Sky Blue', Gr: 'Grey',
	};

	function wireColourLabel(code: string | null): string {
		if (!code) return '—';
		return code.split('-').map(c => COLOUR_MAP[c] ?? c).join(' / ');
	}
</script>

<div class="flex h-full">
	<!-- Sidebar: connector list -->
	<aside class="w-80 shrink-0 flex flex-col border-r border-slate-600">
		<div class="p-3 border-b border-slate-600 space-y-2">
			<h2 class="text-sm font-bold">Connectors <span class="font-normal text-slate-400">({filtered.length})</span></h2>
			<input
				type="text"
				bind:value={connState.search}
				placeholder="Search by number or part name..."
				class="w-full px-2 py-1 text-sm bg-slate-700 border border-slate-500 rounded focus:outline-none focus:border-slate-400"
			/>
			<div class="flex gap-1 flex-wrap">
				<button
					class="px-2 py-0.5 text-xs rounded {connState.sectionFilter === '' ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
					onclick={() => connState.sectionFilter = ''}
				>All</button>
				{#each sections as s}
					<button
						class="px-2 py-0.5 text-xs rounded {connState.sectionFilter === s ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
						onclick={() => connState.sectionFilter = s}
					>{s}</button>
				{/each}
			</div>
		</div>
		<div class="flex-1 overflow-y-auto">
			{#each filtered as connector}
				<button
					class="w-full text-left px-3 py-2 text-sm border-b border-slate-700 hover:bg-slate-700 transition-colors
						{selected?.connector_no === connector.connector_no ? 'bg-blue-900/40' : ''}"
					onclick={() => { connState.selectedNo = connector.connector_no; connState.showPinout = false; closePreview(); }}
				>
					<div class="flex items-baseline gap-2">
						<span class="font-mono font-bold text-slate-200">{connector.connector_no}</span>
						<span class="text-xs text-slate-400">Section {connector.section}</span>
					</div>
					<div class="text-xs text-slate-400 truncate mt-0.5">{connector.parts_name}</div>
				</button>
			{/each}
		</div>
	</aside>

	<!-- Detail panel -->
	<div class="flex-1 min-w-0 flex {connState.previewPhysical != null ? 'flex-row' : ''}">
		<div class="{connState.previewPhysical != null ? 'w-1/2 shrink-0 border-r border-slate-600' : 'flex-1'} overflow-y-auto p-6">
			{#if selected}
				<div class="max-w-3xl">
					<div class="flex items-center gap-2">
						<h2 class="text-xl font-bold">{selected.connector_no}</h2>
						<button
							class="w-6 h-6 flex items-center justify-center rounded hover:bg-slate-600 transition-colors
								{isBookmarked('electrical-wiring-connector', selected.connector_no) ? 'text-yellow-400' : 'text-slate-400 hover:text-slate-300'}"
							onclick={() => showBookmarkDialog = true}
							title="Bookmark this connector"
						>
							<svg class="w-4 h-4" viewBox="0 0 24 24" fill="{isBookmarked('electrical-wiring-connector', selected.connector_no) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
						</button>
						<button
							class="w-6 h-6 flex items-center justify-center rounded hover:bg-slate-600 transition-colors
								{hasNotes('electrical-wiring-connector', selected.connector_no) ? 'text-blue-400' : 'text-slate-400 hover:text-slate-300'}"
							onclick={() => showNoteDialog = true}
							title="Notes"
						>
							<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
						</button>
					</div>
					<p class="text-slate-400 mt-1">{selected.parts_name}</p>
					<p class="text-xs text-slate-400 mt-1">Section {selected.section}</p>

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
												{connState.previewLogical === p ? 'bg-blue-600 border border-blue-500 text-white' : 'bg-slate-700 border border-slate-600 hover:bg-slate-600 hover:border-slate-400'}"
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
												{connState.previewLogical === p ? 'bg-blue-600 border border-blue-500 text-white' : 'bg-slate-700 border border-slate-600 hover:bg-slate-600 hover:border-slate-400'}"
										>{p}</button>
									{/each}
								</div>
							{:else}
								<span class="text-xs text-slate-400">None</span>
							{/if}
						</div>
					</div>

					<!-- Pinout -->
					{#if selectedPinout}
						<div class="mt-8">
							<button
								class="text-sm font-semibold text-slate-300 hover:text-slate-100 transition-colors"
								onclick={() => connState.showPinout = !connState.showPinout}
							>
								{connState.showPinout ? '▾' : '▸'} Pinout ({selectedPinout.pin_count} pins)
								<span class="font-normal text-slate-400 ml-1">{selectedPinout.connector_type}</span>
							</button>

							{#if connState.showPinout}
								<div class="mt-3 overflow-x-auto">
									<table class="w-full text-xs border-collapse">
										<thead>
											<tr class="text-left text-slate-400 border-b border-slate-600">
												<th class="py-1.5 px-2 w-12">Pin</th>
												<th class="py-1.5 px-2 w-20">Wire</th>
												<th class="py-1.5 px-2">Signal</th>
												<th class="py-1.5 px-2">Source → Destination</th>
												<th class="py-1.5 px-2 w-16">Variant</th>
											</tr>
										</thead>
										<tbody>
											{#each selectedPinout.pins as pin}
												<tr class="border-b border-slate-700 hover:bg-slate-700/50">
													<td class="py-1.5 px-2 font-mono">{pin.pin}</td>
													<td class="py-1.5 px-2 font-mono" title={wireColourLabel(pin.wire_colour)}>
														{pin.wire_colour ?? '—'}
													</td>
													<td class="py-1.5 px-2 text-slate-300">{pin.signal ?? '—'}</td>
													<td class="py-1.5 px-2 text-slate-400">
														{#each pin.connects_to as conn, i}
															{#if i > 0}<span class="text-slate-500"> → </span>{/if}
															<span class="{conn.direction === 'source' ? 'text-green-400' : conn.direction === 'destination' ? 'text-amber-400' : 'text-slate-400'}">{conn.device}</span>
														{/each}
													</td>
													<td class="py-1.5 px-2 text-slate-400">{pin.variant ?? ''}</td>
												</tr>
											{/each}
										</tbody>
									</table>
								</div>
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<div class="flex items-center justify-center h-full text-slate-400">
					Select a connector from the list
				</div>
			{/if}
		</div>

		<!-- Page preview panel -->
		{#if connState.previewPhysical != null && connState.previewLogical != null}
			<div class="flex-1 min-w-0">
				<PagePreview
					logicalPage={connState.previewLogical}
					physicalPage={connState.previewPhysical}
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
		type="electrical-wiring-connector"
		ref={selected.connector_no}
		defaultTitle="{selected.connector_no} — {selected.parts_name}"
		onClose={() => showBookmarkDialog = false}
	/>
{/if}

{#if showNoteDialog && selected}
	<AddNote
		type="electrical-wiring-connector"
		ref={selected.connector_no}
		defaultTitle="{selected.connector_no} — {selected.parts_name}"
		onClose={() => showNoteDialog = false}
	/>
{/if}
