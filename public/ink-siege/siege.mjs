import { CHAPTERS, DIFFICULTIES, DOCTRINES, FIELD, FORT_KINDS, SIDE } from './world.mjs';
import { createMatch, dispatch, reserve, route, signal, step, takeDoctrine } from './match.mjs';
import { createPainter } from './art.mjs';
import { createSound } from './sound.mjs';

const STORAGE_KEY = 'bitfox.fengdu.v1';
const STEP = 1 / 20;
const symbols = {
  sound: '<path d="M11 5 6 9H3v6h3l5 4V5Zm4 4a4 4 0 0 1 0 6m3-8a7 7 0 0 1 0 10"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4V5Zm5 5 5 5m0-5-5 5"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 .3c0 2.3-3 2-3 4m0 3v.1"/>',
  fire: '<path d="M12 2c1 5-3 6-2 10 1 1 3 0 4-2 1 3 4 4 4 6a6 6 0 0 1-12 0c0-4 4-8 6-14Z"/>',
};
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${symbols[key]}</svg>`;
const element = id => document.getElementById(id);
const field = element('map');
const list = element('forts');
const dialog = element('field-dialog');
const painter = createPainter(element('tactics-view'));
const modalActions = new Map();
const ratioButtons = [...document.querySelectorAll('[data-ratio]')];
const reports = element('reports');

function readProgress() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const cleared = {};
    for (const chapter of CHAPTERS) {
      const seconds = data?.cleared?.[chapter.id];
      if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0) cleared[chapter.id] = seconds;
    }
    return { cleared, difficulty: Object.hasOwn(DIFFICULTIES, data?.difficulty) ? data.difficulty : 'standard', sound: data?.sound !== false };
  } catch {
    return { cleared: {}, difficulty: 'standard', sound: true };
  }
}

const progress = readProgress();
const audio = createSound(progress.sound);
function storeProgress() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); }
  catch { /* Play remains available when browser storage is disabled. */ }
}

const view = { selected: new Set(), highlightedEdges: new Set(), hovered: null, guide: null };
let match;
let chapterIndex = 0;
let gesture = null;
let inspectId = null;
let ratio = 0.75;
let speed = 1;
let lastEvent = 0;
let modalMode = null;
let toastUntil = 0;
let frameStamp = 0;
let lastRefresh = 0;
let inFrame = 0;
let frameCount = 0;
let tickCount = 0;
let fps = 60;
let fpsFrom = performance.now();
let markers = new Map();

function secondsLabel(seconds) {
  const time = Math.floor(seconds);
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;
}

function unlocked(index) {
  return index === 0 || Object.hasOwn(progress.cleared, CHAPTERS[index - 1].id);
}

function chapterMenu() {
  const menu = element('campaign');
  menu.replaceChildren(...CHAPTERS.map((chapter, index) => {
    const button = document.createElement('button');
    const isOpen = unlocked(index);
    const status = progress.cleared[chapter.id] === undefined ? (isOpen ? (index === chapterIndex ? '当前' : '可玩') : '未解锁') : '已攻克';
    button.type = 'button';
    button.className = 'chapter-button';
    button.disabled = !isOpen;
    button.setAttribute('aria-current', String(index === chapterIndex));
    button.innerHTML = `<img src="./assets/${chapter.id}.webp" loading="lazy" alt=""><span>${chapter.name}</span><small>${status}</small>`;
    button.addEventListener('click', () => {
      if (chapterIndex === index) return;
      if (match.phase === 'playing') confirmRestart(index, `前往${chapter.name}`);
      else startChapter(index);
    });
    return button;
  }));
}

function soundButton() {
  const button = element('sound');
  button.setAttribute('aria-pressed', String(audio.enabled));
  button.setAttribute('aria-label', audio.enabled ? '关闭声音' : '打开声音');
  button.innerHTML = icon(audio.enabled ? 'sound' : 'mute');
}

function startChapter(index) {
  if (!unlocked(index)) return;
  chapterIndex = index;
  match = createMatch(index, progress.difficulty, { seed: Math.floor(Math.random() * 4294967296) });
  modalMode = null;
  if (dialog.open) dialog.close();
  view.selected.clear();
  view.hovered = null;
  inspectId = null;
  gesture = null;
  view.guide = match.chapter.first;
  lastEvent = 0;
  tickCount = 0;
  inFrame = 0;
  element('field-toast').hidden = true;
  const chapter = match.chapter;
  element('map-art').style.backgroundImage = `url('./assets/${chapter.id}.webp')`;
  element('chapter-title').textContent = chapter.name;
  element('chapter-description').textContent = chapter.description;
  element('terrain').textContent = chapter.terrain;
  const original = document.createElement('li');
  original.textContent = '沿道路夺下所有朱军城池。';
  reports.replaceChildren(original);
  markers = new Map();
  list.replaceChildren(...Object.values(match.forts).map(fort => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fort';
    button.dataset.fort = fort.id;
    button.id = `fort-${fort.id}`;
    button.style.left = `${100 * fort.x / FIELD.width}%`;
    button.style.top = `${100 * fort.y / FIELD.height}%`;
    button.innerHTML = `<span class="fort-count" aria-hidden="true"></span><span class="fort-name" aria-hidden="true">${fort.name}</span>`;
    button.addEventListener('click', event => {
      if (event.detail === 0) tapFort(fort.id, event.shiftKey);
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) hoverFort(fort.id);
    });
    button.addEventListener('blur', () => hoverFort(null));
    markers.set(fort.id, button);
    return button;
  }));
  painter.setChapter(match);
  drawDoctrines();
  chapterMenu();
  updateHud();
}

function hoverFort(id) {
  if (view.hovered === id) return;
  view.hovered = id;
  updateSelection();
}

function updateSelection() {
  for (const id of view.selected) if (match.forts[id].owner !== SIDE.player) view.selected.delete(id);
  for (const [id, button] of markers) {
    if (match.forts[id].owner === SIDE.player) button.setAttribute('aria-pressed', String(view.selected.has(id)));
    else button.removeAttribute('aria-pressed');
    button.classList.toggle('is-target', id === view.hovered && view.selected.size > 0 && !view.selected.has(id));
  }
  view.highlightedEdges.clear();
  const inspected = view.hovered ?? inspectId;
  const focused = match.forts[inspected];
  const count = view.selected.size;
  if (count) {
    let troops = 0;
    for (const id of view.selected) {
      troops += Math.floor(reserve(match.forts[id]) * ratio);
      const journey = view.hovered && route(match, id, view.hovered, SIDE.player);
      if (journey) {
        for (let i = 1; i < journey.path.length; i += 1) {
          view.highlightedEdges.add(match.links[journey.path[i - 1]].get(journey.path[i]).id);
        }
      } else if (!view.hovered || view.selected.has(view.hovered)) {
        for (const edge of match.links[id].values()) view.highlightedEdges.add(edge.id);
      }
    }
    const ratioLabel = `${ratio * 100}%`;
    element('order-title').textContent = `已选 ${count} 城 · ${troops} 兵`;
    const orderHint = view.guide ? `点${match.forts[view.guide].name}派兵` : `出兵 ${ratioLabel}，点目标下令`;
    element('order-detail').textContent = focused && !view.selected.has(focused.id) ? `${focused.name} · ${FORT_KINDS[focused.kind].title} · ${reserve(focused)} 守军` : orderHint;
  } else if (focused) {
    element('order-title').textContent = `${focused.name} · ${FORT_KINDS[focused.kind].title}`;
    element('order-detail').textContent = FORT_KINDS[focused.kind].tip;
  } else {
    element('order-title').textContent = '选城派兵';
    element('order-detail').textContent = view.guide ? `点青军城池，再点${match.forts[view.guide].name}` : '可滑过多座己方城池';
  }
}

function updateHud() {
  let jade = 0;
  let red = 0;
  for (const fort of Object.values(match.forts)) {
    if (fort.owner === SIDE.player) jade += 1;
    if (fort.owner === SIDE.enemy) red += 1;
    const button = markers.get(fort.id);
    const troops = reserve(fort);
    const owner = fort.owner === SIDE.player ? '青军' : fort.owner === SIDE.enemy ? '朱军' : '未占领';
    const headline = `${fort.name}，${owner}，${troops} 守军`;
    button.dataset.owner = String(fort.owner);
    if (button.getAttribute('aria-label') !== headline) {
      button.setAttribute('aria-label', headline);
      button.querySelector('.fort-count').textContent = troops;
    }
    button.title = `${FORT_KINDS[fort.kind].title} · ${FORT_KINDS[fort.kind].tip}`;
  }
  element('jade-count').textContent = jade;
  element('red-count').textContent = red;
  element('clock').textContent = secondsLabel(match.time);
  view.guide = match.phase === 'ready' ? match.chapter.first : null;
  const lit = match.flameUntil > match.time;
  const flameButton = element('signal');
  element('flames').textContent = lit ? `${Math.ceil(match.flameUntil - match.time)}s` : match.flames;
  flameButton.disabled = lit || match.flames < 1 || match.phase !== 'playing';
  flameButton.classList.toggle('is-lit', lit);
  element('pause').disabled = match.phase !== 'playing';
  updateSelection();
}

function toast(message, duration = 2100) {
  const label = element('field-toast');
  label.textContent = message;
  label.hidden = false;
  toastUntil = performance.now() + duration;
}

function entry(message, owner = SIDE.neutral) {
  const row = document.createElement('li');
  row.dataset.side = String(owner);
  row.textContent = `${secondsLabel(match.time)}  ${message}`;
  reports.prepend(row);
  while (reports.children.length > 4) reports.lastElementChild.remove();
}

function giveOrder(target) {
  if (dialog.open || match.result || view.selected.size === 0) return false;
  audio.activate();
  const sent = dispatch(match, view.selected, target, ratio);
  if (!sent.sent) {
    const reachable = [...view.selected].some(id => route(match, id, target, SIDE.player));
    toast(reachable ? '这批守军不足以出城' : '先占领通往目标的城池');
    return false;
  }
  audio.cue('order');
  view.selected.clear();
  view.hovered = null;
  inspectId = null;
  updateHud();
  return true;
}

function tapFort(id, extend = false) {
  if (!id || dialog.open || match.result) return;
  audio.activate();
  const fort = match.forts[id];
  inspectId = id;
  if (fort.owner === SIDE.player && (extend || !view.selected.size || view.selected.has(id))) {
    if (view.selected.has(id)) view.selected.delete(id);
    else view.selected.add(id);
  } else if (view.selected.size) giveOrder(id);
  else toast(`${fort.name} · ${FORT_KINDS[fort.kind].title}`);
  updateSelection();
}

function fortAt(x, y) {
  return document.elementFromPoint(x, y)?.closest('.fort')?.dataset.fort ?? null;
}

function sweep(x, y) {
  const start = gesture;
  const dx = x - start.x;
  const dy = y - start.y;
  const samples = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 16));
  for (let i = 1; i <= samples; i += 1) {
    const id = fortAt(start.x + dx * i / samples, start.y + dy * i / samples);
    if (id && match.forts[id].owner === SIDE.player) view.selected.add(id);
  }
  start.x = x;
  start.y = y;
}

function followGesture(event, capture) {
  if (!gesture.moved && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 8) {
    gesture.moved = true;
    if (capture) field.setPointerCapture(event.pointerId);
    if (gesture.id && match.forts[gesture.id].owner === SIDE.player) view.selected.add(gesture.id);
  }
  if (gesture.moved) sweep(event.clientX, event.clientY);
}

field.addEventListener('pointerdown', event => {
  if (event.target.closest('#speed') || dialog.open || match.result || event.button !== 0 || gesture) return;
  gesture = { pointer: event.pointerId, id: fortAt(event.clientX, event.clientY), x: event.clientX, y: event.clientY, moved: false, shift: event.shiftKey };
  audio.activate();
});

field.addEventListener('pointermove', event => {
  const id = fortAt(event.clientX, event.clientY);
  if (gesture?.pointer === event.pointerId) followGesture(event, true);
  hoverFort(id);
  if (gesture?.moved) updateSelection();
});

function endGesture(event) {
  if (gesture?.pointer !== event.pointerId) return;
  followGesture(event, false);
  const { moved, shift } = gesture;
  const target = fortAt(event.clientX, event.clientY);
  gesture = null;
  if (field.hasPointerCapture(event.pointerId)) field.releasePointerCapture(event.pointerId);
  if (!moved && target) tapFort(target, shift);
  else if (moved && target && !view.selected.has(target)) giveOrder(target);
  else if (!moved) {
    view.selected.clear();
    inspectId = null;
    updateSelection();
  }
}
field.addEventListener('pointerup', endGesture);
field.addEventListener('pointercancel', event => {
  if (gesture?.pointer === event.pointerId) gesture = null;
  hoverFort(null);
});
field.addEventListener('pointerleave', event => {
  if (gesture?.pointer === event.pointerId && !gesture.moved) gesture = null;
  hoverFort(null);
});

function showDialog(mode, title, body, actions = []) {
  modalMode = mode;
  modalActions.clear();
  const titleNode = document.createElement('h2');
  titleNode.id = 'dialog-title';
  titleNode.textContent = title;
  const bodyNode = document.createElement('div');
  bodyNode.innerHTML = body;
  dialog.replaceChildren(titleNode, bodyNode);
  if (actions.length) {
    const footer = document.createElement('div');
    footer.className = 'dialog-actions';
    for (const [index, action] of actions.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = action.label;
      button.className = action.primary ? 'primary' : '';
      button.dataset.action = String(index);
      modalActions.set(String(index), action.run);
      footer.append(button);
    }
    dialog.append(footer);
  }
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('.primary, .doctrine-card, .dialog-actions button')?.focus();
}

const dismiss = () => dialog.close();
const continueAction = { label: '回到战场', run: dismiss, primary: true };

function confirmRestart(index = chapterIndex, title = '重开本局') {
  if (match.phase !== 'playing') return startChapter(index);
  showDialog('restart', title, '<p>本局将结束，已解锁的战图会保留。</p>', [
    { label: '返回', run: dismiss }, { label: title, run: () => startChapter(index), primary: true },
  ]);
}

function drawDoctrines() {
  element('doctrine-count').textContent = `${match.doctrines.length} / 3`;
  element('draft-note').hidden = match.doctrines.length === 3;
  const list = element('doctrines');
  list.replaceChildren(...match.doctrines.map(id => {
    const card = DOCTRINES[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'doctrine-stamp';
    button.innerHTML = `<b aria-hidden="true">${card.mark}</b>${card.name}`;
    button.title = card.text;
    button.addEventListener('click', () => showDialog('info', card.name, `<p>${card.text}</p>`, [continueAction]));
    return button;
  }));
}

function presentDraft() {
  showDialog('draft', '选一条军略', `<p>选中后立即生效，持续到本局结束。</p><div class="doctrine-options">${match.offer.map(id => {
    const card = DOCTRINES[id];
    return `<button class="doctrine-card" type="button" data-card="${id}"><span class="card-seal" aria-hidden="true">${card.mark}</span><span><strong>${card.name}</strong><small>${card.category}</small><span class="card-text">${card.text}</span></span></button>`;
  }).join('')}</div>`);
}

function chooseCard(id) {
  if (!takeDoctrine(match, id)) return false;
  audio.cue('doctrine');
  entry(`启用军略「${DOCTRINES[id].name}」`, SIDE.player);
  drawDoctrines();
  dismiss();
  return true;
}

function resultPopup(result) {
  const win = result === 'win';
  const chapter = match.chapter;
  const next = chapterIndex + 1;
  if (win) {
    progress.cleared[chapter.id] = Math.min(match.time, progress.cleared[chapter.id] ?? Infinity);
    storeProgress();
    chapterMenu();
  }
  audio.cue(result);
  const buttons = [{ label: win ? '再战本图' : '重新布阵', run: () => startChapter(chapterIndex), primary: !win || next >= CHAPTERS.length }];
  if (win && next < CHAPTERS.length) buttons.push({ label: `进军${CHAPTERS[next].name}`, run: () => startChapter(next), primary: true });
  showDialog('result', win ? `${chapter.name}已攻克` : '青军失守', `<p>${win ? '朱军城池已全部攻克。' : '青军已无城可守。'}</p><div class="result-stats"><span>用时 ${secondsLabel(match.time)}</span><span>夺城 ${match.captured.size}</span><span>失城 ${match.lost}</span></div>`, buttons);
}

function handleEvents(current) {
  for (const event of match.events) {
    if (event.id <= lastEvent) continue;
    lastEvent = event.id;
    painter.impact(event, match, current);
    if (event.type === 'capture') {
      const player = event.owner === SIDE.player;
      const place = match.forts[event.fort];
      const label = `${player ? '青军' : '朱军'}夺下${place.name}`;
      entry(label, event.owner);
      toast(label);
      audio.cue(player ? 'capture' : 'alarm');
    } else if (event.type === 'clash') {
      audio.cue('clash');
    } else if (event.type === 'repel' && event.owner === SIDE.player) {
      entry(`${match.forts[event.fort].name}攻城受阻`);
    } else if (event.type === 'draft') {
      presentDraft();
    } else if (event.type === 'win' || event.type === 'loss') {
      resultPopup(event.type);
    }
  }
}

dialog.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.card) chooseCard(button.dataset.card);
  else modalActions.get(button.dataset.action)?.();
});
dialog.addEventListener('cancel', event => {
  if (modalMode === 'draft') event.preventDefault();
});
dialog.addEventListener('close', () => {
  if (!dialog.open) modalMode = null;
  element('pause').setAttribute('aria-pressed', 'false');
});

function selectRatio(value) {
  ratio = value;
  for (const button of ratioButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.ratio) === ratio));
  updateSelection();
}

function pauseMatch() {
  if (modalMode === 'pause') return dismiss();
  if (match.phase !== 'playing' || dialog.open) return;
  element('pause').setAttribute('aria-pressed', 'true');
  showDialog('pause', '战场暂停', `<p>${match.chapter.name} · ${secondsLabel(match.time)}</p>`, [continueAction]);
}

for (const node of document.querySelectorAll('[data-symbol]')) node.innerHTML = icon(node.dataset.symbol);
for (const button of ratioButtons) button.addEventListener('click', () => selectRatio(Number(button.dataset.ratio)));
element('sound').addEventListener('click', () => {
  progress.sound = audio.toggle();
  soundButton();
  storeProgress();
});
element('pause').addEventListener('click', pauseMatch);
element('speed').addEventListener('click', () => {
  speed = speed === 1 ? 2 : 1;
  element('speed').textContent = `${speed}×`;
});
element('signal').addEventListener('click', () => {
  audio.activate();
  if (signal(match)) {
    audio.cue('signal');
    toast('烽火已燃 · 全军加速');
    updateHud();
  }
});
element('restart').addEventListener('click', () => confirmRestart());
element('difficulty').value = progress.difficulty;
element('difficulty').addEventListener('change', event => {
  progress.difficulty = event.target.value;
  storeProgress();
  if (match.phase === 'ready') startChapter(chapterIndex);
  else toast('难度会在下一局生效');
});
element('help').addEventListener('click', () => showDialog('help', '如何派兵', `<ol class="help-text">
  <li>点一座青军城池，再点目标出兵。滑过多座青军城池，可一同调兵。</li>
  <li>半、众、全分别派出 50%、75%、100% 的守军。点另一座友城可以增援。</li>
  <li>只可经过青军城池，敌我队伍在同一条路相向而行时会交锋。</li>
  <li>占住粮寨可加快征兵，驿站可加快全军。燃烽消耗 1 点烽火，夺下两座新城补 1 点。</li>
  <li>消灭地图上的朱军城池以解锁下一图。键盘可用 Tab、回车发兵，Shift 选多城，P 暂停。</li>
