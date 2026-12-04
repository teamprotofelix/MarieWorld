import { exact } from './game-events.js';
import { ENGINES, MODES, QUALITIES, SAE_PROFILES, SCENARIOS, SETTINGS as S } from './shes-catalog.js';

const sum = values => values.reduce((total, value) => total + value, 0);
const zeroGrid = () => SCENARIOS[0].demand.map(() => 0);
const isActive = engine => ['ONLINE', 'THROTTLED'].includes(engine.status);
const locked = engine => ['ISOLATED', 'EMERGENCY'].includes(engine.status);
const logCodes = ['start', 'pause', 'target', 'scenario', 'power', 'fault', 'isolate', 'stop',
  'inspect', 'reset', 'permit', 'revoke', 'online', 'cooling', 'shortage', 'recovered', 'mode'];
const states = ['OFF', 'STANDBY', 'INITIALIZING', 'ONLINE', 'THROTTLED', 'COOLING', 'ISOLATED', 'EMERGENCY'];
const limits = n => Number.isInteger(n) && n >= 10 && n <= 100;

function blankEngine() {
  return { status: 'OFF', timer: 0, age: 0, limit: 100, inspected: false, produced: 0, net: 0, stable: 100 };
}
function blankGrid() {
  return { demand: 0, supply: 0, loss: 0, reserve: 0, discharge: 0, shortage: 0, allocated: zeroGrid() };
}
export function createShes() {
  return {
    mode: 'AUTO', running: false, quality: 'STANDARD', target: 0, active: 0, requested: 0,
    scenario: 0, forecast: 0, lowerFor: 0, elapsed: 0, storage: 120, reserve: S.reserveMax,
    permit: false, selection: [0], saeProfile: null, engines: ENGINES.map(blankEngine),
    grid: blankGrid(), history: [], log: [],
  };
}

function record(state, code, value = 0) {
  state.log.push({ time: state.elapsed, code, value });
  if (state.log.length > S.logLength) state.log.shift();
}
function isolate(state, index, emergency) {
  const engine = state.engines[index];
  Object.assign(engine, { status: emergency ? 'EMERGENCY' : 'ISOLATED', timer: S.inspectionSeconds,
    inspected: false, produced: 0, net: 0, stable: 0 });
  record(state, emergency ? 'fault' : 'isolate', index);
}
function stopAll(state) {
  state.mode = 'EMERGENCY';
  state.requested = 0;
  state.active = 0;
  state.engines.forEach((engine, i) => {
    if (!locked(engine) && engine.status !== 'OFF') isolate(state, i, false);
  });
  record(state, 'stop');
}

