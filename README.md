<p align="center"><img src="icons/icon.svg" width="110" alt="Asteria-II app icon"></p>

<h1 align="center">Marie World — ASTERIA-II</h1>
<p align="center"><strong>A Small Ship, a Big Home.</strong></p>
<p align="center">Live among the stars. Explore together. Make every voyage a story.</p>
<p align="center"><a href="https://marie.moip.ai.kr/">Board ASTERIA-II</a> · <a href="#life-aboard">Explore the ship</a> · <a href="#shes--fictional-starship-engineering">SHES</a> · <a href="#illustrated-voyage-archive">Voyage journals</a></p>

<p align="center"><img src="assets/hero.webp" width="850" alt="Marie World science-fiction voyage artwork"></p>

## Welcome aboard

**Marie World** is a cozy, fictional science-fiction spaceship life simulator and interactive story world following Marie and E as they travel together aboard a small starship, ASTERIA-II (also styled ASTÉRIA-2).

The ship is more than a vehicle: it is a home, a place to grow plants, prepare meals, repair equipment, observe distant stars, discover new destinations and preserve the stories of a shared voyage.

Players can relax in the default healing mode, take the controls for a gentle flight, participate in cabin activities, or opt into a deeper resource-management and exploration simulation. Illustrated journals develop the authored fictional universe independently of gameplay.

