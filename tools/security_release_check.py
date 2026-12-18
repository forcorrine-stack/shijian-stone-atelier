#!/usr/bin/env python3
"""Run repeatable privacy and release checks on the static Shijian site.

Both modes fail on personal email addresses. Production mode also requires
the public security evidence files and a complete Cloudflare header package.
The current prototype intentionally keeps the inquiry draft local, so any
published mailto path without a configured business mailbox is a failure.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse


ROOT = Path(__file__).resolve().parents[1]
REQUIRED_FILES = {
    "index.html",
    "en.html",
    "draw.html",
    "trust.html",
    "trust-en.html",
    "robots.txt",
    "sitemap.xml",
    "site-config.js",
}
REQUIRED_PRODUCTION_FILES = {
    ".well-known/security.txt",
    "SECURITY.md",
}
TEXT_SUFFIXES = {
    ".css",
    ".html",
    ".js",
    ".json",
    ".md",
    ".txt",
    ".xml",
}
FORBIDDEN_NAMES = {
    ".DS_Store",
    ".env",
    ".env.local",
    "id_rsa",
    "id_ed25519",
}
FORBIDDEN_SUFFIXES = {
    ".bak",
    ".key",
    ".map",
    ".p12",
    ".pem",
    ".pfx",
    ".sql",
}
SECRET_PATTERNS = {
    "GitHub token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b"),
    "GitHub fine-grained token": re.compile(r"\bgithub_pat_[A-Za-z0-9_]{30,}\b"),
    "AWS access key": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "Google API key": re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
    "Stripe secret key": re.compile(r"\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b"),
    "private key block": re.compile(
        r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"
    ),
}
PERSONAL_EMAIL = re.compile(
    r"\b[A-Z0-9._%+-]+@(?:gmail|googlemail|hotmail|outlook|yahoo|icloud)\.com\b",
    re.IGNORECASE,
)
INLINE_JSON_LD = re.compile(
    r'<script\s+type=["\']application/ld\+json["\']\s*>(.*?)</script>',
    re.IGNORECASE | re.DOTALL,
)
FORM_TAG = re.compile(r"<form\b[^>]*>", re.IGNORECASE)
METHOD_ATTR = re.compile(r'\bmethod\s*=\s*["\']([^"\']+)', re.IGNORECASE)
URL_FIELDS = re.compile(
    r"(?:canonical|hreflang|og:url|twitter:url).{0,200}https?://([^/\"'< ]+)",
    re.IGNORECASE,
)
CONTACT_EMAIL_VALUE = re.compile(
    r"\bcontactEmail\s*:\s*[\"']([^\"']*)[\"']",
    re.IGNORECASE,
)


class RuntimeParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.runtime_urls: list[tuple[str, str, int]] = []
        self.blank_links: list[tuple[str | None, int]] = []

    def handle_starttag(
        self, tag: str, attrs: list[tuple[str, str | None]]
    ) -> None:
        values = dict(attrs)
        line = self.getpos()[0]
        if tag == "script" and values.get("src"):
            self.runtime_urls.append(("script", values["src"] or "", line))
        if tag == "iframe" and values.get("src"):
            self.runtime_urls.append(("iframe", values["src"] or "", line))
        if tag == "link":
            rel = (values.get("rel") or "").lower().split()
            if any(
                item
                in {
                    "stylesheet",
                    "preconnect",
                    "dns-prefetch",
                    "preload",
                    "modulepreload",
                }
                for item in rel
            ) and values.get("href"):
                self.runtime_urls.append(("link", values["href"] or "", line))
        if tag == "a" and values.get("target") == "_blank":
            self.blank_links.append((values.get("rel"), line))


def is_external(url: str) -> bool:
    return url.startswith("//") or urlparse(url).scheme in {"http", "https"}


def inline_hashes(path: Path) -> list[str]:
    source = path.read_text(encoding="utf-8")
    values: list[str] = []
    for match in INLINE_JSON_LD.finditer(source):
        digest = hashlib.sha256(match.group(1).encode("utf-8")).digest()
        values.append("sha256-" + base64.b64encode(digest).decode("ascii"))
    return values


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--root",
        type=Path,
        default=ROOT,
        help="Static site root. Defaults to the parent of this script directory.",
    )
    parser.add_argument(
        "--production",
        action="store_true",
        help="Treat temporary personal-email and deployment gaps as failures.",
    )
    args = parser.parse_args()
    root = args.root.resolve()
    errors: list[str] = []
    warnings: list[str] = []

    for name in sorted(REQUIRED_FILES):
        if not (root / name).is_file():
            errors.append(f"Missing required public file: {name}")
    for name in sorted(REQUIRED_PRODUCTION_FILES):
        if not (root / name).is_file():
            (errors if args.production else warnings).append(
                f"Missing production evidence file: {name}"
            )

    for path in sorted(root.rglob("*")):
        if not path.is_file() or ".git" in path.parts:
            continue
        relative = path.relative_to(root)
        if path.name in FORBIDDEN_NAMES or path.suffix.lower() in FORBIDDEN_SUFFIXES:
            errors.append(f"Forbidden release artifact: {relative}")
            continue
        if path.suffix.lower() not in TEXT_SUFFIXES or path.stat().st_size > 2_000_000:
            continue
        try:
            source = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            warnings.append(f"Could not inspect text encoding: {relative}")
            continue
        for label, pattern in SECRET_PATTERNS.items():
            if pattern.search(source):
                errors.append(f"Possible {label} in {relative}")
        if PERSONAL_EMAIL.search(source):
            errors.append(f"Personal email address remains in {relative}")
        if "example.com" in source and relative.as_posix() in {
            ".well-known/security.txt",
            "site-config.js",
        }:
            target = errors if args.production else warnings
            target.append(f"Placeholder example.com remains in {relative}")

    html_paths = sorted(root.glob("*.html"))
    for path in html_paths:
        source = path.read_text(encoding="utf-8")
        forms = list(FORM_TAG.finditer(source))
        for index, match in enumerate(forms, start=1):
            method = METHOD_ATTR.search(match.group(0))
            if not method or method.group(1).lower() != "post":
                errors.append(
                    f"{path.name}: form {index} must explicitly use method=post"
                )
        parser_instance = RuntimeParser()
        parser_instance.feed(source)
        for kind, url, line in parser_instance.runtime_urls:
            if is_external(url):
                errors.append(
                    f"{path.name}:{line}: external {kind} requires a CSP review: {url}"
                )
        for rel, line in parser_instance.blank_links:
            rel_tokens = set((rel or "").lower().split())
            if not {"noopener", "noreferrer"}.issubset(rel_tokens):
                warnings.append(
                    f"{path.name}:{line}: target=_blank should include "
                    "rel=noopener noreferrer"
                )
        for host in URL_FIELDS.findall(source):
            if host not in {
                "forcorrine-stack.github.io",
                "www.metmuseum.org",
                "unsplash.com",
                "images.unsplash.com",
                "schema.org",
            }:
                warnings.append(f"{path.name}: review canonical/social host {host}")

    config_path = root / "site-config.js"
    contact_email = ""
    if config_path.is_file():
        match = CONTACT_EMAIL_VALUE.search(
            config_path.read_text(encoding="utf-8")
        )
        if match:
            contact_email = match.group(1).strip()
    if not contact_email:
        for path in sorted(
            item
            for item in root.rglob("*")
            if item.is_file()
            and item.suffix.lower() in {".html", ".js"}
            and ".git" not in item.parts
        ):
            source = path.read_text(encoding="utf-8")
            if "mailto:" in source.lower() or "data-email-link" in source.lower():
                errors.append(
                    f"{path.relative_to(root)} exposes an email path while "
                    "contactEmail is empty"
                )

    hashes: list[str] = []
    for path in html_paths:
        hashes.extend(inline_hashes(path))
    header_paths = [
        root / "_headers",
        root / "deploy/cloudflare-pages/_headers",
        root / "deploy/cloudflare-pages/_headers.report-only",
    ]
    found_header = False
    for path in header_paths:
        if not path.is_file():
            continue
        found_header = True
        source = path.read_text(encoding="utf-8")
        for value in hashes:
            if value not in source:
                (errors if args.production else warnings).append(
                    f"{path.relative_to(root)}: CSP is missing inline hash {value}"
                )
    if not found_header:
        (errors if args.production else warnings).append(
            "No Cloudflare Pages _headers security configuration found"
        )

    security_txt = root / ".well-known/security.txt"
    if security_txt.is_file():
        source = security_txt.read_text(encoding="utf-8")
        for field in ("Contact:", "Expires:", "Canonical:"):
            if field not in source:
                errors.append(f"security.txt is missing {field}")

    robots = root / "robots.txt"
    if robots.is_file():
        source = robots.read_text(encoding="utf-8")
        if re.search(r"(?im)^\s*disallow\s*:\s*/\s*$", source):
            errors.append("robots.txt disallows the entire public site")

    print(f"Security release check: {root}")
    print(f"Mode: {'production' if args.production else 'prototype'}")
    print(f"HTML pages: {len(html_paths)}; inline CSP hashes: {len(hashes)}")
    for message in warnings:
        print(f"WARN  {message}")
    for message in errors:
        print(f"ERROR {message}")
    if errors:
        print(f"FAIL  {len(errors)} error(s), {len(warnings)} warning(s)")
        return 1
    print(f"PASS  {len(warnings)} warning(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
