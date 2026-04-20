<script lang="ts">
	import {
		addNote,
		getNotesFor,
		updateNote,
		removeNote,
		type NoteType,
	} from '$lib/stores/notes.svelte';
	import { marked } from 'marked';

	marked.use({ gfm: true, breaks: true });

	interface Props {
		type: NoteType;
		ref: string;
		defaultTitle: string;
		onClose: () => void;
	}

	let { type, ref, defaultTitle, onClose }: Props = $props();

	const existing = $derived(getNotesFor(type, ref));

	let text = $state('');
	let editingId: string | null = $state(null);
	let editingText = $state('');

	function submit() {
		if (text.trim()) {
			addNote(type, ref, defaultTitle, text.trim());
			text = '';
		}
	}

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
<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onclick={onClose}>
	<div
		class="bg-slate-700 border border-slate-500 rounded-lg shadow-xl w-96 p-4 max-h-[80vh] flex flex-col"
		onclick={(e) => e.stopPropagation()}
	>
		<h3 class="text-sm font-bold mb-1">Notes</h3>
		<p class="text-xs text-slate-400 mb-3 truncate">{defaultTitle}</p>

		<!-- Existing notes -->
		{#if existing.length > 0}
			<div class="flex-1 overflow-y-auto mb-3 space-y-2 min-h-0">
				{#each existing as note}
					<div class="bg-slate-800 rounded p-2 text-sm group">
						{#if editingId === note.id}
							<textarea
								bind:value={editingText}
								class="w-full px-2 py-1 text-sm bg-slate-900 border border-slate-500 rounded focus:outline-none focus:border-slate-400 resize-y min-h-[3rem]"
								onkeydown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) confirmEdit(); }}
							></textarea>
							<div class="flex justify-end gap-1 mt-1">
								<button class="text-xs text-slate-400 hover:text-slate-200 px-1" onclick={() => { editingId = null; }}>Cancel</button>
								<button class="text-xs text-blue-400 hover:text-blue-300 px-1" onclick={confirmEdit}>Save</button>
							</div>
						{:else}
							<div class="text-slate-300 prose-note">{@html marked.parse(note.text)}</div>
							<div class="flex items-center justify-between mt-1">
								<span class="text-[10px] text-slate-500">{new Date(note.updatedAt).toLocaleDateString()}</span>
								<div class="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
									<button class="text-xs text-slate-400 hover:text-slate-200 px-1" onclick={() => startEdit(note.id, note.text)}>Edit</button>
									<button class="text-xs text-slate-400 hover:text-red-400 px-1" onclick={() => removeNote(note.id)}>Delete</button>
								</div>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		{/if}

		<!-- Add new note -->
		<textarea
			bind:value={text}
			placeholder="Add a note..."
			class="w-full px-2 py-1.5 text-sm bg-slate-800 border border-slate-500 rounded focus:outline-none focus:border-slate-400 resize-y min-h-[3rem] mb-2"
			onkeydown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(); }}
		></textarea>

		<!-- Actions -->
		<div class="flex justify-between">
			<span class="text-[10px] text-slate-500 self-center">Cmd+Enter to save</span>
			<div class="flex gap-2">
				<button
					class="px-3 py-1 text-sm rounded bg-slate-600 hover:bg-slate-500"
					onclick={onClose}
				>Close</button>
				<button
					class="px-3 py-1 text-sm rounded bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40"
					disabled={!text.trim()}
					onclick={submit}
				>Add Note</button>
			</div>
		</div>
	</div>
</div>
