import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { createGameState } from '../game/game-state.js';
import { encodeSave, decodeSave } from '../game/save-manager.js';
import { commandShes, createShes, stepShes } from '../game/shes-model.js';
import { DEFAULT_CANON, SCENARIOS, SETTINGS } from '../game/shes-catalog.js';

const command = (s, type, value, index) => commandShes(s, { type, value, index });
const ticks = (s, count) => {
  for (let i = 0; i < count; i++) s = stepShes(s);
  return s;
};
const active = s => s.engines.map(e => ['ONLINE', 'THROTTLED'].includes(e.status));
const run = s => command(s, 'run');
const manual = (level, scenario = 8) => command(command(command(createShes(), 'mode', 'MANUAL'), 'target', level), 'scenario', scenario);

test('manual Level 0–5 has cumulative engines after startup and preserves the interlock', () => {
  for (let level = 0; level <= 5; level++) {
    let s = run(manual(level));
    s = ticks(s, 12);
    assert.equal(s.active, Math.min(level, 4));
    s = ticks(command(s, 'permit', true), 10);
    assert.deepEqual(active(s), Array.from({ length: 5 }, (_, i) => i < level));
  }
});

test('automatic forecast responds to heavy demand and holds, sheds, and cools engines', () => {
  let s = run(command(command(createShes(), 'permit', true), 'scenario', 8));
  s = ticks(s, 15);
  assert.equal(s.active, 5);
  assert.ok(s.history.some(([demand, supply]) => demand > supply));
  assert.equal(s.grid.shortage, 0);
  s = command(s, 'scenario', 0);
  s = ticks(s, 6);
  assert.equal(s.active, 5);
  s = ticks(s, 32);
  assert.ok(s.active < 5);
  assert.equal(s.engines[4].status, 'STANDBY');
  assert.deepEqual(s.log.filter(e => e.code === 'cooling').map(e => e.value).slice(0, 3), [4, 3, 2]);
});

test('a failed auto engine is isolated; a higher engine covers lost capacity', () => {
  let s = ticks(run(command(createShes(), 'scenario', 2)), 23);
  assert.deepEqual(active(s), [true, false, false, false, false]);
  s = command(s, 'fault', undefined, 0);
  assert.equal(s.engines[0].status, 'EMERGENCY');
  assert.equal(s.engines[0].produced, 0);
  assert.equal(s.grid.supply, 0);
  assert.ok(s.grid.reserve > 0);
  assert.strictEqual(command(s, 'reset', undefined, 0), s);
  s = ticks(s, 8);
  assert.equal(s.engines[0].status, 'ISOLATED');
  assert.equal(active(s)[1], true);
  assert.equal(s.grid.shortage, 0);
  s = command(s, 'inspect', undefined, 0);
  assert.equal(s.engines[0].inspected, true);
  s = command(s, 'reset', undefined, 0);
  assert.equal(s.engines[0].status, 'STANDBY');
});

test('independent and parallel mode select only appropriate engines and respect output limits', () => {
  let s = command(createShes(), 'mode', 'INDEPENDENT');
  s = command(s, 'select', undefined, 2);
  s = ticks(run(command(s, 'limit', 40, 2)), 8);
  assert.deepEqual(active(s), [false, false, true, false, false]);
  assert.equal(s.engines[2].status, 'THROTTLED');
  assert.ok(s.engines[2].produced <= 50);
  s = command(s, 'mode', 'PARALLEL');
  assert.strictEqual(command(s, 'select', undefined, 0), s);
  s = ticks(command(s, 'select', undefined, 3), 12);
  assert.deepEqual(active(s), [true, true, false, true, false]);
});

test('emergency isolates current engines and falls back to reserve without reignition', () => {
  let s = ticks(run(manual(3)), 10);
  s = command(s, 'mode', 'EMERGENCY');
  assert.equal(s.active, 0);
  assert.ok(s.engines.slice(0, 3).every(e => e.status === 'ISOLATED'));
  s = ticks(s, 1);
  assert.equal(s.grid.supply, 0);
  assert.ok(s.grid.reserve > 0);
  assert.ok(s.grid.allocated[0] > 0);
  assert.equal(s.grid.allocated[8], 0);
  s = ticks(command(s, 'mode', 'AUTO'), 20);
  assert.ok(s.engines.slice(0, 3).every(e => e.status === 'ISOLATED'));
});

test('MDE cannot supply without explicit permission and stops on revocation', () => {
  let s = command(createShes(), 'mode', 'INDEPENDENT');
  s = ticks(run(command(s, 'select', undefined, 4)), 10);
  assert.equal(s.engines[4].produced, 0);
  s = ticks(command(s, 'permit', true), 8);
  assert.ok(s.engines[4].produced > 0);
  s = command(s, 'permit', false);
  assert.equal(s.engines[4].status, 'ISOLATED');
  assert.equal(s.engines[4].produced, 0);
});

