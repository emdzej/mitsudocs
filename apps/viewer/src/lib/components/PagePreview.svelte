<script lang="ts">
	import type { ManualIndex } from '$lib/types/manual';
	import AddToCollection from '$lib/components/AddToCollection.svelte';
	import AddNote from '$lib/components/AddNote.svelte';
	import HighlightOverlay from '$lib/components/HighlightOverlay.svelte';
	import { isBookmarked } from '$lib/stores/bookmarks.svelte';
	import { hasNotes } from '$lib/stores/notes.svelte';
	import { HIGHLIGHT_COLORS, hasHighlights, type HighlightColor } from '$lib/stores/highlights.svelte';

	interface Props {
		logicalPage: string;
		physicalPage: number;
		pages: ManualIndex['pages'];
		imageBase: string;
		onClose: () => void;
	}

	let { logicalPage, physicalPage, pages, imageBase, onClose }: Props = $props();

	let currentPhysical = $state(physicalPage);

	type FitMode = 'fit-page' | 'fit-width' | 'manual';
	let fitMode: FitMode = $state('fit-width');
	let manualScale = $state(1);
	let panX = $state(0);
	let panY = $state(0);
	let isPanning = $state(false);
	let panStartX = 0;
	let panStartY = 0;
	let panStartPanX = 0;
	let panStartPanY = 0;
	let viewport: HTMLDivElement | undefined = $state();

	let bookmarkDialog: { logical: string } | null = $state(null);
	let noteDialog: { logical: string } | null = $state(null);

	// Highlight state
	type HlMode = 'off' | 'draw' | 'erase';
	let hlMode: HlMode = $state('off');
	let hlColor: HighlightColor = $state('yellow');
	const IMG_W = 2205;
	const IMG_H = 2856;

	// Sync when parent changes the target page
	$effect(() => {
		currentPhysical = physicalPage;
	});

	const totalPages = $derived(Object.keys(pages).length);
	const entry = $derived(pages[String(currentPhysical)]);
	const currentLogical = $derived(entry?.logical_page ?? null);
	const bookmarkRef = $derived(currentLogical ?? `#${currentPhysical}`);

	function prev() { currentPhysical = Math.max(1, currentPhysical - 1); }
	function next() { currentPhysical = Math.min(totalPages, currentPhysical + 1); }

	function setFit(mode: FitMode) {
		fitMode = mode;
		panX = 0;
		panY = 0;
		if (mode === 'manual') manualScale = 1;
	}

	function zoomIn() { fitMode = 'manual'; manualScale = Math.min(10, manualScale * 1.25); }
	function zoomOut() { fitMode = 'manual'; manualScale = Math.max(0.1, manualScale / 1.25); }

	const zoomLabel = $derived.by(() => {
		if (fitMode === 'fit-page') return 'Fit';
		if (fitMode === 'fit-width') return 'Width';
		return `${Math.round(manualScale * 100)}%`;
	});

	const containerStyle = $derived.by(() => {
		if (fitMode === 'manual') {
			return `transform: translate(${panX}px, ${panY}px) scale(${manualScale}); transform-origin: 0 0;`;
		}
		return '';
	});

	const pageStyle = $derived.by(() => {
		if (fitMode === 'fit-page') return 'aspect-ratio: 1 / 1.4142; height: calc(100vh - 10rem); padding: 1em;';
		if (fitMode === 'fit-width') return 'aspect-ratio: 1 / 1.4142; width: calc(100% - 2rem); padding: 1em;';
		return 'width: 595px; height: 842px; padding: 1em;';
	});

	function handleWheel(e: WheelEvent) {
		if (e.altKey || e.ctrlKey || e.metaKey) {
			e.preventDefault();
			const oldScale = manualScale;
			const zoomFactor = e.ctrlKey ? 0.01 : 0.002;
			const newScale = Math.max(0.1, Math.min(10, oldScale * (1 - e.deltaY * zoomFactor)));

			if (fitMode !== 'manual') {
				fitMode = 'manual';
				manualScale = newScale;
				panX = 0;
				panY = 0;
			} else if (viewport) {
				const rect = viewport.getBoundingClientRect();
				const cursorX = e.clientX - rect.left;
				const cursorY = e.clientY - rect.top;
				const contentX = (cursorX - panX) / oldScale;
				const contentY = (cursorY - panY) / oldScale;
				panX = cursorX - contentX * newScale;
				panY = cursorY - contentY * newScale;
				manualScale = newScale;
			}
			return;
		}

		e.preventDefault();
		if (e.deltaY > 0) next(); else prev();
	}

	function handlePointerDown(e: PointerEvent) {
		if (e.button === 1 || (e.button === 0 && fitMode === 'manual')) {
			e.preventDefault();
			isPanning = true;
			panStartX = e.clientX;
			panStartY = e.clientY;
			panStartPanX = panX;
			panStartPanY = panY;
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		}
	}

	function handlePointerMove(e: PointerEvent) {
		if (!isPanning) return;
		panX = panStartPanX + (e.clientX - panStartX);
		panY = panStartPanY + (e.clientY - panStartY);
	}

	function handlePointerUp(e: PointerEvent) {
		if (isPanning) {
			isPanning = false;
			(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			if (fitMode === 'manual') { setFit('fit-width'); return; }
			onClose();
			return;
		}
		if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
		if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="flex flex-col h-full border-l border-slate-600 bg-slate-800">
	<!-- Toolbar -->
	<div class="flex items-center gap-1 px-2 py-1.5 bg-slate-700 border-b border-slate-600 text-sm shrink-0 flex-wrap">
		<button class="px-2 py-0.5 rounded bg-slate-600 hover:bg-slate-500 disabled:opacity-40" disabled={currentPhysical <= 1} onclick={prev}>&larr;</button>
		<span class="text-slate-400 text-xs">
			p{currentPhysical}{#if currentLogical}&nbsp;({currentLogical}){/if}
		</span>
		<button class="px-2 py-0.5 rounded bg-slate-600 hover:bg-slate-500 disabled:opacity-40" disabled={currentPhysical >= totalPages} onclick={next}>&rarr;</button>

		<span class="mx-0.5 text-slate-600">|</span>

		<button
			class="px-1.5 py-0.5 rounded text-xs {fitMode === 'fit-page' ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
			onclick={() => setFit('fit-page')}
			title="Fit page"
		>Fit</button>
		<button
			class="px-1.5 py-0.5 rounded text-xs {fitMode === 'fit-width' ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
			onclick={() => setFit('fit-width')}
			title="Fit width"
		>Width</button>
		<button class="px-1.5 py-0.5 rounded bg-slate-600 hover:bg-slate-500 text-xs" onclick={zoomOut}>−</button>
		<span class="w-10 text-center text-[11px] text-slate-400">{zoomLabel}</span>
		<button class="px-1.5 py-0.5 rounded bg-slate-600 hover:bg-slate-500 text-xs" onclick={zoomIn}>+</button>

		<div class="ml-auto flex items-center gap-1">
			<a
				href="/electrical-wiring?page={currentPhysical}"
				class="px-1.5 py-0.5 rounded text-xs bg-slate-600 hover:bg-slate-500"
			>Open</a>
			<button class="px-1.5 py-0.5 rounded bg-slate-600 hover:bg-slate-500 text-xs" onclick={onClose}>✕</button>
		</div>
	</div>

	<!-- Image viewport -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={viewport}
		class="flex-1 bg-slate-900 {fitMode === 'manual' ? 'overflow-hidden' : 'overflow-auto'} {fitMode === 'manual' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : ''}"
		onwheel={handleWheel}
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
	>
		<div
			class="flex justify-center {fitMode === 'fit-page' ? 'items-center h-full' : 'items-start'} p-4"
			style={containerStyle}
		>
			{#if entry}
				<div
					class="relative bg-white shadow-lg rounded-sm shrink-0 flex items-center justify-center"
					style={pageStyle}
				>
					<img
						src="{imageBase}/{entry.file}"
						alt="Page {currentPhysical}"
						class="max-w-full max-h-full object-contain"
						draggable="false"
					/>
				<div class="absolute" style="top: 1em; left: 1em; right: 1em; bottom: 1em;">
					<HighlightOverlay
						pageRef={bookmarkRef}
						drawing={hlMode === 'draw'}
						erasing={hlMode === 'erase'}
						color={hlColor}
						imgWidth={IMG_W}
						imgHeight={IMG_H}
					/>
				</div>
				<!-- Action buttons -->
				<div class="absolute top-1 right-1 z-30 flex items-center gap-0.5">
					{#if hlMode === 'draw'}
						{#each Object.entries(HIGHLIGHT_COLORS) as [name, hex]}
							<button
								class="w-4 h-4 rounded-full border-2 transition-all {hlColor === name ? 'border-white scale-110' : 'border-transparent opacity-60 hover:opacity-100'}"
								style="background-color: {hex}"
								onclick={(e) => { e.stopPropagation(); hlColor = name as HighlightColor; }}
								title={name}
							></button>
						{/each}
					{/if}
					<button
						class="w-6 h-6 flex items-center justify-center rounded transition-colors
							{hlMode === 'erase' ? 'bg-red-500/80 text-white' : 'bg-black/40 hover:bg-black/60 text-white/70 hover:text-white'}"
						onclick={(e) => { e.stopPropagation(); hlMode = hlMode === 'erase' ? 'off' : 'erase'; }}
						title="Erase highlight"
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20H7L3 16l9-9 8 8-4 4z"/><line x1="6" y1="11" x2="13" y2="4"/></svg>
					</button>
					<button
						class="w-6 h-6 flex items-center justify-center rounded transition-colors
							{hlMode === 'draw' ? 'bg-yellow-500/80 text-white' : hasHighlights(bookmarkRef) ? 'bg-black/40 text-yellow-400' : 'bg-black/40 hover:bg-black/60 text-white/70 hover:text-white'}"
						onclick={(e) => { e.stopPropagation(); hlMode = hlMode === 'draw' ? 'off' : 'draw'; }}
						title="Draw highlight"
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/></svg>
					</button>
					<button
						class="w-6 h-6 flex items-center justify-center rounded bg-black/40 hover:bg-black/60 transition-colors
							{hasNotes('electrical-wiring-page', bookmarkRef) ? 'text-blue-400' : 'text-white/70 hover:text-white'}"
						onclick={(e) => { e.stopPropagation(); noteDialog = { logical: bookmarkRef }; }}
						title="Notes"
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
					</button>
					<button
						class="w-6 h-6 flex items-center justify-center rounded bg-black/40 hover:bg-black/60 transition-colors
							{isBookmarked('electrical-wiring-page', bookmarkRef) ? 'text-yellow-400' : 'text-white/70 hover:text-white'}"
						onclick={(e) => { e.stopPropagation(); bookmarkDialog = { logical: bookmarkRef }; }}
						title="Bookmark this page"
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="{isBookmarked('electrical-wiring-page', bookmarkRef) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
					</button>
				</div>
				</div>
			{/if}
		</div>
	</div>
</div>

{#if bookmarkDialog}
	<AddToCollection
		type="electrical-wiring-page"
		ref={bookmarkDialog.logical}
		defaultTitle="Page {bookmarkDialog.logical}"
		onClose={() => bookmarkDialog = null}
	/>
{/if}

{#if noteDialog}
	<AddNote
		type="electrical-wiring-page"
		ref={noteDialog.logical}
		defaultTitle="Page {noteDialog.logical}"
		onClose={() => noteDialog = null}
	/>
{/if}
