import { browser } from '$app/environment';

// --- Types ---

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink';

export interface Stroke {
	id: string;
	color: HighlightColor;
	/** Points in image-space coordinates [x, y][] */
	points: [number, number][];
}

export interface PageHighlights {
	/** Keyed by logical page ref (e.g. "4A-6") or "#<physical>" */
	[pageRef: string]: Stroke[];
}

export interface HighlightsData {
	highlights: PageHighlights;
}

const STORAGE_KEY = 'mitsudocs-highlights';

// --- Color map ---

export const HIGHLIGHT_COLORS: Record<HighlightColor, string> = {
	yellow: '#facc15',
	green: '#4ade80',
	blue: '#60a5fa',
	pink: '#f472b6',
};

// --- Reactive state ---

let highlights: PageHighlights = $state(load());

/** Global visibility toggle */
export const highlightSettings = $state({ visible: true });

function load(): PageHighlights {
	if (!browser) return {};
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) {
			const data: HighlightsData = JSON.parse(raw);
			if (data.highlights && typeof data.highlights === 'object') return data.highlights;
		}
	} catch {
		// corrupted — reset
	}
	return {};
}

function persist() {
	if (!browser) return;
	const data: HighlightsData = { highlights };
	localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// --- Public API ---

export function getStrokes(pageRef: string): Stroke[] {
	return highlights[pageRef] ?? [];
}

export function hasHighlights(pageRef: string): boolean {
	return (highlights[pageRef]?.length ?? 0) > 0;
}

export function totalHighlightCount(): number {
	let count = 0;
	for (const strokes of Object.values(highlights)) {
		count += strokes.length;
	}
	return count;
}

export function addStroke(pageRef: string, color: HighlightColor, points: [number, number][]) {
	if (points.length < 2) return;
	if (!highlights[pageRef]) {
		highlights[pageRef] = [];
	}
	highlights[pageRef].push({
		id: crypto.randomUUID(),
		color,
		points,
	});
	persist();
}

export function removeStroke(pageRef: string, strokeId: string) {
	const strokes = highlights[pageRef];
	if (!strokes) return;
	highlights[pageRef] = strokes.filter((s) => s.id !== strokeId);
	if (highlights[pageRef].length === 0) {
		delete highlights[pageRef];
	}
	persist();
}

export function clearPage(pageRef: string) {
	delete highlights[pageRef];
	persist();
}

// --- Export / Import ---

export function exportHighlights(): string {
	const data: HighlightsData = { highlights };
	return JSON.stringify(data, null, 2);
}

export function importHighlights(json: string): { ok: boolean; error?: string } {
	try {
		const data: HighlightsData = JSON.parse(json);
		if (!data.highlights || typeof data.highlights !== 'object') {
			return { ok: false, error: 'Invalid format: missing highlights object' };
		}
		// Merge: add strokes per page, skip duplicates by id
		for (const [pageRef, strokes] of Object.entries(data.highlights)) {
			if (!highlights[pageRef]) {
				highlights[pageRef] = [];
			}
			for (const stroke of strokes) {
				if (!highlights[pageRef].some((s) => s.id === stroke.id)) {
					highlights[pageRef].push({ ...stroke, id: stroke.id ?? crypto.randomUUID() });
				}
			}
		}
		persist();
		return { ok: true };
	} catch {
		return { ok: false, error: 'Invalid JSON' };
	}
}
