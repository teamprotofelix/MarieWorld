import { game } from './game/session.js';
import { CHANNELS, DEFAULT_CANON, ENGINES, MODES, QUALITIES, SAE_PROFILES, SCENARIOS, SETTINGS } from './game/shes-catalog.js';
import { commandShes, stepShes } from './game/shes-model.js';
import { FRAME_SIZE, FRAME_COLUMNS, FRAME_COUNT, spriteCell } from './game/sae-visual-model.js';
import { createEngineRenderer } from './shes-3d.js';
import { guidebook } from './shes-guidebook.js';

const panel = document.querySelector('#saePanel');
const room = document.querySelector('#roomModal');
const eventRoom = document.querySelector('#roomEvent');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const EMERGENCY = ['EMERGENCY', 'ISOLATED'];
const supplying = engine => ['ONLINE', 'THROTTLED'].includes(engine.status);
const HECC = { id: 'hecc', code: 'HECC', name: '중앙 에너지 제어실', color: '#7bcaff' };
const ROOMS = [HECC, ...ENGINES];
const MODE_LABELS = ['자동', '수동', '독립', '병렬', '비상'];
const POWER = ['수요', '총 생산', '신규 엔진 순공급', '예비 공급', '완충 방전', '변환·자체 소모', '공급 부족', '항행 수요 예측'];
const get = selector => panel.querySelector(selector);
const opt = (value, label) => `<option value="${value}">${label}</option>`;
const assetDir = id => id === 'sae-01' ? 'assets/sae-01' : 'assets/shes/' + id;
const thumb = item => `${assetDir(item.id)}/${item === ENGINES[0] ? 'engine-room' : 'thumbnail'}.webp`;
const labels = {
  start: '모의 운용 시작', pause: '모의 운용 일시정지', target: '수동 목표 변경', scenario: '수요 환경 변경',
  power: '출력 제한 변경', fault: '가상 고장 감지', isolate: '독립 격리', stop: '전체 비상 정지 · 예비기관 전환',
  inspect: '격리 점검 완료', reset: '안전 초기화 완료', permit: '모의 이용 권한 확인', revoke: '모의 이용 권한 철회',
  online: '공급 준비 완료', cooling: '냉각 시작', shortage: '수요 초과 · 낮은 우선순위부터 제한',
  recovered: '공급 여유 회복', mode: '운용 모드 변경',
};

let current = HECC;
let open = false;
let wasEvent = false;
let timer;
let renderer;
let sprite;
let spriteRequest;
let raf;
let graphics;
let viewVersion = 0;
let qualityApplied;
let autoRotate = true;
let webglFailed = false;
let sceneInView = false;
let previousReport = '';
let lastState;

