import { browser } from '$app/environment';

// --- Types ---

export type BookmarkType =
	| 'electrical-wiring-page'
	| 'electrical-wiring-connector'
	| 'electrical-wiring-part';

export interface Bookmark {
	id: string;
	type: BookmarkType;
	title: string;
	/** Type-specific key: logical page ref, connector_no, part_name */
	ref: string;
	createdAt: string;
}

export interface BookmarkCollection {
	id: string;
	name: string;
	items: Bookmark[];
}

export interface BookmarkData {
	collections: BookmarkCollection[];
}

const STORAGE_KEY = 'mitsudocs-bookmarks';
const DEFAULT_COLLECTION_ID = 'default';
const DEFAULT_COLLECTION_NAME = 'Bookmarks';

// --- Reactive state ---

let collections: BookmarkCollection[] = $state(load());

function load(): BookmarkCollection[] {
	if (!browser) return [makeDefault()];
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) {
			const data: BookmarkData = JSON.parse(raw);
			if (data.collections?.length) return data.collections;
		}
	} catch {
		// corrupted — reset
	}
	return [makeDefault()];
}

function makeDefault(): BookmarkCollection {
	return { id: DEFAULT_COLLECTION_ID, name: DEFAULT_COLLECTION_NAME, items: [] };
}

function persist() {
	if (!browser) return;
	const data: BookmarkData = { collections };
	localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// --- Public API ---

export function getCollections(): BookmarkCollection[] {
	return collections;
}

export function addBookmark(collectionId: string, type: BookmarkType, ref: string, title: string) {
	const col = collections.find((c) => c.id === collectionId);
	if (!col) return;
	// Avoid duplicates in same collection
	if (col.items.some((b) => b.type === type && b.ref === ref)) return;
	col.items.push({
		id: crypto.randomUUID(),
		type,
		title,
		ref,
		createdAt: new Date().toISOString(),
	});
	persist();
}

export function removeBookmark(collectionId: string, bookmarkId: string) {
	const col = collections.find((c) => c.id === collectionId);
	if (!col) return;
	col.items = col.items.filter((b) => b.id !== bookmarkId);
	persist();
}

export function createCollection(name: string): string {
	const id = crypto.randomUUID();
	collections.push({ id, name, items: [] });
	persist();
	return id;
}

export function renameCollection(collectionId: string, name: string) {
	const col = collections.find((c) => c.id === collectionId);
	if (col) {
		col.name = name;
		persist();
	}
}

export function removeCollection(collectionId: string) {
	if (collectionId === DEFAULT_COLLECTION_ID) return; // can't delete default
	collections = collections.filter((c) => c.id !== collectionId);
	persist();
}

/** Check if a ref is bookmarked in any collection */
export function isBookmarked(type: BookmarkType, ref: string): boolean {
	return collections.some((c) => c.items.some((b) => b.type === type && b.ref === ref));
}

// --- Export / Import ---

export function exportBookmarks(): string {
	const data: BookmarkData = { collections };
	return JSON.stringify(data, null, 2);
}

export function importBookmarks(json: string): { ok: boolean; error?: string } {
	try {
		const data: BookmarkData = JSON.parse(json);
		if (!data.collections || !Array.isArray(data.collections)) {
			return { ok: false, error: 'Invalid format: missing collections array' };
		}
		// Merge: add new collections, merge items into existing by name
		for (const imported of data.collections) {
			const existing = collections.find((c) => c.name === imported.name);
			if (existing) {
				for (const item of imported.items) {
					if (!existing.items.some((b) => b.type === item.type && b.ref === item.ref)) {
						existing.items.push(item);
					}
				}
			} else {
				collections.push({ ...imported, id: crypto.randomUUID() });
			}
		}
		persist();
		return { ok: true };
	} catch {
		return { ok: false, error: 'Invalid JSON' };
	}
}

/** URL for navigating to a bookmark */
export function bookmarkUrl(bookmark: Bookmark): string {
	switch (bookmark.type) {
		case 'electrical-wiring-page':
			return `/electrical-wiring?page=${encodeURIComponent(bookmark.ref)}`;
		case 'electrical-wiring-connector':
			return `/electrical-wiring/connectors?q=${encodeURIComponent(bookmark.ref)}`;
		case 'electrical-wiring-part':
			return `/electrical-wiring/parts?q=${encodeURIComponent(bookmark.ref)}`;
	}
}

/** Human-readable type label */
export function bookmarkTypeLabel(type: BookmarkType): string {
	switch (type) {
		case 'electrical-wiring-page': return 'Page';
		case 'electrical-wiring-connector': return 'Connector';
		case 'electrical-wiring-part': return 'Part';
	}
}