</ol>`, [continueAction]));
document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() === 'p' && !event.repeat) pauseMatch();
  if (event.key === ' ' && !event.target.closest('button,select,a,input')) {
    event.preventDefault();
    pauseMatch();
  }
  if (dialog.open) return;
  if (['1', '2', '3'].includes(event.key)) selectRatio([0.5, 0.75, 1][Number(event.key) - 1]);
  if (event.key === 'Escape') {
    view.selected.clear();
    inspectId = null;
    hoverFort(null);
    updateSelection();
  }
});

startChapter(0);
soundButton();

function frame(current) {
  const elapsed = frameStamp ? Math.min((current - frameStamp) / 1000, 0.12) : 0;
  frameStamp = current;
  const playing = match.phase === 'playing' && !dialog.open && !document.hidden;
  if (playing) {
    inFrame += elapsed * speed;
    while (inFrame >= STEP && !match.result && !match.offer.length) {
      step(match, STEP);
      inFrame -= STEP;
      tickCount += 1;
    }
  } else {
    inFrame = 0;
  }
  handleEvents(current);
  painter.render(match, view, current);
  audio.tick(playing);
  if (!element('field-toast').hidden && current > toastUntil) element('field-toast').hidden = true;
  if (current - lastRefresh > 120) {
    lastRefresh = current;
    updateHud();
  }
  frameCount += 1;
  if (current - fpsFrom > 900) {
    fps = Math.round(frameCount / ((current - fpsFrom) / 1000));
    fpsFrom = current;
    frameCount = 0;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__omGame = {
  getState() {
    const focus = match.forts[view.selected.values().next().value] ?? Object.values(match.forts).find(site => site.owner === SIDE.player);
    return {
      selfId: 'player-1', players: { 'player-1': { connected: true, x: focus?.x ?? 0, y: focus?.y ?? 0, z: 0 } },
      chapter: match.chapter.id, phase: match.phase, time: match.time, result: match.result,
      forts: Object.values(match.forts).map(fort => ({ id: fort.id, owner: fort.owner, troops: reserve(fort), x: fort.x, y: fort.y })),
      parties: match.armies.map(army => ({ owner: army.owner, from: army.from, to: army.to, final: army.final, progress: army.progress, troops: army.troops })),
      selected: [...view.selected], doctrines: [...match.doctrines], offer: [...match.offer], flames: match.flames,
      cleared: Object.keys(progress.cleared), currentModal: modalMode,
    };
  },
  getStats: () => ({ fps, drawCalls: painter.getDrawCalls(), triangles: 0, entities: Object.keys(match.forts).length + match.armies.length, tick: tickCount }),
  sendAction(action) {
    if (action?.type === 'select') return tapFort(action.id, action.extend);
    if (action?.type === 'order') return giveOrder(action.target);
    if (action?.type === 'doctrine') return chooseCard(action.id);
    return false;
  },
  runSelfTests() {
    const sample = createMatch(chapterIndex, progress.difficulty, { aiEnabled: false });
    return { ok: sample.edges.size > 0 && sample.phase === 'ready', phase: match.phase };
  },
};