function stateAction(type, value, index) {
  game.apply(state => {
    const shes = commandShes(state.shes, { type, value, index });
    return shes === state.shes ? state : { ...state, shes };
  });
}
function step() {
  game.apply(state => {
    const shes = stepShes(state.shes);
    return shes === state.shes ? state : { ...state, shes };
  });
}
function clockVisible() {
  return open && !document.hidden && eventRoom.hidden && !room.classList.contains('hidden');
}
function tickSync() {
  const run = clockVisible() && game.snapshot().shes.running;
  if (run && !timer) timer = setInterval(step, 1000);
  if (!run && timer) { clearInterval(timer); timer = undefined; }
}
function blueprint() {
  const path = `${assetDir(current.id)}/blueprint.webp`;
  return `<figure class="shes-blueprint">
      <figcaption>가상 개념 설계도</figcaption>
      <div class="shes-actions"><button class="secondary-btn" type="button" data-action="bp-out">축소</button>
      <button class="secondary-btn" type="button" data-action="bp-in">확대</button>
      <a class="secondary-btn" href="${path}" target="_blank" rel="noopener noreferrer">원본 열기 ↗</a></div>
      <div class="shes-bp-image" tabindex="0" data-scale="1" aria-label="확대 가능한 개념 설계도">
        <img src="${path}" width="2560" height="1440" loading="lazy" alt="${current.code}의 코어와 격리 고리 개념도">
        <p class="game-note" hidden>설계도 이미지에 접근할 수 없습니다. 위 가이드에서 구성과 기능을 확인할 수 있습니다.</p>
      </div>
    </figure>`;
}
function supplies() {
  return `<div class="shes-network" aria-label="엔진별 HECC 공급망">
    ${ENGINES.map((engine, i) => `<div class="shes-bus" style="--bus:${engine.color}" data-bus="${i}">
      <button type="button" class="shes-bus-name" data-room-id="${engine.id}">${engine.code}</button>
      <i aria-hidden="true"></i><span></span></div>`).join('')}</div>`;
}
function centerControls() {
  return `<div class="shes-operations">
    <label>운용 모드<select data-input="mode">${MODES.map((mode, i) => opt(mode, `${mode} · ${MODE_LABELS[i]}`)).join('')}</select></label>
    <label>수요 시나리오<select data-input="scenario">${SCENARIOS.map((item, i) => opt(i, item.name)).join('')}</select></label>
    <label>수동 목표<select data-input="target">${ENGINES.map((_, i) => opt(i, 'Level ' + i)).join('')}${opt(5, 'Level 5')}</select></label>
    <label>그래픽 품질<select data-input="quality">${QUALITIES.map(q => opt(q, q)).join('')}</select></label>
  </div>
  <div class="shes-actions"><button type="button" class="primary-btn" data-action="run"></button>
    <button type="button" class="secondary-btn shes-danger" data-action="stop">전체 비상 정지</button>
    <label class="shes-permission"><input type="checkbox" data-input="permit"> MDE-05 모의 이용 권한 확인</label>
  </div>`;
}
function engineControl(engine, i) {
  return `<div class="shes-engine-control" data-engine="${i}">
    <div class="shes-engine-label"><strong>${engine.code}</strong><span data-engine-status></span></div>
    <p data-engine-data></p>
    <label>출력 한도 <output></output><input type="range" min="10" max="100" step="1" data-input="limit" data-index="${i}"></label>
    <div class="shes-actions">
      <button type="button" class="secondary-btn" data-action="select" data-index="${i}">운용 선택</button>
      <button type="button" class="secondary-btn" data-action="isolate" data-index="${i}">격리</button>
      <button type="button" class="secondary-btn" data-action="fault" data-index="${i}">고장 모의</button>
      <button type="button" class="secondary-btn" data-action="inspect" data-index="${i}">점검</button>
      <button type="button" class="secondary-btn" data-action="reset" data-index="${i}">안전 초기화</button>
    </div></div>`;
}
function canonical() {
  return `<details class="shes-canon"><summary>${DEFAULT_CANON}</summary>
    <p>UNKNOWN-001 미확인 신호 추적 중. AST-03 붉은 발광 광물 약 18g은 이중 격리 중이며 SHES 계통에 연결할 수 없습니다. 선체 진동의 원인은 미확정입니다.</p></details>`;
}
function show(item, focus = true) {
  viewVersion++;
  releaseGraphics();
  current = item;
  const center = item === HECC;
  const i = ENGINES.indexOf(item);
  const folder = assetDir(item.id);
  const photo = `${folder}/${center ? 'control-room' : 'engine-room'}.webp`;
  autoRotate = !motion.matches;
  panel.style.setProperty('--shes-accent', item.color);
  panel.dataset.animate = 'false';
  panel.innerHTML = `
    <header class="shes-banner">
      <p class="eyebrow">ASTERIA-II / SUBSPACE HIERARCHICAL ENERGY SYSTEM</p>
      <h2 id="shesTitle" tabindex="-1">${item.code} · ${item.name}</h2>
      <div class="shes-meta"><span>가상 운용 시뮬레이션</span><span data-level></span><span data-health></span></div>
    </header>
    <nav class="shes-rooms" aria-label="아공간 시설">
      ${ROOMS.map(entry => `<button type="button" data-room-id="${entry.id}" aria-current="${entry === item ? 'location' : 'false'}"
        style="--room-tint:${entry.color}"><img src="${thumb(entry)}" alt="" loading="lazy"><span>${entry.code}<small>${entry === HECC ? 'CENTRAL ENERGY SPACE' : 'ENGINE SPACE ' + entry.code.slice(-2)}</small></span></button>`).join('')}
    </nav>
    ${canonical()}
    <div class="shes-observation">
      <div class="shes-viz">
        <div class="shes-scene" aria-label="${item.code} 코어 시각화">
          <img class="shes-room-art" src="${thumb(item)}" alt="${item.name} 전경">
          <img class="shes-core-art" src="${folder}/core-standby.webp" alt="" hidden>
          <canvas class="shes-webgl" aria-label="회전 가능한 3D 코어" hidden></canvas>
          <canvas class="shes-sprite" width="${FRAME_SIZE}" height="${FRAME_SIZE}" aria-hidden="true" hidden></canvas>
          <span class="shes-render-mode"></span>
        </div>
        <div class="shes-actions shes-camera" hidden>
          <button class="secondary-btn" type="button" data-action="rotation" aria-pressed="${autoRotate}">자동 회전</button>
          <button class="secondary-btn" type="button" data-action="zoom-out">축소</button>
          <button class="secondary-btn" type="button" data-action="zoom-in">확대</button>
          <button class="secondary-btn" type="button" data-action="camera">카메라 복원</button>
        </div>
      </div>
      <aside class="shes-readout">
        <h3>${center ? '계통 연결' : '보호장 및 공급'}</h3>
        ${center ? supplies() : '<p data-detail-status></p><p data-detail-field></p><p data-detail-phase></p>'}
        <p class="shes-marie"><strong>MARIE</strong> <span role="status" data-marie></span></p>
      </aside>
    </div>
    <section class="shes-controls" aria-label="운용 제어" tabindex="-1">
      <h3>${center ? '통합 운용' : '엔진 운용'}</h3>
      ${centerControls()}
      ${center ? '' : `<div class="shes-actions">
        <button class="secondary-btn" type="button" data-action="independent" data-index="${i}">이 엔진 독립 운용</button>
        ${i === 0 ? Object.entries(SAE_PROFILES).map(([key,preset]) => `<button class="secondary-btn" type="button" data-action="sae" data-value="${key}">${preset.label}</button>`).join('') : ''}
      </div>`}
      <div class="shes-engines">${center ? ENGINES.map(engineControl).join('') : engineControl(item, i)}</div>
    </section>
    <section class="shes-telemetry" aria-label="실시간 에너지 계측">
      <h3>에너지 계측 <small>모의 EU · 초당 EU/s</small></h3>
      <dl class="shes-metrics">${[...POWER, '저장 에너지', '예비 동력 잔량'].map((name, n) => `<div><dt>${name}</dt><dd data-metric="${n}"></dd></div>`).join('')}</dl>
      <div class="shes-history">
        <svg viewBox="0 0 300 72" role="img" aria-label="최근 40초 수요와 순공급 추이"><path d="M0 18h300 M0 36h300 M0 54h300" stroke="#50607b" fill="none" stroke-dasharray="3 4"/><polyline class="graph-demand"/><polyline class="graph-supply"/></svg>
        <span>수요 <i class="graph-key demand"></i> 공급 <i class="graph-key supply"></i></span>
      </div>
      <details><summary>시설별 배분 · 우선순위</summary><ol class="shes-allocation">${CHANNELS.map((name, n) => `<li>${name} <span data-allocation="${n}"></span></li>`).join('')}</ol></details>
      <details><summary>운용 기록과 경보</summary><p data-log-empty>운용 기록이 없습니다.</p><ol class="shes-log"></ol></details>
    </section>${guidebook(i, blueprint())}`;
  const roomArt = get('.shes-room-art');
  const version = viewVersion;
  const image = new Image();
  image.src = photo;
  image.decode().then(() => { if (version === viewVersion) roomArt.src = photo; }).catch(() => {});
  roomArt.addEventListener('error', () => { roomArt.hidden = true; }, { once: true });
  get('.shes-core-art').addEventListener('error', event => {
    event.target.dataset.failed = 'true';
    event.target.hidden = true;
  }, { once: true });
  get('.shes-bp-image img').addEventListener('error', e => {
    e.target.hidden = true;
    e.target.nextElementSibling.hidden = false;
  }, { once: true });
  previousReport = '';
  sceneObserver.disconnect();
  sceneInView = false;
  sceneObserver.observe(get('.shes-scene'));
  render(game.snapshot().shes, true);
  if (focus) {
    get('#shesTitle').focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start' });
  }
}

