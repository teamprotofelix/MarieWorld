"""Chromium SAE-01 end-to-end QA. Run: python tests/sae-browser-qa.py."""
import base64
import os
import subprocess
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get("MARIE_SAE_QA_OUTPUT", ROOT / "work/sae-qa"))
BASE = "c764749cbb3a77b685785a9895cdfd851b348e59"
OLD = {path: subprocess.check_output(["git", "show", f"{BASE}:{path}"], cwd=ROOT)
       for path in ("index.html", "sw.js")}
ASSETS = {"engine-room": (1920, 1080), "blueprint": (2560, 1440),
          "core-standby": (768, 768), "core-loop": (3072, 2304)}
OUT.mkdir(parents=True, exist_ok=True)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        key = self.path.split("?")[0].lstrip("/") or "index.html"
        if not self.server.old or key not in OLD:
            return super().do_GET()
        content = OLD[key]
        self.send_response(200)
        self.send_header("Content-Type", self.guess_type(key))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)


PROBE = """(() => {
  window.saeDraws = [];
  window.saeCaptures = [];
  const original = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
    original.call(this, image, ...args);
    if (!image.src?.endsWith('/core-loop.webp')) return;
    const frame = args[0] / 768 + args[1] / 768 * 4;
    if (window.saeDraws.length < 1000) window.saeDraws.push(frame);
    if (window.saeCaptures.length < 12) {
      const preview = document.createElement('canvas');
      preview.width = preview.height = 240;
      original.call(preview.getContext('2d'), this.canvas, 0, 0, 240, 240);
      window.saeCaptures.push(preview.toDataURL());
    }
  };
})();"""


def open_engine(page):
    page.locator('.hotspot[data-room="engine"]').click()
    expect(page.locator("#saePanel")).to_be_visible()
    expect(page.locator("#saePanel .sae-canon")).to_contain_text("최초 점화 보류")


def assert_preview_has_no_game_effect(page):
    # Compare in one browser task so a legacy healing tick cannot intervene.
    assert page.evaluate("""async () => {
      const { game } = await import('./game/session.js');
      const before = game.snapshot();
      const saved = JSON.stringify(localStorage);
      for (const id of ['#saeExperienceToggle', '[data-mode=cruise]', '[data-mode=high]',
        '[data-mode=power]', '[data-mode=emergency]', '#saeReset', '#saeExit']) {
        document.querySelector(id).click();
      }
      return game.snapshot() === before && JSON.stringify(localStorage) === saved;
    }""")


def report(message):
    print("PASS:", message, flush=True)


