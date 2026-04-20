# MitsuDocs — Product Specification

## Overview

Web application for browsing scanned Mitsubishi Pajero/Montero/Shogun service manuals.
Static frontend (no backend) — reads pre-processed JSON index files and serves scanned page images.

## Tech Stack

- **Framework**: SvelteKit (Svelte 5) + TypeScript
- **Styling**: Tailwind CSS 4
- **Package manager**: pnpm
- **UI library**: `@emdzej/ui-kit` (Svelte 5 + Tailwind, optional integration)
- **Data**: Static JSON files + PNG images served from `static/data/` (symlinked)

## Data Sources

All data lives under `data/` at the project root (symlinked into `webapp/static/data/`).

### Manual Indexes (`*.json` per year)

```
{
  "pages": {
    "<physical_page>": {
      "file": "filename.png",
      "logical_page": "1A-5"   // optional
    }
  },
  "navigation": [              // TOC tree, recursive
    {
      "title": "Section Name",
      "ref": "1A",             // logical page ref, or null for group headers
      "children": [...]
    }
  ]
}
```

Available manuals:
- `electrical_wiring/1994.json` — 459 pages, fully scanned + navigation tree
- `electrical_wiring/1991-1993.json` — scanned, no navigation yet
- `workshop_manuals/*.json` — ~28 manuals, scanned, no navigation
- `technical_information_manuals/*.json` — ~9 manuals, scanned, no navigation

### Connector Index (`electrical_wiring/connector_index.json`)

```
{
  "metadata": { ... },
  "connectors": [
    {
      "connector_no": "A-01",
      "section": "A",
      "parts_name": "Headlamp washer motor ...",
      "circuit_pages": ["4A-268"],       // logical page refs
      "wiring_pages": ["2A-4", "2A-8"]   // logical page refs
    }
  ]
}
```

### Pinouts (`electrical_wiring/pinouts.json`)

```
{
  "metadata": { ... },
  "connectors": {
    "<connector_no>": {
      "part_name": "...",
      "connector_type": "intermediate",
      "pin_count": 12,
      "source_pages": ["4A-155"],
      "pins": [
        {
          "pin": 1,
          "wire_colour": "G-W",
          "wire_size_mm2": null,
          "signal": "Headlamp washer power",
          "connects_to": [
            { "device": "Dedicated Fuse 5", "terminal": null, "direction": "source" },
            { "device": "Tail lamp relay", "terminal": null, "direction": "through" },
            { "device": "Headlamp washer", "terminal": null, "direction": "destination" }
          ],
          "variant": null,
          "source_page": "4A-160",
          "notes": null
        }
      ]
    }
  }
}
```

### Part Index (`electrical_wiring/part_index.json`)

```
{
  "metadata": { "stats": { "total_parts": 268, ... } },
  "parts": [
    {
      "part_name": "2WD/4WD detection switch",
      "connectors": ["B-07"],
      "sections": ["B"],
      "circuit_pages": ["4A-304"],
      "wiring_pages": ["2A-41"]
    }
  ]
}
```

### Fuses & Relays (`electrical_wiring/fuses_and_relays.json`)

```
{
  "metadata": { ... },
  "fusible_links": {
    "links": [{ "no": 1, "circuit": "...", "housing_colour": "Yellow", "rated_capacity_a": 60 }]
  },
  "dedicated_fuses": {
    "fuses": [{ "no": 1, "power_supply": "Battery/Alternator", "rated_capacity_a": 15, "housing_colour": "Blue", "circuit": "..." }]
  },
  "multi_purpose_fuses": {
    "fuses": [{ "no": 1, "power_supply": "Battery", "rated_capacity_a": 20, "circuit": "..." }]
  },
  "junction_block_connectors": {
    "front": { "connectors": [...], "harness_connections": {...} },
    "back":  { "connectors": [...], "harness_connections": {...} }
  }
}
```

---

## Features

### 1. Document Browser ✅ (implemented)

