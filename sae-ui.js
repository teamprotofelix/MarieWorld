import { game } from './game/session.js';
import { FRAME_SIZE, FRAME_COLUMNS, FRAME_COUNT, METRICS, MODES, changeMode, spriteCell } from './game/sae-visual-model.js';
import { CANON_STATUS, CANON, CONCEPTS } from './sae-content.js';

const assets = 'assets/sae-01/';
const panel = document.querySelector('#saePanel');
const archive = document.querySelector('#saeArchive');
const roomModal = document.querySelector('#roomModal');
const roomEvent = document.querySelector('#roomEvent');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const conceptList = CONCEPTS.map(([name, text], index) =>
  `<li><strong>0${index + 1} · ${name}</strong><p>${text}</p></li>`).join('');
const canonText = CANON.map(text => `<p>${text}</p>`).join('');
const modeButtons = Object.entries(MODES).map(([id, { label }]) =>
  `<button type="button" class="secondary-btn" data-mode="${id}" aria-pressed="false">${label}</button>`).join('');

function blueprint(id) {
  return `
    <details class="sae-blueprint">
      <summary tabindex="0">SF 세계관 개념 설계도 보기</summary>
      <div class="sae-buttons" role="group" aria-label="설계도 확대 및 다운로드">
        <button type="button" class="secondary-btn" data-zoom="out" disabled>축소</button>
        <button type="button" class="secondary-btn" data-zoom="in">확대</button>
        <a class="secondary-btn" href="${assets}blueprint.webp" download>원본 WebP 받기</a>
      </div>
      <div class="sae-blueprint-viewport" data-scale="0" tabindex="0" role="region" aria-label="설계도 이미지 스크롤 영역">
      </div>
      <ol class="sae-concepts" id="${id}-concepts">${conceptList}</ol>
    </details>`;
}

function wireBlueprint(parent) {
  const details = parent.querySelector('.sae-blueprint');
  const viewport = details.querySelector('.sae-blueprint-viewport');
  const zoomIn = details.querySelector('[data-zoom="in"]');
  const zoomOut = details.querySelector('[data-zoom="out"]');
  const changeZoom = delta => {
    const scale = Math.max(0, Math.min(3, Number(viewport.dataset.scale) + delta));
    viewport.dataset.scale = scale;
    zoomOut.disabled = scale === 0;
    zoomIn.disabled = scale === 3;
  };
  details.addEventListener('toggle', () => {
    if (!details.open) {
      changeZoom(-3);
    } else if (!viewport.firstElementChild) {
      const image = new Image(2560, 1440);
      image.alt = '여섯 구역과 다섯 보호 고리로 구성된 SAE-01 개념도';
      image.setAttribute('aria-describedby', details.querySelector('.sae-concepts').id);
      image.src = assets + 'blueprint.webp';
      viewport.append(image);
    }
  });
  zoomIn.addEventListener('click', () => changeZoom(1));
  zoomOut.addEventListener('click', () => changeZoom(-1));
}

function wireRoomPhoto(parent) {
  const photo = parent.querySelector('.sae-room-photo');
  photo.addEventListener('error', () => {
    if (!photo.src.endsWith('/assets/engine.webp')) photo.src = 'assets/engine.webp';
  });
  photo.src = assets + 'engine-room.webp';
}

function mountArchive() {
  archive.innerHTML = '<summary tabindex="0">SAE-01 · 엔진 기술 기록</summary>';
  const reveal = () => {
    if (!archive.open) return;
    archive.removeEventListener('toggle', reveal);
    archive.insertAdjacentHTML('beforeend', `
      <div class="sae-archive-body">
        <p class="sae-canon">${CANON_STATUS}</p>
        <img class="sae-room-photo" width="1920" height="1080" alt="아스테리아-II 엔진실의 중앙 코어와 푸른 보호 고리">
        ${canonText}
        ${blueprint('sae-archive')}
      </div>`);
    wireBlueprint(archive);
    wireRoomPhoto(archive);
  };
  archive.addEventListener('toggle', reveal);
}