export function commandShes(state, { type, value, index }) {
  const next = structuredClone(state);
  const engine = next.engines[index];
  switch (type) {
    case 'run':
      next.running = !state.running;
      record(next, next.running ? 'start' : 'pause');
      break;
    case 'mode':
      if (!MODES.includes(value) || value === state.mode) return state;
      if (value === 'EMERGENCY') stopAll(next);
      else {
        next.mode = value;
        if (value === 'INDEPENDENT') next.selection = next.selection.slice(0, 1);
        if (value === 'PARALLEL' && next.selection.length < 2) next.selection = [0, 1];
        next.saeProfile = null;
        record(next, 'mode', MODES.indexOf(value));
      }
      break;
    case 'target':
      if (!Number.isInteger(value) || value < 0 || value > 5 || state.mode !== 'MANUAL') return state;
      next.target = value;
      record(next, 'target', value);
      break;
    case 'scenario':
      if (!Number.isInteger(value) || !SCENARIOS[value] || value === state.scenario) return state;
      next.scenario = value;
      if (value === 9) {
        const i = next.engines.findIndex(isActive);
        const failed = i === -1 ? 0 : i;
        if (!locked(next.engines[failed])) isolate(next, failed, true);
      }
      record(next, 'scenario', value);
      break;
    case 'select':
      if (!engine || !['INDEPENDENT', 'PARALLEL'].includes(state.mode)) return state;
      if (state.mode === 'INDEPENDENT') { next.selection = [index]; next.saeProfile = null; }
      else if (!state.selection.includes(index)) next.selection.push(index);
      else if (state.selection.length > 2) next.selection = state.selection.filter(i => i !== index);
      else return state;
      break;
    case 'limit':
      if (!engine || !limits(value) || !['MANUAL', 'INDEPENDENT', 'PARALLEL'].includes(state.mode)) return state;
      engine.limit = value;
      record(next, 'power', index);
      break;
    case 'fault':
    case 'isolate':
      if (!engine || locked(engine)) return state;
      isolate(next, index, type === 'fault');
      break;
    case 'inspect':
      if (!engine || !locked(engine) || engine.timer > 0 || engine.inspected) return state;
      engine.inspected = true;
      record(next, 'inspect', index);
      break;
    case 'reset':
      if (!engine || !locked(engine) || !engine.inspected) return state;
      Object.assign(engine, blankEngine(), { status: 'STANDBY', limit: engine.limit });
      record(next, 'reset', index);
      break;
    case 'permit':
      if (typeof value !== 'boolean' || value === state.permit) return state;
      next.permit = value;
      if (!value && !locked(next.engines[4])) isolate(next, 4, false);
      record(next, value ? 'permit' : 'revoke');
      break;
    case 'quality':
      if (!QUALITIES.includes(value)) return state;
      next.quality = value;
      break;
    case 'sae':
      if (!Object.hasOwn(SAE_PROFILES, value)) return state;
      if (value === 'emergency') {
        if (locked(next.engines[0])) return state;
        isolate(next, 0, true);
      } else {
        if (locked(next.engines[0]) || state.mode === 'EMERGENCY') return state;
        next.mode = 'INDEPENDENT';
        next.selection = [0];
        const preset = SAE_PROFILES[value];
        next.engines[0].limit = preset.limit || 100;
        if (preset.scenario !== undefined) next.scenario = preset.scenario;
      }
      next.saeProfile = value;
      break;
    default: return state;
  }
  next.active = next.engines.reduce((level, item, i) => isActive(item) ? i + 1 : level, 0);
  const emergencyStop = next.mode === 'EMERGENCY' && state.mode !== 'EMERGENCY';
  const newIsolation = next.engines.some((item, i) => locked(item) && !locked(state.engines[i]));
  if (emergencyStop || newIsolation) updateTelemetry(next, currentDemand(next));
  return next;
}

const netCapacity = (spec, percent) => Math.max(0, Math.floor(spec.capacity * percent / 100 * (1 - spec.loss)) - spec.idle);
const available = (state, i) => !locked(state.engines[i]) && (i !== 4 || state.permit);

function automatic(state, demand) {
  let desired = 0;
  let capacity = Math.min(S.reserveRate, state.reserve);
  while (desired < ENGINES.length && capacity < demand + S.headroom) {
    if (available(state, desired)) capacity += netCapacity(ENGINES[desired], 100);
    desired++;
  }
  if (desired >= state.requested) {
    state.lowerFor = 0;
    return desired;
  }
  if (capacity < demand + S.headroom + (desired === 0 ? 0 : S.downMargin) ||
      state.engines.some((engine, i) => i >= desired && isActive(engine) && engine.age < S.minimumRun)) {
    state.lowerFor = 0;
    return state.requested;
  }
  state.lowerFor = Math.min(S.downSeconds, state.lowerFor + 1);
  return state.lowerFor >= S.downSeconds ? desired : state.requested;
}

