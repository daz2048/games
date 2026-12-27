"""Check Pages metadata against the project URL and the site file layout."""

import argparse
from html.parser import HTMLParser
from pathlib import Path
import subprocess
from urllib.parse import urlsplit
from urllib.request import urlopen
from xml.etree import ElementTree


BASE = "https://daz2048.github.io/games/"
ROOT = Path(__file__).resolve().parents[1]
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
METADATA_PAGES = ("", "help.html", "updates.html", "minecraft/", "zombie-max-0.2/")


class PageMetadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = []
        self.open_graph = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "link" and values.get("rel") == "canonical":
            self.canonical.append(values.get("href"))
        if tag == "meta" and values.get("property") == "og:url":
            self.open_graph.append(values.get("content"))


def site_file(relative):
    return relative + "index.html" if not relative or relative.endswith("/") else relative


def validate(read, base, tracked):
    sitemap = base + "sitemap.xml"
    directives = [line.split(":", 1)[1].strip() for line in read("robots.txt").splitlines()
                  if line.lower().startswith("sitemap:")]
    if directives != [sitemap]:
        raise ValueError(f"robots.txt: expected Sitemap: {sitemap}, got {directives}")

    entries = set()
    for entry in ElementTree.fromstring(read("sitemap.xml")).findall(f"{NS}url/{NS}loc"):
        url = entry.text or ""
        relative = url.removeprefix(base)
        parts = urlsplit(relative)
        if (not url.startswith(base) or parts.scheme or parts.netloc
                or parts.query or parts.fragment or site_file(relative) not in tracked):
            raise ValueError(f"sitemap.xml: URL is outside {base} or has no tracked page: {url}")
        entries.add(relative)

    for relative in METADATA_PAGES:
        if relative not in entries:
            raise ValueError(f"sitemap.xml: missing {base + relative}")
        metadata = PageMetadata()
        metadata.feed(read(relative))
        expected = [base + relative]
        if metadata.canonical != expected:
            raise ValueError(f"{base + relative}: expected canonical {expected}, got {metadata.canonical}")
        if metadata.open_graph and metadata.open_graph != expected:
            raise ValueError(f"{base + relative}: expected og:url {expected}, got {metadata.open_graph}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--published-url", help="Check the deployed site instead of this checkout")
    args = parser.parse_args()
    tracked = set(subprocess.check_output(
        ["git", "ls-files", "-z"], cwd=ROOT, text=True,
    ).split("\0"))
    try:
        if args.published_url:
            base = args.published_url.rstrip("/") + "/"
            if base != BASE:
                raise ValueError(f"GitHub Pages reports {base}; expected {BASE}")

            def read(relative):
                with urlopen(base + relative, timeout=10) as response:
                    return response.read().decode("utf-8")
        else:
            base = BASE

            def read(relative):
                return (ROOT / site_file(relative)).read_text(encoding="utf-8")

        validate(read, base, tracked)
    except (OSError, ValueError, ElementTree.ParseError) as error:
        parser.exit(1, f"Pages URL check failed: {error}\n")
    print(f"Pages metadata matches {base}")


if __name__ == "__main__":
    main()