let mounted = false;
let experienceOpen = false;
let mode = 'standby';
let sprite;
let spriteLoading = false;
let raf = null;
let nextAt = null;
let shownFrame = -1;

function stopAnimation() {
  if (raf !== null) cancelAnimationFrame(raf);
  raf = null;
  nextAt = null;
  shownFrame = -1;
}

function draw(now) {
  raf = null;
  if (!canAnimate()) return;
  nextAt ??= now;
  if (now >= nextAt) {
    const { x, y, frame } = spriteCell(shownFrame + 1);
    const canvas = panel.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, FRAME_SIZE, FRAME_SIZE);
    ctx.drawImage(sprite, x, y, FRAME_SIZE, FRAME_SIZE, 0, 0, FRAME_SIZE, FRAME_SIZE);
    canvas.hidden = false;
    shownFrame = frame;
    const period = 1000 / MODES[mode].fps;
    // Draw every cell even when a busy browser misses its frame deadline.
    nextAt = now - nextAt >= period ? now + period : nextAt + period;
  }
  raf = requestAnimationFrame(draw);
}

function canAnimate() {
  // Preview frames only draw pixels. Respect the explicit ship pause
  // without joining or changing either of the existing game clocks.
  return experienceOpen && MODES[mode].fps > 0 && sprite && !panel.hidden &&
    !roomModal.classList.contains('hidden') && roomEvent.hidden &&
    !document.hidden && !reducedMotion.matches && game.snapshot().session.auto;
}

function syncAnimation() {
  if (!mounted) return;
  if (canAnimate()) {
    raf ??= requestAnimationFrame(draw);
  } else {
    stopAnimation();
    panel.querySelector('canvas').hidden = true;
  }
}

function loadSprite() {
  if (sprite || spriteLoading) return;
  spriteLoading = true;
  const atlas = new Image();
  atlas.src = assets + 'core-loop.webp';
  atlas.decode().then(() => {
    if (atlas.naturalWidth !== FRAME_SIZE * FRAME_COLUMNS || atlas.naturalHeight !== FRAME_SIZE * (FRAME_COUNT / FRAME_COLUMNS)) return;
    sprite = atlas;
    syncAnimation();
  }).catch(() => {
    // Continue with the static core when decoding fails.
  }).finally(() => { spriteLoading = false; });
}

function renderMode() {
  panel.dataset.activeMode = mode;
  const selected = MODES[mode];
  panel.querySelector('#saeModeStatus').textContent = selected.status;
  panel.querySelectorAll('[data-mode]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    button.disabled = mode === 'emergency' && button.dataset.mode !== 'emergency';
  });
  panel.querySelectorAll('.sae-readings dd').forEach((value, index) => {
    value.textContent = selected.readings[index];
  });
  stopAnimation();
  panel.querySelector('canvas').hidden = true;
  syncAnimation();
}

function setExperience(open, restoreFocus = false) {
  experienceOpen = open;
  mode = 'standby';
  const opener = panel.querySelector('#saeExperienceToggle');
  opener.hidden = open;
  panel.querySelector('#saeControls').hidden = !open;
  renderMode();
  if (open) panel.querySelector('[data-mode="standby"]').focus();
  if (restoreFocus) opener.focus();
}

function leaveRoom() {
  if (!mounted) return;
  panel.hidden = true;
  panel.querySelectorAll('details').forEach(details => { details.open = false; });
  setExperience(false);
}