test('energy is conserved with bounded stocks across workload changes and reserve exhaustion', () => {
  let s = run(command(createShes(), 'permit', true));
  for (let i = 0; i < 600; i++) {
    if (i % 31 === 0) s = command(s, 'scenario', Math.floor(i / 31) % 10);
    const before = s;
    s = stepShes(s);
    const g = s.grid;
    const allocated = g.allocated.reduce((n, el) => n + el);
    assert.equal(g.supply, s.engines.reduce((n, e) => n + e.produced, 0));
    assert.equal(g.supply + g.reserve + g.discharge, allocated + g.loss);
    assert.equal(s.storage - before.storage, g.allocated[7] - g.discharge);
    assert.equal(before.reserve - s.reserve, g.reserve);
    assert.ok(s.storage >= 0 && s.storage <= SETTINGS.bufferMax);
    assert.ok(s.reserve >= 0 && s.reserve <= SETTINGS.reserveMax);
  }
  assert.equal(s.history.length, SETTINGS.historyLength);
  assert.ok(s.log.length <= SETTINGS.logLength);
});

test('SAE presets control the single live engine instance and canonical state remains Level 0', () => {
  let s = run(command(createShes(), 'sae', 'cruise'));
  s = ticks(s, 8);
  assert.equal(s.engines[0].status, 'THROTTLED');
  assert.equal(s.engines[0].limit, 65);
  s = command(s, 'sae', 'high');
  s = ticks(s, 2);
  assert.equal(s.engines[0].status, 'ONLINE');
  s = command(s, 'sae', 'emergency');
  assert.equal(s.engines[0].status, 'EMERGENCY');
  assert.equal(s.grid.supply, 0);
  assert.ok(s.grid.reserve > 0);
  assert.strictEqual(command(s, 'sae', 'high'), s);
  assert.match(DEFAULT_CANON, /Level 0.*최초 점화 보류/);
});

test('existing v2 saves migrate; SHES progress round-trips with safe re-entry', () => {
  const initial = createGameState();
  const old = JSON.parse(encodeSave(initial));
  old.schemaVersion = 2;
  delete old.game.shes;
  const migrated = decodeSave(JSON.stringify(old));
  assert.deepEqual(migrated.shes.engines.map(e => e.status), Array(5).fill('STANDBY'));
  let shes = ticks(run(command(manual(5), 'permit', true)), 12);
  shes = command(command(shes, 'fault', undefined, 1), 'quality', 'ECO');
  const saved = decodeSave(encodeSave({ ...initial, shes }));
  assert.deepEqual(saved.stats, initial.stats);
  assert.equal(saved.shes.running, false);
  assert.equal(saved.shes.active, 0);
  assert.equal(saved.shes.target, 5);
  assert.equal(saved.shes.permit, false);
  assert.equal(saved.shes.quality, 'ECO');
  assert.equal(saved.shes.engines[1].status, 'ISOLATED');
  assert.deepEqual(saved.shes.history, shes.history);
  assert.equal(stepShes(saved.shes), saved.shes);
  assert.throws(() => encodeSave({ ...initial, shes: { ...shes, storage: -1 } }));
});

const fullPower = () => ticks(run(command(manual(5), 'permit', true)), 12);
function assertLiveBalance(state) {
  const { grid, engines } = state;
  assert.equal(grid.supply, engines.reduce((total, engine) => total + engine.produced, 0));
  assert.equal(grid.supply + grid.reserve + grid.discharge,
    grid.allocated.reduce((total, load) => total + load, 0) + grid.loss);
}
function assertNoTick(before, after) {
  for (const key of ['elapsed', 'reserve', 'storage', 'forecast', 'lowerFor']) {
    assert.equal(after[key], before[key], key);
  }
  assert.deepEqual(after.history, before.history);
}

test('running emergency stop immediately replaces engine output with reserve dispatch', () => {
  const before = fullPower();
  assert.ok(before.grid.supply > 0);
  const stopped = command(before, 'mode', 'EMERGENCY');
  assert.equal(stopped.running, true);
  assert.equal(stopped.active, 0);
  assert.equal(stopped.grid.supply, 0);
  assert.equal(stopped.grid.loss, 0);
  assert.equal(stopped.grid.reserve, Math.min(SETTINGS.reserveRate, before.reserve));
  assert.equal(stopped.grid.allocated[0], SCENARIOS[8].demand[0]);
  assert.equal(stopped.grid.allocated[8], 0);
  assert.ok(stopped.grid.shortage > 0);
  assertLiveBalance(stopped);
  assertNoTick(before, stopped);
});

test('emergency stop refreshes telemetry even while paused or when reserve is empty', () => {
  const paused = run(fullPower());
  for (const reserve of [paused.reserve, 0]) {
    const before = { ...paused, reserve, storage: 20 };
    const stopped = command(before, 'mode', 'EMERGENCY');
    assert.equal(stopped.running, false);
    assert.equal(stopped.grid.supply, 0);
    assert.equal(stopped.grid.reserve, Math.min(SETTINGS.reserveRate, reserve));
    assert.equal(stopped.grid.discharge, 20);
    assert.strictEqual(stepShes(stopped), stopped);
    assertLiveBalance(stopped);
    assertNoTick(before, stopped);
  }
});

