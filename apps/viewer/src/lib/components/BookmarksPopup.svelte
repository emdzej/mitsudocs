<script lang="ts">
	import {
		getCollections,
		removeBookmark,
		removeCollection,
		renameCollection,
		exportBookmarks,
		importBookmarks,
		bookmarkUrl,
		bookmarkTypeLabel,
	} from '$lib/stores/bookmarks.svelte';

	interface Props {
		onClose: () => void;
	}

	let { onClose }: Props = $props();

	const collections = $derived(getCollections());
	const totalCount = $derived(collections.reduce((sum, c) => sum + c.items.length, 0));

	let expandedId: string | null = $state(collections[0]?.id ?? null);
	let renamingId: string | null = $state(null);
	let renameValue = $state('');
	let importError: string | null = $state(null);

	function toggleExpand(id: string) {
		expandedId = expandedId === id ? null : id;
	}

	function startRename(id: string, currentName: string) {
		renamingId = id;
		renameValue = currentName;
	}

	function confirmRename() {
		if (renamingId && renameValue.trim()) {
			renameCollection(renamingId, renameValue.trim());
		}
		renamingId = null;
	}

	function handleExport() {
		const json = exportBookmarks();
		const blob = new Blob([json], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'mitsudocs-bookmarks.json';
		a.click();
		URL.revokeObjectURL(url);
	}

	function handleImport() {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = '.json';
		input.onchange = async () => {
			const file = input.files?.[0];
			if (!file) return;
			const text = await file.text();
			const result = importBookmarks(text);
			if (!result.ok) {
				importError = result.error ?? 'Import failed';
			} else {
				importError = null;
			}
		};
		input.click();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') onClose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="fixed inset-0 z-40" onclick={onClose}>
	<div
		class="absolute top-10 right-3 w-80 max-h-[70vh] bg-slate-700 border border-slate-500 rounded-lg shadow-xl flex flex-col overflow-hidden"
		onclick={(e) => e.stopPropagation()}
	>
		<!-- Header -->
		<div class="flex items-center justify-between px-3 py-2 border-b border-slate-600">
			<span class="text-sm font-bold">Bookmarks <span class="font-normal text-slate-400">({totalCount})</span></span>
			<button class="text-slate-400 hover:text-slate-200 text-xs" onclick={onClose}>&times;</button>
		</div>

		<!-- Collections -->
		<div class="flex-1 overflow-y-auto">
			{#each collections as col}
				<div class="border-b border-slate-600/50">
					<!-- Collection header -->
					<div class="flex items-center gap-1 px-3 py-1.5 hover:bg-slate-600/50">
						<button
							class="flex-1 text-left text-sm flex items-center gap-1"
							onclick={() => toggleExpand(col.id)}
						>
							<span class="text-xs text-slate-400">{expandedId === col.id ? '▼' : '▶'}</span>
							{#if renamingId === col.id}
								<input
									type="text"
									bind:value={renameValue}
									class="flex-1 px-1 py-0 text-sm bg-slate-800 border border-slate-500 rounded focus:outline-none"
									onclick={(e) => e.stopPropagation()}
									onkeydown={(e) => { if (e.key === 'Enter') confirmRename(); if (e.key === 'Escape') { renamingId = null; } }}
								/>
							{:else}
								<span class="text-slate-200">{col.name}</span>
								<span class="text-xs text-slate-400">({col.items.length})</span>
							{/if}
						</button>
						{#if renamingId === col.id}
							<button class="text-xs text-slate-400 hover:text-slate-200 px-1" onclick={confirmRename}>OK</button>
						{:else}
							<button
								class="text-xs text-slate-400 hover:text-slate-300 px-1"
								onclick={() => startRename(col.id, col.name)}
								title="Rename"
							>Rename</button>
							{#if col.id !== 'default'}
								<button
									class="text-xs text-slate-400 hover:text-red-400 px-1"
									onclick={() => removeCollection(col.id)}
									title="Delete collection"
								>&times;</button>
							{/if}
						{/if}
					</div>

					<!-- Items -->
					{#if expandedId === col.id}
						{#if col.items.length === 0}
							<div class="px-6 py-2 text-xs text-slate-400">No bookmarks</div>
						{:else}
							{#each col.items as item}
								<div class="flex items-center gap-1 px-4 py-1 hover:bg-slate-600/30 group">
									<a
										href={bookmarkUrl(item)}
										class="flex-1 min-w-0 text-sm text-slate-300 hover:text-slate-100 truncate"
										onclick={onClose}
									>
										<span class="text-xs text-slate-400 mr-1">{bookmarkTypeLabel(item.type)}</span>
										{item.title}
									</a>
									<button
										class="text-xs text-slate-500 group-hover:text-slate-400 hover:!text-red-400 shrink-0 px-1"
										onclick={() => removeBookmark(col.id, item.id)}
										title="Remove"
									>&times;</button>
								</div>
							{/each}
						{/if}
					{/if}
				</div>
			{/each}
		</div>

		<!-- Footer: export/import -->
		<div class="flex items-center gap-2 px-3 py-2 border-t border-slate-600 bg-slate-700">
			<button
				class="px-2 py-1 text-xs bg-slate-600 rounded hover:bg-slate-500"
				onclick={handleExport}
			>Export</button>
			<button
				class="px-2 py-1 text-xs bg-slate-600 rounded hover:bg-slate-500"
				onclick={handleImport}
			>Import</button>
			{#if importError}
				<span class="text-xs text-red-400">{importError}</span>
			{/if}
		</div>
	</div>
</div>