function mountPanel() {
  panel.innerHTML = `
    <div class="sae-hero">
      <img class="sae-room-photo" width="1920" height="1080" alt="은빛 엔진실 중앙에 떠 있는 구형 코어와 청자색 고리">
      <div class="sae-hero-caption">
        <p class="eyebrow">SUBSPACE ANNIHILATION ENGINE</p>
        <h2 id="saeTitle">SAE-01 · 아공간 쌍소멸 엔진</h2>
        <p>라라 설계 · 스쿨드 아공간 기반 · 마리 관리</p>
      </div>
    </div>
    <div class="sae-body">
      <p class="sae-canon">${CANON_STATUS}</p>
      <div class="sae-dashboard">
        <div class="sae-core" aria-hidden="true">
          <img src="${assets}core-standby.webp" width="${FRAME_SIZE}" height="${FRAME_SIZE}" alt="">
          <canvas width="${FRAME_SIZE}" height="${FRAME_SIZE}" hidden></canvas>
        </div>
        <div class="sae-instruments">
          <h3>가상 코어 상태</h3>
          <p id="saeModeStatus" role="status" aria-live="polite"></p>
          <dl class="sae-readings" aria-label="가상 지표, 0부터 100까지">
            ${METRICS.map(metric => `<div><dt>${metric}</dt><dd></dd></div>`).join('')}
          </dl>
          <button type="button" class="primary-btn" id="saeExperienceToggle" aria-controls="saeControls">가상 운전 체험</button>
        </div>
      </div>
      <section id="saeControls" class="sae-controls" aria-labelledby="saeControlsTitle" hidden>
        <h3 id="saeControlsTitle">가상 운전 제어 패널</h3>
        <p>모드를 선택하면 코어 연출과 0–100 가상 지표가 달라집니다. 항해 이야기와 게임 자원은 체험과 별개로 진행됩니다.</p>
        <div class="sae-buttons" role="group" aria-label="가상 엔진 작동 모드">${modeButtons}</div>
        <div class="sae-buttons">
          <button type="button" class="secondary-btn" id="saeReset">체험 초기화</button>
          <button type="button" class="secondary-btn" id="saeExit">체험 종료</button>
        </div>
      </section>
      ${blueprint('sae-room')}
      <details class="sae-principles">
        <summary tabindex="0">작동 원리와 세계관</summary>
        <p>SAE-01은 수소와 반수소의 쌍소멸 개념을 바탕으로 한 장거리 항행용 SF 기관입니다. 현실의 반물질 생성과 이용에는 큰 제약이 있으며 아공간과 보호장은 이야기 속 기술입니다.</p>
        <p>라라의 설계는 분리된 아공간, 다섯 보호 계층, 에너지 완충, 함선 서비스로 이어집니다. 연료 생성과 에너지 소비를 따로 계산하는 설정으로, 항해에는 공급과 예비 동력이 필요합니다.</p>
        ${canonText}
        <blockquote>“E, SAE-01의 비가동 검증을 완료했습니다. 기존 추진기관으로 항해 중입니다. 안전한 여행이 최고 출력보다 우선입니다.” <em>(첫 점화보다, E와 함께 돌아오는 일이 더 중요하니까.)</em></blockquote>
      </details>
    </div>`;
  mounted = true;
  wireRoomPhoto(panel);
  wireBlueprint(panel);
  panel.querySelector('.sae-core img').addEventListener('error', event => { event.target.hidden = true; });
  panel.querySelector('#saeExperienceToggle').addEventListener('click', () => setExperience(true));
  panel.querySelector('#saeExit').addEventListener('click', () => setExperience(false, true));
  panel.querySelector('#saeReset').addEventListener('click', () => {
    mode = changeMode(mode, 'reset');
    renderMode();
  });
  panel.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => {
      mode = changeMode(mode, button.dataset.mode);
      if (MODES[mode].fps > 0 && !reducedMotion.matches) loadSprite();
      renderMode();
    });
  });
  renderMode();
}

mountArchive();
document.addEventListener('marie:room', ({ detail }) => {
  if (detail.room !== 'engine') {
    leaveRoom();
    return;
  }
  if (!mounted) mountPanel();
  if (panel.hidden) roomModal.querySelector('.modal-content').scrollTop = 0;
  panel.hidden = false;
  syncAnimation();
});
document.addEventListener('marie:roomclosed', leaveRoom);
document.addEventListener('visibilitychange', syncAnimation);
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches && experienceOpen && MODES[mode].fps > 0) loadSprite();
  syncAnimation();
});
game.subscribe(syncAnimation);
new MutationObserver(syncAnimation).observe(roomEvent, { attributes: true, attributeFilter: ['hidden'] });
