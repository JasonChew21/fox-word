import { CHAPTERS, DIFFICULTIES, DOCTRINES, FORT_KINDS, SIDE } from './world.mjs';

const REWARD_AT = [1, 3, 5];
const BASE_SPEED = 86;
const MAX_FLAMES = 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const has = (state, owner, id) => owner === SIDE.player && state.doctrines.includes(id);

export const reserve = fort => Math.floor(fort.troops + 1e-8);

export function createMatch(chapterIndex, difficulty, { aiEnabled = true, seed = 106731 } = {}) {
  const chapter = CHAPTERS[chapterIndex] ?? CHAPTERS[0];
  const settings = DIFFICULTIES[difficulty] ?? DIFFICULTIES.standard;
  const forts = Object.fromEntries(chapter.forts.map(site => [site.id, { ...site, troops: site.initialTroops }]));
  const links = Object.fromEntries(chapter.forts.map(fort => [fort.id, new Map()]));
  const edges = new Map();
  for (const lane of chapter.edges) {
    const a = forts[lane.a];
    const b = forts[lane.b];
    const edge = { ...lane, length: Math.hypot(a.x - b.x, a.y - b.y) };
    edges.set(lane.id, edge);
    links[a.id].set(b.id, edge);
    links[b.id].set(a.id, edge);
  }
  return {
    chapter, settings, forts, links, edges, aiEnabled, rng: Number(seed) >>> 0,
    phase: 'ready', result: null, time: 0, nextTurn: chapter.opening * settings.opening,
    armies: [], events: [], eventId: 0, armyId: 0,
    captured: new Set(), lost: 0, dispatched: 0, doctrines: [], offer: [],
    flames: 1, flameUntil: 0,
  };
}

