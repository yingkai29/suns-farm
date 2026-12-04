"""Build the static landing page. Requires fonttools[woff] and Pillow."""
import base64
import io
import hashlib
import re
from pathlib import Path

from html.parser import HTMLParser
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


class PageText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip = True

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = False

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.parts.append(data.strip())


def text_from(markup):
    parser = PageText()
    parser.feed(markup)
    return " ".join(parser.parts)


def build_site_fonts():
    html = TEMPLATE.read_text(encoding="utf-8")
    scripts = "\n".join(p.read_text(encoding="utf-8") for p in (ROOT / "scripts").rglob("*.js"))
    pages = [p for p in ROOT.rglob("*.html") if p != ROOT / "index.html"]
    all_chars = text_from(html) + scripts + "".join(text_from(p.read_text(encoding="utf-8")) for p in pages)
    all_chars += "".join(read(str(p.relative_to(ROOT))) for p in (ROOT / "styles").rglob("*.css"))
    (FONTS / "fontqu-smile-site.woff2").write_bytes(font_bytes("fontqu-smile.ttf", all_chars))
    (FONTS / "lxgw-wenkai-site.woff2").write_bytes(font_bytes("lxgw-wenkai-site.ttf"))

def build_home():
    html = TEMPLATE.read_text(encoding="utf-8")
    # Only the landing page's own copy and its interactive states go into its font payload.
    dynamic = "".join(read(p) for p in ("scripts/components/arrival.js", "scripts/pages/top.js",
                                          "scripts/app/routes.js", "scripts/app/navigation.js"))
    critical = text_from(html) + "".join(re.findall(r"[^\x00-\x7f]", dynamic)) + " ×"
    # Only the edition line uses the body face on this page. Keep the same font
    # available for status announcements and characters the display face lacks.
    edition = text_from(re.search(r'<p class="edition">.*?</p>', html, re.S).group())
    with TTFont(FONTS / "fontqu-smile-site.woff2") as face:
        display_chars = face.getBestCmap()
    body = edition + "".join(c for c in critical if ord(c) not in display_chars)
    css = []
    opening = []
    for family, path, weight in [
        ("FontQu Smile", "fontqu-smile-site.woff2", "400"), ("LXGW WenKai", "lxgw-wenkai-site.ttf", "400"),
        ("Farm Notes", "latin-notes.woff2", "400"), ("Farm Sans", "dm-sans.woff2", "100 1000"),
    ]:
        chars = critical
        if family == "Farm Notes":
            chars = "".join(c for c in chars if 32 <= ord(c) <= 126)
        elif family in ("LXGW WenKai", "Farm Sans"):
            chars = body
        url = data_url(font_bytes(path, chars), "font/woff2")
        opening.append(f'@font-face{{font-family:"Opening {family}";src:url("{url}") format("woff2");'
                   f'font-weight:{weight};font-display:block}}')

    # Share one embedded paper texture across the greeting and the meadow.
    texture = data_url((ROOT / "assets/fiber.webp").read_bytes(), "image/webp")
    opening.append(f':root{{--farm-fiber:url("{texture}")}}')
    # Shared rules used before the rest of the homepage stylesheet arrives.
    # Source these rules from the same file as the meadow to keep the cascade in sync.
    shared = read("styles/shared/farm.css")
    for selector in (":root", "*,*::before,*::after", "body", "body::after", "h1,h2,h3,p,figure",
                     "img", "button", "button[hidden],[hidden]", ".skip,.sr-only",
                     ".farm-wordmark", ".arrival-head>.farm-wordmark"):
        rule = re.search(re.escape(selector) + r"\s*\{[^}]+\}", shared).group()
        opening.append(rule.replace("url(../../assets/fiber.webp)", "var(--farm-fiber)"))
    opening.append("""
#arrival, body[data-room=top], .farm-scene[data-room=top], body[data-active-room=top] > .room-bar {
  --hand:'Opening Farm Notes','Opening FontQu Smile','Microsoft YaHei',sans-serif;
  --script:'Opening Farm Notes','Opening FontQu Smile',sans-serif;
  --body:'Opening LXGW WenKai','Opening Farm Sans',system-ui,sans-serif;
}""")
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
        if path.endswith(("/miemie.css", "/arrival.css")):
            opening.append(style)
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
    css.insert(0, ":where(:root){--farm-fiber:url(assets/fiber.webp)}")
    css.append(read("styles/shared/space.css").replace("../../assets/", "assets/"))
    sheet = "\n".join(css)
    (ROOT / "home.css").write_text(sheet, encoding="utf-8", newline="\n")
    version = hashlib.sha256(sheet.encode()).hexdigest()[:12]
    sheet_url = "home.css?v=" + version
    module = "scripts/app/main.js?v=" + hashlib.sha256(
        (ROOT / "scripts/app/main.js").read_bytes()
    ).hexdigest()[:12]
    for entry in [*(ROOT / "farm").rglob("index.html"), ROOT / "resume.html"]:
        old = entry.read_text(encoding="utf-8")
        updated = re.sub(r'href="home\.css(?:\?v=[a-f0-9]+)?"', f'href="{sheet_url}"', old)
        updated = re.sub(r'src="scripts/app/main\.js(?:\?v=[a-f0-9]+)?"', f'src="{module}"', updated)
        if old != updated:
            entry.write_text(updated, encoding="utf-8")
    html = html.replace("</head>", f'<link rel="preload" as="style" href="{sheet_url}">'
                        + "<style data-opening-type>\n" + "\n".join(opening) + "\n</style></head>")
    for asset in ("assets/sheep.svg", "assets/props/instant-camera.svg"):
        html = html.replace(asset, data_url((ROOT / asset).read_bytes(), "image/svg+xml"))
    html = html.replace("assets/miemie/portrait.webp", data_url(webp("assets/miemie/portrait.webp", 80), "image/webp"))
    wave = data_url(webp("assets/miemie/wave.webp", 80), "image/webp")
    html = html.replace('<mie-mie class="hello-sheep" pose="wave"></mie-mie>',
                        '<mie-mie class="hello-sheep" pose="wave">'
                        f'<img data-pose src="{wave}" alt="" width="512" height="512"></mie-mie>')

    # The modal and its controls can paint and respond before the meadow or room directory.
    start = html.index('<dialog id="arrival"')
    end = html.index("</dialog>", start) + len("</dialog>")
    greeting = html[start:end]
    html = html[:start] + html[end:]
    greeting += "<script>\n" + read("scripts/components/miemie.js") + "\n" + read("scripts/components/arrival.js") + "\n</script>"
    # A body stylesheet link gates the meadow, while the preceding greeting has
    # everything it needs in the document, including its fonts and artwork.
    greeting += f'<link rel="stylesheet" href="{sheet_url}">'
    html = html.replace('<body data-room="top">', '<body data-room="top">' + greeting)
    html = html.replace("</body>", f'<script type="module" src="{module}"></script></body>')
    fragments = ROOT / "scenes"
    fragments.mkdir(exist_ok=True)
    meadow = re.search(r"<title>.*?</title>", html, re.S).group() + "\n"
    meadow += re.search(r"<main>.*?</main>", html, re.S).group()
    (fragments / "meadow.html").write_text(meadow, encoding="utf-8")
    (ROOT / "index.html").write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    build_site_fonts()
    build_home()
