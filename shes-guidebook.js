import { CHANNELS, ENGINES, SETTINGS } from './game/shes-catalog.js';

const PRINCIPLES = [
  ['수소와 반수소의 쌍소멸이 에너지를 방출한다는 개념에서 출발합니다. 모의 코어는 격리층을 통과한 신호만 완충망에 보냅니다.', '반물질과 소멸은 물리학 개념입니다. 함선 규모의 반물질 공급과 아공간 격리는 창작 설정입니다.', '순항을 선택하고 준비 타이머와 청색 공급선이 켜지는 순서를 보세요. 비상 정지 뒤 점검과 안전 초기화를 연습할 수 있습니다.'],
  ['황금빛 고리는 회전하는 강착 계통을 표현합니다. 가상 중력 경계가 흔들리면 HECC가 공급망을 분리합니다.', '블랙홀과 강착 원반은 천체물리학의 대상입니다. 소형 함선의 블랙홀 기관과 중력 격리는 창작입니다.', '보호막 강화를 선택하고 가동 후 SBE-02 고장을 모의로 주입합니다. HECC가 다음 가용 기관을 준비하는지 확인하세요.'],
  ['은백색 양자장 주변에서 보라색 고리가 공명합니다. HECC는 모의 안정화가 끝난 뒤 연구 시설에 출력을 배분합니다.', '양자 진공의 요동은 물리학 개념입니다. 진공에서 지속적으로 사용 가능한 순에너지를 추출하는 기관은 입증되지 않았습니다.', '대규모 연구를 선택하고 연구 수요와 단계 상승을 확인하세요. 일상으로 돌아갈 때의 단계 유지와 냉각을 비교할 수 있습니다.'],
  ['공간을 가로지르는 심홍색 파동이 격자에 투영됩니다. 관제 화면에서는 가상의 공간 안정화장 준비 상태를 봅니다.', '암흑에너지는 우주의 가속 팽창을 설명하는 관측 기반 개념입니다. 추출과 추진은 아스테리아-II의 창작 설정입니다.', '초공간 항행 준비를 선택해 차원 이동 수요가 안정화 뒤 공급되는 모습을 확인합니다. 수동 출력을 제한해 추진과 생명 유지의 우선순위를 비교합니다.'],
  ['준비, 이용 권한 확인, 공명, 경계 안정화, 공급 순으로 진행합니다. 철회하면 연결을 격리합니다.', '다른 차원과의 연결 및 에너지 이용은 입증된 공학 기술이 아닙니다. 게임에서는 명시적으로 허가된 모의 연결만 활성화합니다.', '다차원 항행 준비를 선택한 뒤 모의 권한을 확인하세요. 초기화 단계와 공급선을 보고, 권한 철회 시 에너지 흐름이 끊기는지 확인하세요.'],
];
const section = ([title, body]) => `<section class="shes-guide-section"><h5>${title}</h5><p>${body}</p></section>`;

export function guidebook(index, blueprint) {
  const engine = ENGINES[index];
  if (!engine) return `<details class="shes-guide"><summary>HECC 통합 운용 가이드북</summary>
    <div class="shes-guide-grid">${[
      ['운용 단계', 'Level 0은 기존 예비기관입니다. Level 1~5는 지정 단계까지의 기관을 순차적으로 준비합니다. 현재 단계는 공급 가능 상태에 도달한 최상위 기관이며, 목표와 다를 수 있습니다.'],
      ['AUTO와 MANUAL', `AUTO는 예측 수요보다 ${SETTINGS.headroom} EU/s의 여유를 목표로 합니다. 부하 감소가 ${SETTINGS.downSeconds}초 지속되고 최소 가동 시간이 지나면 상위 기관부터 냉각합니다. MANUAL에서는 목표 단계와 엔진별 출력 한도를 정합니다.`],
      ['독립 및 병렬 운용', 'INDEPENDENT는 하나의 엔진을, PARALLEL은 두 개 이상의 선택 엔진을 사용합니다. MDE-05는 모든 모드에서 별도의 모의 이용 권한을 요구합니다.'],
      ['에너지 배분', `공급은 다음 순서입니다. ${CHANNELS.join(' → ')}. 차단 시 손실과 부족량을 계기에서 확인하세요. EU는 가상의 단위입니다.`],
      ['비상 정지와 복구', '전체 비상 정지는 신규 계통을 격리하고 예비 동력으로 전환합니다. 각 엔진의 안정 대기 시간을 보낸 뒤 점검하고 안전 초기화하세요. 운용 모드 또한 직접 선택해야 합니다.'],
      ['예비기관과 기록', '예비기관과 완충 에너지에는 한도가 있습니다. 화면을 나가면 모의 시간은 정지합니다. 복원은 안전 대기에서 시작하며, 공식 항해일지는 변경되지 않습니다.'],
    ].map(section).join('')}</div>${blueprint}<button type="button" class="secondary-btn" data-action="controls">HECC 조작으로 이동 ↑</button></details>`;
  const [principle, reality, exercise] = PRINCIPLES[index];
  return `<details class="shes-guide"><summary>${engine.code} 디지털 가이드북</summary>
    <div class="shes-guide-grid">${[
      ['개발 배경', `${engine.name}은 SHES Level ${index + 1} 독립 엔진입니다. 라라 설계, 스쿨드 아공간 기반, 마리 통합 관리입니다.`],
      ['세계관 에너지원', engine.source], ['주요 구성 요소', `${engine.structure} · ${engine.field}`],
      ['개념적 작동 원리', principle],
      ['시설과 설계도', '아공간 게이트를 통해 분리된 시설에 들어옵니다. 아래 그림에서 보호 고리와 중앙 코어의 위치를 확인할 수 있습니다.'],
      ['가동 준비와 제어', '운용 시작을 누른 뒤 독립 운용 또는 중앙 관제에서 모드를 고릅니다. 수동·독립·병렬 운용에서 출력 한도를 설정할 수 있습니다.'],
      ['가동 상태', 'OFF와 STANDBY는 공급 없음, INITIALIZING은 준비, ONLINE과 THROTTLED는 공급 가능 상태입니다. COOLING은 안전 냉각, ISOLATED와 EMERGENCY는 격리 상태입니다.'],
      ['에너지 흐름', `최대 총출력 ${engine.capacity} EU/s, 자체 소모 ${engine.idle} EU/s, 변환 손실률 ${Math.round(engine.loss * 100)}%. 실제 공급량은 수요와 출력 한도에 따라 달라집니다.`],
      ['HECC 연결', '사용 가능한 출력은 개별 공급선으로 HECC에 들어가며, 우선순위와 완충 잔량에 맞춰 배분합니다. 중앙 화면에서 수요와 공급을 비교할 수 있습니다.'],
      ['안전 및 비상 격리', '격리 후에는 대기 시간, 점검, 안전 초기화가 필요합니다. 해당 절차는 모든 운용 모드에 적용됩니다.'],
      ['모의 운용 실습', exercise], ['실제 과학과 가상 초과학', reality],
    ].map(section).join('')}</div>${blueprint}<button type="button" class="secondary-btn" data-action="controls">엔진 조작으로 이동 ↑</button></details>`;
}
