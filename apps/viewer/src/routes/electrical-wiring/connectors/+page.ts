import type { ConnectorIndex, PinoutIndex, ManualIndex } from '$lib/types/manual';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const [connectorRes, pinoutRes, manualRes] = await Promise.all([
		fetch('/data/electrical_wiring/connector_index.json'),
		fetch('/data/electrical_wiring/pinouts.json'),
		fetch('/data/electrical_wiring/1994.json'),
	]);

	const connectors: ConnectorIndex = await connectorRes.json();
	const pinouts: PinoutIndex = await pinoutRes.json();
	const manual: ManualIndex = await manualRes.json();

	return { connectors, pinouts, manual };
};
