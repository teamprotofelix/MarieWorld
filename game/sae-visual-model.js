export const FRAME_SIZE = 768;
export const FRAME_COLUMNS = 4;
export const FRAME_COUNT = 12;

export const METRICS = ['코어 활동', '공간 안정성', '보호장 상태', '에너지 완충', '예비 동력'];

export const MODES = {
  standby: { label: '대기', status: '대기 · 격리 유지', fps: 0, readings: [8, 96, 90, 32, 100] },
  cruise: { label: '순항', status: '순항 체험', fps: 12, readings: [42, 94, 92, 57, 100] },
  high: { label: '고속', status: '고속 항행 시각 체험', fps: 15, readings: [78, 88, 96, 71, 100] },
  power: { label: '동력 공급', status: '동력 공급 체험', fps: 9, readings: [54, 95, 94, 83, 100] },
  emergency: { label: '비상 정지', status: '가상 비상 봉인 · 예비 동력', fps: 0, readings: [0, 90, 100, 24, 100] },
};

export function changeMode(current, action) {
  if (action === 'reset') return 'standby';
  if (current === 'emergency') return current;
  return Object.hasOwn(MODES, action) ? action : current;
}

export function spriteCell(index) {
  const frame = index % FRAME_COUNT;
  return {
    x: (frame % FRAME_COLUMNS) * FRAME_SIZE,
    y: Math.floor(frame / FRAME_COLUMNS) * FRAME_SIZE,
    frame,
  };
}
