#!/usr/bin/env python3
"""Check the deployed Shijian site at the HTTP response layer.

Prototype mode reports hardening gaps without failing. Production mode fails
unless every public page returns the security baseline expected from the
Cloudflare Pages deployment package and the security endpoints behave safely.
"""

from __future__ import annotations

import argparse
import json
import ssl
import sys
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass
from urllib.parse import urljoin, urlparse


DEFAULT_BASE_URL = "https://forcorrine-stack.github.io/shijian-stone-atelier/"
PUBLIC_PAGES = ("", "en.html", "draw.html", "trust.html", "trust-en.html")
REQUIRED_HEADERS = {
    "content-security-policy": "CSP",
    "strict-transport-security": "HSTS",
    "x-content-type-options": "nosniff",
    "x-frame-options": "iframe protection",
    "referrer-policy": "referrer policy",
    "permissions-policy": "permissions policy",
    "cross-origin-opener-policy": "COOP",
    "cross-origin-resource-policy": "CORP",
    "x-permitted-cross-domain-policies": "cross-domain policy",
}
CSP_REQUIRED_FRAGMENTS = (
    "default-src 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
)


@dataclass
class PageResult:
    url: str
    status: int
    content_type: str
    missing_headers: list[str]
    weak_values: list[str]
    wildcard_cors: bool


class HeadRequest(urllib.request.Request):
    def __init__(self, url: str) -> None:
        super().__init__(
            url,
            method="HEAD",
            headers={"User-Agent": "ShijianSecurityGate/1.0"},
        )


class HeadOnlyRedirect(urllib.request.HTTPRedirectHandler):
    """Keep the request method as HEAD while following normal redirects."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return HeadRequest(newurl)


def fetch_headers(url: str, timeout: float) -> tuple[int, dict[str, str]]:
    context = ssl.create_default_context()
    opener = urllib.request.build_opener(
        urllib.request.HTTPSHandler(context=context),
        HeadOnlyRedirect(),
    )
    try:
        with opener.open(HeadRequest(url), timeout=timeout) as response:
            return (
                response.status,
                {key.lower(): value for key, value in response.headers.items()},
            )
    except urllib.error.HTTPError as error:
        return (
            error.code,
            {key.lower(): value for key, value in error.headers.items()},
        )


def inspect_page(url: str, timeout: float) -> PageResult:
    status, headers = fetch_headers(url, timeout)
    missing = [
        label
        for key, label in REQUIRED_HEADERS.items()
        if not headers.get(key, "").strip()
    ]
    weak: list[str] = []

    csp = headers.get("content-security-policy", "")
    if csp:
        for fragment in CSP_REQUIRED_FRAGMENTS:
            if fragment not in csp:
                weak.append(f"CSP missing {fragment}")
        if "unsafe-eval" in csp:
            weak.append("CSP allows unsafe-eval")
        if "script-src https:" in csp or "script-src *" in csp:
            weak.append("CSP allows broad script sources")
    content_type_options = headers.get("x-content-type-options", "")
    if content_type_options and content_type_options.lower() != "nosniff":
        weak.append("nosniff value is not exact")
    frame_options = headers.get("x-frame-options", "")
    if frame_options and frame_options.lower() != "deny":
        weak.append("X-Frame-Options is not DENY")

    return PageResult(
        url=url,
        status=status,
        content_type=headers.get("content-type", ""),
        missing_headers=missing,
        weak_values=weak,
        wildcard_cors=headers.get("access-control-allow-origin", "").strip() == "*",
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    parser.add_argument("--production", action="store_true")
    parser.add_argument("--timeout", type=float, default=15.0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    base_url = args.base_url.rstrip("/") + "/"
    parsed = urlparse(base_url)
    failures: list[str] = []
    warnings: list[str] = []
    page_results: list[PageResult] = []

    if parsed.scheme != "https":
        failures.append("Public base URL must use HTTPS")
    if args.production and parsed.hostname in {
        "forcorrine-stack.github.io",
        "github.io",
    }:
        failures.append("Production mode must use the reviewed brand domain")

    for path in PUBLIC_PAGES:
        url = urljoin(base_url, path)
        try:
            result = inspect_page(url, args.timeout)
        except Exception as error:  # Network errors should be actionable, not tracebacks.
            failures.append(f"{url}: request failed: {error}")
            continue
        page_results.append(result)
        target = failures if args.production else warnings
        if result.status != 200:
            failures.append(f"{url}: expected HTTP 200, got {result.status}")
        if "text/html" not in result.content_type.lower():
            failures.append(f"{url}: unexpected content-type {result.content_type!r}")
        for label in result.missing_headers:
            target.append(f"{url}: missing {label}")
        for message in result.weak_values:
            target.append(f"{url}: {message}")
        if result.wildcard_cors:
            target.append(
                f"{url}: wildcard CORS is present; do not reuse it for APIs"
            )

    try:
        security_status, _ = fetch_headers(
            urljoin(base_url, ".well-known/security.txt"), args.timeout
        )
    except Exception as error:
        security_status = 0
        failures.append(f"security.txt request failed: {error}")
    if security_status != 200:
        failures.append(
            f"security.txt: expected HTTP 200, got {security_status}"
        )

    for path in (".env", ".git/HEAD", "site-config.map"):
        try:
            status, _ = fetch_headers(urljoin(base_url, path), args.timeout)
        except Exception:
            status = 0
        if status not in {403, 404}:
            failures.append(f"{path}: sensitive path returned HTTP {status}")

    report = {
        "base_url": base_url,
        "mode": "production" if args.production else "prototype",
        "pages": [asdict(item) for item in page_results],
        "security_txt_status": security_status,
        "failures": failures,
        "warnings": warnings,
        "passed": not failures,
    }
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"Live security check: {base_url}")
        print(f"Mode: {report['mode']}; pages: {len(page_results)}")
        for result in page_results:
            print(
                f"{result.status} {result.url} "
                f"missing={len(result.missing_headers)} "
                f"weak={len(result.weak_values)} "
                f"cors_wildcard={str(result.wildcard_cors).lower()}"
            )
        for message in warnings:
            print(f"WARN  {message}")
        for message in failures:
            print(f"ERROR {message}")
        if failures:
            print(f"FAIL  {len(failures)} error(s), {len(warnings)} warning(s)")
        else:
            print(f"PASS  {len(warnings)} warning(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