function report(state) {
  const last = state.log.findLast(entry => entry.code !== 'shortage' && entry.code !== 'recovered');
  if (state.mode === 'EMERGENCY') {
    const sources = [state.grid.reserve > 0 && '예비 동력', state.grid.discharge > 0 && '완충 저장'].filter(Boolean);
    const prefix = state.running ? 'E, 전체 비상 정지.' : 'E, 일시정지 상태에서 전체 비상 정지.';
    return sources.length ? `${prefix} 우선 배분 전원은 ${sources.join(' 및 ')}입니다.` : `${prefix} 가용 비상 전원이 없습니다.`;
  }
  if (last?.code === 'fault' || last?.code === 'isolate') {
    return `E, ${ENGINES[last.value].code} 격리. HECC가 가용 동력을 평가합니다.`;
  }
  if (!state.running) return 'E, 모의 운용 대기. 시작 버튼을 누르십시오.';
  if (state.requested === 5 && !state.permit) return 'MDE-05 연결 대기. 모의 이용 권한을 확인하십시오.';
  if (state.grid.shortage > 0) return '에너지 수요가 공급을 초과합니다. 격리와 생명 유지부터 배분합니다.';
  if (state.requested > state.active) return `Level ${state.requested} 준비 중. 가용 공급망을 유지합니다.`;
  if (state.saeProfile === 'cruise' && supplying(state.engines[0])) return 'E, SAE-01 순항 모드가 준비되었습니다.';
  if (state.active === 0 && state.grid.reserve > 0) return '예비 동력원이 함선 필수 시설에 공급 중입니다.';
  if (state.active === 0 && state.grid.discharge > 0) return '완충 저장 에너지가 함선 필수 시설에 공급 중입니다.';
  if (state.active === 0) return 'E, 대기 중입니다. 현재 에너지 공급이 없습니다.';
  return `E, Level ${state.active} 공급망 안정. 가상 에너지 흐름을 확인하십시오.`;
}
function setInput(selector, value, disabled = false) {
  const element = get(selector);
  if (element.value !== String(value)) element.value = value;
  element.disabled = disabled;
}
function render(state, force = false) {
  if (!open || !force && state === lastState) return;
  const previous = lastState;
  lastState = state;
  get('[data-level]').textContent = `현재 Level ${state.active} / 목표 ${state.mode === 'MANUAL' ? state.target : state.requested}`;
  get('[data-health]').textContent = state.mode === 'EMERGENCY' ? '전체 비상 운용' :
    state.engines.some(e => EMERGENCY.includes(e.status)) ? '격리 계통 있음' : state.grid.shortage ? '공급 부족' : state.running ? '운용 중' : '운용 대기';
  setInput('[data-input=mode]', state.mode);
  setInput('[data-input=scenario]', state.scenario);
  setInput('[data-input=target]', state.target, state.mode !== 'MANUAL');
  setInput('[data-input=quality]', state.quality);
  get('[data-input=permit]').checked = state.permit;
  get('[data-action=run]').textContent = state.running ? '모의 운용 일시정지' : '모의 운용 시작';
  get('[data-action=stop]').disabled = state.mode === 'EMERGENCY';
  const reading = report(state);
  if (previousReport !== reading) { get('[data-marie]').textContent = reading; previousReport = reading; }
  for (const [i, engine] of state.engines.entries()) {
    const controls = get(`[data-engine="${i}"]`);
    const locked = EMERGENCY.includes(engine.status);
    const bus = get(`[data-bus="${i}"]`);
    if (bus) {
      bus.dataset.active = engine.net > 0;
      const share = engine.net / ENGINES[i].capacity;
      bus.style.setProperty('--speed', 3 - share * 2.4 + 's');
      bus.style.setProperty('--intensity', .42 + share * .58);
      bus.querySelector('span').textContent = `${engine.status} · 순공급 ${engine.net} EU/s`;
    }
    if (!controls) continue;
    controls.dataset.locked = locked;
    controls.querySelector('[data-engine-status]').textContent = engine.status;
    controls.querySelector('[data-engine-data]').textContent = `${engine.produced} / ${ENGINES[i].capacity} EU/s · 안정성 ${engine.stable}%${engine.timer ? ' · ' + engine.timer + '초' : ''}`;
    controls.querySelector('output').textContent = engine.limit + '%';
    setInput(`[data-input=limit][data-index="${i}"]`, engine.limit, state.mode === 'AUTO' || state.mode === 'EMERGENCY' || locked);
    const select = controls.querySelector('[data-action=select]');
    select.disabled = !['INDEPENDENT', 'PARALLEL'].includes(state.mode) || locked;
    select.setAttribute('aria-pressed', String(state.selection.includes(i) && ['PARALLEL', 'INDEPENDENT'].includes(state.mode)));
    for (const action of ['isolate', 'fault']) controls.querySelector(`[data-action=${action}]`).disabled = locked;
    controls.querySelector('[data-action=inspect]').disabled = !locked || engine.timer > 0 || engine.inspected;
    controls.querySelector('[data-action=reset]').disabled = !locked || !engine.inspected;
  }
  const index = ENGINES.indexOf(current);
  if (index !== -1) {
    const engine = state.engines[index];
    const isolated = EMERGENCY.includes(engine.status);
    get('[data-detail-status]').textContent = `${engine.status} · 총 생산 ${engine.produced} EU/s`;
    get('[data-detail-field]').textContent = `${current.field} · ${isolated ? '비상 봉인 / 아공간 격리' : '보호 실드 유지 / 독립 구획'}`;
    const stages = ['연결 준비', '이용 권한 확인', '공명', '경계 안정화', '에너지 공급'];
    const stage = supplying(engine) ? 4 : !state.permit ? 1 : engine.status !== 'INITIALIZING' ? 0 : engine.timer > 4 ? 1 : engine.timer > 2 ? 2 : 3;
    get('[data-detail-phase]').textContent = index === 4 ? (isolated ? '차원 연결 차단' : stages[stage]) : `모의 안정성 ${engine.stable}%`;
    panel.querySelectorAll('[data-action=sae]').forEach(button => {
      button.disabled = isolated || (state.mode === 'EMERGENCY' && button.dataset.value !== 'emergency');
      button.setAttribute('aria-pressed', String(state.saeProfile === button.dataset.value));
    });
    get('[data-action=independent]').disabled = isolated || state.mode === 'EMERGENCY';
  }
  const { grid } = state;
  const cruiseForecast = SCENARIOS[state.scenario].demand.slice(2, 6).reduce((total, n) => total + n, 0) +
    Math.max(0, Math.round((grid.demand - state.forecast) / 4));
  [grid.demand, grid.supply, grid.supply - grid.loss, grid.reserve, grid.discharge, grid.loss, grid.shortage,
    cruiseForecast, state.storage, state.reserve].forEach((value, i) => {
    get(`[data-metric="${i}"]`).textContent = `${value} ${i < 8 ? 'EU/s' : 'EU'}`;
  });
  grid.allocated.forEach((value, i) => { get(`[data-allocation="${i}"]`).textContent = value + ' EU/s'; });
  const logs = get('.shes-log');
  get('[data-log-empty]').hidden = state.log.length > 0;
  if (force || JSON.stringify(previous?.log) !== JSON.stringify(state.log)) {
    logs.replaceChildren(...state.log.slice().reverse().map(entry => {
      const item = document.createElement('li');
      const suffix = ['online', 'cooling', 'fault', 'isolate', 'reset', 'power', 'inspect'].includes(entry.code) ?
        ENGINES[entry.value]?.code : entry.code === 'scenario' ? SCENARIOS[entry.value]?.name : entry.code === 'target' ? 'Level ' + entry.value : '';
      item.textContent = `T+${entry.time}s · ${labels[entry.code]}${suffix ? ' · ' + suffix : ''}`;
      return item;
    }));
  }
  const max = Math.max(1, ...state.history.flat());
  for (const [i, cls] of ['.graph-demand', '.graph-supply'].entries()) {
    const points = state.history.map((row, j) => `${j * 300 / (SETTINGS.historyLength - 1)},${70 - row[i] * 67 / max}`);
    get(cls).setAttribute('points', points.join(' '));
  }
  tickSync();
  syncGraphics();
}

