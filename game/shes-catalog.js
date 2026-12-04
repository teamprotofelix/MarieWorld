import { MODES as SAE_PRESETS } from './sae-visual-model.js';

export const MODES = ['AUTO', 'MANUAL', 'INDEPENDENT', 'PARALLEL', 'EMERGENCY'];
export const QUALITIES = ['HIGH', 'STANDARD', 'ECO', 'STATIC'];
export const ENGINES = Object.freeze([
  { id: 'sae-01', code: 'SAE-01', name: '아공간 쌍소멸 엔진', source: '수소와 반수소', color: '#60b6ff', capacity: 78, startup: 2, idle: 2, loss: .08, structure: '청자색 격리 코어와 다섯 보호 고리', field: '다중 격리장' },
  { id: 'sbe-02', code: 'SBE-02', name: '아공간 블랙홀 엔진', source: '블랙홀 질량과 회전', color: '#ffbd58', capacity: 100, startup: 3, idle: 3, loss: .10, structure: '검은 중심부와 황금빛 강착 원반', field: '중력 격리장' },
  { id: 'sze-03', code: 'SZE-03', name: '아공간 영점 에너지 엔진', source: '양자 진공', color: '#d2bdff', capacity: 125, startup: 4, idle: 4, loss: .06, structure: '은백색 양자장과 보라색 공명 격자', field: '진공 안정화장' },
  { id: 'sde-04', code: 'SDE-04', name: '아공간 암흑에너지 엔진', source: '우주 팽창 에너지', color: '#ff679d', capacity: 160, startup: 5, idle: 5, loss: .12, structure: '심홍색 동심 파동과 시공간 격자', field: '공간 안정화장' },
  { id: 'mde-05', code: 'MDE-05', name: '다차원 에너지 엔진', source: '이용 권한이 확인된 다른 차원의 에너지', color: '#79eed7', capacity: 210, startup: 6, idle: 7, loss: .15, structure: '다층 기하 구조와 무지갯빛 연결 게이트', field: '차원 경계 보호막' },
].map(Object.freeze));

export const CHANNELS = ['격리 및 보호 실드', '생명 유지', '함선 제어', '외부 보호막', '추진', '차원 이동', '생활 및 연구', '저장', '선택 장치'];
// EU per simulated second. The eighth entry is the desired buffer charge rate.
export const SCENARIOS = Object.freeze([
  ['일상 생활', [5, 9, 4, 0, 0, 0, 5, 1, 2]],
  ['수경 정원', [6, 12, 5, 0, 0, 0, 22, 4, 4]],
  ['일반 순항', [7, 11, 12, 3, 29, 0, 9, 5, 3]],
  ['고속 항행', [9, 14, 24, 13, 67, 0, 11, 7, 6]],
  ['보호막 강화', [13, 14, 18, 102, 44, 0, 12, 8, 5]],
  ['대규모 연구', [14, 14, 18, 28, 34, 0, 125, 10, 12]],
  ['아공간 확장', [18, 14, 22, 29, 38, 118, 52, 12, 12]],
  ['초공간 항행 준비', [23, 18, 25, 51, 92, 157, 39, 15, 12]],
  ['다차원 항행 준비', [28, 20, 35, 53, 93, 255, 48, 21, 18]],
  ['고장 및 비상 전력', [15, 10, 7, 0, 13, 0, 8, 0, 3]],
].map(([name, demand]) => Object.freeze({ name, demand: Object.freeze(demand) })));

export const SAE_PROFILES = Object.fromEntries(
  Object.entries(SAE_PRESETS).map(([id, preset]) => [id, {
    label: id === 'high' ? '고속 항행' : preset.label,
    ...({ standby: { limit: 0 }, cruise: { limit: 65, scenario: 2 },
      high: { limit: 100, scenario: 3 }, power: { limit: 85, scenario: 1 },
      emergency: {} }[id]),
  }]),
);

export const SETTINGS = Object.freeze({
  bufferMax: 600, bufferRate: 36, reserveMax: 3600, reserveRate: 36,
  headroom: 9, downMargin: 9, downSeconds: 7, minimumRun: 8,
  coolingSeconds: 3, inspectionSeconds: 3, historyLength: 40, logLength: 32,
});
export const DEFAULT_CANON = '정전 · 2026-12-04 · Level 0 · 최초 점화 보류 · 기존 추진기관 운항';
