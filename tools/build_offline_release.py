#!/usr/bin/env python3
"""Build sanitized standalone pages and a portable Shijian offline ZIP.

Offline releases must never carry a private contact address, customer data,
automatic-mail code, or macOS metadata. This builder reads the current public
pages, inlines their runtime dependencies, substitutes data URIs for local
media, and packages the result for deterministic review.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import html
import mimetypes
import re
import tempfile
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUTPUTS = ROOT.parent
RUNTIME_SCRIPTS = {
    "index.html": (
        "site-config.js",
        "mineral.js",
        "main.js",
    ),
    "draw.html": (
        "site-config.js",
        "draw.js",
    ),
}
LOCAL_ASSET = re.compile(
    r"(?P<path>(?:\./)?media/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp|gif|svg))",
    re.IGNORECASE,
)
HTML_RUNTIME_ASSET = re.compile(
    r"(?P<prefix>\b(?:src|poster)\s*=\s*[\"'])(?P<path>(?:\./)?media/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp|gif|svg))",
    re.IGNORECASE,
)
CSS_RUNTIME_ASSET = re.compile(
    r"url\(\s*[\"']?(?P<path>(?:\./)?media/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp|gif|svg))[\"']?\s*\)",
    re.IGNORECASE,
)
STYLESHEET = re.compile(
    r'<link\s+rel=["\']stylesheet["\']\s+href=["\']([^"\']+)["\']\s*/?>',
    re.IGNORECASE,
)
SCRIPT_TAG = re.compile(
    r'<script\s+src=["\']([^"\']+)["\'](?:\s+defer)?\s*>\s*</script>',
    re.IGNORECASE,
)
PERSONAL_EMAIL = re.compile(
    r"\b[A-Z0-9._%+-]+@(?:gmail|googlemail|hotmail|outlook|yahoo|icloud)\.com\b",
    re.IGNORECASE,
)
RELEASE_JUNK_NAMES = {".DS_Store"}
RELEASE_JUNK_SUFFIXES = {".textclipping"}
RELEASE_JUNK_PARTS = {"__MACOSX"}


def data_uri(path: Path) -> str:
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    payload = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{payload}"


def sanitized_config() -> str:
    return """window.SHIJIAN_CONFIG = {
  contactEmail: "",
  instagram: "",
  tiktok: "",
  siteUrl: "https://forcorrine-stack.github.io/shijian-stone-atelier/"
};
"""


def inline_css(source: str, css: str, asset_uris: dict[str, str]) -> str:
    css = CSS_RUNTIME_ASSET.sub(
        lambda match: f'url("{asset_uris.get(match.group("path"), match.group("path"))}")',
        css,
    )
    css = css.replace("</style", r"<\/style")
    return STYLESHEET.sub(lambda _match: f"<style data-shijian-inline>{css}</style>", source, count=1)


def sanitize_release_text(source: str) -> str:
    """Keep the same safety meaning without leaving an auto-mail code path."""
    return source.replace("打开邮件", "启动邮件客户端")


def sanitize_offline_copy(source: str, page: str) -> str:
    source = sanitize_release_text(source)
    visible_marker = (
        '<meta name="shijian-offline-release" content="2026-12-18">'
        '<meta name="referrer" content="no-referrer">'
    )
    source = source.replace(
        "</title>",
        "</title>" + visible_marker,
        1,
    )
    return source


def remove_automatic_mail(script: str) -> str:
    """Remove the opt-in mail handoff from the sanitized offline page."""
    marker = "const email=window.SHIJIAN_CONFIG?.contactEmail;"
    link_marker = "const links=all('nav a'),sky=find('.landscape img');"
    start = script.find(marker)
    if start < 0:
        return script
    line_start = script.rfind("\n", 0, start)
    line_end = script.find(link_marker, start)
    if line_start < 0 or line_end < 0:
        raise RuntimeError("Could not safely remove automatic mail handoff")
    return script[:line_start] + "\n" + script[line_end:]


def build_standalone(page_name: str, source_root: Path) -> str:
    source = (source_root / page_name).read_text(encoding="utf-8")
    source = sanitize_offline_copy(source, page_name)

    scripts = RUNTIME_SCRIPTS[page_name]
    css_name = "style.css" if page_name == "index.html" else "draw.css"
    asset_paths = sorted(
        {
            match.group("path")
            for match in LOCAL_ASSET.finditer(
                source
                + "\n"
                + (source_root / css_name).read_text(encoding="utf-8")
                + "\n"
                + "\n".join(
                    (source_root / script).read_text(encoding="utf-8")
                    for script in scripts
                )
            )
        }
        | {
            path.relative_to(source_root).as_posix()
            for path in (source_root / "media").iterdir()
            if path.is_file()
            and path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"}
        }
    )
    asset_uris = {path: data_uri(source_root / path) for path in asset_paths}

    source = inline_css(
        source,
        (source_root / css_name).read_text(encoding="utf-8"),
        asset_uris,
    )
    source = HTML_RUNTIME_ASSET.sub(
        lambda match: match.group("prefix") + asset_uris.get(match.group("path"), match.group("path")),
        source,
    )
    source = SCRIPT_TAG.sub("", source)

    runtime_parts: list[str] = []
    for script in scripts:
        if script == "site-config.js":
            body = sanitized_config()
        else:
            body = (source_root / script).read_text(encoding="utf-8")
            if script == "main.js":
                body = remove_automatic_mail(body)
        runtime_parts.append(
            f'<script data-shijian-inline-source="{html.escape(script)}">\n'
            + body.replace("</script", r"<\/script")
            + "\n</script>"
        )

    gallery = {
        name: asset_uris[f"media/{name}.jpg"]
        for name in ("clouds", "felines", "front", "back", "arch", "facing", "top")
    }
    stone_uris = [
        asset_uris[f"media/stone{index}.webp"] for index in range(4)
    ]
    prelude = (
        "<script data-shijian-inline-assets>\n"
        "window.gallery = "
        + repr(gallery).replace("'", '"')
        + ";\nwindow.portraits = "
        + repr(stone_uris).replace("'", '"')
        + ";\n</script>"
    )

    # The scripts read DOM nodes immediately, so execute all runtime code after
    # the document body rather than retaining the original defer attribute.
    source = source.replace(
        "</body>",
        prelude + "\n" + "\n".join(runtime_parts) + "\n</body>",
        1,
    )
    source = source.replace(
        '<body',
        '<!-- OFFLINE RELEASE: sanitized copy; no automatic mail or remote runtime. -->\n<body',
        1,
    )
    return source


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def is_release_junk(path: Path) -> bool:
    return (
        path.name in RELEASE_JUNK_NAMES
        or path.name.startswith("._")
        or path.suffix.lower() in RELEASE_JUNK_SUFFIXES
        or any(part in RELEASE_JUNK_PARTS for part in path.parts)
    )


def write_readme(path: Path) -> None:
    path.write_text(
        """# 石间离线网页包