function random(state) {
  state.rng = (Math.imul(1664525, state.rng) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}

function report(state, type, details = {}) {
  state.events.push({ id: ++state.eventId, type, time: state.time, ...details });
  if (state.events.length > 96) state.events.splice(0, state.events.length - 96);
}

export function travelSpeed(state, owner, edge, troops) {
  const relays = Object.values(state.forts).filter(fort => fort.owner === owner && fort.kind === 'relay').length;
  let multiplier = 1 + Math.min(relays, 3) * 0.13;
  if (edge.kind === 'water') multiplier *= has(state, owner, 'ferry') ? 0.74 * 1.52 : 0.74;
  if (edge.kind === 'land' && has(state, owner, 'quick')) multiplier *= 1.26;
  if (troops <= 12 && has(state, owner, 'scout')) multiplier *= 1.33;
  if (owner === SIDE.player && state.flameUntil > state.time) multiplier *= 1.48;
  return BASE_SPEED * multiplier;
}

export function route(state, source, target, owner, troops = 24) {
  if (!state.forts[source] || !state.forts[target] || source === target || state.forts[source].owner !== owner) return null;
  const pending = new Set([source]);
  const eta = new Map([[source, 0]]);
  const previous = new Map();
  while (pending.size > 0) {
    const next = [...pending].reduce((closest, id) => eta.get(id) < eta.get(closest) ? id : closest);
    if (next === target) {
      const path = [target];
      while (path[0] !== source) path.unshift(previous.get(path[0]));
      return { path, seconds: eta.get(target) };
    }
    pending.delete(next);
    for (const [id, edge] of state.links[next]) {
      if (id !== target && state.forts[id].owner !== owner) continue;
      const time = eta.get(next) + edge.length / travelSpeed(state, owner, edge, troops);
      if (time >= (eta.get(id) ?? Infinity)) continue;
      eta.set(id, time);
      previous.set(id, next);
      pending.add(id);
    }
  }
  return null;
}

export function dispatch(state, sources, target, fraction, owner = SIDE.player) {
  const result = { sent: 0, parties: 0 };
  if (!Number.isFinite(fraction) || fraction <= 0 || state.offer.length || state.result) return result;
  if (state.phase === 'ready' && owner !== SIDE.player) return result;
  for (const id of new Set(sources)) {
    const origin = state.forts[id];
    if (!origin || origin.owner !== owner) continue;
    const troops = Math.floor(reserve(origin) * clamp(fraction, 0, 1));
    if (troops < 2) continue;
    const journey = route(state, id, target, owner, troops);
    if (!journey) continue;
    origin.troops = Math.max(0, origin.troops - troops);
    state.armies.push({
      id: ++state.armyId, owner, troops, path: journey.path, leg: 0, progress: 0,
      from: id, to: journey.path[1], final: target,
    });
    result.sent += troops;
    result.parties += 1;
    report(state, 'depart', { owner, troops, fort: id, target });
  }
  if (result.sent > 0 && owner === SIDE.player) {
    state.phase = 'playing';
    state.dispatched += result.sent;
  }
  return result;
}

export function signal(state) {
  if (state.phase !== 'playing' || state.offer.length || state.flames < 1 || state.flameUntil > state.time) return false;
  state.flames -= 1;
  state.flameUntil = state.time + (state.doctrines.includes('signal') ? 14 : 8);
  report(state, 'signal', { owner: SIDE.player });
  return true;
}

export function takeDoctrine(state, id) {
  if (!state.offer.includes(id) || state.result) return false;
  state.doctrines.push(id);
  state.offer = [];
  if (id === 'signal') state.flames = Math.min(MAX_FLAMES, state.flames + 1);
  report(state, 'doctrine', { idTaken: id });
  return true;
}

function draft(state) {
  const threshold = REWARD_AT[state.doctrines.length];
  if (threshold === undefined || state.captured.size < threshold) return;
  const candidates = Object.keys(DOCTRINES).filter(id => !state.doctrines.includes(id));
  while (state.offer.length < 3) {
    const index = Math.floor(random(state) * candidates.length);
    state.offer.push(candidates.splice(index, 1)[0]);
  }
  report(state, 'draft');
}

function isFrontline(state, fort) {
  return [...state.links[fort.id].keys()].some(id => state.forts[id].owner !== fort.owner);
}

function fortArmor(state, fort) {
  const extra = ['keep', 'gate'].includes(fort.kind) && has(state, fort.owner, 'armor') ? 1.28 : 1;
  return FORT_KINDS[fort.kind].armor * extra;
}

function recruit(state, dt) {
  for (const fort of Object.values(state.forts)) {
    const kind = FORT_KINDS[fort.kind];
    if (fort.owner === SIDE.neutral || fort.troops >= kind.cap) continue;
    let rate = kind.rate;
    if (fort.owner === SIDE.enemy) rate *= state.settings.levy;
    if (fort.kind === 'granary' && has(state, fort.owner, 'grain')) rate *= 1.65;
    if (fort.levyUntil > state.time) rate *= 2;
    if (fort.troops < 14 && has(state, fort.owner, 'reserve')) rate *= 1.62;
    fort.troops = Math.min(kind.cap, fort.troops + rate * dt);
  }
}

function edgeFor(state, army) {
  return state.links[army.from].get(army.to);
}

function fieldStrength(state, army, edge) {
  let strength = 1;
  if (edge.kind === 'water' && has(state, army.owner, 'current')) strength *= 1.38;
  if (army.troops <= 12 && has(state, army.owner, 'scout')) strength *= 1.3;
  return strength;
}

function clash(state, a, b, at) {
  const edge = edgeFor(state, a);
  const costA = Math.ceil(b.troops * fieldStrength(state, b, edge) / fieldStrength(state, a, edge));
  const costB = Math.ceil(a.troops * fieldStrength(state, a, edge) / fieldStrength(state, b, edge));
  a.troops = Math.max(0, a.troops - costA);
  b.troops = Math.max(0, b.troops - costB);
  const fraction = a.previousProgress + at * (a.progress - a.previousProgress);
  report(state, 'clash', { edge: edge.id, position: edge.a === a.from ? fraction : 1 - fraction, water: edge.kind === 'water' });
}

function assault(state, fort, army) {
  let attack = 1;
  if (has(state, army.owner, 'breach') && ['gate', 'keep'].includes(fort.kind)) attack *= 1.3;
  const previous = fort.lastAssault;
  if (has(state, army.owner, 'flank') && previous?.owner === army.owner && previous.from !== army.from && state.time - previous.time < 4) attack *= 1.4;
  fort.lastAssault = { owner: army.owner, from: army.from, time: state.time };
  const armor = fortArmor(state, fort);
  const cost = Math.ceil(reserve(fort) * armor / attack);
  if (army.troops <= cost) {
    const damage = Math.min(reserve(fort), Math.max(1, Math.floor(army.troops * attack / armor)));
    fort.troops = Math.max(0, fort.troops - damage);
    report(state, 'repel', { fort: fort.id, owner: army.owner, damage });
    return;
  }
  const oldOwner = fort.owner;
  fort.owner = army.owner;
  fort.troops = army.troops - cost + (has(state, army.owner, 'occupy') ? 6 : 0);
  fort.levyUntil = has(state, army.owner, 'levy') ? state.time + 12 : 0;
  if (oldOwner === SIDE.player) state.lost += 1;
  const wasHome = state.chapter.forts.some(site => site.id === fort.id && site.owner === SIDE.player);
  if (army.owner === SIDE.player && !wasHome && !state.captured.has(fort.id)) {
    state.captured.add(fort.id);
    if (state.captured.size % 2 === 0) state.flames = Math.min(MAX_FLAMES, state.flames + 1);
  }
  report(state, 'capture', { fort: fort.id, owner: army.owner, oldOwner, troops: reserve(fort) });
}

function arrive(state, army) {
  const fort = state.forts[army.to];
  if (fort.owner !== army.owner) {
    assault(state, fort, army);
  } else if (army.to === army.final) {
    fort.troops += army.troops;
    report(state, 'reinforce', { fort: fort.id, owner: army.owner, troops: army.troops });
  } else {
    army.leg += 1;
    army.from = army.to;
    army.to = army.path[army.leg + 1];
    army.progress = 0;
    return;
  }
  army.troops = 0;
}

function march(state, dt) {
  const contacts = [];
  for (const army of state.armies) {
    const edge = edgeFor(state, army);
    army.previousProgress = army.progress;
    army.progress += travelSpeed(state, army.owner, edge, army.troops) / edge.length * dt;
    if (army.progress >= 1) {
      const at = (1 - army.previousProgress) / (army.progress - army.previousProgress);
      contacts.push({ at, army });
    }
  }
  for (const [index, a] of state.armies.entries()) {
    for (let other = index + 1; other < state.armies.length; other += 1) {
      const b = state.armies[other];
      if (b.owner === a.owner || b.from !== a.to || b.to !== a.from) continue;
      const before = a.previousProgress + b.previousProgress;
      const after = a.progress + b.progress;
      if (before <= 1 && after >= 1) contacts.push({ at: (1 - before) / (after - before), army: a, opposing: b });
    }
  }
  contacts.sort((a, b) => a.at - b.at || Number(Boolean(b.opposing)) - Number(Boolean(a.opposing)));
  for (const { at, army, opposing } of contacts) {
    if (!army.troops) continue;
    if (!opposing) arrive(state, army);
    else if (opposing.troops) clash(state, army, opposing, at);
  }
  state.armies = state.armies.filter(army => army.troops > 0);
}

function coordinatedAttack(state, plans) {
  let best;
  for (const [target, sources] of plans) {
    sources.sort((a, b) => (b.sendable - b.seconds * 4) - (a.sendable - a.seconds * 4));
    const forces = [];
    let arriving = 0;
    let wait = 0;
    for (const source of sources.slice(0, 3)) {
      const send = Math.floor(source.sendable * 0.94);
      if (send < 8) continue;
      forces.push({ ...source, send });
      arriving += send;
      wait = Math.max(wait, source.seconds);
      if (forces.length >= 2 && arriving > source.defense + wait + 7) {
        const score = arriving - source.defense - wait * 5;
        if (!best || score > best.score) best = { target, forces, score };
        break;
      }
    }
  }
  if (!best) return false;
  for (const source of best.forces) {
    dispatch(state, [source.id], best.target, (source.send + 0.001) / source.available, SIDE.enemy);
  }
  return true;
}

function enemyTurn(state) {
  const enemy = SIDE.enemy;
  const forts = Object.values(state.forts);
  const origins = forts.filter(fort => fort.owner === enemy && reserve(fort) >= 10);
  const support = new Map();
  let best;
  for (const origin of origins) {
    const available = reserve(origin);
    const incoming = state.armies.filter(army => army.final === origin.id && army.owner === SIDE.player);
    const holdback = incoming.reduce((count, army) => count + army.troops * 0.75, 0);
    const sendable = Math.floor(available - Math.max(holdback, isFrontline(state, origin) ? 6 : 4));
    if (sendable < 6) continue;
    for (const target of forts) {
      if (target.id === origin.id) continue;
      const journey = route(state, origin.id, target.id, enemy);
      if (!journey) continue;
      const friendly = target.owner === enemy;
      const outgoing = state.armies.filter(army => army.final === target.id && army.owner === enemy);
      const forceThere = outgoing.reduce((sum, army) => sum + army.troops, 0);
      const mustDefend = state.armies.some(army => army.final === target.id && army.owner === SIDE.player);
      const onFront = isFrontline(state, target);
      const defense = reserve(target) * fortArmor(state, target) + (target.owner === SIDE.player ? journey.seconds * 1.1 : 0);
      if (target.owner === SIDE.player && forceThere < 8 && state.time > 32) {
        const options = support.get(target.id) ?? [];
        options.push({ id: origin.id, sendable, available, seconds: journey.seconds, defense });
        support.set(target.id, options);
      }
      const need = friendly ? 22 - reserve(target) - forceThere : Math.ceil(defense + 5 - forceThere);
      if (need < 4 || need > sendable * (friendly ? 1.4 : 1) || (friendly && (!onFront || isFrontline(state, origin)) && !mustDefend)) continue;
      const priority = friendly ? (mustDefend ? 24 : 8) : target.owner === SIDE.neutral ? 28 : 34;
      const strategic = target.kind === 'relay' ? 7 : target.kind === 'granary' ? 6 : 0;
      const score = priority + strategic - journey.seconds * 3.8 - need * 0.3 + random(state) * 2;
      const send = Math.min(sendable, Math.max(need + 3, Math.floor(sendable * (friendly ? 0.62 : 0.85))));
      if (!best || score > best.score) best = { score, source: origin.id, target: target.id, fraction: (send + 0.001) / available, friendly };
    }
  }
  if ((!best || best.friendly) && coordinatedAttack(state, support)) return;
  if (best) dispatch(state, [best.source], best.target, best.fraction, enemy);
}

export function step(state, dt) {
  if (state.phase !== 'playing' || state.offer.length) return;
  state.time += dt;
  recruit(state, dt);
  march(state, dt);
  const owners = new Set(Object.values(state.forts).map(fort => fort.owner));
  if (!owners.has(SIDE.player) || !owners.has(SIDE.enemy)) {
    state.result = owners.has(SIDE.player) ? 'win' : 'loss';
    state.phase = state.result;
    report(state, state.result);
    return;
  }
  draft(state);
  if (state.offer.length) return;
  if (state.aiEnabled && state.time >= state.nextTurn) {
    enemyTurn(state);
    state.nextTurn = state.time + (state.chapter.pace + random(state) * 0.9) * state.settings.interval;
  }
}
