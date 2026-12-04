"""Exercise the static deployment using Playwright and a Chromium browser.

Run with SITE_URL pointing at the served project directory.
Set CHROMIUM_PATH to use an existing Chromium installation.
"""
import os
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright, expect

BASE = os.environ["SITE_URL"].rstrip("/") + "/"
LABEL = dict(top="草坡首页", farm="农场主空间", trail="经历档案", works="作品放映间",
             honors="咩的荣誉", skills="咩会什么", about="关于我", contact="农场信箱")


def exercise(browser, width, height, reduced):
    ctx = browser.new_context(viewport={"width": width, "height": height},
                              is_mobile=width < 500, has_touch=width < 500,
                              reduced_motion="reduce" if reduced else "no-preference")
    page = ctx.new_page()
    page.set_default_timeout(10000)
    errors, documents = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: documents.append(req.url) if
            req.is_navigation_request() and req.frame == page.main_frame else None)
    page.goto(BASE)
    nav = page.locator("body > .room-bar")
    expect(nav).to_have_count(1)
    page.wait_for_selector("#farm-stage")
    page.evaluate("window.originalFarmHeader = document.querySelector('.room-bar')")
    active = page.locator('.farm-scene[data-phase=active]')

    def check(room):
        expect(active).to_have_attribute("data-room", room)
        expect(page.locator('[data-phase=leaving]')).to_have_count(0)
        assert page.evaluate("window.originalFarmHeader === document.querySelector('.room-bar')")
        assert active.evaluate("node => node.clientWidth >= node.scrollWidth - 1"), room

    def visit(room):
        if room == "top":
            nav.locator(".brand").click()
        elif room == "farm":
            if active.get_attribute("data-room") == "top":
                active.get_by_role("link", name="进入农场").click()
            else:
                nav.get_by_role("link", name="回农场").click()
        elif room in {"about", "contact"}:
            if active.get_attribute("data-room") != "farm":
                visit("farm")
            active.get_by_role("link", name=LABEL[room]).click()
        else:
            nav.get_by_role("button", name="目录").click()
            directory = page.get_by_role("dialog", name="农场目录")
            expect(directory.get_by_role("link")).to_have_count(4)
            directory.get_by_role("link", name=LABEL[room], exact=True).click()
        check(room)

    page.get_by_role("button", name="拍张见面照").click()
    page.get_by_role("button", name="去首页看看").click()
    page.get_by_role("link", name="进入农场").click()
    check("farm")
    active.locator(".yard-film").click()
    check("works")
    active.locator(".book-register button").nth(1).click()
    category = active.locator("#category-name").inner_text()
    active.locator(".film-ticket").last.click()
    expect(active.locator("#project")).to_be_visible()
    selected = active.locator("#work-caption").inner_text()
    active.get_by_role("button", name="收起银幕").click()
    expect(active.locator("iframe, video")).to_have_count(0)
    visit("skills")
    active.locator(".object-tabs button").last.click()
    group = active.locator(".display-sheet h2").inner_text()
    visit("honors")
    expect(active.locator(".specimens article").first).to_be_visible()
    visit("trail")
    active.locator('[data-desk=education]').click()
    expect(active.locator('.desk-detail')).to_be_visible()
    page.go_back()
    expect(active.locator('.desk-detail')).to_be_hidden()
    page.go_forward()
    expect(active.locator('.desk-detail')).to_be_visible()
    active.locator('.desk-portrait a').click()
    check("resume")
    page.go_back()
    check("trail")
    expect(active.locator('.desk-detail')).to_be_visible()
    active.locator('.back-desk').click()
    expect(active.locator('.desk-detail')).to_be_hidden()
    visit("about")
    active.locator('.selfie-shutter').click()
    expect(active.locator('.selfie-paper')).to_be_enabled()
    active.locator('.selfie-paper').click()
    expect(active.locator('#selfie-view')).to_be_visible()
    active.locator('.put-photo').click()
    expect(active.locator('#selfie-view')).to_be_hidden()
    active.locator('.peel').click()
    visit("contact")
    active.locator("#open-letter").click()
    expect(active.locator(".mail-parcel")).to_have_attribute("data-state","open")
    active.locator("#visit-seal").click()
    active.locator(".letter-cross").click()
    expect(active.locator(".mail-parcel")).to_have_attribute("data-state","closed")
    visit("skills")
    expect(active.locator(".display-sheet h2")).to_have_text(group)
    visit("works")
    expect(active.locator("#category-name")).to_have_text(category)
    expect(active.locator("#work-caption")).to_have_text(selected)
    visit("about")
    expect(active.locator(".selfie-paper")).to_be_enabled()
    expect(active.locator("#peel-note")).to_be_visible()
    visit("top")
    expect(page.locator("#arrival")).to_be_hidden()
    visit("farm")
    # Multiple clicks in one task, including a reversal back to the current room.
    active.evaluate("""el => ['.yard-seed','.yard-tool','.yard-post'].forEach(s=>el.querySelector(s).click())""")
    check("contact")
    nav.locator('.room-actions a').click()
    page.wait_for_function("document.body.dataset.activeRoom === 'farm'")
    page.go_back()
    check("contact")
    assert len(documents) == 1, documents
    page.reload()
    expect(page.locator('.farm-scene[data-phase=active]')).to_have_attribute("data-room","contact")
    nav.get_by_role("link", name="回农场").click()
    expect(active).to_have_attribute("data-room", "farm")
    active.get_by_role("link", name=LABEL["about"]).click()
    expect(page.locator(".selfie-paper")).to_be_enabled()
    page.goto(urljoin(BASE,"farm/trail/#internships"))
    expect(page.locator(".desk-detail")).to_be_visible()
    page.locator(".back-desk").click()
    expect(page.locator(".desk-detail")).to_be_hidden()
    page.goto(BASE)
    expect(page.locator("#farm-stage")).to_be_visible()
    expect(page.locator("#arrival")).to_be_hidden()
    assert not errors, errors
    ctx.close()
    print(f"PASS {width}x{height}, reduced_motion={reduced}", flush=True)


if __name__ == "__main__":
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),
                                      args=["--no-sandbox"])
        for viewport in [(1440,900,False),(390,844,True),(820,1180,False)]:
            exercise(browser,*viewport)
        browser.close()
