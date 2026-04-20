# MitsuDocs

A static web application for browsing scanned Mitsubishi Pajero / Montero / Shogun service manuals. No backend — the app reads pre-processed JSON index files and serves scanned page images directly from the filesystem.

## Features

- **Document Browser** — tree navigation, 1-page / 2-page layout, fit modes, zoom-to-cursor, panning, keyboard shortcuts
- **Connector Browser** — searchable connector list with pinout tables and inline page preview
- **Parts Browser** — searchable parts list with connector cross-links and page preview
- **Fuses & Relays Browser** — tabbed view of fuses, fusible links, relays and junction block connectors
- **Bookmarks** — organise pages, connectors and parts into collections; stored in localStorage; JSON export/import
- **Notes** — per-entity markdown notes with live preview; stored in localStorage; JSON export/import
- **Highlights** — draw coloured highlights on page images; per-page SVG strokes stored in localStorage; JSON export/import

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | SvelteKit (Svelte 5) with adapter-static |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Markdown | marked |
| Build | Vite 8, pnpm workspaces |
| Production | nginx (Docker) |

## Project Structure

```
mitsudocs/
├── apps/
│   └── viewer/          # @mitsudocs/viewer — SvelteKit SPA
│       └── src/
│           ├── lib/     # components, stores, types, utils
│           └── routes/  # pages (electrical-wiring, connectors, parts, fuses)
├── packages/            # shared packages (future use)
├── data/                # manual data (JSON indexes + PNG page images)
│   ├── electrical_wiring/
│   ├── technical_information_manuals/
│   └── workshop_manuals/
├── docs/                # product specification
├── Dockerfile           # multi-stage build → nginx
├── data.Dockerfile      # standalone data image
├── docker-compose.yaml  # orchestrates viewer + data volume
└── nginx.conf           # SPA fallback + caching rules
```

## Prerequisites

- [Node.js](https://nodejs.org/) 22+
- [pnpm](https://pnpm.io/) 9+

## Getting Started

```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev
```

The dev server expects manual data at `apps/viewer/static/data` (symlinked to `../../data` by default). If the symlink is missing:

```bash
ln -s ../../../data apps/viewer/static/data
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start Vite dev server with HMR |
| `pnpm build` | Build static SPA to `apps/viewer/build/` |
| `pnpm check` | Run svelte-check (type checking) |

## Docker

The app ships as two separate images:

- **`mitsudocs-viewer`** — nginx serving the built SPA
- **`mitsudocs-data`** — init container that populates a shared volume with manual data

### Quick Start

```bash
docker compose up --build
```

Opens at [http://localhost:3000](http://localhost:3000).

### Updating Data

Rebuild and re-run just the data container to refresh the volume:

```bash
docker compose build data
docker compose up data
docker compose restart viewer
```

### Custom Data Mount

To use a local data directory instead of the data image, override the volume in `docker-compose.yaml`:

```yaml
services:
  viewer:
    volumes:
      - /path/to/your/data:/usr/share/nginx/html/data:ro
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `g` | Focus the page jump box |
| `Esc` | Reset to fit-width; in preview, close |
| `←` / `→` | Previous / next page (in preview) |
| `Alt + scroll` | Zoom to cursor |
| Pinch | Zoom to cursor (trackpad) |

## Data Format

Manual data lives in `data/` as static JSON + PNG files:

- `electrical_wiring/1994.json` — page index with navigation tree (459 pages)
- `electrical_wiring/1994/*.png` — scanned page images (2205 × 2856 px)
- `electrical_wiring/connector_index.json` — 346 connectors
- `electrical_wiring/pinouts.json` — 343 connector pinout tables
- `electrical_wiring/part_index.json` — 268 parts
- `electrical_wiring/fuses_and_relays.json` — fuses, fusible links, relays

## License

Private project — not licensed for redistribution.
