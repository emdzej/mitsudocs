#!/usr/bin/env python3
"""
Build a recursive navigation/TOC tree from scanned manual pages using Ollama vision.

Usage:
    python build_navigation.py "electrical wiring/1994.json" 2
    python build_navigation.py "workshop manuals/13-fuel.json" 1
    python build_navigation.py "workshop manuals/13-fuel.json" 1 --dry-run

Arguments:
    json_file    Path to JSON index file (relative to data/)
    start_page   Physical page number of the TOC page to start from
    --dry-run    Print the tree without saving to JSON
"""

import json
import sys
import time
import base64
import urllib.request
import urllib.error
from pathlib import Path

OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL = "qwen3-vl:8b"
DATA_DIR = Path(__file__).parent / "data"
MAX_DEPTH = 3
TIMEOUT = 300

TOC_PROMPT = "/nothink describe this table of contents as json. each entry has title and ref (page number). use children array for sub-items under a group header. if not a table of contents return empty array []"

# Fallback for dense pages where the full prompt times out
TOC_FALLBACK_PROMPT = "/nothink list the bold headers on this page as json array of strings. if not a table of contents return empty array []"

CONTINUATION_PROMPT = "/nothink is this a continuation of a table of contents? if yes, return entries as json with title and ref. use children array for sub-items. if not a table of contents return empty array []"

CONTINUATION_FALLBACK_PROMPT = "/nothink is this a continuation of a table of contents? if yes, list the bold headers as json array of strings. if not return empty array []"


def ask_ollama(image_path: str, prompt: str) -> str:
    """Send image to ollama and get raw text response."""
    t0 = time.time()
    print(f"    [ollama] sending {Path(image_path).name}...", end="", flush=True)
    with open(image_path, "rb") as f:
        img_b64 = base64.b64encode(f.read()).decode("utf-8")

    payload = json.dumps({
        "model": MODEL,
        "messages": [{
            "role": "user",
            "content": prompt,
            "images": [img_b64],
        }],
        "stream": False,
        "options": {"temperature": 0},
    }).encode("utf-8")

    req = urllib.request.Request(
        OLLAMA_URL,
        data=payload,
        headers={"Content-Type": "application/json"},
    )

    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            content = result.get("message", {}).get("content", "").strip()
            print(f" {time.time()-t0:.0f}s", flush=True)
            return content
        except (TimeoutError, urllib.error.URLError) as e:
            print(f" TIMEOUT ({time.time()-t0:.0f}s, attempt {attempt+1})")
            if attempt == 0:
                continue
            return "[]_TIMEOUT"
        except Exception as e:
            print(f" ERROR ({time.time()-t0:.0f}s): {e}")
            return "[]"
    return "[]"


def parse_json_response(text: str) -> list:
    """Parse JSON from model response. Returns a list of TOC entries.

    The model may return:
    - A JSON array of entries
    - A JSON object with title/children (wrapping object for a section)
    - An empty array [] for non-TOC pages
    """
    if "```" in text:
        parts = text.split("```")
        if len(parts) >= 3:
            text = parts[1]
            if text.startswith("json"):
                text = text[4:]
            text = text.strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        print(f"    WARN: Could not parse: {text[:200]!r}")
        return []

    if isinstance(parsed, list):
        return parsed
    if isinstance(parsed, dict):
        # Model returned a wrapping object like {"title": "...", "children": [...]}
        # Return the children as entries, or wrap the whole thing as a single-item list
        if "children" in parsed:
            return parsed["children"]
        if "title" in parsed:
            return [parsed]
    return []


def normalize_entries(entries: list) -> list:
    """Normalize TOC entries: ensure title/ref keys, handle nested children."""
    normalized = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        title = str(entry.get("title", "")).strip()
        if not title:
            continue

        ref = entry.get("ref")
        if ref is not None:
            ref = str(ref).strip()
            if ref.lower() == "null" or ref == "":
                ref = None

        node = {"title": title, "ref": ref}

        # Preserve children from model response (grouped TOCs)
        if "children" in entry and isinstance(entry["children"], list):
            node["children"] = normalize_entries(entry["children"])

        normalized.append(node)
    return normalized


