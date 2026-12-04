import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { changeMode, MODES, spriteCell } from '../game/sae-visual-model.js';
import { CANON_STATUS, CANON, CONCEPTS } from '../sae-content.js';

test('SAE preview has five presets and emergency requires reset', () => {
  assert.equal(Object.keys(MODES).length, 5);
  assert.deepEqual(Object.values(MODES).map(preset => preset.readings.length), Array(5).fill(5));
  assert.ok(Object.values(MODES).every(preset => preset.readings.every(n => n >= 0 && n <= 100)));
  for (const mode of Object.keys(MODES)) {
    assert.equal(changeMode('standby', mode), mode);
    assert.equal(changeMode('emergency', mode), 'emergency');
    assert.equal(changeMode(mode, 'reset'), 'standby');
  }
  assert.equal(changeMode('cruise', 'constructor'), 'cruise');
  assert.equal(MODES.emergency.fps, 0);
  assert.match(CANON_STATUS, /최초 점화 보류/);
  assert.match(CANON.join(' '), /UNKNOWN-001.*AST-03.*18g/);
  assert.equal(CONCEPTS.length, 6);
});

test('sprite positions traverse a 4 × 3 sheet and wrap from frame 12 to 1', () => {
  const cells = Array.from({ length: 12 }, (_, i) => spriteCell(i));
  assert.equal(new Set(cells.map(({ x, y }) => `${x},${y}`)).size, 12);
  for (const [i, cell] of cells.entries()) {
    assert.deepEqual(cell, { x: i % 4 * 768, y: Math.floor(i / 4) * 768, frame: i });
  }
  assert.deepEqual(spriteCell(12), cells[0]);
});

test('SAE assets are real WebPs and the PWA precaches every production dependency', async () => {
  const worker = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const assets = runInNewContext(`${worker}\nASSETS`, { self: { addEventListener() {} } });
  const files = [
    'sae-ui.js',
    'sae-ui.css',
    'sae-content.js',
    'game/sae-visual-model.js',
    ...['engine-room', 'blueprint', 'core-standby', 'core-loop'].map(name => `assets/sae-01/${name}.webp`),
  ];
  for (const file of files) {
    assert.ok(assets.includes(`./${file}`), file);
    const blob = await readFile(new URL(`../${file}`, import.meta.url));
    if (file.endsWith('.webp')) {
      assert.equal(blob.toString('ascii', 0, 4), 'RIFF');
      assert.equal(blob.toString('ascii', 8, 12), 'WEBP');
      assert.equal(blob.readUInt32LE(4) + 8, blob.length);
    }
  }
});