def assert_layout(page):
    assert page.locator("#roomModal .modal-content").evaluate(
        "(el) => el.scrollWidth <= el.clientWidth + 1")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server:
    server.old = False
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"),
                                     args=["--no-sandbox"])
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        context.add_init_script(PROBE)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        page.evaluate("navigator.serviceWorker.ready.then(() => true)")
        page.reload()
        open_engine(page)
        for asset, size in ASSETS.items():
            dimensions = page.evaluate("""async (name) => {
              const asset = new Image();
              asset.src = './assets/sae-01/' + name + '.webp';
              await asset.decode();
              return [asset.naturalWidth, asset.naturalHeight];
            }""", asset)
            assert dimensions == list(size), (asset, dimensions)
        report("Four production WebPs decoded at exact dimensions")
        page.locator("#saePanel").screenshot(path=OUT / "standby.png")
        page.locator("#saePanel .sae-blueprint summary").press("Enter")
        page.locator("#saePanel [data-zoom=in]").click()
        expect(page.locator("#saePanel .sae-blueprint-viewport")).to_have_attribute("data-scale", "1")
        page.locator("#saePanel .sae-blueprint").screenshot(path=OUT / "blueprint.png")
        page.locator("#saePanel .sae-blueprint summary").press("Enter")
        assert_layout(page)
        page.locator(".sae-principles summary").click()
        expect(page.locator(".sae-principles")).to_contain_text("UNKNOWN-001")
        page.locator(".sae-principles summary").click()

        page.locator("#saeExperienceToggle").press("Enter")
        expect(page.locator('[data-mode="standby"]')).to_be_focused()
        page.locator('[data-mode="cruise"]').click()
        expect(page.locator("#saeModeStatus")).to_have_text("순항 체험")
        canvas = page.locator("#saePanel canvas")
        expect(canvas).to_be_visible()
        page.wait_for_function("window.saeDraws.length >= 13")
        assert page.evaluate("window.saeDraws.slice(0, 13)") == [*range(12), 0]
        captures = page.evaluate("window.saeCaptures")
        assert len(set(captures)) == 12
        frames = [Image.open(BytesIO(base64.b64decode(frame.split(",")[1]))).convert("RGBA")
                  for frame in captures]
        frames[0].save(OUT / "browser-core-loop.webp", save_all=True, append_images=frames[1:],
                       duration=83, loop=0, quality=88)
        page.locator("#saePanel .sae-dashboard").screenshot(path=OUT / "cruise.png")

        page.evaluate("""() => {
          Object.defineProperty(document, 'hidden', { configurable:true, value:true });
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        expect(canvas).to_be_hidden()
        draws = page.evaluate("window.saeDraws.length")
        page.wait_for_timeout(250)
        assert page.evaluate("window.saeDraws.length") == draws
        page.evaluate("""() => {
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        expect(canvas).to_be_visible()
        for mode, status in [("high", "고속 항행 시각 체험"), ("power", "동력 공급 체험")]:
            page.locator(f'[data-mode="{mode}"]').click()
            expect(page.locator("#saeModeStatus")).to_have_text(status)
            expect(canvas).to_be_visible()

        emergency = page.locator('[data-mode="emergency"]')
        emergency.click()
        expect(canvas).to_be_hidden()
        expect(emergency).to_be_enabled()
        expect(page.locator('[data-mode="cruise"]')).to_be_disabled()
        expect(page.locator("#saeModeStatus")).to_have_text("가상 비상 봉인 · 예비 동력")
        page.locator("#saePanel .sae-body").screenshot(path=OUT / "emergency.png")
        page.locator("#saeReset").click()
        expect(page.locator("#saeModeStatus")).to_have_text("대기 · 격리 유지")
        page.locator('[data-mode="cruise"]').click()
        page.locator("#saeExit").click()
        expect(canvas).to_be_hidden()
        expect(page.locator("#saeExperienceToggle")).to_be_focused()
        assert_preview_has_no_game_effect(page)
        report("Five modes, 12 distinct draws and wrap, visibility, emergency lock/reset and no resource changes")

        page.locator("#saeExperienceToggle").click()
        page.locator('[data-mode="cruise"]').click()
        expect(canvas).to_be_visible()
        page.locator("#roomEventBtn").click()
        expect(page.locator("#saePanel")).to_be_hidden()
        expect(page.locator("#eventTitle")).to_have_text("리액터 튠")
        page.locator("#roomEvent").screenshot(path=OUT / "reactor-tune.png")
        page.keyboard.press("Escape")
        expect(page.locator("#roomEventBtn")).to_be_focused()
        expect(canvas).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator('.hotspot[data-room="engine"]')).to_be_focused()
        open_engine(page)
        expect(page.locator("#saeControls")).to_be_hidden()
        expect(canvas).to_be_hidden()
        page.locator("#roomNext").click()
        expect(page.locator("#saePanel")).to_be_hidden()
        page.locator("#closeRoom").click()
        page.locator("#autoBtn").click()
        open_engine(page)
        page.locator("#saeExperienceToggle").click()
        page.locator('[data-mode="cruise"]').click()
        expect(canvas).to_be_hidden()
        page.locator("#closeRoom").click()
        report("Reactor Tune owns its modal, focus returns, room changes reset, explicit ship pause freezes preview")

        page.locator('[data-panel="diary"]').click()
        page.locator("#voyageDiaryBtn").click()
        page.locator("#saeArchive > summary").click()
        expect(page.locator("#saeArchive")).to_contain_text("AST-03")
        expect(page.locator("#saeArchive").locator(".sae-room-photo")).to_be_visible()
        assert not errors, errors
        context.close()

        for width, height in [(768, 1024), (390, 844), (360, 800)]:
            mobile = browser.new_context(viewport={"width": width, "height": height},
                                         is_mobile=True, has_touch=True, reduced_motion="reduce")
            small = mobile.new_page()
            small.goto(url)
            open_engine(small)
            small.locator("#saeExperienceToggle").tap()
            small.locator('[data-mode="high"]').tap()
            expect(small.locator("#saePanel canvas")).to_be_hidden()
            expect(small.locator("#saeModeStatus")).to_contain_text("고속")
            assert_layout(small)
            if width == 390:
                small.locator("#saePanel .sae-body").screenshot(path=OUT / "mobile.png")
            mobile.close()
        report("Tablet and both phone widths, touch, no horizontal overflow, reduced motion")

        degraded = browser.new_context(service_workers="block")
        degraded.route("**/engine-room.webp", lambda route: route.abort())
        degraded.route("**/core-loop.webp", lambda route: route.abort())
        p = degraded.new_page()
        p.goto(url)
        open_engine(p)
        expect(p.locator("#saePanel .sae-room-photo")).to_have_attribute("src", "assets/engine.webp")
        p.locator("#saeExperienceToggle").click()
        p.locator('[data-mode="cruise"]').click()
        expect(p.locator("#saePanel canvas")).to_be_hidden()
        expect(p.locator("#saePanel .sae-core img")).to_be_visible()
        degraded.close()
        report("Original room photo and static core remain available if new assets fail")

        server.old = True
        upgrade = browser.new_context()
        p = upgrade.new_page()
        p.goto(url)
        p.evaluate("navigator.serviceWorker.ready.then(() => true)")
        p.reload()
        expect(p.locator("#saePanel")).to_have_count(0)
        server.old = False
        p.evaluate("navigator.serviceWorker.getRegistration().then(reg => reg.update())")
        expect(p.locator("#installBtn")).to_contain_text("업데이트", timeout=12000)
        p.locator("#installBtn").click()
        expect(p.locator("#pwaUpdateBtn")).to_be_visible()
        expect(p.locator("#saePanel")).to_have_count(0)
        p.locator("#pwaUpdateBtn").click()
        expect(p.locator("#saePanel")).to_have_count(1, timeout=12000)
        p.wait_for_function("""caches.keys().then(keys =>
          keys.includes('marie-v2-sae-01') && !keys.includes('marie-v2-save-1'))""")
        upgrade.set_offline(True)
        p.reload()
        open_engine(p)
        p.locator("#saeExperienceToggle").click()
        p.locator('[data-mode="power"]').click()
        expect(p.locator("#saePanel canvas")).to_be_visible()
        p.locator("#saePanel .sae-blueprint summary").click()
        assert p.locator("#saePanel .sae-blueprint img").evaluate(
            "async (img) => { await img.decode(); return img.naturalWidth; }") == 2560
        p.locator("#saePanel .sae-dashboard").screenshot(path=OUT / "offline.png")
        upgrade.close()
        report("Previous main worker waits for approval, then all SAE assets work offline")
        browser.close()
