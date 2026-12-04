const map = document.querySelector('#mapStage');
const toggle = document.querySelector('#mapFullscreen');
const room = document.querySelector('#roomModal');
const frame = document.querySelector('#mapFrame');
let saved;
let transitioning = false;

function restore() {
  if (!saved) return;
  const previous = saved;
  saved = null;
  map.classList.remove('map-fullscreen', 'map-fullscreen-fallback');
  previous.marker.replaceWith(room);
  previous.mapMarker?.replaceWith(map);
  document.body.classList.remove('map-view-expanded');
  toggle.setAttribute('aria-pressed', 'false');
  toggle.textContent = '⛶ 지도 전체 화면';
  window.scrollTo({ left: previous.left, top: previous.top, behavior: 'instant' });
  if (room.classList.contains('hidden')) previous.focus?.focus({ preventScroll: true });
}

async function exit() {
  if (document.fullscreenElement === map) {
    try { await document.exitFullscreen(); } catch { return; }
  }
  restore();
}

async function enter() {
  if (transitioning || saved) return;
  transitioning = true;
  const marker = document.createComment('room modal location');
  room.before(marker);
  saved = { marker, left: window.scrollX, top: window.scrollY, focus: document.activeElement };
  map.classList.add('map-fullscreen', 'map-fullscreen-fallback');
  document.body.classList.add('map-view-expanded');
  map.append(room);
  toggle.setAttribute('aria-pressed', 'true');
  toggle.textContent = '× 전체 화면 종료';
  try {
    if (map.requestFullscreen) {
      await map.requestFullscreen();
      if (document.fullscreenElement === map) map.classList.remove('map-fullscreen-fallback');
    }
  } catch {
    // iOS standalone and embedded browsers can deny the standard API.
  } finally {
    if (saved && document.fullscreenElement !== map) {
      saved.mapMarker = document.createComment('map location');
      map.before(saved.mapMarker);
      document.body.append(map);
    }
    transitioning = false;
  }
}

toggle.addEventListener('click', () => saved ? exit() : enter());
document.addEventListener('fullscreenchange', () => {
  if (saved && !transitioning && !document.fullscreenElement && !map.classList.contains('map-fullscreen-fallback')) restore();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && saved && room.classList.contains('hidden')) {
    event.preventDefault();
    exit();
  }
});
document.addEventListener('marie:view', () => { if (saved) exit(); });
new ResizeObserver(() => {
  // Leave room for controls and safe areas; the frame itself owns every hotspot.
  frame.style.setProperty('--map-fit', Math.floor(Math.min(map.clientWidth, Math.max(1, map.clientHeight - 76) * 4 / 3)) + 'px');
}).observe(map);
