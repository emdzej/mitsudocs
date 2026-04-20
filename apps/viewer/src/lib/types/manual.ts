export interface NavEntry {
	title: string;
	ref: string | null;
	children?: NavEntry[];
}

export interface PageEntry {
	file: string;
	logical_page?: string;
}

export interface ManualIndex {
	pages: Record<string, PageEntry>;
	navigation: NavEntry[];
}

// Connector Index
export interface Connector {
	connector_no: string;
	section: string;
	parts_name: string;
	circuit_pages: string[];
	wiring_pages: string[];
}

export interface ConnectorIndex {
	metadata: Record<string, unknown>;
	connectors: Connector[];
}

// Pinouts
export interface PinConnection {
	device: string;
	terminal: string | null;
	direction: 'source' | 'through' | 'destination';
}

export interface Pin {
	pin: number;
	wire_colour: string | null;
	wire_size_mm2: number | null;
	signal: string | null;
	connects_to: PinConnection[];
	variant: string | null;
	source_page: string | null;
	notes: string | null;
}

export interface ConnectorPinout {
	part_name: string;
	connector_type: string;
	pin_count: number;
	source_pages: string[];
	pins: Pin[];
}

export interface PinoutIndex {
	metadata: Record<string, unknown>;
	connectors: Record<string, ConnectorPinout>;
}

// Parts
export interface Part {
	part_name: string;
	connectors: string[];
	sections: string[];
	circuit_pages: string[];
	wiring_pages: string[];
}

// Fuses & Relays
export interface FusibleLink {
	no: number;
	circuit: string | null;
	housing_colour: string | null;
	rated_capacity_a: number | null;
}

export interface DedicatedFuse {
	no: number;
	power_supply: string;
	rated_capacity_a: number | number[] | null;
	housing_colour: string | string[] | null;
	circuit: string | null;
	notes?: string;
}

export interface MultiPurposeFuse {
	no: number;
	power_supply: string;
	rated_capacity_a: number | null;
	circuit: string | null;
}

export interface JunctionBlockSide {
	connectors: string[];
	also_contains?: string[];
	harness_connections: Record<string, string>;
}

export interface FusesAndRelays {
	metadata: Record<string, unknown>;
	fusible_links: {
		description: string;
		links: FusibleLink[];
		wire_colours_at_relay_box: Record<string, string | null>;
	};
	dedicated_fuses: {
		description: string;
		fuses: DedicatedFuse[];
		wire_colours_at_relay_box: Record<string, string>;
	};
	multi_purpose_fuses: {
		description: string;
		fuses: MultiPurposeFuse[];
	};
	junction_block_connectors: {
		description: string;
		front: JunctionBlockSide;
		back: JunctionBlockSide;
	};
}

export interface PartIndex {
	metadata: Record<string, unknown>;
	parts: Part[];
	indexes: {
		by_part_name: Record<string, number>;
		by_section: Record<string, string[]>;
		circuit_page_to_parts: Record<string, string[]>;
		wiring_page_to_parts: Record<string, string[]>;
	};
}
