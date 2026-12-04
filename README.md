# Marie World — ASTÉRIA-2 v0.8

A fictional, relaxing idle exploration site about Marie and E traveling together in a small spaceship. Static public hosting planned at https://marie.moip.ai.kr .

## Features

- Clickable overhead map with ten modules, animated walking sprite, automatic ship activities, three destinations and survival indicators.
- Switch between the default ship map and an animated Canvas **FLIGHT VIEW**, with eight ship frames, layered stars, nebula, planets, constellations, comets, black holes and warp gates.
- **AUTO PILOT** handles a gentle, safe flight; **MANUAL PILOT** supports arrows/WASD while the flight area has focus and touch direction buttons. Collect bright diamond fragments and avoid asteroids. A local shield recovers on failure; flight never drains the idle ship resources.
- The top **자동 여행** switch independently controls the existing cabin clock, resources and destination progression. Changing destinations updates the flight HUD and the existing voyage log. Scenic flybys do not trigger additional travel costs.
- Ten playable **room events** launch from each room modal: cockpit flight mission, hydroponic garden, recipe cooking, robot assembly, reactor timing, star memory, bedroom setup, cargo sorting, corridor patrol and tea brewing. Each has instructions, start, result, retry and return. Pause is shared, including automatic pause on tab hide/window blur.
- A separate **E와 함께한 항해** collection adds the first voyage in 12 illustrated records with 16 supplied WebPs, a keyboard/touch detail reader, scoped day/night reading themes and a fixed canon snapshot. It does not change the original diary entries.
- Ten **read-only, hand-authored fictional diaries** in `MARIE_DIARIES` in `app.js`; each entry includes a related room illustration. New stories are published through GitHub pull requests and site updates, **not** written or stored by visitors.
- Prewritten interactive dialogue. No LLM, OpenAI API access, chat transmission, account or visitor database. Default play is in memory. Device auto-save/restore is explicitly opt-in, with validated JSON backup/import and app-only deletion.
- Site art and sprites bundled in `assets/`; relative URLs work under GitHub Pages.

## GitHub Pages publication

1. Owner changes repository visibility to Public (Settings > General > Danger Zone), **after inspecting Git history and commit metadata**.
2. Owner enables Settings > Pages > Build and deployment > Deploy from branch > `main` / `/(root)`.
3. DNS at the administrator of `moip.ai.kr`: create **CNAME `marie` → `teamprotofelix.github.io`** (not the repository URL). The root `CNAME` file sets `marie.moip.ai.kr`.
4. After propagation, confirm `https://marie.moip.ai.kr` and enable Enforce HTTPS when certificate is ready. GitHub commit alone does not deploy until Pages is configured.

Run locally: `python -m http.server 8000` then visit http://localhost:8000; optional `npm test`.

## Public privacy notes

Only fictional diary scenarios should appear in published entries. Do not include real personal chat histories, full names, emails, private schedules, tokens, or API keys. Published `main` history may still contain previous fictional references and the original optional server-side LLM code: deleting files in later commits does **not** erase old commits. Check entire history prior to making the repo public. Future improvements via reviewed PRs.


## Flight implementation and checks

- `flight-model.js` owns the transient simulation; `flight.js` handles Canvas, assets, input and lifecycle. No runtime dependencies or external CDN. Ship images load on the first FLIGHT selection.
- Animation targets 30 fps, caps elapsed simulation steps at 50 ms and DPR at 2, and limits interactive/scenic objects to 14/4. These are implementation caps, not measured device performance claims.
- Leaving FLIGHT/home, opening a modal, scrolling the flight section out of view, window blur or hiding the page stops the loop and clears held input. Reduced motion slows scenery to 0.3× and renders at up to 15 fps; manual steering stays responsive.
- Flight is memory-only. Reloading starts a fresh flight without changing the existing site data policy. Black holes/gates are safe scenery; only manual asteroid encounters affect the flight shield.
- `sw.js` precaches the flight modules and 18 optimized WebPs in the current versioned cache. `pwa.js` retains the existing user-approved update flow.
- `npm test` runs Node regression tests. `node tests/flight.test.mjs` prints individual simulation/cache cases.
- `python tests/browser-qa.py` requires Python Playwright and Chromium (`CHROMIUM_PATH` can override `/usr/bin/chromium`). It starts its own localhost server, checks desktop/mobile layouts and touch emulation, runs 150 seconds of auto flight, then installs the baseline v2 worker and verifies consent-based upgrade and offline use. Results and four captures are written to `work/qa/` (`MARIE_QA_OUTPUT` can override it).
- Browser touch tests use Chromium emulation; Android installation, physical device touch and Safari/iOS performance require device QA.

