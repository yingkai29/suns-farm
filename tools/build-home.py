"""Build the static landing page. Requires fonttools[woff], Pillow and beautifulsoup4."""
import base64
import io
import re
from pathlib import Path

from bs4 import BeautifulSoup
from fontTools import subset
from fontTools.ttLib import TTFont
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "assets/fonts"
TEMPLATE = ROOT / "tools/home.html.in"


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def data_url(content, media_type):
    return "data:" + media_type + ";base64," + base64.b64encode(content).decode("ascii")


def webp(path, quality, crop=None):
    with Image.open(ROOT / path) as source:
        image = source.crop(crop) if crop else source
        output = io.BytesIO()
        image.save(output, format="WEBP", quality=quality, method=6)
        return output.getvalue()


def font_bytes(path, chars=None):
    font = TTFont(FONTS / path, recalcTimestamp=False)
    if chars is not None:
        cutter = subset.Subsetter()
        cutter.populate(text=chars)
        cutter.subset(font)
    font.flavor = "woff2"
    output = io.BytesIO()
    font.save(output)
    return output.getvalue()


def text_from(markup):
    return BeautifulSoup(markup, "html.parser").get_text(" ", strip=True)


def main():
    html = TEMPLATE.read_text(encoding="utf-8")
    scripts = "\n".join(p.read_text(encoding="utf-8") for p in (ROOT / "scripts").rglob("*.js"))
    pages = [p for p in ROOT.rglob("*.html") if p != ROOT / "index.html"]
    all_chars = text_from(html) + scripts + "".join(text_from(p.read_text(encoding="utf-8")) for p in pages)
    all_chars += "".join(read(str(p.relative_to(ROOT))) for p in (ROOT / "styles").rglob("*.css"))
    (FONTS / "fontqu-smile-site.woff2").write_bytes(font_bytes("fontqu-smile.ttf", all_chars))
    (FONTS / "lxgw-wenkai-site.woff2").write_bytes(font_bytes("lxgw-wenkai-site.ttf"))

    # Only the landing page's own copy and its interactive states go into its font payload.
    dynamic = "".join(read(p) for p in ("scripts/components/arrival.js", "scripts/pages/top.js",
                                          "scripts/components/doorways.js"))
    critical = text_from(html) + "".join(re.findall(r"[^\x00-\x7f]", dynamic)) + " ×"
    css = []
    for family, path, weight in [
        ("FontQu Smile", "fontqu-smile.ttf", "400"), ("LXGW WenKai", "lxgw-wenkai-site.ttf", "400"),
        ("Farm Notes", "latin-notes.woff2", "400"), ("Farm Sans", "dm-sans.woff2", "100 1000"),
    ]:
        chars = critical
        if family == "Farm Notes":
            chars = "".join(c for c in chars if 32 <= ord(c) <= 126)
        url = data_url(font_bytes(path, chars), "font/woff2")
        css.append(f'@font-face{{font-family:"{family}";src:url("{url}") format("woff2");'
                   f'font-weight:{weight};font-display:block}}')

    # Share one embedded paper texture across the greeting and the meadow.
    texture = data_url((ROOT / "assets/fiber.webp").read_bytes(), "image/webp")
    css.append(f':root{{--farm-fiber:url("{texture}")}}')
    corner = data_url(webp("assets/scenes/cover.webp", 80, (0, 0, 256, 285)), "image/webp")
    for path in re.findall(r'<link rel="stylesheet" href="([^"]+)">', html):
        if path.endswith("screening.css"):
            continue
        style = re.sub(r"@import[^;]+;", "", read(path)).replace("../../assets/", "assets/")
        style = style.replace("url(assets/fiber.webp)", "var(--farm-fiber)")
        style = style.replace("url(assets/scenes/cover.webp) left top/750px auto",
                              f'url("{corner}") left top/125px auto')
        for name in ("instant-print", "route-tab"):
            asset = f"assets/props/{name}.svg"
            style = style.replace(f"url({asset})", f'url("{data_url((ROOT / asset).read_bytes(), "image/svg+xml")}")')
        css.append(style)
    html = re.sub(r'<link rel="stylesheet"[^>]+>|<script defer[^>]+></script>', "", html)
    for name in ("cover", "cover-mobile"):
        original = f"assets/scenes/{name}.webp"
        optimized = f"assets/scenes/{name}-web.webp"
        (ROOT / optimized).write_bytes(webp(original, 76))
        html = html.replace(original, optimized)
    preload = ('<link rel="preload" as="image" fetchpriority="high" media="(max-width:640px)" '
               'href="assets/scenes/cover-mobile-web.webp"><link rel="preload" as="image" fetchpriority="high" '
               'media="(width > 640px)" href="assets/scenes/cover-web.webp">')
    html = html.replace("</title>", "</title>" + preload)
    html = html.replace("</head>", "<style>\n" + "\n".join(css) + "\n</style></head>")
    for asset in ("assets/sheep.svg", "assets/props/instant-camera.svg"):
        html = html.replace(asset, data_url((ROOT / asset).read_bytes(), "image/svg+xml"))
    html = html.replace("assets/miemie/portrait.webp", data_url(webp("assets/miemie/portrait.webp", 80), "image/webp"))
    wave = data_url(webp("assets/miemie/wave.webp", 80), "image/webp")
    html = html.replace('class="hello-sheep"', f'class="hello-sheep" data-image="{wave}"')

    # The modal and its controls can paint and respond before the meadow or room directory.
    start = html.index('<dialog id="arrival"')
    end = html.index("</dialog>", start) + len("</dialog>")
    greeting = html[start:end]
    html = html[:start] + html[end:]
    greeting += "<script>\n" + read("scripts/components/miemie.js") + "\n" + read("scripts/components/arrival.js") + "\n</script>"
    html = html.replace('<body data-room="top">', '<body data-room="top">' + greeting)
    controls = read("scripts/components/doorways.js") + "\n" + read("scripts/pages/top.js")
    html = html.replace("</body>", "<script>\nconst $ = selector => document.querySelector(selector);\n" + controls + "\n</script></body>")
    (ROOT / "index.html").write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
