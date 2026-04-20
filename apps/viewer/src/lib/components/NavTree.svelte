<script lang="ts">
	import NavTree from './NavTree.svelte';
	import type { NavEntry } from '$lib/types/manual';

	interface Props {
		entries: NavEntry[];
		onNavigate: (ref: string) => void;
		depth?: number;
	}

	let { entries, onNavigate, depth = 0 }: Props = $props();

	let collapsed: Record<string, boolean> = $state({});

	function toggle(title: string) {
		collapsed[title] = !collapsed[title];
	}

	function handleClick(entry: NavEntry) {
		if (entry.ref) {
			onNavigate(entry.ref);
		}
		if (entry.children?.length) {
			toggle(entry.title);
		}
	}
</script>

<ul class="list-none {depth === 0 ? 'pl-0' : 'pl-4'}">
	{#each entries as entry}
		<li>
			<button
				class="flex items-center gap-1 w-full text-left py-1 px-2 text-sm rounded
					hover:bg-slate-600 transition-colors
					{entry.ref ? 'text-slate-100 cursor-pointer' : 'text-slate-400'}
					{entry.children?.length ? 'font-semibold' : 'font-normal'}"
				onclick={() => handleClick(entry)}
			>
				{#if entry.children?.length}
					<span class="inline-block w-4 text-xs text-slate-400 shrink-0 transition-transform {collapsed[entry.title] ? '' : 'rotate-90'}">&#9654;</span>
				{:else}
					<span class="inline-block w-4"></span>
				{/if}
				<span class="truncate">{entry.title}</span>
				{#if entry.ref}
					<span class="ml-auto text-xs text-slate-400 shrink-0">{entry.ref}</span>
				{/if}
			</button>
			{#if entry.children?.length && !collapsed[entry.title]}
				<NavTree entries={entry.children} {onNavigate} depth={depth + 1} />
			{/if}
		</li>
	{/each}
</ul>