See [flight asset inventory](assets/flight/README.md) for source/crop details and byte sizes.


## Room events

Open a map room, then **이벤트**. **함께하기** and next-room navigation remain available in the original room view. Escape inside an event returns to that room; a second Escape closes the room. Games use the existing room dialog, with focus trapping and temporary background inertness during the event. The sticky toolbar keeps pause/return within reach on small screens.

- `room-events.js` owns the single active event session, input, lifecycle, focus and result/retry flow.
- `room-models.js` defines the ten distinct game rules. Healing mode keeps commemorative scores and unchanged resources. Survival mode uses one result receipt per round for resource/research rewards; failure and retry do not add penalties. Fixed diaries remain read-only. Game persistence is local and opt-in; no accounts or services are added.
- `room-games.js` builds native controls and state-dependent visuals. `room-events.css` supplies authored CSS illustrations (growing plant, soup, assembled robot, bedroom, tea). Existing room images and Marie's sprite are reused; no new binary runtime artwork is needed. Audio remains silent.
- `flight-scene.js` extracts the original Canvas scene for reuse by both home flight and the cockpit mission. `FlightModel` retains healing defaults on home flight; the mission opts out of automatic shield recovery and supplies a 45-second / six-fragment goal plus two reserve shields. Only the event controller advances mission physics; no second home loop runs behind the room modal.
- The current service-worker cache includes the room JS/CSS modules as well as all existing art. First online preparation is required. After the worker is ready, all ten games start offline. Existing approval-based updates, manifest, icons and custom domain remain intact.

Checks: `npm test`; `node tests/room-events.test.mjs` for individual rule cases; `python tests/rooms-browser-qa.py` for ten full UI flows, repeated entry, touch/keyboard, offline and v04-to-current PWA upgrade. The browser script requires Python Playwright and Chromium and advances time through Playwright's clock for the room missions. `python tests/browser-qa.py` separately retains the real 150-second home-flight regression. Results and temporary PNGs are written under ignored `work/`.

See [room QA and review notes](docs/room-events/QA.md) for the room matrix, captures, outcomes and device limitations. There is no lint/type-check/build pipeline in this plain static project; syntax and test commands are documented as such.


## Illustrated voyage archive

In **항해 일기**, keep **마리의 일기** selected to read the original ten diaries, or choose **E와 함께한 항해** for the new collection. A scene opens a native dialog with previous/next, Escape, focus/scroll restoration, image alt/fallback and day/night reading controls. The reading theme follows the system until changed and stays in memory only. The ship and original diary styling remain unchanged.

`data/voyage_collections.json` registers collections. `data/voyage_entries.json` retains the supplied twelve records in editorial order. `data/CANON_MEMORY.md` is the supplied author canon; its download is behind a spoiler-labelled disclosure. The on-screen state panel/copy text is a fixed fictional DAY 001 snapshot, independent of the live ship clock, flight counter or resources. Approximate scene times are labelled **대략**. The public synopsis does not reveal the character's secret.

The archive is static editorial content. It does **not** automatically store chats or synchronize ChatGPT memory; a reader must explicitly pass the summary/canon into another conversation. New scenes are edited as JSON/art and reviewed through PRs. See [authoring guide](docs/voyage-001/AUTHORING.md).

`marie-v06-voyage-2` precaches the reader code/CSS, story metadata, canon and all sixteen images (1,213,742 bytes after the 2026-10-26 panel recrop). One completed online service-worker preparation is required; subsequent offline reloads can read both collections. Existing `pwa.js` continues to require user approval for activation.

Validation: `npm test`, `node tests/voyage.test.mjs`, and `python tests/voyage-browser-qa.py` (Python Playwright + Chromium). Temporary files go to ignored `work/voyage-qa/`; `MARIE_VOYAGE_QA_OUTPUT` can override it. The existing flight and room browser QA scripts remain available. [Review notes and captures](docs/voyage-001/QA.md) distinguish browser emulation and local PWA upgrade checks from untested devices/production hosting.


## Marie leisure album / volume 002

In **항해 일기 → E와 함께한 항해**, select volume 002 for five new daily-life journals, or open **마리의 여가 사진첩 · 5장** for the independent photo grid. Original diaries and volume 001 remain the default existing collections.

The album uses the five supplied **1448×1086 (4:3) WebPs**. The same subjects have five **960×540 (16:9) framed versions** and a cover for volume 002. Originals, frames and JSON are copied unchanged. There are five source photographs/illustrations, not eleven distinct scenes. No PNG is added.

