<script lang="ts">
	import type { FusesAndRelays, ManualIndex } from '$lib/types/manual';
	import PagePreview from '$lib/components/PagePreview.svelte';
	import { buildRefTitleMap } from '$lib/utils/nav';
	import { fusesState } from '$lib/stores/navstate.svelte';

	let { data } = $props();

	const fuses = $derived(data.fuses as FusesAndRelays);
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

	function openPreview(logicalPage: string) {
		const phys = logicalToPhysical[logicalPage];
		if (phys != null) {
			fusesState.previewLogical = logicalPage;
			fusesState.previewPhysical = phys;
		}
	}

	function closePreview() {
		fusesState.previewLogical = null;
		fusesState.previewPhysical = null;
	}

	function formatCapacity(val: number | number[] | null): string {
		if (val == null) return '—';
		if (Array.isArray(val)) return val.join(' / ') + 'A';
		return val + 'A';
	}

	function formatColour(val: string | string[] | null): string {
		if (val == null) return '—';
		if (Array.isArray(val)) return val.join(' / ');
		return val;
	}

	const sourcePages = $derived(fuses.metadata.source_pages as string[] | undefined);
</script>

<div class="flex h-full">
	<!-- Main content -->
	<div class="{fusesState.previewPhysical != null ? 'w-1/2 shrink-0 border-r border-slate-600' : 'flex-1'} overflow-y-auto p-6">
		<div class="max-w-4xl mx-auto">
			<div class="flex items-baseline gap-4 mb-6">
				<h1 class="text-xl font-bold">Fuses & Relays</h1>
				{#if sourcePages?.length}
					<div class="flex gap-1">
						{#each sourcePages as p}
							<button
								onclick={() => openPreview(p)}
								title={refTitles[p] ?? 'Source page'}
								class="px-2 py-0.5 text-xs rounded bg-slate-700 border border-slate-600 hover:bg-slate-600 hover:border-slate-400"
							>{p}</button>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Section tabs -->
			<div class="flex gap-1 mb-6 border-b border-slate-600 pb-2">
				<button
					class="px-3 py-1 text-sm rounded-t transition-colors {fusesState.activeSection === 'fusible_links' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}"
					onclick={() => fusesState.activeSection = 'fusible_links'}
				>Fusible Links</button>
				<button
					class="px-3 py-1 text-sm rounded-t transition-colors {fusesState.activeSection === 'dedicated_fuses' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}"
					onclick={() => fusesState.activeSection = 'dedicated_fuses'}
				>Dedicated Fuses</button>
				<button
					class="px-3 py-1 text-sm rounded-t transition-colors {fusesState.activeSection === 'multi_purpose_fuses' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}"
					onclick={() => fusesState.activeSection = 'multi_purpose_fuses'}
				>Multi-Purpose Fuses</button>
				<button
					class="px-3 py-1 text-sm rounded-t transition-colors {fusesState.activeSection === 'junction_block' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}"
					onclick={() => fusesState.activeSection = 'junction_block'}
				>Junction Block</button>
			</div>

			<!-- Fusible Links -->
			{#if fusesState.activeSection === 'fusible_links'}
				<div>
					<p class="text-sm text-slate-400 mb-4">{fuses.fusible_links.description}</p>
					<table class="w-full text-sm">
						<thead>
							<tr class="text-left text-slate-400 border-b border-slate-600">
								<th class="py-2 pr-3 w-12">No.</th>
								<th class="py-2 pr-3">Circuit</th>
								<th class="py-2 pr-3 w-28">Colour</th>
								<th class="py-2 pr-3 w-20">Rating</th>
								<th class="py-2 w-20">Wire</th>
							</tr>
						</thead>
						<tbody>
							{#each fuses.fusible_links.links as link}
								<tr class="border-b border-slate-700 {link.circuit ? '' : 'text-slate-500'}">
									<td class="py-2 pr-3 font-mono">{link.no}</td>
									<td class="py-2 pr-3">{link.circuit ?? '(unused)'}</td>
									<td class="py-2 pr-3">{formatColour(link.housing_colour)}</td>
									<td class="py-2 pr-3">{formatCapacity(link.rated_capacity_a)}</td>
									<td class="py-2 font-mono text-xs">{fuses.fusible_links.wire_colours_at_relay_box[String(link.no)] ?? '—'}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}

			<!-- Dedicated Fuses -->
			{#if fusesState.activeSection === 'dedicated_fuses'}
				<div>
					<p class="text-sm text-slate-400 mb-4">{fuses.dedicated_fuses.description}</p>
					<table class="w-full text-sm">
						<thead>
							<tr class="text-left text-slate-400 border-b border-slate-600">
								<th class="py-2 pr-3 w-12">No.</th>
								<th class="py-2 pr-3">Circuit</th>
								<th class="py-2 pr-3 w-36">Power Supply</th>
								<th class="py-2 pr-3 w-28">Colour</th>
								<th class="py-2 pr-3 w-20">Rating</th>
								<th class="py-2 w-20">Wire</th>
							</tr>
						</thead>
						<tbody>
							{#each fuses.dedicated_fuses.fuses as fuse}
								<tr class="border-b border-slate-700">
									<td class="py-2 pr-3 font-mono">{fuse.no}</td>
									<td class="py-2 pr-3">
										{fuse.circuit ?? '—'}
										{#if fuse.notes}
											<span class="block text-xs text-slate-400 mt-0.5">{fuse.notes}</span>
										{/if}
									</td>
									<td class="py-2 pr-3 text-slate-400">{fuse.power_supply}</td>
									<td class="py-2 pr-3">{formatColour(fuse.housing_colour)}</td>
									<td class="py-2 pr-3">{formatCapacity(fuse.rated_capacity_a)}</td>
									<td class="py-2 font-mono text-xs">{fuses.dedicated_fuses.wire_colours_at_relay_box[String(fuse.no)] ?? '—'}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}

			<!-- Multi-Purpose Fuses -->
			{#if fusesState.activeSection === 'multi_purpose_fuses'}
				<div>
					<p class="text-sm text-slate-400 mb-4">{fuses.multi_purpose_fuses.description}</p>
					<table class="w-full text-sm">
						<thead>
							<tr class="text-left text-slate-400 border-b border-slate-600">
								<th class="py-2 pr-3 w-12">No.</th>
								<th class="py-2 pr-3">Circuit</th>
								<th class="py-2 pr-3 w-36">Power Supply</th>
								<th class="py-2 w-20">Rating</th>
							</tr>
						</thead>
						<tbody>
							{#each fuses.multi_purpose_fuses.fuses as fuse}
								<tr class="border-b border-slate-700 {fuse.circuit ? '' : 'text-slate-500'}">
									<td class="py-2 pr-3 font-mono">{fuse.no}</td>
									<td class="py-2 pr-3">{fuse.circuit ?? '(unused)'}</td>
									<td class="py-2 pr-3 text-slate-400">{fuse.power_supply}</td>
									<td class="py-2">{formatCapacity(fuse.rated_capacity_a)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}

			<!-- Junction Block Connectors -->
			{#if fusesState.activeSection === 'junction_block'}
				<div>
					<p class="text-sm text-slate-400 mb-4">{fuses.junction_block_connectors.description}</p>

					{#each [
						{ label: 'Front', side: fuses.junction_block_connectors.front },
						{ label: 'Back', side: fuses.junction_block_connectors.back }
					] as { label, side }}
						<div class="mb-6">
							<h3 class="text-sm font-semibold text-slate-300 mb-2">{label}</h3>
							{#if side.also_contains}
								<p class="text-xs text-slate-400 mb-2">Also contains: {side.also_contains.join(', ')}</p>
							{/if}
							<table class="w-full text-sm">
								<thead>
									<tr class="text-left text-slate-400 border-b border-slate-600">
										<th class="py-2 pr-3 w-28">Connector</th>
										<th class="py-2">Harness Connection</th>
									</tr>
								</thead>
								<tbody>
									{#each side.connectors as conn}
										<tr class="border-b border-slate-700">
											<td class="py-2 pr-3">
												<a
													href="/electrical-wiring/connectors?q={encodeURIComponent(conn)}"
													class="font-mono text-slate-200 hover:text-slate-100 underline decoration-slate-500 hover:decoration-slate-400"
												>{conn}</a>
											</td>
											<td class="py-2 text-slate-400">{side.harness_connections[conn] ?? '—'}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>

	<!-- Page preview panel -->
	{#if fusesState.previewPhysical != null && fusesState.previewLogical != null}
		<div class="flex-1 min-w-0">
			<PagePreview
				logicalPage={fusesState.previewLogical}
				physicalPage={fusesState.previewPhysical}
				pages={manual.pages}
				imageBase="/data/electrical_wiring/1994"
				onClose={closePreview}
			/>
		</div>
	{/if}
</div>