function releaseGraphics() {
  if (raf) cancelAnimationFrame(raf);
  raf = undefined;
  renderer?.dispose();
  renderer = undefined;
  graphics = undefined;
  qualityApplied = undefined;
  sprite = undefined;
  spriteRequest = undefined;
}
function updateGraphics() {
  const state = game.snapshot().shes;
  const i = ENGINES.indexOf(current);
  const engine = state.engines[i];
  const power = engine ? (engine.status === 'INITIALIZING' ? .07 : engine.produced / current.capacity) : Math.min(1, state.grid.supply / 590);
  get('.shes-scene').style.setProperty('--output', power);
  return { power, active: Boolean(engine ? supplying(engine) || engine.status === 'INITIALIZING' : state.active) };
}
function animate(now) {
  raf = undefined;
  if (!clockVisible() || !sceneInView) return;
  const power = updateGraphics();
  const move = !motion.matches && game.snapshot().shes.running && power.active;
  renderer?.render(power, now, move && autoRotate);
  if (graphics === 'ECO' && sprite && move) {
    const canvas = get('.shes-sprite');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cell = spriteCell(Math.floor(now / (175 - power.power * 100)));
      ctx.drawImage(sprite, cell.x, cell.y, FRAME_SIZE, FRAME_SIZE, 0, 0, FRAME_SIZE, FRAME_SIZE);
      canvas.hidden = false;
      get('.shes-core-art').hidden = true;
    }
  }
  if (!raf && move && (renderer && autoRotate || graphics === 'ECO' && sprite)) raf = requestAnimationFrame(animate);
}
function syncGraphics() {
  if (!open) return;
  const requested = game.snapshot().shes.quality;
  if (!clockVisible() || !sceneInView) {
    panel.dataset.animate = 'false';
    if (renderer || raf) releaseGraphics();
    for (const canvas of panel.querySelectorAll('canvas')) canvas.hidden = true;
    return;
  }
  if (qualityApplied !== requested) {
    releaseGraphics();
    qualityApplied = requested;
    graphics = requested;
    let canvas = get('.shes-webgl');
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
    if (!webglFailed && ['HIGH', 'STANDARD'].includes(requested)) {
      const fallback = () => {
        webglFailed = true;
        qualityApplied = undefined;
        syncGraphics();
      };
      try {
        renderer = createEngineRenderer(canvas, { ...current, high: requested === 'HIGH', lost: fallback, slow: fallback });
        renderer.rotate(autoRotate);
      } catch { webglFailed = true; }
    }
    if (!renderer && ['HIGH', 'STANDARD'].includes(requested)) graphics = motion.matches ? 'STATIC' : 'ECO';
    canvas.hidden = !renderer;
    get('.shes-camera').hidden = !renderer;
  }
  panel.dataset.animate = String(game.snapshot().shes.running && !motion.matches);
  const active = updateGraphics().active && game.snapshot().shes.running && !motion.matches;
  if (graphics === 'ECO' && active && !sprite && !spriteRequest) {
    const image = new Image();
    const version = viewVersion;
    image.src = `${assetDir(current.id)}/core-loop.webp`;
    spriteRequest = image;
    image.decode().then(() => {
      if (version !== viewVersion || spriteRequest !== image) return;
      if (image.naturalWidth !== FRAME_SIZE * FRAME_COLUMNS || image.naturalHeight !== FRAME_SIZE * FRAME_COUNT / FRAME_COLUMNS) throw new Error('Invalid atlas');
      sprite = image;
      syncGraphics();
    }).catch(() => {
      if (version !== viewVersion || spriteRequest !== image) return;
      graphics = 'STATIC';
      syncGraphics();
    });
  }
  get('.shes-render-mode').textContent = renderer ? graphics + ' · 실시간 3D' :
    graphics === 'ECO' && sprite ? 'ECO · 연속 프레임' : (requested === 'STATIC' ? 'STATIC' : 'STATIC · 대체 이미지');
  get('.shes-webgl').hidden = !renderer;
  if (!active || graphics !== 'ECO') get('.shes-sprite').hidden = true;
  const standby = get('.shes-core-art');
  standby.hidden = Boolean(renderer) || !get('.shes-sprite').hidden || standby.dataset.failed === 'true';
  if (!raf) animate(performance.now());
}
const sceneObserver = new IntersectionObserver(([entry]) => {
  sceneInView = entry.isIntersecting;
  syncGraphics();
}, { rootMargin: '28px' });

