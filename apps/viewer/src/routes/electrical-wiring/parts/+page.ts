import type { PartIndex, ManualIndex } from '$lib/types/manual';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const [partsRes, manualRes] = await Promise.all([
		fetch('/data/electrical_wiring/part_index.json'),
		fetch('/data/electrical_wiring/1994.json'),
	]);

	const parts: PartIndex = await partsRes.json();
	const manual: ManualIndex = await manualRes.json();

	return { parts, manual };
};
