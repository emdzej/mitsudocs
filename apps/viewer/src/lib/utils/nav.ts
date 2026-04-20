import type { NavEntry } from '$lib/types/manual';

/** Build a map from logical page ref to the nav entry title */
export function buildRefTitleMap(entries: NavEntry[]): Record<string, string> {
	const map: Record<string, string> = {};
	function walk(entries: NavEntry[]) {
		for (const entry of entries) {
			if (entry.ref && !map[entry.ref]) {
				map[entry.ref] = entry.title;
			}
			if (entry.children) walk(entry.children);
		}
	}
	walk(entries);
	return map;
}