Browse scanned pages from a manual index.

- [x] Tree navigation built from `navigation` array in JSON
- [x] Expand/collapse TOC sections
- [x] Click TOC entry → jump to logical page
- [x] Jump to page by physical number or logical page ref (e.g. `1A-5`)
- [x] 1-page / 2-page layout toggle
- [x] Display pages side-by-side in 2-page mode
- [x] Fit modes: Fit Page, Fit Width, manual zoom
- [x] Mouse wheel scrolls through pages
- [x] Ctrl/Cmd + wheel to zoom
- [x] Keyboard navigation (Left/Right, PageUp/Down, Home/End)
- [x] White margin/padding around page images
- [ ] Print button (print current page or spread)

### 2. Connector Browser

Browse `connector_index.json`. For each connector:

- [ ] Searchable/filterable list of all connectors
- [ ] Filter by section (A, B, C, D, E, F, G)
- [ ] Search by connector number or parts name
- [ ] For each connector, show linked pages:
  - Circuit diagram pages (`circuit_pages`)
  - Wiring harness pages (`wiring_pages`)
- [ ] Thumbnail previews of linked pages
- [ ] Click to open page in Document Browser (side-by-side with connector list, or navigate to it)
- [ ] View pinout data from `pinouts.json` on demand:
  - Pin number, wire colour, signal name
  - Connection chain visualization (source → through → destination)
  - Variant indicator (LHD/RHD/engine type)

### 3. Parts Browser

Browse `part_index.json`.

- [ ] Searchable/filterable list of all 268 parts
- [ ] For each part, show:
  - Associated connectors
  - Sections
  - Circuit diagram pages (clickable → Document Browser)
  - Wiring harness pages (clickable → Document Browser)
- [ ] Group or filter by section

### 4. Fuses & Relays Browser

Browse `fuses_and_relays.json`.

- [ ] Tabbed or sectioned view:
  - Fusible links (13 items)
  - Dedicated fuses (9 items)
  - Multi-purpose fuses (19 items)
  - Junction block connector layout
- [ ] For each fuse/link:
  - Number, circuit description, rated capacity, housing colour
  - Power supply (for fuses)
  - Wire colour at relay box (where available)
- [ ] Colour-coded capacity badges
- [ ] Search by circuit name
- [ ] Junction block layout: front/back connector lists with harness connection descriptions

---

## Navigation & Routing

| Route | Feature |
|---|---|
| `/` | Redirect to `/electrical-wiring` |
| `/electrical-wiring` | Document Browser (1994 manual) |
| `/electrical-wiring/connectors` | Connector Browser |
| `/electrical-wiring/parts` | Parts Browser |
| `/electrical-wiring/fuses` | Fuses & Relays Browser |

Future routes (when navigation trees are built):
- `/workshop-manuals/:slug`
- `/technical-information/:slug`

---

## Design Notes

- Dark theme (zinc-900 background, zinc-100 text)
- Sidebar navigation pattern (280-320px wide)
- Pages rendered with white background + padding to simulate paper margins
- All page references are logical page strings (e.g. `4A-268`) that resolve to physical page numbers via the index
- Cross-linking: any page reference in connectors/parts/fuses should be clickable and open in the Document Browser

---

## Data Processing Scripts

Located at project root (not part of webapp):

- `scan_pages.py` — Extract logical page numbers from scanned images via Ollama (qwen3-vl:8b)
- `build_navigation.py` — Build recursive TOC tree from table-of-contents pages via Ollama

---

## Future Work

- [ ] Build navigation trees for remaining manuals (1991-1993 electrical, workshop, technical info)
- [ ] Manual selector (switch between years/types)
- [ ] Full-text search across all manuals (would require OCR pipeline)
- [ ] Integrate `@emdzej/ui-kit` components for consistent styling
- [ ] Bookmark/recently viewed pages
- [ ] Deep linking (URL reflects current page for sharing)