function transition(state, i, wanted) {
  const engine = state.engines[i];
  const spec = ENGINES[i];
  engine.produced = 0;
  engine.net = 0;
  if (locked(engine)) {
    engine.timer = Math.max(0, engine.timer - 1);
    if (engine.status === 'EMERGENCY') engine.status = 'ISOLATED';
    return;
  }
  if (engine.status === 'COOLING') {
    if (--engine.timer === 0) engine.status = 'STANDBY';
    return;
  }
  if (!wanted) {
    if (isActive(engine) || engine.status === 'INITIALIZING') {
      engine.status = 'COOLING';
      engine.timer = S.coolingSeconds;
      engine.age = 0;
      record(state, 'cooling', i);
    }
    return;
  }
  if (engine.status === 'OFF' || engine.status === 'STANDBY') {
    engine.status = 'INITIALIZING';
    engine.timer = spec.startup;
    return;
  }
  if (engine.status === 'INITIALIZING' && --engine.timer > 0) return;
  if (engine.status === 'INITIALIZING') record(state, 'online', i);
  const limit = state.mode === 'AUTO' ? 100 : engine.limit;
  engine.status = limit === 100 ? 'ONLINE' : 'THROTTLED';
  engine.age = Math.min(S.minimumRun, engine.age + 1);
  engine.stable = limit === 100 ? 98 : 99;
}

function currentDemand(state) {
  const demand = [...SCENARIOS[state.scenario].demand];
  demand[7] = Math.min(demand[7], S.bufferMax - state.storage);
  return demand;
}

// Compute live rates with current stocks. Only a simulation tick settles the amounts.
function updateTelemetry(state, demand) {
  const previouslyShort = state.grid.shortage > 0;
  const requested = sum(demand);
  const grid = blankGrid();
  grid.demand = requested;
  let remaining = requested;
  for (const [i, spec] of ENGINES.entries()) {
    const engine = state.engines[i];
    if (!isActive(engine)) continue;
    const limit = state.mode === 'AUTO' ? 100 : engine.limit;
    const wanted = Math.max(0, remaining);
    const gross = Math.min(Math.floor(spec.capacity * limit / 100), Math.ceil((wanted + spec.idle) / (1 - spec.loss)));
    const loss = Math.min(gross, Math.ceil(gross * spec.loss) + spec.idle);
    engine.produced = gross;
    engine.net = gross - loss;
    grid.supply += gross;
    grid.loss += loss;
    remaining -= gross - loss;
  }
  grid.reserve = Math.min(state.reserve, S.reserveRate, Math.max(0, remaining - demand[7]));
  grid.discharge = Math.min(state.storage, S.bufferRate, Math.max(0, remaining - grid.reserve - demand[7]));
  let storageRoom = S.bufferMax - state.storage + grid.discharge;
  let budget = grid.supply - grid.loss + grid.reserve + grid.discharge;
  for (const [i, amount] of demand.entries()) {
    const delivered = Math.min(budget, amount, i === 7 ? (grid.discharge ? 0 : storageRoom) : Infinity);
    budget -= delivered;
    grid.allocated[i] = delivered;
    if (i === 7) storageRoom -= delivered;
    else grid.shortage += amount - delivered;
  }
  const surplus = Math.min(storageRoom, budget);
  grid.allocated[7] += surplus;
  grid.loss += budget - surplus;
  state.grid = grid;
  if (previouslyShort !== (grid.shortage > 0)) record(state, grid.shortage ? 'shortage' : 'recovered');
  return grid;
}

