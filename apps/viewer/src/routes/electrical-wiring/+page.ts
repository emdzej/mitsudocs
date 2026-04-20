import type { ManualIndex } from '$lib/types/manual';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const res = await fetch('/data/electrical_wiring/1994.json');
	const manual: ManualIndex = await res.json();
	return { manual };
};
