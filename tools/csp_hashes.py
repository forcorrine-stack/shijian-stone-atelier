#!/usr/bin/env python3
"""Print CSP SHA-256 hashes for inline JSON-LD blocks in the static site."""

from __future__ import annotations

import base64
import hashlib
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SCRIPT_RE = re.compile(
    r'<script\s+type=["\']application/ld\+json["\']\s*>(.*?)</script>',
    re.IGNORECASE | re.DOTALL,
)


def main() -> int:
    found = 0
    for path in sorted(ROOT.glob("*.html")):
        source = path.read_text(encoding="utf-8")
        for match in SCRIPT_RE.finditer(source):
            found += 1
            digest = hashlib.sha256(match.group(1).encode("utf-8")).digest()
            value = base64.b64encode(digest).decode("ascii")
            print(f"{path.name}\tsha256-{value}")
    if not found:
        print("No inline JSON-LD blocks found.")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
