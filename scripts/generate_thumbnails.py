#!/usr/bin/env python3
"""Generate multi-resolution thumbnails for all page PNGs in data/.

Outputs WebP thumbnails mirroring the source directory tree under data/thumbnails/{size}/.
Skips derivative directories (e.g. 1994_resized) and unchanged source files.

Usage:
    python generate_thumbnails.py                # generate all
    python generate_thumbnails.py --force        # regenerate even if up-to-date
    python generate_thumbnails.py --sizes sm md  # only specific sizes
    python generate_thumbnails.py --dry-run      # show what would be generated
"""
import argparse
import os
import sys
import time
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor, as_completed

from PIL import Image

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

DATA_DIR = Path(__file__).parent / "data"
THUMB_DIR = DATA_DIR / "thumbnails"

# Thumbnail widths in pixels (height is computed to preserve aspect ratio)
SIZES = {
    "sm": 150,   # grid / list thumbnails
    "md": 400,   # card previews, search results
    "lg": 800,   # lightbox / detail preview
}

# Directories to skip (relative to DATA_DIR) — derivative or non-page content
SKIP_DIRS = {
    "electrical wiring/1994_resized",
    "thumbnails",
}

WEBP_QUALITY = 80          # good balance of quality vs size for scanned pages
SOURCE_EXTENSIONS = {".png"}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def should_skip(rel_dir: str) -> bool:
    """Check if a directory should be skipped."""
    for skip in SKIP_DIRS:
        if rel_dir == skip or rel_dir.startswith(skip + "/"):
            return True
    return False


def collect_sources() -> list[tuple[Path, str]]:
    """Walk DATA_DIR and return (abs_path, rel_to_data) for every source PNG."""
    sources = []
    for root, _dirs, files in os.walk(DATA_DIR):
        rel = os.path.relpath(root, DATA_DIR)
        if should_skip(rel):
            continue
        for f in sorted(files):
            if Path(f).suffix.lower() in SOURCE_EXTENSIONS:
                sources.append((Path(root) / f, os.path.join(rel, f)))
    return sources


def needs_update(src: Path, dst: Path) -> bool:
    """True if dst doesn't exist or is older than src."""
    if not dst.exists():
        return True
    return src.stat().st_mtime > dst.stat().st_mtime


def generate_thumbnail(src_path: Path, dst_path: Path, width: int) -> bool:
    """Resize a single image and save as WebP. Returns True if written."""
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src_path) as img:
        ratio = width / img.width
        height = round(img.height * ratio)
        thumb = img.resize((width, height), Image.LANCZOS)
        # Convert to RGB if necessary (some PNGs are RGBA or palette)
        if thumb.mode not in ("RGB", "L"):
            thumb = thumb.convert("RGB")
        thumb.save(dst_path, "WEBP", quality=WEBP_QUALITY)
    return True


def process_one(src_path: str, rel_path: str, size_name: str, width: int,
                force: bool) -> tuple[str, str, bool]:
    """Worker function for parallel processing. Returns (rel_path, size, was_written)."""
    src = Path(src_path)
    stem = Path(rel_path).with_suffix(".webp")
    dst = THUMB_DIR / size_name / stem
    if not force and not needs_update(src, dst):
        return (rel_path, size_name, False)
    generate_thumbnail(src, dst, width)
    return (rel_path, size_name, True)


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Generate page thumbnails.")
    parser.add_argument("--force", action="store_true",
                        help="Regenerate all thumbnails even if up-to-date")
    parser.add_argument("--sizes", nargs="+", choices=list(SIZES.keys()),
                        default=list(SIZES.keys()),
                        help="Which sizes to generate (default: all)")
    parser.add_argument("--dry-run", action="store_true",
                        help="Show what would be generated without writing")
    parser.add_argument("--workers", type=int, default=None,
                        help="Number of parallel workers (default: CPU count)")
    args = parser.parse_args()

    sizes = {k: SIZES[k] for k in args.sizes}
    sources = collect_sources()

    print(f"Source PNGs found: {len(sources)}")
    print(f"Sizes to generate: {', '.join(f'{k} ({v}px)' for k, v in sizes.items())}")
    print(f"Output directory:  {THUMB_DIR}")
    print()

    # Build work list
    tasks = []
    for src_path, rel_path in sources:
        for size_name, width in sizes.items():
            stem = Path(rel_path).with_suffix(".webp")
            dst = THUMB_DIR / size_name / stem
            if args.force or needs_update(src_path, dst):
                tasks.append((str(src_path), rel_path, size_name, width))

    skipped = len(sources) * len(sizes) - len(tasks)
    print(f"Thumbnails to generate: {len(tasks)}  (skipping {skipped} up-to-date)")

    if args.dry_run:
        for _, rel_path, size_name, width in tasks[:20]:
            stem = Path(rel_path).with_suffix(".webp")
            print(f"  {size_name}/{stem}")
        if len(tasks) > 20:
            print(f"  ... and {len(tasks) - 20} more")
        return

    if not tasks:
        print("Nothing to do.")
        return

    t0 = time.time()
    written = 0
    errors = 0

    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        futures = {
            pool.submit(process_one, sp, rp, sn, w, args.force): (rp, sn)
            for sp, rp, sn, w in tasks
        }
        for i, future in enumerate(as_completed(futures), 1):
            try:
                rel_path, size_name, was_written = future.result()
                if was_written:
                    written += 1
            except Exception as e:
                rp, sn = futures[future]
                print(f"  ERROR {sn}/{rp}: {e}", file=sys.stderr)
                errors += 1

            if i % 500 == 0 or i == len(futures):
                elapsed = time.time() - t0
                rate = i / elapsed if elapsed > 0 else 0
                print(f"  [{i}/{len(futures)}] {rate:.0f} thumbs/sec, "
                      f"{written} written, {errors} errors")

    elapsed = time.time() - t0
    print(f"\nDone in {elapsed:.1f}s — {written} thumbnails written, {errors} errors.")

    # Print size summary
    total_bytes = 0
    for size_name in sizes:
        size_dir = THUMB_DIR / size_name
        if size_dir.exists():
            sz = sum(f.stat().st_size for f in size_dir.rglob("*.webp"))
            total_bytes += sz
            count = sum(1 for _ in size_dir.rglob("*.webp"))
            print(f"  {size_name}: {count} files, {sz / 1024 / 1024:.1f} MB")
    print(f"  Total: {total_bytes / 1024 / 1024:.1f} MB")


if __name__ == "__main__":
    main()
