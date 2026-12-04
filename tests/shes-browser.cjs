/* Run with a local HTTP server and Playwright available:
 * ASTERIA_URL=http://127.0.0.1:8765 node tests/shes-browser.cjs
 */
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const { extname, resolve, sep } = require('node:path');
const { chromium } = require('playwright');
let url = process.env.ASTERIA_URL;
let revisedWorker = false;
const root = resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
async function localServer() {
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    try {
      if (!file.startsWith(root + sep)) throw new Error('Not a fixture file');
      let bytes = await readFile(file);
      if (revisedWorker && pathname === '/sw.js') {
        bytes = bytes.toString().replace('marie-v3-shes-hecc-2', 'marie-v3-shes-hecc-2-qa-update');
      }
      response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      response.end(bytes);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port;
  return server;
}
const shots = process.env.ASTERIA_SCREENSHOTS;
const engineCodes = ['hecc', 'sae-01', 'sbe-02', 'sze-03', 'sde-04', 'mde-05'];
const sizes = [[1440, 900], [1920, 1080], [768, 1024], [390, 844], [844, 390]];

async function openShes(page) {
  await page.locator('#mapFrame [data-room=engine]').click();
  await page.locator('#shesPortal').click();
  await page.locator('#shesTitle').waitFor();
}
async function snap(page, name) {
  if (shots) await page.screenshot({ path: shots + '/' + name + '.jpg', type: 'jpeg', quality: 82 });
}
async function launch() {
  if (shots) mkdirSync(shots, { recursive: true });
  const server = url ? undefined : await localServer();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
    for (const [width, height] of sizes) {
      const mobile = width < 900 && width !== 768;
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: mobile });
      const page = await context.newPage();
      // Exercise the CSS branch on mobile and standard API on desktop.
      if (mobile) await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url);
      await page.locator('#mapFullscreen').click();
      await page.waitForFunction(() => document.querySelector('#mapStage').classList.contains('map-fullscreen'));
      if (!mobile) await page.waitForFunction(() => document.fullscreenElement?.id === 'mapStage');
      if (width === 1440) await snap(page, 'map-fullscreen');
      await page.locator('#mapFrame [data-room=cockpit]').click();
      assert.equal(await page.locator('#roomTitle').textContent(), '조종실');
      assert.ok(await page.locator('#mapStage #roomModal').isVisible());
      assert.ok(await page.locator('#cockpitBridge a').isVisible());
      if (width === 390) {
        await context.route('https://asteria-bridge.moip.ai.kr/', route => route.fulfill({ body: 'Bridge' }));
        const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('#cockpitBridge a').click()]);
        await popup.waitForLoadState();
        assert.equal(popup.url(), 'https://asteria-bridge.moip.ai.kr/');
        assert.equal(await popup.evaluate(() => window.opener), null);
        await popup.close();
      }
      assert.equal(await page.locator('#cockpitBridge a').getAttribute('href'), 'https://asteria-bridge.moip.ai.kr/');
      if (mobile) {
        await page.setViewportSize({ width: height, height: width });
        assert.ok(await page.locator('#mapStage #roomModal').isVisible());
      }
      await page.locator('#closeRoom').click();
      if (mobile) await page.keyboard.press('Escape');
      else await page.locator('#mapFullscreen').click();
      await page.waitForFunction(() => !document.querySelector('#mapStage').classList.contains('map-fullscreen'));
      assert.ok(await page.locator('#mapMarie').isVisible());
      await openShes(page);
      assert.ok(await page.locator('#saePanel [data-room-id]').count() >= 6);
      assert.ok(await page.locator('#saePanel').evaluate(el => el.scrollWidth <= el.clientWidth + 2));
      if (width === 1440) {
        await page.locator('[data-input=scenario]').selectOption('8');
        await page.locator('[data-input=permit]').check();
        await page.locator('[data-action=run]').click();
        await page.waitForFunction(() => document.querySelector('[data-level]')?.textContent.includes('현재 Level 5'), undefined, { timeout: 14000 });
        for (const id of engineCodes) {
          await page.locator(`.shes-rooms [data-room-id=${id}]`).click();
          await page.waitForFunction(() => document.querySelector('.shes-room-art')?.src.includes('room.webp') &&
            document.querySelector('.shes-room-art').naturalWidth > 1200);
          await page.waitForSelector('.shes-webgl:not([hidden])');
          await snap(page, id);
        }
        const scene = page.locator('.shes-webgl');
        await page.locator('[data-input=quality]').selectOption('HIGH');
        await page.waitForFunction(() => document.querySelector('.shes-render-mode').textContent.includes('HIGH'));
        await scene.hover();
        await page.mouse.down();
        await page.mouse.move(410, 420, { steps: 4 });
        await page.mouse.up();
        await page.locator('[data-action=camera]').click();
        await scene.evaluate(canvas => canvas.getContext('webgl').getExtension('WEBGL_lose_context').loseContext());
        await page.waitForFunction(() => document.querySelector('.shes-render-mode').textContent.includes('ECO'));
        await page.locator('.shes-guide > summary').click();
        await page.locator('[data-action=bp-in]').click();
        assert.equal(await page.locator('.shes-bp-image').getAttribute('data-scale'), '1.5');
        await page.locator('[data-action=controls]').click();
        await page.locator('.shes-rooms [data-room-id=hecc]').click();
        await page.locator('[data-action=run]').click();
        assert.ok(await page.locator('[data-bus][data-active=true]').count() > 0);
        const safety = await page.locator('[data-action=stop]').evaluate(button => {
          const read = index => document.querySelector(`[data-metric="${index}"]`).textContent;
          const before = [read(8), read(9)];
          button.click();
          return {
            before, after: [read(8), read(9)], supply: read(1), reserve: read(3),
            activeBuses: document.querySelectorAll('[data-bus][data-active=true]').length,
          };
        });
        assert.deepEqual(safety.after, safety.before);
        assert.equal(safety.supply, '0 EU/s');
        assert.ok(parseInt(safety.reserve, 10) > 0);
        assert.equal(safety.activeBuses, 0);
        await page.locator('.shes-scene').scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('.shes-scene').style.getPropertyValue('--output') === '0');
        assert.match(await page.locator('[data-marie]').textContent(), /일시정지.*예비 동력/);
        assert.match(await page.locator('[data-health]').textContent(), /전체 비상/);
      }
      assert.deepEqual(errors, []);
      await context.close();
      console.log('layout, map, room modal, bridge and SHES', width, height);
    }

    const offline = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await offline.addInitScript(() => {
      const native = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.startsWith('webgl') ? null : native.call(this, type, ...args);
      };
    });
    const page = await offline.newPage();
    await page.goto(url);
    await page.evaluate(async () => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await offline.setOffline(true);
    await page.reload();
    await openShes(page);
    await page.locator('.shes-rooms [data-room-id=sze-03]').click();
    await page.waitForFunction(() => document.querySelector('.shes-render-mode').textContent.includes('STATIC'));
    await page.locator('.shes-guide > summary').click();
    await page.locator('.shes-bp-image img').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.shes-bp-image img').naturalWidth === 2560);
    await page.locator('[data-action=controls]').click();
    await page.locator('[data-action=independent]').click();
    await page.locator('[data-action=run]').click();
    await page.waitForFunction(() => document.querySelector('[data-detail-status]').textContent.includes('ONLINE'));
    assert.ok(await page.locator('.shes-webgl').isHidden());
    await offline.close();
    if (server) {
      const updated = await browser.newContext();
      const updatePage = await updated.newPage();
      await updatePage.goto(url);
      await updatePage.evaluate(async () => navigator.serviceWorker.ready);
      await updatePage.reload();
      await updatePage.waitForFunction(() => navigator.serviceWorker.controller !== null);
      revisedWorker = true;
      await updatePage.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
      await updatePage.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting));
      await updatePage.locator('#installBtn').click();
      await updatePage.locator('#pwaUpdateBtn').click();
      await updatePage.waitForFunction(async () => {
        const names = await caches.keys();
        return names.includes('marie-v3-shes-hecc-2-qa-update') && !names.includes('marie-v3-shes-hecc-2');
      });
      await updated.setOffline(true);
      await updatePage.reload();
      await openShes(updatePage);
      await updated.close();
      console.log('user-approved service worker update and subsequent offline load verified');
    }
    console.log('offline warm start, guide artwork, missing optional media, and WebGL fallback verified');
  } finally {
    await browser?.close();
    server?.close();
  }
}
launch().catch(error => { console.error(error); process.exitCode = 1; });
