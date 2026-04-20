<script lang="ts">
	import { page } from '$app/state';
	import NavTree from '$lib/components/NavTree.svelte';
	import PageViewer from '$lib/components/PageViewer.svelte';
	import type { ManualIndex, NavEntry } from '$lib/types/manual';
	import { docState } from '$lib/stores/navstate.svelte';

	let { data } = $props();
	const manual = $derived(data.manual as ManualIndex);

	// Read initial page from URL ?page= param (supports physical number or logical ref)
	const initialPage = $derived.by(() => {
		const p = page.url.searchParams.get('page');
		if (!p) return null;
		const num = parseInt(p, 10);
		if (String(num) === p && num >= 1) return num;
		for (const [pageNum, entry] of Object.entries(manual.pages)) {
			if (entry.logical_page === p) return Number(pageNum);
		}
		return null;
	});

	// Sync from URL param only when it changes
	let lastUrlPage: string | null = $state(null);
	$effect(() => {
		const p = page.url.searchParams.get('page');
		if (p && p !== lastUrlPage) {
			lastUrlPage = p;
			if (initialPage != null) docState.currentPage = initialPage;
		}
	});

	function filterNav(entries: NavEntry[], query: string): NavEntry[] {
		const q = query.toLowerCase();
		const result: NavEntry[] = [];
		for (const entry of entries) {
			const titleMatch = entry.title.toLowerCase().includes(q);
			const refMatch = entry.ref?.toLowerCase().includes(q) ?? false;
			const filteredChildren = entry.children ? filterNav(entry.children, query) : [];
			if (titleMatch || refMatch || filteredChildren.length > 0) {
				result.push({
					...entry,
					children: filteredChildren.length > 0 ? filteredChildren : entry.children
				});
			}
		}
		return result;
	}

	const filteredNavigation = $derived(
		docState.navSearch.trim() ? filterNav(manual.navigation, docState.navSearch.trim()) : manual.navigation
	);

	// Build logical_page -> physical_page lookup
	const logicalToPhysical = $derived.by(() => {
		const map: Record<string, number> = {};
		for (const [num, entry] of Object.entries(manual.pages)) {
			if (entry.logical_page) {
				map[entry.logical_page] = Number(num);
			}
		}
		return map;
	});

	const totalPages = $derived(Object.keys(manual.pages).length);
	const step = $derived(docState.layout === '2-page' ? 2 : 1);

	function navigateToRef(ref: string) {
		const physical = logicalToPhysical[ref];
		if (physical != null) {
			docState.currentPage = physical;
		}
	}

	function handleJump(value: string) {
		if (value.startsWith('#')) {
			const num = parseInt(value.slice(1), 10);
			if (num >= 1 && num <= totalPages) {
				docState.currentPage = num;
			}
			return;
		}
		const physical = logicalToPhysical[value] ?? logicalToPhysical[value.toUpperCase()];
		if (physical != null) {
			docState.currentPage = physical;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if ((e.target as HTMLElement)?.tagName === 'INPUT') return;

		if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
			e.preventDefault();
			docState.currentPage = Math.max(1, docState.currentPage - step);
		} else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
			e.preventDefault();
			docState.currentPage = Math.min(totalPages, docState.currentPage + step);
		} else if (e.key === 'Home') {
			docState.currentPage = 1;
		} else if (e.key === 'End') {
			docState.currentPage = totalPages;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="flex h-full">
	<!-- Sidebar -->
	<aside class="w-80 shrink-0 flex flex-col border-r border-slate-600">
		<div class="p-3 border-b border-slate-600">
			<h1 class="text-base font-bold">1994 Electrical Wiring</h1>
			<input
				type="text"
				bind:value={docState.navSearch}
				placeholder="Search sections..."
				class="mt-2 w-full px-2 py-1 text-sm bg-slate-700 border border-slate-500 rounded focus:outline-none focus:border-slate-400"
			/>
		</div>
		<nav class="flex-1 overflow-y-auto p-2">
			<NavTree entries={filteredNavigation} onNavigate={navigateToRef} />
		</nav>
	</aside>

	<!-- Main viewer -->
	<main class="flex-1 min-w-0">
		<PageViewer
			pages={manual.pages}
			currentPage={docState.currentPage}
			layout={docState.layout}
			pageShift={docState.pageShift}
			imageBase="/data/electrical_wiring/1994"
			onPageChange={(p) => docState.currentPage = p}
			onLayoutChange={(l) => docState.layout = l}
			onShiftChange={(s) => docState.pageShift = s}
			onJump={handleJump}
		/>
	</main>
</div>
