import { CANON_STATUS, CANON, CONCEPTS } from './sae-content.js';

const assets = 'assets/sae-01/';
const archive = document.querySelector('#saeArchive');
const conceptList = CONCEPTS.map(([name, text], index) =>
  `<li><strong>0${index + 1} · ${name}</strong><p>${text}</p></li>`).join('');
const canonText = CANON.map(text => `<p>${text}</p>`).join('');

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

mountArchive();
