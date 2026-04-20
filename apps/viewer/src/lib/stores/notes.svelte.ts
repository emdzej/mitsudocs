import { browser } from '$app/environment';

// --- Types ---

export type NoteType =
	| 'electrical-wiring-page'
	| 'electrical-wiring-connector'
	| 'electrical-wiring-part';

export interface Note {
	id: string;
	type: NoteType;
	/** Auto-derived title (e.g. page ref, connector no, part name) */
	title: string;
	/** Type-specific key: logical page ref, connector_no, part_name */
	ref: string;
	/** User-written note text */
	text: string;
	createdAt: string;
	updatedAt: string;
}

export interface NotesData {
	notes: Note[];
}

const STORAGE_KEY = 'mitsudocs-notes';

// --- Reactive state ---

let notes: Note[] = $state(load());

function load(): Note[] {
	if (!browser) return [];
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) {
			const data: NotesData = JSON.parse(raw);
			if (Array.isArray(data.notes)) return data.notes;
		}
	} catch {
		// corrupted — reset
	}
	return [];
}

function persist() {
	if (!browser) return;
	const data: NotesData = { notes };
	localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// --- Public API ---

export function getNotes(): Note[] {
	return notes;
}

/** Get all notes for a specific entity */
export function getNotesFor(type: NoteType, ref: string): Note[] {
	return notes.filter((n) => n.type === type && n.ref === ref);
}

/** Check if an entity has any notes */
export function hasNotes(type: NoteType, ref: string): boolean {
	return notes.some((n) => n.type === type && n.ref === ref);
}

/** Count notes for an entity */
export function noteCount(type: NoteType, ref: string): number {
	return notes.filter((n) => n.type === type && n.ref === ref).length;
}

export function addNote(type: NoteType, ref: string, title: string, text: string) {
	const now = new Date().toISOString();
	notes.push({
		id: crypto.randomUUID(),
		type,
		title,
		ref,
		text,
		createdAt: now,
		updatedAt: now,
	});
	persist();
}

export function updateNote(noteId: string, text: string) {
	const note = notes.find((n) => n.id === noteId);
	if (!note) return;
	note.text = text;
	note.updatedAt = new Date().toISOString();
	persist();
}

export function removeNote(noteId: string) {
	notes = notes.filter((n) => n.id !== noteId);
	persist();
}

// --- Export / Import ---

export function exportNotes(): string {
	const data: NotesData = { notes };
	return JSON.stringify(data, null, 2);
}

export function importNotes(json: string): { ok: boolean; error?: string } {
	try {
		const data: NotesData = JSON.parse(json);
		if (!Array.isArray(data.notes)) {
			return { ok: false, error: 'Invalid format: missing notes array' };
		}
		// Merge: skip duplicates by type+ref+text
		for (const imported of data.notes) {
			if (!notes.some((n) => n.type === imported.type && n.ref === imported.ref && n.text === imported.text)) {
				notes.push({ ...imported, id: crypto.randomUUID() });
			}
		}
		persist();
		return { ok: true };
	} catch {
		return { ok: false, error: 'Invalid JSON' };
	}
}

/** URL for navigating to the entity a note refers to */
export function noteUrl(note: Note): string {
	switch (note.type) {
		case 'electrical-wiring-page':
			return `/electrical-wiring?page=${encodeURIComponent(note.ref)}`;
		case 'electrical-wiring-connector':
			return `/electrical-wiring/connectors?q=${encodeURIComponent(note.ref)}`;
		case 'electrical-wiring-part':
			return `/electrical-wiring/parts?q=${encodeURIComponent(note.ref)}`;
	}
}

/** Human-readable type label */
export function noteTypeLabel(type: NoteType): string {
	switch (type) {
		case 'electrical-wiring-page': return 'Page';
		case 'electrical-wiring-connector': return 'Connector';
		case 'electrical-wiring-part': return 'Part';
	}
}
