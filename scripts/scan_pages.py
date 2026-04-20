#!/usr/bin/env python3
"""
Scan manual page images using Ollama (gemma3:12b) to extract logical page numbers,
then update the JSON index files.

Usage:
    python scan_pages.py                    # Process all JSON index files
    python scan_pages.py "13-fuel.json"     # Process a specific file
    python scan_pages.py --dry-run          # Preview without writing changes
    python scan_pages.py --skip-existing    # Skip pages that already have logical_page
"""

import json
import sys
import base64
import urllib.request
from pathlib import Path

OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL = "qwen3-vl:8b"
DATA_DIR = Path(__file__).parent / "data"

# Structured data files to skip (not page indexes)
SKIP_FILES = {"connector_index.json", "fuses_and_relays.json", "part_index.json", "pinouts.json"}

PROMPT = "/nothink what section number is in the very top of the image, output as json, if no number found - null"


def ask_ollama(image_path: str) -> dict:
    """Send full image to ollama and get section number response."""
    with open(image_path, "rb") as f:
        img_b64 = base64.b64encode(f.read()).decode("utf-8")

    payload = json.dumps({
        "model": MODEL,
        "messages": [{
            "role": "user",
            "content": PROMPT,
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

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            result = json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        print(f"ERROR calling ollama: {e}")
        return {"page_number": None, "error": str(e)}

    content = result.get("message", {}).get("content", "").strip()

    # Parse JSON from response, handling markdown code fences
    text = content
    if "```" in text:
        parts = text.split("```")
        if len(parts) >= 3:
            text = parts[1]
            if text.startswith("json"):
                text = text[4:]
            text = text.strip()

    try:
        parsed = json.loads(text)
        # Normalize key: model returns "section_number"
        val = parsed.get("section_number", parsed.get("page_number"))
        return {"page_number": val}
    except json.JSONDecodeError:
        print(f"WARN: Could not parse response: {content!r}")
        return {"page_number": None, "raw": content}


def find_index_files() -> list[Path]:
    """Find all JSON page-index files under data/."""
    results = []
    for json_file in sorted(DATA_DIR.rglob("*.json")):
        if json_file.name in SKIP_FILES:
            continue
        try:
            with open(json_file) as f:
                data = json.load(f)
            if "pages" in data:
                results.append(json_file)
        except (json.JSONDecodeError, OSError):
            continue
    return results


def is_old_format(data: dict) -> bool:
    """Check if any page value is a plain string (old format)."""
    for v in data["pages"].values():
        return isinstance(v, str)
    return False


def migrate_old_format(data: dict) -> dict:
    """Convert old format (string values) to new format (object values)."""
    new_pages = {}
    for key, val in data["pages"].items():
        if isinstance(val, str):
            new_pages[key] = {"file": val}
        else:
            new_pages[key] = val
    return {"pages": new_pages}


def save_json(json_path: Path, data: dict):
    """Write JSON with consistent formatting."""
    with open(json_path, "w") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")


def process_json_file(json_path: Path, dry_run: bool = False, skip_existing: bool = False):
    """Process a single JSON index file."""
    print(f"\n{'='*60}")
    print(f"Processing: {json_path.relative_to(DATA_DIR)}")
    print(f"{'='*60}")

    with open(json_path) as f:
        data = json.load(f)

    migrated = False
    if is_old_format(data):
        print("  Converting from old format to new format...")
        data = migrate_old_format(data)
        migrated = True

    # Determine the image directory (same name as json without extension)
    img_dir = json_path.parent / json_path.stem
    if not img_dir.is_dir():
        print(f"  WARNING: Image directory not found: {img_dir}")
        if migrated and not dry_run:
            save_json(json_path, data)
            print(f"  Saved format migration: {json_path.name}")
        return

    pages = data["pages"]
    total = len(pages)
    updated = 0
    skipped = 0
    errors = 0

    for i, (phys_page, page_info) in enumerate(sorted(pages.items(), key=lambda x: int(x[0])), 1):
        if isinstance(page_info, str):
            page_info = {"file": page_info}
            pages[phys_page] = page_info

        filename = page_info["file"]

        if skip_existing and "logical_page" in page_info:
            skipped += 1
            continue

        image_path = img_dir / filename
        if not image_path.exists():
            print(f"  [{i}/{total}] MISSING: {filename}")
            errors += 1
            continue

        print(f"  [{i}/{total}] {filename} ... ", end="", flush=True)

        result = ask_ollama(str(image_path))
        page_num = result.get("page_number")

        if page_num:
            page_info["logical_page"] = str(page_num)
            print(f"-> {page_num}")
            updated += 1
        else:
            if "logical_page" in page_info:
                del page_info["logical_page"]
            print("-> (none)")

        # Save after every page for resilience
        if not dry_run:
            save_json(json_path, data)

    print(f"\n  Summary: {updated} updated, {skipped} skipped, {errors} errors / {total} total")

    if dry_run:
        print("  (dry-run, not saving)")


def main():
    args = sys.argv[1:]
    dry_run = "--dry-run" in args
    skip_existing = "--skip-existing" in args
    args = [a for a in args if not a.startswith("--")]

    if dry_run:
        print("DRY RUN MODE - no files will be written")
    if skip_existing:
        print("SKIP EXISTING - pages with logical_page will be skipped")

    # Check ollama is running and model is available
    try:
        req = urllib.request.Request("http://localhost:11434/api/tags")
        with urllib.request.urlopen(req, timeout=5) as resp:
            models = json.loads(resp.read().decode("utf-8"))
            model_names = [m["name"] for m in models.get("models", [])]
            if not any(MODEL in n for n in model_names):
                print(f"WARNING: Model '{MODEL}' not found. Available: {model_names}")
                print(f"Run: ollama pull {MODEL}")
                sys.exit(1)
            print(f"Using model: {MODEL}")
    except Exception as e:
        print(f"ERROR: Cannot connect to ollama at localhost:11434: {e}")
        print("Make sure ollama is running: ollama serve")
        sys.exit(1)

    if args:
        for name in args:
            matches = list(DATA_DIR.rglob(name))
            if not matches:
                print(f"File not found: {name}")
                continue
            for m in matches:
                process_json_file(m, dry_run=dry_run, skip_existing=skip_existing)
    else:
        index_files = find_index_files()
        print(f"Found {len(index_files)} index files to process:")
        for f in index_files:
            print(f"  - {f.relative_to(DATA_DIR)}")
        print()

        for json_file in index_files:
            process_json_file(json_file, dry_run=dry_run, skip_existing=skip_existing)

    print("\nDone!")


if __name__ == "__main__":
    main()