document.querySelector('#shesPortal').addEventListener('click', () => {
  get('#shesTitle')?.focus({ preventScroll: true });
  panel.scrollIntoView({ block: 'start' });
});
panel.addEventListener('click', event => {
  const element = event.target.closest('button');
  if (!element) return;
  const { action, roomId, index, value } = element.dataset;
  if (roomId) { show(ROOMS.find(item => item.id === roomId)); return; }
  if (action === 'controls') { get('.shes-controls').focus(); return; }
  if (action === 'rotation') {
    autoRotate = !autoRotate;
    renderer?.rotate(autoRotate);
    element.setAttribute('aria-pressed', String(autoRotate));
    syncGraphics();
  }
  if (action === 'zoom-out' || action === 'zoom-in') renderer?.zoom(action === 'zoom-in' ? 1.16 : 1 / 1.16);
  if (action === 'camera') renderer?.reset();
  if (action === 'bp-out' || action === 'bp-in') {
    const figure = element.closest('figure');
    const view = figure.querySelector('.shes-bp-image');
    const scale = Math.max(1, Math.min(3, Number(view.dataset.scale) + (action === 'bp-in' ? .5 : -.5)));
    view.dataset.scale = scale;
    view.querySelector('img').style.width = scale * 100 + '%';
  }
  if (action === 'independent') {
    stateAction('mode', 'INDEPENDENT');
    stateAction('select', undefined, Number(index));
  }
  if (action === 'stop') stateAction('mode', 'EMERGENCY');
  if (['run', 'select', 'isolate', 'fault', 'inspect', 'reset', 'sae'].includes(action)) stateAction(action, value, Number(index));
});
panel.addEventListener('change', event => {
  const target = event.target;
  const input = target.dataset.input;
  if (!input) return;
  const value = target.type === 'checkbox' ? target.checked :
    ['limit', 'scenario', 'target'].includes(input) ? Number(target.value) : target.value;
  stateAction(input, value, Number(target.dataset.index));
});
function leave() {
  open = false;
  viewVersion++;
  sceneObserver.disconnect();
  releaseGraphics();
  panel.hidden = true;
  tickSync();
}
document.addEventListener('marie:room', ({ detail }) => {
  if (detail.room !== 'engine') { leave(); return; }
  open = true;
  panel.hidden = false;
  show(HECC, false);
});
document.addEventListener('marie:roomclosed', leave);
document.addEventListener('visibilitychange', () => { tickSync(); syncGraphics(); });
motion.addEventListener('change', () => { qualityApplied = undefined; syncGraphics(); });
new MutationObserver(() => {
  if (wasEvent === !eventRoom.hidden) return;
  wasEvent = !eventRoom.hidden;
  panel.hidden = !open || wasEvent;
  tickSync();
  syncGraphics();
}).observe(eventRoom, { attributes: true, attributeFilter: ['hidden'] });
game.subscribe(({ shes }) => render(shes));
