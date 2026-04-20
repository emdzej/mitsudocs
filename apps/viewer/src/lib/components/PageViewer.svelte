<script lang="ts">
	import type { ManualIndex } from '$lib/types/manual';
	import AddToCollection from '$lib/components/AddToCollection.svelte';
	import AddNote from '$lib/components/AddNote.svelte';
	import HighlightOverlay from '$lib/components/HighlightOverlay.svelte';
	import { isBookmarked } from '$lib/stores/bookmarks.svelte';
	import { hasNotes } from '$lib/stores/notes.svelte';
	import { HIGHLIGHT_COLORS, hasHighlights, type HighlightColor } from '$lib/stores/highlights.svelte';

	type FitMode = 'fit-page' | 'fit-width' | 'manual';
	type Layout = '1-page' | '2-page';

	interface Props {
		pages: ManualIndex['pages'];
		currentPage: number;
		imageBase: string;
		layout: Layout;
		pageShift: 0 | 1;
		onPageChange: (page: number) => void;
		onLayoutChange: (layout: Layout) => void;
		onShiftChange: (shift: 0 | 1) => void;
		onJump: (value: string) => void;
	}

	let { pages, currentPage, imageBase, layout, pageShift, onPageChange, onLayoutChange, onShiftChange, onJump }: Props = $props();

	// Bookmark dialog state
	let bookmarkDialog: { pageNum: number; logical: string } | null = $state(null);
	let noteDialog: { pageNum: number; logical: string } | null = $state(null);

	// Highlight state
	type HlMode = 'off' | 'draw' | 'erase';
	let hlMode: HlMode = $state('off');
	let hlColor: HighlightColor = $state('yellow');
	const IMG_W = 2205;
	const IMG_H = 2856;

	let jumpInput = $state('');
	let jumpInputEl: HTMLInputElement | undefined = $state();

	function handleGlobalKeydown(e: KeyboardEvent) {
		if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
		if (e.key === 'g' && !e.ctrlKey && !e.metaKey && !e.altKey) {
			e.preventDefault();
			jumpInputEl?.focus();
		}
		if (e.key === 'Escape') {
			setFit('fit-width');
		}
	}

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
	let content: HTMLDivElement | undefined = $state();

	const totalPages = $derived(Object.keys(pages).length);
	const step = $derived(layout === '2-page' ? 2 : 1);

	// In 2-page mode with shift, the first spread is a single page,
	// then pairs are (1+shift, 2+shift), (3+shift, 4+shift), etc.
	const spreadStart = $derived.by(() => {
		if (layout !== '2-page') return currentPage;
		if (pageShift === 0) {
			// Pairs: 1+2, 3+4, 5+6 — snap to odd
			return currentPage % 2 === 1 ? currentPage : currentPage - 1;
		} else {
			// Shift=1: page 1 alone, then 2+3, 4+5, 6+7 — snap to even
			if (currentPage <= 1) return 1;
			return currentPage % 2 === 0 ? currentPage : currentPage - 1;
		}
	});

	const leftPage = $derived(pages[String(spreadStart)]);
	const rightPage = $derived.by(() => {
		if (layout !== '2-page') return null;
		// If shift=1 and we're on page 1, no right page
		if (pageShift === 1 && spreadStart === 1) return null;
		return pages[String(spreadStart + 1)] ?? null;
	});

	const pageLabel = $derived.by(() => {
		let label = `${spreadStart}`;
		if (leftPage?.logical_page) label += ` (${leftPage.logical_page})`;
		if (rightPage) {
			label += `–${spreadStart + 1}`;
			if (rightPage.logical_page) label += ` (${rightPage.logical_page})`;
		}
		return `${label} / ${totalPages}`;
	});

	function prevPage() {
		onPageChange(Math.max(1, currentPage - step));
	}

	function nextPage() {
		onPageChange(Math.min(totalPages, currentPage + step));
	}

	function handleWheel(e: WheelEvent) {
		// Alt/Option + wheel OR pinch (ctrlKey on trackpad) = smooth zoom
		if (e.altKey || e.ctrlKey || e.metaKey) {
			e.preventDefault();
			const oldScale = manualScale;
			// Pinch gestures send smaller deltas; alt+wheel sends larger ones
			const zoomFactor = e.ctrlKey ? 0.01 : 0.002;
			const newScale = Math.max(0.1, Math.min(10, oldScale * (1 - e.deltaY * zoomFactor)));

			if (fitMode !== 'manual') {
				// Entering manual mode — compute the current effective scale
				fitMode = 'manual';
				manualScale = newScale;
				panX = 0;
				panY = 0;
			} else if (viewport) {
				// Zoom toward cursor position
				const rect = viewport.getBoundingClientRect();
				const cursorX = e.clientX - rect.left;
				const cursorY = e.clientY - rect.top;
				// Point in content space the cursor is over
				const contentX = (cursorX - panX) / oldScale;
				const contentY = (cursorY - panY) / oldScale;
				// Adjust pan so that same content point stays under cursor
				panX = cursorX - contentX * newScale;
				panY = cursorY - contentY * newScale;
				manualScale = newScale;
			}
			return;
		}

		// Plain wheel = page flip
		e.preventDefault();
		if (e.deltaY > 0) {
			nextPage();
		} else if (e.deltaY < 0) {
			prevPage();
		}
	}

	function handlePointerDown(e: PointerEvent) {
		// Middle button or left button when zoomed in manual mode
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

	function zoomIn() {
		fitMode = 'manual';
		manualScale = Math.min(10, manualScale * 1.25);
	}

	function zoomOut() {
		fitMode = 'manual';
		manualScale = Math.max(0.1, manualScale / 1.25);
	}

	function setFit(mode: FitMode) {
		fitMode = mode;
		panX = 0;
		panY = 0;
		if (mode === 'manual') manualScale = 1;
	}

	// Compute a label for the current zoom display
	const zoomLabel = $derived.by(() => {
		if (fitMode === 'fit-page') return 'Fit';
		if (fitMode === 'fit-width') return 'Width';
		return `${Math.round(manualScale * 100)}%`;
	});

	// CSS for the image container depending on fit mode
	const containerStyle = $derived.by(() => {
		if (fitMode === 'manual') {
			return `transform: translate(${panX}px, ${panY}px) scale(${manualScale}); transform-origin: 0 0;`;
		}
		return '';
	});

	const imgClass = 'max-w-full max-h-full object-contain';

	// A4 page container style: fixed aspect ratio, 1em internal padding
	// In manual mode, use a fixed pixel size so the A4 frame persists when zoomed
	const pageStyle = $derived.by(() => {
		if (fitMode === 'fit-page') return 'aspect-ratio: 1 / 1.4142; height: calc(100vh - 6rem); padding: 1em;';
		if (fitMode === 'fit-width') {
			const widthPct = layout === '2-page' ? 'calc(50% - 1.5rem)' : 'calc(100% - 3rem)';
			return `aspect-ratio: 1 / 1.4142; width: ${widthPct}; padding: 1em;`;
		}
		// manual: fixed A4 size in pixels (595 × 842 ≈ A4 at 72dpi)
		return 'width: 595px; height: 842px; padding: 1em;';
	});

	const wrapperClass = $derived.by(() => {
		const base = 'flex justify-center gap-2 p-6';
		if (fitMode === 'fit-page') return `${base} items-center h-full`;
		if (fitMode === 'fit-width') return `${base} items-start`;
		return `${base} items-start`; // manual
	});
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<div class="flex flex-col h-full">
	<!-- Toolbar -->
	<div class="flex items-center gap-2 px-3 py-2 bg-slate-700 border-b border-slate-600 text-sm shrink-0 flex-wrap">
		<!-- Prev / page label / next -->
		<button class="px-2 py-0.5 rounded bg-slate-600 hover:bg-slate-500 disabled:opacity-40" disabled={currentPage <= 1} onclick={prevPage}>&larr;</button>
		<span class="text-slate-400 text-xs">Page {pageLabel}</span>
		<button class="px-2 py-0.5 rounded bg-slate-600 hover:bg-slate-500 disabled:opacity-40" disabled={currentPage >= totalPages} onclick={nextPage}>&rarr;</button>

		<!-- Jump -->
		<form class="flex gap-1" onsubmit={(e) => { e.preventDefault(); if (jumpInput.trim()) { onJump(jumpInput.trim()); jumpInput = ''; jumpInputEl?.blur(); } }}>
			<input
				type="text"
				bind:this={jumpInputEl}
				bind:value={jumpInput}
				placeholder="1A-5 or #42 (g)"
				class="w-28 px-2 py-0.5 text-xs bg-slate-800 border border-slate-500 rounded focus:outline-none focus:border-slate-400"
			/>
			<button type="submit" class="px-2 py-0.5 text-xs bg-slate-600 rounded hover:bg-slate-500">Go</button>
		</form>

		<span class="mx-1 text-slate-600">|</span>

		<!-- Layout -->
		<button
			class="px-2 py-0.5 rounded text-xs {layout === '1-page' ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
			onclick={() => onLayoutChange('1-page')}
		>1 Page</button>
		<button
			class="px-2 py-0.5 rounded text-xs {layout === '2-page' ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
			onclick={() => onLayoutChange('2-page')}
		>2 Pages</button>
		{#if layout === '2-page'}
			<button
				class="px-2 py-0.5 rounded text-xs {pageShift === 1 ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
				onclick={() => onShiftChange(pageShift === 0 ? 1 : 0)}
				title="Shift pairing by 1 page (e.g. 2+3 instead of 1+2)"
			>Shift</button>
		{/if}

		<span class="mx-1 text-slate-600">|</span>

		<!-- Fit mode & zoom -->
		<button
			class="px-2 py-0.5 rounded text-xs {fitMode === 'fit-page' ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
			onclick={() => setFit('fit-page')}
			title="Fit entire page on screen"
		>Fit Page</button>
		<button
			class="px-2 py-0.5 rounded text-xs {fitMode === 'fit-width' ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-400 hover:bg-slate-500'}"
			onclick={() => setFit('fit-width')}
			title="Fit to width"
		>Fit Width</button>
		<button class="px-2 py-0.5 rounded bg-slate-600 hover:bg-slate-500 text-xs" onclick={zoomOut} title="Zoom out">−</button>
		<span class="w-12 text-center text-xs text-slate-400">{zoomLabel}</span>
		<button class="px-2 py-0.5 rounded bg-slate-600 hover:bg-slate-500 text-xs" onclick={zoomIn} title="Zoom in">+</button>
	</div>

	<!-- Image viewport -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={viewport}
		class="flex-1 bg-slate-800 {fitMode === 'manual' ? 'overflow-hidden' : 'overflow-auto'} {fitMode === 'manual' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : ''}"
		onwheel={handleWheel}
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
	>
		<div bind:this={content} class={wrapperClass} style={containerStyle}>
			{#if leftPage}
				{@const ref = leftPage.logical_page ?? `#${spreadStart}`}
				<div class="relative bg-white shadow-lg rounded-sm shrink-0 flex items-center justify-center" style={pageStyle}>
					<img
						src="{imageBase}/{leftPage.file}"
						alt="Page {spreadStart}"
						class={imgClass}
						draggable="false"
					/>
					<div class="absolute" style="top: 1em; left: 1em; right: 1em; bottom: 1em;">
						<HighlightOverlay
							pageRef={ref}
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
								{hlMode === 'draw' ? 'bg-yellow-500/80 text-white' : hasHighlights(ref) ? 'bg-black/40 text-yellow-400' : 'bg-black/40 hover:bg-black/60 text-white/70 hover:text-white'}"
							onclick={(e) => { e.stopPropagation(); hlMode = hlMode === 'draw' ? 'off' : 'draw'; }}
							title="Draw highlight"
						>
							<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/></svg>
						</button>
						<button
							class="w-6 h-6 flex items-center justify-center rounded bg-black/40 hover:bg-black/60 transition-colors
								{hasNotes('electrical-wiring-page', ref) ? 'text-blue-400' : 'text-white/70 hover:text-white'}"
							onclick={(e) => { e.stopPropagation(); noteDialog = { pageNum: spreadStart, logical: ref }; }}
							title="Notes"
						>
							<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
						</button>
						<button
							class="w-6 h-6 flex items-center justify-center rounded bg-black/40 hover:bg-black/60 transition-colors
								{isBookmarked('electrical-wiring-page', ref) ? 'text-yellow-400' : 'text-white/70 hover:text-white'}"
							onclick={(e) => { e.stopPropagation(); bookmarkDialog = { pageNum: spreadStart, logical: ref }; }}
							title="Bookmark this page"
						>
							<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="{isBookmarked('electrical-wiring-page', ref) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
						</button>
					</div>
				</div>
			{/if}
		{#if rightPage}
			{@const rRef = rightPage.logical_page ?? `#${spreadStart + 1}`}
			<div class="relative bg-white shadow-lg rounded-sm shrink-0 flex items-center justify-center" style={pageStyle}>
				<img
					src="{imageBase}/{rightPage.file}"
					alt="Page {spreadStart + 1}"
					class={imgClass}
					draggable="false"
				/>
				<div class="absolute" style="top: 1em; left: 1em; right: 1em; bottom: 1em;">
					<HighlightOverlay
						pageRef={rRef}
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
							{hlMode === 'draw' ? 'bg-yellow-500/80 text-white' : hasHighlights(rRef) ? 'bg-black/40 text-yellow-400' : 'bg-black/40 hover:bg-black/60 text-white/70 hover:text-white'}"
						onclick={(e) => { e.stopPropagation(); hlMode = hlMode === 'draw' ? 'off' : 'draw'; }}
						title="Draw highlight"
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/></svg>
					</button>
					<button
						class="w-6 h-6 flex items-center justify-center rounded bg-black/40 hover:bg-black/60 transition-colors
							{hasNotes('electrical-wiring-page', rRef) ? 'text-blue-400' : 'text-white/70 hover:text-white'}"
						onclick={(e) => { e.stopPropagation(); noteDialog = { pageNum: spreadStart + 1, logical: rRef }; }}
						title="Notes"
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
					</button>
					<button
						class="w-6 h-6 flex items-center justify-center rounded bg-black/40 hover:bg-black/60 transition-colors
							{isBookmarked('electrical-wiring-page', rRef) ? 'text-yellow-400' : 'text-white/70 hover:text-white'}"
						onclick={(e) => { e.stopPropagation(); bookmarkDialog = { pageNum: spreadStart + 1, logical: rRef }; }}
						title="Bookmark this page"
					>
						<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="{isBookmarked('electrical-wiring-page', rRef) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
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
