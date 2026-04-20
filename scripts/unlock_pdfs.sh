#!/usr/bin/env bash
# Bulk-unlock PDFs in a directory using qpdf.
# Removes owner/permissions passwords (copy, print, modify restrictions).
# Does NOT crack user passwords (open-to-view passwords).
#
# Usage: ./unlock_pdfs.sh [directory]
#   Defaults to current directory if no argument given.
#   Creates *_unlocked.pdf alongside each original.

set -euo pipefail

DIR="${1:-.}"

if ! command -v qpdf &>/dev/null; then
    echo "Error: qpdf is not installed. Install with: brew install qpdf"
    exit 1
fi

shopt -s nullglob
files=("$DIR"/*.pdf)
shopt -u nullglob

if [[ ${#files[@]} -eq 0 ]]; then
    echo "No PDF files found in: $DIR"
    exit 0
fi

echo "Found ${#files[@]} PDF(s) in $DIR"
echo

unlocked=0
skipped=0
failed=0

for pdf in "${files[@]}"; do
    basename="$(basename "$pdf")"

    # Skip files that are already unlocked outputs
    if [[ "$basename" == *_unlocked.pdf ]]; then
        continue
    fi

    outfile="${pdf%.pdf}_unlocked.pdf"

    # Check if already unlocked
    if [[ -f "$outfile" ]]; then
        echo "SKIP $basename (unlocked version already exists)"
        ((skipped++))
        continue
    fi

    # Check encryption status
    enc_info=$(qpdf --show-encryption "$pdf" 2>&1) || true

    if echo "$enc_info" | grep -q "File is not encrypted"; then
        echo "SKIP $basename (not encrypted)"
        ((skipped++))
        continue
    fi

    # Attempt to decrypt
    if qpdf --decrypt "$pdf" "$outfile" 2>/dev/null; then
        echo "  OK $basename -> $(basename "$outfile")"
        ((unlocked++))
    else
        echo "FAIL $basename (may require a user/open password)"
        ((failed++))
    fi
done

echo
echo "Done: $unlocked unlocked, $skipped skipped, $failed failed"