test('individual isolation removes its output and redispatches surviving engines immediately', () => {
  const before = fullPower();
  const isolated = command(before, 'isolate', undefined, 0);
  assert.ok(before.engines[0].net > 0);
  assert.equal(isolated.engines[0].net, 0);
  assert.equal(isolated.engines[0].produced, 0);
  assert.equal(isolated.active, 5);
  assert.ok(isolated.grid.supply < before.grid.supply);
  assert.ok(isolated.grid.reserve + isolated.grid.discharge > before.grid.reserve + before.grid.discharge);
  assertLiveBalance(isolated);
  assertNoTick(before, isolated);

  const faulted = command(before, 'scenario', 9);
  assert.equal(faulted.engines[0].status, 'EMERGENCY');
  assert.equal(faulted.grid.demand, SCENARIOS[9].demand.reduce((total, n) => total + n, 0));
  assertLiveBalance(faulted);
  assertNoTick(before, faulted);
});

test('revoking MDE permission immediately removes its output from all HECC rates', () => {
  const before = run(fullPower());
  assert.ok(before.engines[4].net > 0);
  const revoked = command(before, 'permit', false);
  assert.equal(revoked.permit, false);
  assert.equal(revoked.active, 4);
  assert.equal(revoked.engines[4].status, 'ISOLATED');
  assert.equal(revoked.engines[4].produced, 0);
  assert.equal(revoked.engines[4].net, 0);
  assert.ok(revoked.grid.supply < before.grid.supply);
  assert.ok(revoked.grid.shortage > before.grid.shortage);
  assertLiveBalance(revoked);
  assertNoTick(before, revoked);
});

test('repeated same-time safety commands charge inventory only on the next tick', () => {
  const before = fullPower();
  const faulted = command(before, 'fault', undefined, 0);
  const stopped = command(faulted, 'mode', 'EMERGENCY');
  assert.strictEqual(command(faulted, 'fault', undefined, 0), faulted);
  assert.strictEqual(command(stopped, 'mode', 'EMERGENCY'), stopped);
  const revoked = command(stopped, 'permit', false);
  assert.strictEqual(command(revoked, 'permit', false), revoked);
  assertLiveBalance(revoked);
  assertNoTick(before, revoked);
  const after = stepShes(revoked);
  assert.equal(after.elapsed, before.elapsed + 1);
  assert.equal(after.history.length, before.history.length + 1);
  assert.equal(after.reserve, before.reserve - after.grid.reserve);
  assert.equal(after.storage, before.storage + after.grid.allocated[7] - after.grid.discharge);
});

const read = path => readFile(new URL('../' + path, import.meta.url));
test('SHES art encodes as WebP with bounded cache tiers and verified atlas grid', async () => {
  const worker = (await read('sw.js')).toString();
  const { core, optional } = runInNewContext(worker + '\n({core:ASSETS, optional:OPTIONAL_ASSETS})', { self: { addEventListener() {} } });
  const metadata = JSON.parse(await read('assets/shes/manifest.json'));
  for (const [path, spec] of Object.entries(metadata)) {
    const data = await read(path);
    assert.equal(data.subarray(0, 4).toString(), 'RIFF');
    assert.equal(data.subarray(8, 12).toString(), 'WEBP');
    assert.equal(data.length, spec.bytes);
    assert.equal(data.readUInt32LE(4) + 8, spec.bytes);
    if (spec.frames > 1) assert.equal(spec.width * spec.height, spec.frames * spec.frameWidth * spec.frameHeight);
    if (path.startsWith('assets/shes/') && /room\.webp|loop\.webp/.test(path)) {
      assert.ok(optional.includes('./' + path));
      assert.ok(!core.includes('./' + path));
    } else assert.ok(core.includes('./' + path));
  }
  assert.ok(![...core, ...optional].some(path => path.includes('https://')));
});

test('installed identity and the two bridge links use the expected app branding and targets', async () => {
  const manifest = JSON.parse(await read('manifest.webmanifest'));
  assert.equal(manifest.name, 'Asteria-II');
  assert.equal(manifest.short_name, 'Asteria-II');
  assert.deepEqual([manifest.id, manifest.start_url, manifest.scope], ['/', '/', '/']);
  for (const icon of manifest.icons) assert.ok((await read(icon.src)).length > 1000);
  const html = (await read('index.html')).toString();
  assert.equal((html.match(/href="https:\/\/asteria-bridge\.moip\.ai\.kr\/" target="_blank" rel="noopener noreferrer"/g) || []).length, 2);
  assert.match(html, /apple-mobile-web-app-title" content="Asteria-II"/);
  assert.match(html, /id="mapFullscreen"/);
});