The shared dialog keeps each source's aspect ratio, fits the whole photo, provides original WebP download and links each photo to its related journal and back. Photo and journal orders differ, so links are resolved by `diary_image`, not array position. Tab/Escape, return focus, day/night themes, lazy loading and failure text remain available. No room game or simulation code is changed.

The volume-002 snapshot is the last known **DAY 001 14:58** estimate (2,037,120 km, assumed 12 km/s, approximately 47h9m), not a DAY 002 live sensor or a new resource calculation. Seed germination/yield, cat identity and drone readiness remain unresolved as supplied. Canon 002 is a separate spoiler-labelled download; canon 001 is preserved.

`leisure-data.js` validates the album, source dimensions and photo/journal links. `leisure.css` scopes album layout; `voyage.js` reuses the existing native reader for photos. Only supplementary registry scenes accept the constrained `assets/marie-leisure/` path; journal covers and primary illustrations keep the existing voyage path rules.

`marie-v07-leisure-1` precaches both volumes, full photos, framed assets, metadata and core viewer files. First online preparation is required. User-approved activation through unchanged `pwa.js` is retained. No account, visitor input, browser persistence or automatic chat/memory synchronization is added.

Checks: `npm test`, `node tests/leisure.test.mjs`, `python tests/leisure-browser-qa.py`, and the existing voyage/room/flight browser QA scripts. Temporary captures and downloads go under ignored `work/`. See [002 QA and captures](docs/leisure-v002/QA.md) and [content maintenance](docs/leisure-v002/AUTHORING.md).

### v2 단계별 개발

공통 상태·이벤트 기반과 후속 외관/단면/생활·탐사 기능의 검토 범위는 [v2 로드맵](docs/v2-roadmap/README.md)에 기록합니다. 기본 힐링 동작과 기존 정적 항해 기록은 유지합니다.

## v0.8 gameplay

- Optional crew jobs follow the ten-room graph before garden/cooking/repair/reading/tea/record/rest/inspection. Modal, hidden-page and manual time pauses share one runtime. Existing sprite art is temporary; fixed illustrations are not animation frames.
- Healing stays the default. Explicit survival mode models fractional stock/production/consumption with warning, emergency recovery and safe withdrawal.
- Observation, drone-test and sample missions on three existing routes earn game materials/research. Three prerequisite technologies unlock greenhouse/recycling facilities with real production effects and partial demolition refunds.
- Device saves are OFF until consent. Enabling stores now and about every 10 seconds; reopening restores paused. Validated JSON import/export works without enabling browser storage. Disabling preserves the previous file for manual load; delete clears only this app's keys. Pending crew jobs are cleared; pending missions resume only after the user restarts game time.
- Official 001/002 stories, their fixed clocks/ETA, all original illustrations and the leisure album remain separate from gameplay. No real conversation upload or automatic ChatGPT memory synchronization.

See [the complete roadmap](docs/v2-roadmap/README.md) and [save/QA contract](docs/v2-roadmap/pr08/README.md). These are feature PRs; main merge and production deployment require separate review.

## ASTERIA-II SHES

선실 지도에서 **엔진실 → SHES 아공간 관문**을 선택합니다. HECC에서 운용 시작을 누르면 Level 0~5의 전력 수요와 공급을 모의 운전할 수 있습니다. 기관 카드를 열면 개별 제어와 오프라인 가이드북을 사용할 수 있습니다. 운용 기록은 공식 항해일지 및 생존 모드 재고와 독립적입니다.

- 지도 우측 상단에서 **지도 전체 화면**을 선택합니다. 모바일 브라우저는 필요할 때 화면을 덮는 보기로 전환합니다. 조종실과 상단 메뉴의 **3D 함교 입장**은 별도 사이트를 새 탭에서 엽니다. 두 사이트의 SHES 상태는 동기화되지 않습니다.
- 설치 앱의 이름은 **Asteria-II**입니다. 기존 설치 앱의 이름과 아이콘 갱신 시점은 브라우저와 OS에 따라 다릅니다. 변경이 반영되지 않으면 필요한 게임 JSON을 먼저 내려받고, 앱 아이콘을 제거한 뒤 사이트를 다시 열어 설치할 수 있습니다.
- 기기 저장에 동의하거나 직접 파일을 내려받으면 SHES 진행을 함께 보관합니다. 복원 시 모의 운용은 일시정지, 엔진은 Level 0 안전 대기에서 시작됩니다.

설계와 운용 사양은 [SHES 개발 및 검증 기록](docs/shes/README.md)에서 확인할 수 있습니다.
