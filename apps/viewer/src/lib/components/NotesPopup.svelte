<script lang="ts">
	import {
		getNotes,
		removeNote,
		updateNote,
		exportNotes,
		importNotes,
		noteUrl,
		noteTypeLabel,
	} from '$lib/stores/notes.svelte';
	import { marked } from 'marked';

	marked.use({ gfm: true, breaks: true });

	interface Props {
		onClose: () => void;
	}

	let { onClose }: Props = $props();

	const notes = $derived(getNotes());

	let editingId: string | null = $state(null);
	let editingText = $state('');
	let importError: string | null = $state(null);

	function startEdit(id: string, currentText: string) {
		editingId = id;
		editingText = currentText;
	}

	function confirmEdit() {
		if (editingId && editingText.trim()) {
			updateNote(editingId, editingText.trim());
		}
		editingId = null;
		editingText = '';
	}

	function handleExport() {
		const json = exportNotes();
		const blob = new Blob([json], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'mitsudocs-notes.json';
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
			const result = importNotes(text);
			if (!result.ok) {
				importError = result.error ?? 'Import failed';
			} else {
				importError = null;
			}
		};
		input.click();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			if (editingId) {
				editingId = null;
			} else {
				onClose();
			}
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="fixed inset-0 z-40" onclick={onClose}>
	<div
		class="absolute top-10 right-12 w-96 max-h-[70vh] bg-slate-700 border border-slate-500 rounded-lg shadow-xl flex flex-col overflow-hidden"
		onclick={(e) => e.stopPropagation()}
	>
		<!-- Header -->
		<div class="flex items-center justify-between px-3 py-2 border-b border-slate-600">
			<span class="text-sm font-bold">Notes <span class="font-normal text-slate-400">({notes.length})</span></span>
			<button class="text-slate-400 hover:text-slate-200 text-xs" onclick={onClose}>&times;</button>
		</div>

		<!-- Notes list -->
		<div class="flex-1 overflow-y-auto">
			{#if notes.length === 0}
				<div class="px-4 py-6 text-xs text-slate-400 text-center">No notes yet</div>
			{:else}
				{#each notes as note}
					<div class="border-b border-slate-600/50 px-3 py-2 hover:bg-slate-600/30 group">
						<div class="flex items-start gap-2">
							<div class="flex-1 min-w-0">
								<a
									href={noteUrl(note)}
									class="text-sm text-slate-300 hover:text-slate-100 truncate block"
									onclick={onClose}
								>
									<span class="text-xs text-slate-400 mr-1">{noteTypeLabel(note.type)}</span>
									{note.title}
								</a>
								{#if editingId === note.id}
									<textarea
										bind:value={editingText}
										class="w-full mt-1 px-2 py-1 text-xs bg-slate-800 border border-slate-500 rounded focus:outline-none focus:border-slate-400 resize-y min-h-[2.5rem]"
										onkeydown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) confirmEdit(); }}
									></textarea>
									<div class="flex justify-end gap-1 mt-1">
										<button class="text-xs text-slate-400 hover:text-slate-200 px-1" onclick={() => { editingId = null; }}>Cancel</button>
										<button class="text-xs text-blue-400 hover:text-blue-300 px-1" onclick={confirmEdit}>Save</button>
									</div>
								{:else}
									<div class="text-xs text-slate-400 mt-0.5 prose-note prose-note-sm line-clamp-3">{@html marked.parse(note.text)}</div>
								{/if}
							</div>
							{#if editingId !== note.id}
								<div class="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity flex gap-0.5 mt-0.5">
									<button
										class="text-xs text-slate-500 hover:text-slate-300 px-1"
										onclick={() => startEdit(note.id, note.text)}
										title="Edit"
									>Edit</button>
									<button
										class="text-xs text-slate-500 hover:text-red-400 px-1"
										onclick={() => removeNote(note.id)}
										title="Delete"
									>&times;</button>
								</div>
							{/if}
						</div>
						<span class="text-[10px] text-slate-500 mt-1 block">{new Date(note.updatedAt).toLocaleDateString()}</span>
					</div>
				{/each}
			{/if}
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
