<script lang="ts">
	import {
		getCollections,
		addBookmark,
		createCollection,
		type BookmarkType,
	} from '$lib/stores/bookmarks.svelte';

	interface Props {
		type: BookmarkType;
		ref: string;
		defaultTitle: string;
		onClose: () => void;
	}

	let { type, ref, defaultTitle, onClose }: Props = $props();

	const collections = $derived(getCollections());

	let selectedCollectionId = $state(collections[0]?.id ?? '');
	let title = $state(defaultTitle);
	let creatingNew = $state(false);
	let newCollectionName = $state('');

	function submit() {
		let colId = selectedCollectionId;
		if (creatingNew && newCollectionName.trim()) {
			colId = createCollection(newCollectionName.trim());
			creatingNew = false;
			newCollectionName = '';
		}
		if (colId && title.trim()) {
			addBookmark(colId, type, ref, title.trim());
		}
		onClose();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') onClose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onclick={onClose}>
	<div
		class="bg-slate-700 border border-slate-500 rounded-lg shadow-xl w-80 p-4"
		onclick={(e) => e.stopPropagation()}
	>
		<h3 class="text-sm font-bold mb-3">Add Bookmark</h3>

		<!-- Title -->
		<label class="block text-xs text-slate-400 mb-1">Title</label>
		<input
			type="text"
			bind:value={title}
			class="w-full px-2 py-1 text-sm bg-slate-800 border border-slate-500 rounded focus:outline-none focus:border-slate-400 mb-3"
		/>

		<!-- Collection picker -->
		<label class="block text-xs text-slate-400 mb-1">Collection</label>
		{#if !creatingNew}
			<div class="flex gap-1 mb-2">
				<select
					bind:value={selectedCollectionId}
					class="flex-1 px-2 py-1 text-sm bg-slate-800 border border-slate-500 rounded focus:outline-none focus:border-slate-400"
				>
					{#each collections as col}
						<option value={col.id}>{col.name} ({col.items.length})</option>
					{/each}
				</select>
				<button
					class="px-2 py-1 text-xs bg-slate-600 border border-slate-500 rounded hover:bg-slate-500"
					onclick={() => creatingNew = true}
					title="New collection"
				>+</button>
			</div>
		{:else}
			<div class="flex gap-1 mb-2">
				<input
					type="text"
					bind:value={newCollectionName}
					placeholder="Collection name..."
					class="flex-1 px-2 py-1 text-sm bg-slate-800 border border-slate-500 rounded focus:outline-none focus:border-slate-400"
				/>
				<button
					class="px-2 py-1 text-xs bg-slate-600 border border-slate-500 rounded hover:bg-slate-500"
					onclick={() => creatingNew = false}
				>Cancel</button>
			</div>
		{/if}

		<!-- Actions -->
		<div class="flex justify-end gap-2 mt-4">
			<button
				class="px-3 py-1 text-sm rounded bg-slate-600 hover:bg-slate-500"
				onclick={onClose}
			>Cancel</button>
			<button
				class="px-3 py-1 text-sm rounded bg-blue-600 hover:bg-blue-500 text-white"
				onclick={submit}
			>Save</button>
		</div>
	</div>
</div>
