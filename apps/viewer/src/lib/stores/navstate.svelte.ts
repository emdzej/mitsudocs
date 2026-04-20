/**
 * Persistent navigation state — survives client-side route changes
 * because module-level $state persists in memory across SvelteKit navigations.
 */

// Documents page
export const docState = $state({
	currentPage: 1,
	layout: '2-page' as '1-page' | '2-page',
	pageShift: 0 as 0 | 1,
	navSearch: '',
});

// Connectors page
export const connState = $state({
	search: '',
	sectionFilter: '',
	selectedNo: null as string | null,
	showPinout: false,
	previewLogical: null as string | null,
	previewPhysical: null as number | null,
});

// Parts page
export const partsState = $state({
	search: '',
	sectionFilter: '',
	selectedName: null as string | null,
	previewLogical: null as string | null,
	previewPhysical: null as number | null,
});

// Fuses page
export const fusesState = $state({
	activeSection: 'fusible_links' as 'fusible_links' | 'dedicated_fuses' | 'multi_purpose_fuses' | 'junction_block',
	previewLogical: null as string | null,
	previewPhysical: null as number | null,
});
