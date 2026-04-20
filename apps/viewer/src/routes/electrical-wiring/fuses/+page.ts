import type { FusesAndRelays, ManualIndex } from '$lib/types/manual';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const [fusesRes, manualRes] = await Promise.all([
		fetch('/data/electrical_wiring/fuses_and_relays.json'),
		fetch('/data/electrical_wiring/1994.json'),
	]);

	const fuses: FusesAndRelays = await fusesRes.json();
	const manual: ManualIndex = await manualRes.json();

	return { fuses, manual };
};