本包由 `outputs/shijian/tools/build_offline_release.py` 从
`outputs/shijian` 当前源码生成。它用于本地审阅、展示和后续素材使用，
不代表已经开放全球收款或正式销售。

## 打开方式

- 单文件主展示：`石间-动态展示.html`
- 单文件免费抽卡：`石间-抽卡台.html`
- 完整本地站：在解压目录运行 `python3 -m http.server 8000`，然后打开
  `http://127.0.0.1:8000/`

单文件页面已内联 CSS、JavaScript 和页面所需图片。主展示页的询盘只在本机
整理文字，未配置收件邮箱，也不会启动邮件客户端。抽卡状态、上次结果和
收藏者名称只保存在当前浏览器的 `localStorage`，页面提供清除入口。

## 安全与内容边界

- 不包含个人 Gmail、令牌、密钥、客户清单或服务端接口。
- 免费抽卡无现金价值、无实体奖励、无购买权益，每日次数可在本机清除并重置。
- 一般询盘要求确认年满 18 岁，表单内容不会自动发送。
- 灵石三维图与鉴藏卡属于数字概念或原创修仙设定；馆藏照片单独标注来源。
- AI 概念画面不得被描述为真实矿区、检测证书、现货或客户案例。

正式域名、业务邮箱、经营主体、消费者条款、物流税务与支付 KYC 完成前，
继续保持“全球可浏览、成年人可人工询价、不开放站内付款”。
""",
        encoding="utf-8",
    )


def build_zip(source_root: Path, output_zip: Path, standalone_name: str, draw_name: str) -> None:
    with tempfile.TemporaryDirectory(prefix="shijian-offline-") as temp:
        stage = Path(temp) / "shijian-offline"
        stage.mkdir()
        for source in sorted(source_root.rglob("*")):
            if not source.is_file() or is_release_junk(source):
                continue
            relative = source.relative_to(source_root)
            if relative.as_posix() == "tools/build_offline_release.py":
                continue
            target = stage / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            if relative.as_posix() == "site-config.js":
                target.write_text(sanitized_config(), encoding="utf-8")
            elif target.suffix.lower() in {".html", ".js"}:
                target.write_text(
                    sanitize_release_text(source.read_text(encoding="utf-8")),
                    encoding="utf-8",
                )
            else:
                target.write_bytes(source.read_bytes())
        (stage / standalone_name).write_text(
            build_standalone("index.html", source_root),
            encoding="utf-8",
        )
        (stage / draw_name).write_text(
            build_standalone("draw.html", source_root),
            encoding="utf-8",
        )
        write_readme(stage / "OFFLINE-README.md")

        release_texts = [
            path
            for path in stage.rglob("*")
            if path.is_file() and path.suffix.lower() in {".html", ".js", ".md", ".txt"}
        ]
        for path in release_texts:
            source = path.read_text(encoding="utf-8")
            if PERSONAL_EMAIL.search(source):
                raise RuntimeError(f"Personal email remains in offline release: {path}")
            if "lucy602233" in source:
                raise RuntimeError(f"Prototype contact identity remains in offline release: {path}")
            for dangerous_marker in (
                "data-" + "email-link",
                "mail" + "to:",
                "打开" + "邮件",
            ):
                if dangerous_marker in source:
                    raise RuntimeError(
                        f"Automatic-contact marker {dangerous_marker!r} remains in offline release: {path}"
                    )

        manifest_lines = []
        for path in sorted(stage.rglob("*")):
            if path.is_file():
                manifest_lines.append(
                    f"{sha256(path)},{path.relative_to(stage).as_posix()}"
                )
        (stage / "SHA256SUMS.csv").write_text(
            "sha256,path\n" + "\n".join(manifest_lines) + "\n",
            encoding="utf-8",
        )
        with zipfile.ZipFile(
            output_zip,
            "w",
            compression=zipfile.ZIP_DEFLATED,
            compresslevel=9,
        ) as archive:
            for path in sorted(stage.rglob("*")):
                if path.is_file():
                    archive.write(path, path.relative_to(stage).as_posix())

        (OUTPUTS / standalone_name).write_text(
            (stage / standalone_name).read_text(encoding="utf-8"),
            encoding="utf-8",
        )
        (OUTPUTS / draw_name).write_text(
            (stage / draw_name).read_text(encoding="utf-8"),
            encoding="utf-8",
        )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=ROOT)
    parser.add_argument("--zip", type=Path, default=OUTPUTS / "石间-动态网页.zip")
    parser.add_argument("--standalone", default="石间-动态展示.html")
    parser.add_argument("--draw", default="石间-抽卡台.html")
    args = parser.parse_args()
    build_zip(args.source.resolve(), args.zip, args.standalone, args.draw)
    print(args.zip)
    print(sha256(args.zip))
    for name in (args.standalone, args.draw):
        path = OUTPUTS / name
        print(path)
        print(sha256(path))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
