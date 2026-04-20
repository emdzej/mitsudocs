# MitsuDocs User Guide

A quick tour of MitsuDocs features for browsing scanned Mitsubishi Pajero / Montero / Shogun service manuals.

## Document Browser

The main view for reading manual pages. A collapsible navigation tree on the left lets you browse sections; the page viewer on the right displays scanned pages with toolbar controls.

![Document Browser — single page](screenshots/01-document-browser.png)

### Layouts and Fit Modes

Switch between **1-page** and **2-page** layouts using the toolbar. Three fit modes are available: **Fit Width**, **Fit Page**, and **Manual** (free zoom).

![Two-page layout](screenshots/02-document-browser-2page.png)

![Fit Page mode](screenshots/03-document-browser-fit-page.png)

### Navigation

- Use the **tree sidebar** to jump to any section
- Type a page number in the **jump box** (press `g` to focus). Prefix with `#` for physical page numbers, otherwise logical page references like `1A-5` are used
- `←` / `→` arrows for prev/next page
- **Zoom**: `Alt + scroll` or trackpad pinch zooms to cursor. `Esc` resets to fit-width

## Connector Browser

Browse all electrical connectors extracted from the manual. The list is searchable and filterable.

![Connector list](screenshots/04-connectors-list.png)

![Connector search](screenshots/05-connectors-search.png)

Selecting a connector shows its **pinout table** (pin number, wire colour, function) and an inline page preview of the relevant manual page.

![Connector detail with pinout](screenshots/06-connector-detail.png)

## Parts Browser

Browse electrical parts with cross-references to their connectors. Search by part name or number.

![Parts list](screenshots/07-parts-list.png)

![Parts search](screenshots/08-parts-search.png)

Selecting a part shows its connector links (clickable — navigates to the Connectors page) and an inline page preview.

![Part detail](screenshots/09-part-detail.png)

## Fuses & Relays Browser

Four tabbed sections: **Fuses**, **Fusible Links**, **Relays**, and **Junction Block Connectors**. Each table shows ratings, locations, and protected circuits.

![Fuses & Relays — Fuses tab](screenshots/10-fuses-relays.png)

![Fuses & Relays — Fusible Links tab](screenshots/11-fuses-relays-tab2.png)

## Bookmarks

Bookmark any page, connector, or part into named **collections**. The default collection is created automatically. Access bookmarks from the bookmark icon in the top-right header bar.

![Add bookmark dialog](screenshots/12-bookmark-dialog.png)

![Bookmarks popup — manage collections](screenshots/13-bookmarks-popup.png)

- Click the bookmark icon on any page, connector detail, or part detail to save it
- Organise bookmarks into collections via the Add dialog
- **Export / Import** bookmarks as JSON for backup or sharing
- All data is stored in your browser's localStorage

## Notes

Attach markdown notes to any page, connector, or part. Notes support GitHub-Flavoured Markdown with live preview.

![Add note dialog](screenshots/14-notes-dialog.png)

![Editing a note with markdown](screenshots/15-notes-editing.png)

![Notes popup — browse all notes](screenshots/16-notes-popup.png)

- Click the note icon on any entity to add or edit a note
- Markdown is rendered with GFM support (tables, task lists, line breaks)
- **Export / Import** notes as JSON
- Stored in localStorage

## Highlights

Draw coloured highlights directly on page images. Four colours available: yellow, green, blue, and pink. Highlights are semi-transparent so the underlying text remains readable.

![Highlights visible on a page](screenshots/17-highlights-visible.png)

![Draw mode with colour selection](screenshots/18-highlights-draw-mode.png)

- **Draw mode**: Select a colour swatch, then draw on the page
- **Erase mode**: Click on a stroke to delete it
- **Visibility toggle**: The highlight icon in the header bar toggles all highlights on/off
- **Export / Import** highlights as JSON
- Stored per-page in localStorage

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `g` | Focus the page jump box |
| `Esc` | Reset to fit-width; in preview, close |
| `←` / `→` | Previous / next page (in preview) |
| `Alt + scroll` | Zoom to cursor |
| Pinch | Zoom to cursor (trackpad) |

## Data Storage

All user data (bookmarks, notes, highlights) is stored in your browser's **localStorage**. Nothing is sent to a server. Use the Export/Import buttons in each popup to back up your data or transfer it between browsers.