export function stepShes(state) {
  if (!state.running) return state;
  const next = structuredClone(state);
  next.elapsed++;
  const demand = currentDemand(next);
  const demandNow = sum(demand);
  const prediction = demandNow + Math.max(0, Math.round((demandNow - next.forecast) / 4));
  next.forecast = Math.round((next.forecast + demandNow) / 2);
  const enabled = next.selection.filter(i => next.mode === 'PARALLEL' || i === next.selection[0]);
  if (next.mode === 'AUTO') next.requested = automatic(next, prediction);
  else if (next.mode === 'MANUAL') next.requested = next.target;
  else if (next.mode === 'EMERGENCY' || (next.mode === 'INDEPENDENT' && enabled[0] === 0 && next.saeProfile === 'standby')) next.requested = 0;
  else next.requested = Math.max(...enabled) + 1;
  const cooling = next.engines.some(engine => engine.status === 'COOLING');
  const topActive = next.engines.findLastIndex(engine => isActive(engine) || engine.status === 'INITIALIZING');
  next.engines.forEach((engine, i) => {
    const retainedForCooldown = next.mode === 'AUTO' && i >= next.requested &&
      (isActive(engine) || engine.status === 'INITIALIZING') && (cooling || i < topActive);
    const chosen = ['INDEPENDENT', 'PARALLEL'].includes(next.mode) ? enabled.includes(i) : true;
    transition(next, i, available(next, i) && (next.requested > i && chosen || retainedForCooldown));
  });
  next.active = next.engines.reduce((level, engine, i) => isActive(engine) ? i + 1 : level, 0);
  const grid = updateTelemetry(next, demand);
  next.reserve -= grid.reserve;
  next.storage += grid.allocated[7] - grid.discharge;
  next.history.push([grid.demand, grid.supply - grid.loss + grid.reserve]);
  if (next.history.length > S.historyLength) next.history.shift();
  return next;
}

export function restoreShes(data) {
  const defaults = createShes();
  exact(data, Object.keys(defaults));
  const integer = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  const assert = valid => { if (!valid) throw new TypeError('Invalid SHES save'); };
  assert(MODES.includes(data.mode) && QUALITIES.includes(data.quality) && typeof data.running === 'boolean' &&
    typeof data.permit === 'boolean' && (data.saeProfile === null || Object.hasOwn(SAE_PROFILES, data.saeProfile)));
  for (const key of ['target', 'requested', 'active']) assert(integer(data[key], 5));
  assert(integer(data.scenario, SCENARIOS.length - 1) && integer(data.storage, S.bufferMax) &&
    integer(data.reserve, S.reserveMax) && integer(data.elapsed, 1e9) && integer(data.forecast, 1000) && integer(data.lowerFor, 100));
  assert(Array.isArray(data.selection) && data.selection.length >= 1 && data.selection.length <= 5 &&
    new Set(data.selection).size === data.selection.length && data.selection.every(i => integer(i, 4)));
  assert(data.mode !== 'PARALLEL' || data.selection.length >= 2);
  exact(data.grid, Object.keys(defaults.grid));
  for (const [key, value] of Object.entries(data.grid)) {
    if (key === 'allocated') assert(Array.isArray(value) && value.length === CHANNEL_COUNT && value.every(n => integer(n, 1000)));
    else assert(integer(value, 1000));
  }
  assert(Array.isArray(data.history) && data.history.length <= S.historyLength &&
    data.history.every(row => Array.isArray(row) && row.length === 2 && row.every(n => integer(n, 1000))));
  assert(Array.isArray(data.log) && data.log.length <= S.logLength);
  for (const entry of data.log) {
    exact(entry, ['time', 'code', 'value']);
    assert(integer(entry.time, data.elapsed) && logCodes.includes(entry.code) && integer(entry.value, 9));
  }
  assert(Array.isArray(data.engines) && data.engines.length === 5);
  for (const engine of data.engines) {
    exact(engine, Object.keys(defaults.engines[0]));
    assert(states.includes(engine.status) && integer(engine.timer, 6) && integer(engine.age, S.minimumRun) &&
      limits(engine.limit) && typeof engine.inspected === 'boolean' && integer(engine.stable, 100) && integer(engine.produced, 210) && integer(engine.net, engine.produced));
  }
  const result = structuredClone(data);
  // Historical readings are retained, but the live network begins in safe Level 0.
  Object.assign(result, { running: false, active: 0, requested: 0, permit: false, lowerFor: 0, grid: blankGrid() });
  result.engines = result.engines.map(engine => ({
    ...blankEngine(), limit: engine.limit,
    ...(locked(engine) ? { status: 'ISOLATED', timer: engine.timer, stable: 0 } : { status: 'STANDBY' }),
  }));
  return result;
}
const CHANNEL_COUNT = SCENARIOS[0].demand.length;