def get_toc_entries(image_path: str, is_continuation: bool = False) -> list:
    """Extract TOC entries from a single page image. Falls back to headers-only on timeout."""
    prompt = CONTINUATION_PROMPT if is_continuation else TOC_PROMPT
    raw = ask_ollama(image_path, prompt)

    if raw == "[]_TIMEOUT":
        # Main prompt timed out — try simpler fallback
        fallback = CONTINUATION_FALLBACK_PROMPT if is_continuation else TOC_FALLBACK_PROMPT
        print(f"    Retrying with fallback prompt...")
        raw = ask_ollama(image_path, fallback)
        if raw == "[]_TIMEOUT":
            return []
        entries = parse_json_response(raw)
        # Fallback returns strings — convert to {title, ref: null}
        result = []
        for e in entries:
            if isinstance(e, str):
                result.append({"title": e, "ref": None})
            elif isinstance(e, dict):
                result.append(e)
        return normalize_entries(result) if any(isinstance(e, dict) for e in result) else result

    entries = parse_json_response(raw)
    return normalize_entries(entries)


def build_logical_page_index(pages: dict) -> dict:
    """Build a reverse lookup: logical_page -> physical_page number."""
    index = {}
    for phys, info in pages.items():
        if isinstance(info, dict) and "logical_page" in info:
            lp = info["logical_page"]
            index[lp] = phys
    return index


def get_image_path(pages: dict, phys_page: str, img_dir: Path) -> Path | None:
    """Get the image file path for a physical page."""
    info = pages.get(phys_page)
    if not info:
        return None
    filename = info["file"] if isinstance(info, dict) else info
    path = img_dir / filename
    return path if path.exists() else None


def get_next_physical_page(pages: dict, phys_page: str) -> str | None:
    """Get the next physical page number."""
    try:
        next_num = int(phys_page) + 1
        return str(next_num) if str(next_num) in pages else None
    except ValueError:
        return None


def is_section_ref(ref: str) -> bool:
    """Check if a ref is a section prefix (e.g. '1A', '2A') vs a page ref (e.g. '3A-2')."""
    return "-" not in ref


def find_physical_page_for_ref(ref: str, pages: dict, lp_index: dict) -> str | None:
    """Find the physical page that matches a ref (logical page or section start)."""
    # Direct match
    if ref in lp_index:
        return lp_index[ref]

    # Prefix matching (e.g., "1A" matches "1A", "1A-2", etc.)
    candidates = []
    for lp, phys in lp_index.items():
        if lp == ref or lp.startswith(ref + "-"):
            candidates.append((lp, phys))

    if candidates:
        candidates.sort(key=lambda x: int(x[1]))
        return candidates[0][1]

    return None


