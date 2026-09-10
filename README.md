# MitsuDocs

A static web application for browsing scanned Mitsubishi Pajero / Montero / Shogun service manuals. No backend — the app reads pre-processed JSON index files and serves scanned page images directly from the filesystem.

> **Note:** The `source/` (original PDFs) and `data/` (processed images and indexes) directories are not included in this repository. You must supply your own scanned manual PDFs and run the data processing pipeline to generate the required data files.

## User Guide

See the [User Guide](docs/USER_GUIDE.md) for a visual tour of all features with screenshots.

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
├── scripts/             # data processing pipeline (Python + Bash)
├── data/                # manual data (JSON indexes + PNG page images)
│   ├── electrical_wiring/
│   ├── technical_information_manuals/
│   └── workshop_manuals/
├── source/              # original PDF manuals (input)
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

## Data Processing Pipeline

The `data/` directory is generated from source PDFs using a series of Python scripts and a shell helper in `scripts/`. The pipeline requires [Ollama](https://ollama.com/) running locally with the `qwen3-vl:8b` vision model, and [qpdf](https://qpdf.readthedocs.io/) for PDF decryption.

### Prerequisites

- Python 3.12+ with [Pillow](https://python-pillow.org/) (`pip install Pillow`)
- [Ollama](https://ollama.com/) running locally (`ollama serve`)
- Vision model pulled: `ollama pull qwen3-vl:8b`
- [qpdf](https://qpdf.readthedocs.io/) (`brew install qpdf`)

### Pipeline Steps

The scripts are meant to be run in order. Each is idempotent and supports `--dry-run`.

#### 1. Unlock PDFs — `scripts/unlock_pdfs.sh`

Removes owner/permissions passwords (copy, print, modify restrictions) from source PDFs using `qpdf`. Does **not** crack user/open passwords.

```bash
./scripts/unlock_pdfs.sh source/
```

- Processes all `.pdf` files in the given directory
- Creates `*_unlocked.pdf` alongside each original
- Skips already-unlocked files and unencrypted PDFs

#### 2. Scan Pages — `scripts/scan_pages.py`

Extracts logical page numbers (e.g. `1A-5`, `3B-12`) from scanned page images using Ollama vision. Each page image is sent to the model which reads the section number printed at the top of the page.

```bash
python scripts/scan_pages.py                         # process all index files
python scripts/scan_pages.py "1994.json"             # specific file
python scripts/scan_pages.py --skip-existing         # only scan pages without logical_page
python scripts/scan_pages.py --dry-run               # preview without writing
```

- Finds all JSON index files under `data/` that contain a `pages` key
- Skips structured data files (`connector_index.json`, `pinouts.json`, etc.)
- Updates each page entry with a `logical_page` field
- Saves after every page for resilience against interruptions
- Migrates old format (plain filename strings) to new format (`{ file, logical_page }`)

#### 3. Build Navigation — `scripts/build_navigation.py`

Builds a recursive table-of-contents tree by sending TOC page images to Ollama vision. The model reads section titles, page references, and hierarchical groupings from the scanned TOC pages.

```bash
python scripts/build_navigation.py "electrical_wiring/1994.json" 2
python scripts/build_navigation.py "electrical_wiring/1994.json" 2 --dry-run
```

- Takes a JSON index file (relative to `data/`) and the physical page number of the first TOC page
- Reads the TOC page, then checks subsequent pages for continuations
- Recursively follows section references to build nested sub-trees (max depth 3)
- Falls back to a simpler prompt if the main prompt times out on dense pages
- Writes the resulting tree as a `navigation` key in the JSON index file

The navigation tree structure:

```json
{
  "navigation": [
    {
      "title": "Section A — General",
      "ref": "1A",
      "children": [
        { "title": "How to Use This Manual", "ref": "1A-2" },
        { "title": "Abbreviations", "ref": "1A-5" }
      ]
    }
  ]
}
```

#### 4. Generate Thumbnails — `scripts/generate_thumbnails.py`

Creates multi-resolution WebP thumbnails for all page PNGs. Uses parallel processing for speed.

```bash
python scripts/generate_thumbnails.py                # generate all sizes
python scripts/generate_thumbnails.py --sizes sm md  # specific sizes only
python scripts/generate_thumbnails.py --force        # regenerate all
python scripts/generate_thumbnails.py --dry-run      # preview
```

- Outputs to `data/thumbnails/{size}/` mirroring the source directory tree
- Three sizes: `sm` (150px), `md` (400px), `lg` (800px) width, aspect ratio preserved
- WebP format at quality 80
- Skips up-to-date thumbnails (compares mtime)
- Parallel workers (defaults to CPU count)

### Data Format

The pipeline produces the following files in `data/`:

| File | Description |
|------|-------------|
| `{manual}/{year}.json` | Page index with `pages` map (physical → `{ file, logical_page }`) and `navigation` tree |
| `{manual}/{year}/*.png` | Full-resolution scanned page images (2205 × 2856 px) |
| `connector_index.json` | Connector list with names, page refs, and pin counts |
| `pinouts.json` | Connector pinout tables (pin → wire color, function) |
| `part_index.json` | Part list with names and connector cross-references |
| `fuses_and_relays.json` | Fuse boxes, fusible links, relays, and junction blocks |
| `thumbnails/{sm,md,lg}/` | WebP thumbnails at 150/400/800px width |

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

## Support

If you find this project useful, consider [buying me a coffee](https://buymeacoffee.com/emdzej) ☕ or [sponsoring on GitHub](https://github.com/sponsors/emdzej) or if it's your thing: via PayPal

[![Donate with PayPal](https://www.paypalobjects.com/en_US/PL/i/btn/btn_donateCC_LG.gif)](https://www.paypal.com/donate/?business=TDBR3A97PLQRQ&no_recurring=0&item_name=%28emdzej%29&currency_code=PLN)

## License

This project is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).