**Live site:** [marie.moip.ai.kr](https://marie.moip.ai.kr/)  
**Current source version:** 0.8.0, with the SHES and HECC expansion.  
**Installed PWA name:** Asteria-II.

The current game interface and most authored stories are in Korean. This English README introduces the project to international readers. The characters, technology and adventures are fictional; the site is not a real spacecraft controller or a live AI companion service.

## Life aboard

<p align="center">
  <img src="assets/map.webp" width="68%" alt="Overhead map of the ten ship modules">
</p>

Explore ten connected rooms using the clickable overhead map, watch Marie's animated walking sprite, and follow daily activities and ship indicators.

Each room has its own playable event, accessible from the room dialog.

| Room | Activity |
| --- | --- |
| Cockpit | Pilot a flight mission and collect luminous fragments |
| Hydroponic garden | Tend and grow plants |
| Kitchen | Prepare a recipe |
| Lounge | Brew tea |
| Bedroom | Arrange the bedroom |
| Workshop | Assemble a robot |
| Cargo bay | Sort cargo |
| Observatory | Practice star memory |
| Engine room | Complete a reactor timing challenge and access the SHES gateway |
| Corridor | Patrol the ship |

<p align="center">
  <img src="assets/garden.webp" width="32%" alt="Hydroponic garden illustration">
  <img src="assets/kitchen.webp" width="32%" alt="Ship kitchen illustration">
  <img src="assets/observatory.webp" width="32%" alt="Observatory illustration">
</p>

Room events include instructions, start, results, retry and return controls. Open a room and select **Event** (이벤트). The original shared-activity option remains available. Escape returns from the event to its room, and a second Escape closes the room.

In healing mode, scores are commemorative and gameplay resources remain unchanged by room-event rewards. In survival mode, a completed eligible round can award resources or research through a single result receipt. Failure and retry do not add resource penalties.

## Explore the universe

### Flight view

Switch between the cabin map and a Canvas-rendered flight scene with eight ship animation frames, layered stars, nebulae, planets, constellations, comets, black holes and warp gates.

- **AUTO PILOT:** a gentle automated flight through scenic space.
- **MANUAL PILOT:** steer using arrow keys or WASD when the flight area has focus, or use touch direction controls. Collect fragments and avoid asteroids.
- The home-flight shield recovers after failure. Home flight does not consume the idle ship's resources; black holes and gates are scenic objects.
- The cockpit mission has separate rules: a 45-second goal, six fragments and two reserve shields, without automatic shield recovery.

The **Auto Voyage** (자동 여행) switch independently controls the cabin clock, resource simulation and destination progression. The three existing destinations update the flight HUD and voyage log. Scenic flybys do not trigger additional travel costs.

### Ship perspectives

| View | Purpose |
| --- | --- |
| Ship Module Map | Explore the current ten-room home |
| Flight View | Watch or steer the spaceship |
| Exterior Vision | Imagine a future expanded starship home |
| Cutaway | Explore the conceptual interior and navigate to the existing rooms |

The future exterior and cutaway artwork depict a possible expansion, not an already completed enlargement of the canonical ship. The map supports fullscreen viewing, with a CSS fallback where appropriate.

The [3D Bridge](https://asteria-bridge.moip.ai.kr/) opens a separately hosted experience in a new tab. Its SHES state is not synchronized with Marie World and it is not part of this application's offline cache.

## Healing, survival and discovery

Healing is the default experience. Survival and persistent device saves are explicit choices, not automatically activated features.

| System | Gameplay |
| --- | --- |
| Crew life | Optional jobs and movement along the ten-room graph, including gardening, cooking, repair, reading, tea, recording, rest and inspection |
| Survival | Fractional resource stocks, consumption, production, warnings, emergency recovery and safe withdrawal |
| Exploration | Observation, drone-test and sample missions on three existing routes |
| Research | Materials and research rewards; three prerequisite technologies |
| Construction | Greenhouse and recycling facilities with production effects and partial demolition refunds |
| Local saves | Opt-in device persistence, validated JSON import/export and app-only save deletion |

The gameplay clock, resources, missions and procedural logs are separate from the authored voyage archive. Gameplay cannot change the official fictional history or resolve its deliberately open story questions.

See the [v2 development roadmap](docs/v2-roadmap/README.md) and [save and QA contract](docs/v2-roadmap/pr08/README.md) for the staged implementation and boundaries.

## SHES — fictional starship engineering

<p align="center">
  <img src="assets/shes/hecc/thumbnail.webp" width="48%" alt="HECC control center artwork">
  <img src="assets/sae-01/engine-room.webp" width="48%" alt="SAE-01 fictional engine room">
</p>

The SHES expansion introduces a fictional energy system with five subspace engine compartments and a central HECC control center. Enter the engine room and choose **SHES Subspace Gateway** (SHES 아공간 관문), then start simulated operation at HECC.

The following values are fictional game energy units, not physical power ratings or real engineering specifications.

| Level | Engine | Gross output (EU/s) | Internal consumption (EU/s) | Conversion loss |
| --- | --- | ---: | ---: | ---: |
| 0 | Existing reserve engine | 36 | 0 | 0% |
| 1 | SAE-01 | 78 | 2 | 8% |
| 2 | SBE-02 | 100 | 3 | 10% |
| 3 | SZE-03 | 125 | 4 | 6% |
| 4 | SDE-04 | 160 | 5 | 12% |
| 5 | MDE-05 | 210 | 7 | 15% |

The shared simulation models demand, supply, internal consumption, conversion losses, reserve energy and buffer storage. It supports AUTO, MANUAL, INDEPENDENT and PARALLEL operating modes, engine isolation, cooldown, authorization, emergency stop and priority allocation to life support when supply is insufficient.

The native WebGL core visualizations support drag, wheel and touch controls, zoom and rotation. HIGH and STANDARD modes use different rendering densities; ECO uses WebP sprite atlases and STATIC uses still images. Fallbacks address graphics-context loss and sustained low performance, and reduced-motion settings stop decorative rotation and supply-line animation.

Individual engine guidebooks, blueprints and an integrated HECC guide can be read offline after the required cache preparation. Large optional assets are downloaded when requested; a cached static image provides a fallback when unavailable.

SHES state is independent of the survival inventory and official voyage journals. Saved SHES data is restored paused with engines in Level 0 safe standby; MDE-05 practice authorization must be reconfirmed. The story canon remains distinct from experimental engine activation.

**Science-fiction boundary:** SHES, subspace technology and its advanced engines are imaginary concepts designed for this universe. The system does not demonstrate the feasibility of antimatter, black-hole, zero-point, dark-energy or multidimensional power generation. All controls and energy values belong to the game simulation.

Read the [SHES engineering and validation documentation](docs/shes/README.md), [SAE-01 documentation](docs/sae-01/) and [artwork manifest](assets/shes/manifest.json).

## Illustrated voyage archive

<p align="center">
  <img src="assets/voyage-001/00_voyage_cover.webp" width="48%" alt="Voyage volume 001 cover">
  <img src="assets/voyage-002/00_album_cover.webp" width="48%" alt="Voyage volume 002 cover">
</p>

The story archive preserves Marie and E's fictional adventures as hand-authored, read-only editorial records.

| Collection | Contents |
| --- | --- |
| Marie's Diary | Ten original illustrated fictional diary entries |
| Voyage with E — Volume 001 | Twelve records in editorial order and sixteen WebP illustrations, including supplementary artwork |
| Voyage with E — Volume 002 | Five daily-life journals and five original leisure-album images, with framed versions and a cover |

Open **Voyage Diary** (항해 일기) to select the original diaries or **Voyage with E** (E와 함께한 항해). The volume 002 leisure album also has an independent five-image grid. Its five source images and framed versions represent the same subjects, not eleven distinct scenes.

The reader supports keyboard and touch navigation, previous/next, Escape, focus and scroll restoration, day/night reading themes, image fallbacks and original photo downloads. Photo-to-journal links use explicit image references rather than array position.

Fixed story snapshots and approximate times are editorial records, not live telemetry. Canon downloads are behind spoiler-labelled disclosures. The archive neither records private conversations nor automatically synchronizes ChatGPT memory. Readers must explicitly transfer any appropriate story summary to another conversation.

New stories are published through reviewed repository changes, not written by visitors.

See [Volume 001 authoring](docs/voyage-001/AUTHORING.md) and [Volume 002 authoring](docs/leisure-v002/AUTHORING.md).

## Privacy, persistence and offline play

Marie World is a static, single-player browser application. Dialogue is prewritten; crew behavior is a scripted game system. There is no live LLM connection, OpenAI API integration, chat transmission, account requirement or visitor database in the current runtime.

- Default gameplay state is held in memory.
- Device auto-save is OFF until explicitly enabled. Once enabled, progress is stored immediately and approximately every ten seconds.
- Reopening restores game time paused. Pending crew jobs are cleared; pending missions resume only after restarting game time.
- Validated JSON backup and import are available without enabling browser storage. Disabling auto-save preserves the previous save for manual loading. App-only deletion clears the application's own storage keys.
- Save envelope v3 includes SHES state; earlier v1/v2 saves migrate with existing resources and facilities preserved.
- The service worker caches the core application, art, room games and story volumes after initial online preparation. Optional high-resolution assets and the external bridge are not guaranteed offline.
- Existing user-approved PWA updates remain in place. Installation, name/icon refresh and offline behavior depend on browser and operating-system support.

Only fictional scenarios should be published. Do not add real personal conversations, private schedules, full names, contact details, credentials or API keys. Review Git history and commit metadata: removing files in a later commit does not erase historical versions. The prior README notes historical optional server-side LLM code; this document does not claim the entire repository history has been audited.

## Architecture

The application uses native HTML, CSS and JavaScript, Canvas flight rendering, WebGL core visualization, bundled WebP art and a service worker. No runtime dependencies, build pipeline or external CDN are required for the core application.

```text
MarieWorld/
├── index.html            # Main ship interface
├── app.js                # Core UI, authored diaries and dialogue
├── game/                 # State, runtime, resources, missions and models
├── flight-model.js       # Transient flight simulation
├── flight-scene.js       # Shared Canvas scene
├── flight.js             # Home flight and input lifecycle
├── room-events.js        # Active room event controller
├── room-models.js        # Ten room game rules
├── room-games.js         # Room event controls and visuals
├── crew-life.js          # Crew jobs and navigation UI
├── survival-ui.js        # Survival mode interface
├── exploration-ui.js     # Exploration and research interface
├── building-ui.js        # Construction interface
├── save-ui.js            # Consent-based saves and backup
├── ship-*.js             # Ship perspectives and navigation
├── shes-*.js             # SHES control, WebGL and guidebooks
├── sae-*.js              # SAE-specific displays
├── voyage*.js            # Illustrated journal reader and data
├── leisure-data.js       # Leisure album validation
├── data/                 # Fictional story collections and manifests
├── assets/               # Ship art, sprites, journals and engine assets
├── icons/                # PWA installation assets
├── docs/                 # Design, authoring and QA documentation
├── tests/                # Node and browser regressions
├── manifest.webmanifest  # Asteria-II PWA metadata
├── pwa.js                # Install and update consent flow
├── sw.js                 # Versioned offline cache
└── CNAME                 # marie.moip.ai.kr
```

Flight animation targets 30 fps, caps elapsed simulation steps at 50 ms and DPR at 2, and limits interactive/scenic objects to 14/4. These are implementation caps, not measured performance guarantees. Leaving the view, opening a modal, scrolling out of view, window blur or tab hiding stops the loop and clears held input. Reduced motion slows scenery and reduces rendering frequency.

## Run locally

With Git and Python 3 installed:

```sh
git clone https://github.com/teamprotofelix/MarieWorld.git
cd MarieWorld
python -m http.server 8000
```

Open [http://localhost:8000/](http://localhost:8000/). Use localhost or HTTPS for service-worker and PWA functionality. The manifest is configured for the custom-domain root.

### GitHub Pages

The repository is public, and the existing CNAME is `marie.moip.ai.kr`. The intended branch-based deployment is **Settings → Pages → Deploy from a branch → main → /(root)**. Preserve `.nojekyll`, CNAME and the established install identifier and scope. Pages configuration, DNS and HTTPS must be valid for deployment; a Git commit alone is not proof that the live site has updated.

## Development and validation

Node.js 20 or later is required for the unit-test command, not for playing the game.

```sh
npm test
node tests/flight.test.mjs
node tests/room-events.test.mjs
node tests/voyage.test.mjs
node tests/leisure.test.mjs
node tests/shes.test.mjs
```

Browser QA uses Python Playwright and Chromium for the existing flight, room, story and gameplay scripts:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser-qa.py
python tests/rooms-browser-qa.py
python tests/voyage-browser-qa.py
python tests/leisure-browser-qa.py
```

Set `CHROMIUM_PATH` as required for the environment. The flight browser suite includes a real 150-second automatic-flight regression and consent-based PWA upgrade checks. Room suites test all ten game flows, touch/keyboard emulation and offline use. Outputs are written under ignored `work/` directories unless overridden.

The SHES browser check is `node tests/shes-browser.cjs` and requires Node Playwright and Chromium in the development environment. See the script and [SHES documentation](docs/shes/README.md) for `ASTERIA_URL`, `ASTERIA_SCREENSHOTS` and Chromium configuration.

The SHES documentation describes 97 existing regression cases plus 16 SHES cases and a desktop/mobile-width browser validation matrix. These are documented test scopes, not a fresh test run or a promise of device compatibility. Physical Android/iOS installation and touch behavior, Safari, Firefox, icon cache refresh and real-device GPU performance remain unverified in the cited QA notes.

Additional references:

- [Flight artwork inventory](assets/flight/README.md)
- [Room events QA](docs/room-events/QA.md)
- [Voyage 001 QA](docs/voyage-001/QA.md)
- [Leisure volume 002 QA](docs/leisure-v002/QA.md)
- [Staged v2 implementation](docs/v2-roadmap/README.md)

## Contributing to the universe

Marie World welcomes thoughtful improvements to cozy game design, creative coding, worldbuilding, accessibility, performance and offline browser experiences.

Use [GitHub Issues](https://github.com/teamprotofelix/MarieWorld/issues) to report technical problems or suggest improvements, and reviewed pull requests for changes. Preserve the default healing mode, existing save compatibility, authored canon, user consent and separation between gameplay and fictional story history.

Do not treat a speculative concept illustration as a canonical event, or publish private information as story material. Respect existing character and artwork rights. No new repository-wide reuse license is asserted by this README.

---

<p align="center"><strong>Among all the stars, a little place to call home.</strong></p>
<p align="center">Marie World · ASTERIA-II · TeamProtoFelix</p>
<p align="center"><a href="https://marie.moip.ai.kr/">Begin your voyage</a></p>