def process_toc_page(
    pages: dict,
    img_dir: Path,
    lp_index: dict,
    phys_page: str,
    depth: int,
    prefix: str = "",
) -> list:
    """Process a TOC page and recursively build navigation tree."""
    if depth > MAX_DEPTH:
        return []

    image_path = get_image_path(pages, phys_page, img_dir)
    if not image_path:
        print(f"{prefix}Page {phys_page}: image not found")
        return []

    print(f"{prefix}Reading TOC from page {phys_page} ({image_path.name})...")
    entries = get_toc_entries(str(image_path))

    if not entries:
        print(f"{prefix}  -> Not a TOC page or empty")
        return []

    print(f"{prefix}  -> Found {len(entries)} entries")

    # Check for multi-page TOC: only at depth 0 and 1
    if depth <= 1:
        next_phys = get_next_physical_page(pages, phys_page)
        if next_phys:
            next_image = get_image_path(pages, next_phys, img_dir)
            if next_image:
                print(f"{prefix}  Checking next page {next_phys} for continuation...")
                more = get_toc_entries(str(next_image), is_continuation=True)
                if more:
                    print(f"{prefix}  -> Found {len(more)} more entries on page {next_phys}")
                    entries.extend(more)
                    # Check one more page
                    next_next = get_next_physical_page(pages, next_phys)
                    if next_next:
                        nn_image = get_image_path(pages, next_next, img_dir)
                        if nn_image:
                            print(f"{prefix}  Checking page {next_next} for continuation...")
                            more2 = get_toc_entries(str(nn_image), is_continuation=True)
                            if more2:
                                print(f"{prefix}  -> Found {len(more2)} more on page {next_next}")
                                entries.extend(more2)

    # For entries without children already (flat TOC), try to recurse
    tree = []
    for entry in entries:
        node = {"title": entry["title"], "ref": entry["ref"]}

        if entry.get("children"):
            # Model already provided grouped children — keep them
            node["children"] = entry["children"]
        elif entry["ref"] and depth < MAX_DEPTH and is_section_ref(entry["ref"]):
            # Flat ref — try to recurse into the referenced page
            ref = entry["ref"]
            target_phys = find_physical_page_for_ref(ref, pages, lp_index)

            if target_phys:
                # Try target page first (often the section TOC itself)
                print(f"{prefix}  Recursing into '{entry['title']}' (ref={ref}, phys={target_phys})...")
                children = process_toc_page(
                    pages, img_dir, lp_index, target_phys,
                    depth + 1, prefix + "    "
                )
                if not children:
                    # Try next page (some section dividers have TOC on following page)
                    target_next = get_next_physical_page(pages, target_phys)
                    if target_next:
                        print(f"{prefix}  Trying next page (phys={target_next})...")
                        children = process_toc_page(
                            pages, img_dir, lp_index, target_next,
                            depth + 1, prefix + "    "
                        )
                if children:
                    node["children"] = children
            else:
                print(f"{prefix}  WARN: No page found for ref '{ref}'")

        tree.append(node)

    return tree


def print_tree(tree: list, indent: int = 0):
    """Pretty-print the navigation tree."""
    for node in tree:
        ref_str = f" [{node['ref']}]" if node.get("ref") else ""
        print(f"{'  ' * indent}{node['title']}{ref_str}")
        if "children" in node:
            print_tree(node["children"], indent + 1)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry_run = "--dry-run" in sys.argv

    if len(args) < 2:
        print("Usage: python build_navigation.py <json_file> <start_page> [--dry-run]")
        print("  json_file:   path relative to data/ (e.g., 'electrical wiring/1994.json')")
        print("  start_page:  physical page number of the TOC page")
        sys.exit(1)

    json_rel = args[0]
    start_page = args[1]
    json_path = DATA_DIR / json_rel

    if not json_path.exists():
        print(f"File not found: {json_path}")
        sys.exit(1)

    with open(json_path) as f:
        data = json.load(f)

    if "pages" not in data:
        print(f"No 'pages' key in {json_path}")
        sys.exit(1)

    pages = data["pages"]
    img_dir = json_path.parent / json_path.stem

    if start_page not in pages:
        print(f"Physical page {start_page} not found in {json_rel}")
        sys.exit(1)

    # Build reverse lookup
    lp_index = build_logical_page_index(pages)
    print(f"Loaded {len(pages)} pages, {len(lp_index)} with logical page numbers")
    print(f"Image directory: {img_dir}")
    print(f"Starting from physical page {start_page}")
    print(f"Max recursion depth: {MAX_DEPTH}")
    print()

    tree = process_toc_page(pages, img_dir, lp_index, start_page, depth=0)

    print()
    print("=" * 60)
    print("NAVIGATION TREE")
    print("=" * 60)
    print_tree(tree)

    if not dry_run and tree:
        data["navigation"] = tree
        with open(json_path, "w") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
            f.write("\n")
        print(f"\nSaved navigation to {json_rel}")
    elif dry_run:
        print("\n(dry-run, not saving)")
    else:
        print("\nNo navigation entries found.")


if __name__ == "__main__":
    main()
