(function () {
  'use strict';

  const rules = globalThis.InkPassRules;
  const sound = globalThis.InkPassSound;
  const { create, cells, formIndex, GILDED_FORM_OFFSET, WIDTH, HEIGHT } = globalThis.InkPassField;
  const { KINDS, MARKS, CORES, GEAR, RELICS, GILDED, SOUL_CAP, CHAPTERS, chapterFor, waveFor, ENEMIES, MAX_GATE, TICKS, PROMOTION_XP,
    CORE_AFTER, DIFFICULTY_PRESETS, DIFFICULTY_LIMITS } = rules;
  const $ = id => document.getElementById(id);
  const game = $('game');
  const panel = $('panel');
  const arrivalTray = $('arrival-tray');
  const commandDock = $('work-command');
  const warnings = $('battle-warnings');
  const ending = $('ending');
  const cover = $('cover');
  const sheet = $('sheet');
  const beat = $('beat');
  const fight = $('fight');
  const field = create($('stage'), sound.cue);
  const columns = ['左侧', '居中', '右侧'];
  const modes = ['reel', 'army', 'gear'];
  const tabs = Object.fromEntries(modes.map(mode => [mode, $('tab-' + mode)]));
  const seedQuery = new URLSearchParams(location.search).get('seed');
  const fixedSeed = /^\d+$/.test(seedQuery ?? '') ? Number(seedQuery) >>> 0 : null;
  const saveKey = 'ink-pass-wudu-stage-v1';
  const difficultyKey = 'ink-pass-wudu-difficulty-v1';
  const openingKey = 'ink-pass-wudu-opening-v1';
  const clearKey = id => 'ink-pass-chapter-clear-' + id;
  const saveOwner = nextSeed() + '-' + nextSeed();
  const difficultyNames = { easy: '轻松', fast: '快节奏', hard: '挑战' };
  let lastPersisted = null;
  let lastSavedTick = 0;
  let difficultyChoice = readDifficulty();
  let savedRun = readRun();
  let firstWavePlayed = readOpening();
  const clearedChapters = new Set(CHAPTERS.filter(chapter => readClear(chapter.id)).map(chapter => chapter.id));
  let state = rules.createGame(fixedSeed ?? nextSeed(), { difficulty: difficultyChoice });
  let screen = 'cover';
  let sheetKind = null;
  let speed = 1;
  let mode = 'reel';
  let selection = null;
  let target = null;
  let choosePath = false;
  let notice = '';
  let rolling = false;
  let rollMotion = null;
  let surgeRevealUntil = 0;
  let closingBattle = null;
  let beatTimer;
  let spotlightTimer;
  let soundOn = false;
  let clock = 0;
  let accumulator = 0;
  let previousFrame = 0;
  let fps = 60;
  const reelView = globalThis.InkPassReel.create({
    onAction: apply,
    onStop: () => sound.cue('reel-stop'),
    onNear: () => sound.cue('near-line'),
    onFinish: finishReel,
  });

  function nextSeed() {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }

  function decodeRun(raw) {
    const snapshot = JSON.parse(raw);
    const run = snapshot?.state;
    if (!run || !['prepare', 'reward', 'battle'].includes(run.phase) || !Number.isInteger(run.wave)
      || (run.chapter != null && !CHAPTERS.some(chapter => chapter.id === run.chapter)) || !waveFor(run)
      || !Array.isArray(run.army) || run.army.length !== 6
      || !Array.isArray(run.waiting) || !Array.isArray(run.inventory) || !Array.isArray(run.reports)
      || !Array.isArray(run.cores)) return null;
    if (run.phase === 'battle') {
      const battle = run.battle;
      if (!Array.isArray(battle?.queue) || !Array.isArray(battle?.enemies) || !Array.isArray(battle?.defenders)) return null;
      // Active enemies and their original queue entries share one combat record.
      const active = new Map(battle.enemies.map(enemy => [enemy.id, enemy]));
      battle.queue = battle.queue.map(enemy => active.get(enemy.id) ?? enemy);
    }
    return snapshot;
  }

  function readRun() {
    try {
      lastPersisted = localStorage.getItem(saveKey);
      const run = decodeRun(lastPersisted);
      if (run) return run;
    } catch { /* Try the older tab-local save. */ }
    try {
      const raw = sessionStorage.getItem(saveKey);
      const run = decodeRun(raw);
      if (run) {
        try {
          localStorage.setItem(saveKey, raw);
          lastPersisted = raw;
          sessionStorage.removeItem(saveKey);
        } catch { /* Keep the tab-local snapshot if persistent storage is unavailable. */ }
      }
      return run;
    } catch {
      return null;
    }
  }

  function readOpening() {
    try { return localStorage.getItem(openingKey) === '1'; }
    catch { return false; }
  }

  function readClear(id) {
    try { return localStorage.getItem(clearKey(id)) === '1'; }
    catch { return false; }
  }

  function unlocked(index) {
    return index === 0 || clearedChapters.has(CHAPTERS[index - 1].id);
  }

  function frontier() {
    return CHAPTERS.find((chapter, index) => unlocked(index) && !clearedChapters.has(chapter.id)) ?? CHAPTERS.at(-1);
  }

  function recordClear() {
    const { id } = chapterFor(state);
    if (clearedChapters.has(id)) return;
    clearedChapters.add(id);
    try { localStorage.setItem(clearKey(id), '1'); }
    catch { /* The unlocked chapter is available for the current session. */ }
  }

  function readDifficulty() {
    try {
      return rules.normalizeDifficulty(JSON.parse(localStorage.getItem(difficultyKey)));
    } catch {
      return rules.normalizeDifficulty();
    }
  }

  function rememberRun({ takeOver = false } = {}) {
    if (screen !== 'play') return;
    lastSavedTick = state.ticks;
    if (state.phase === 'win') recordClear();
    if (!firstWavePlayed && state.reports.length) {
      firstWavePlayed = true;
      try { localStorage.setItem(openingKey, '1'); }
      catch { /* The current session still remembers the completed introduction. */ }
    }
    savedRun = ['win', 'loss'].includes(state.phase) ? null : { state: structuredClone(state), speed };
    const encoded = savedRun ? JSON.stringify({ ...savedRun, owner: saveOwner }) : null;
    try {
      // A tab closing after another tab starts a run must leave the newer save in place.
      if (takeOver || localStorage.getItem(saveKey) === lastPersisted) {
        if (encoded) localStorage.setItem(saveKey, encoded);
        else localStorage.removeItem(saveKey);
        lastPersisted = encoded;
      }
    } catch {
      try {
        if (encoded) sessionStorage.setItem(saveKey, encoded);
        else sessionStorage.removeItem(saveKey);
      } catch { /* The in-memory checkpoint remains available from the cover. */ }
      return;
    }
    try { sessionStorage.removeItem(saveKey); }
    catch { /* Persistent storage already holds the checkpoint. */ }
  }

  function el(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function glyph(name) {
    const node = el('span', 'ui-icon icon-' + name);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function gearEmblem(key) {
    const emblem = el('span', 'gear-emblem');
    emblem.dataset.gear = key;
    emblem.append(glyph(GEAR[key].icon ?? 'kit'));
    return emblem;
  }

  function describe(node, label) {
    node.setAttribute('aria-label', label);
    node.title = label;
  }

  function metric(icon, value, label) {
    const node = el('span', 'ui-metric');
    node.title = label;
    node.append(glyph(icon), el('span', 'ui-sr-only', label + ' '), el('b', '', String(value)));
    return node;
  }

  function setIcon(node, icon, label) {
    node.replaceChildren(glyph(icon));
    describe(node, label);
  }

  function button(id, label, onClick, options = {}) {
    const node = el('button', options.className || 'small-button', label);
    node.id = id;
    node.type = 'button';
    node.disabled = Boolean(options.disabled);
    if (options.pressed !== undefined) node.setAttribute('aria-pressed', String(options.pressed));
    if (onClick) node.addEventListener('click', onClick);
    return node;
  }

  function card(id, title, details, onClick, disabled = false) {
    const node = button(id, undefined, onClick, { className: 'item', disabled });
    node.append(el('strong', '', title), el('span', '', details));
    return node;
  }

  function openSheet(kind, title, content) {
    sheetKind = kind;
    $('sheet-title').textContent = title;
    $('sheet-content').replaceChildren(...content);
    const close = $('sheet-close');
    close.hidden = kind === 'reward';
    if (kind === 'pause-guide') {
      close.textContent = '←';
      describe(close, '返回');
    } else setIcon(close, 'cross', '关闭');
    if (!sheet.open) sheet.showModal();
    else if (!close.hidden) close.focus({ preventScroll: true });
  }

  function closeSheet() {
    sheetKind = null;
    if (sheet.open) sheet.close();
    previousFrame = 0;
  }

  function sectionNote(title, lines) {
    const note = el('div', 'brief-card');
    note.append(el('h3', '', title));
    for (const line of lines) note.append(el('p', '', line));
    return note;
  }

  function matchingDifficulty(settings) {
    return Object.keys(DIFFICULTY_PRESETS).find(key => Object.keys(DIFFICULTY_LIMITS)
      .every(field => DIFFICULTY_PRESETS[key][field] === settings[field]));
  }

  function showDifficulty() {
    const draft = { ...difficultyChoice };
    const presets = el('div', 'difficulty-presets');
    const fields = el('div', 'difficulty-fields');
    const controls = {};
    const choices = {};

    function refresh() {
      const selected = matchingDifficulty(draft);
      for (const [key, choice] of Object.entries(choices)) choice.setAttribute('aria-pressed', String(key === selected));
      for (const [key, { input, output, suffix }] of Object.entries(controls)) {
        if (input.valueAsNumber !== draft[key]) input.value = draft[key];
        output.value = draft[key] + suffix;
        input.setAttribute('aria-valuetext', output.value);
      }
    }

    for (const [key, name] of Object.entries(difficultyNames)) {
      const choice = button('difficulty-' + key, name, () => {
        Object.assign(draft, DIFFICULTY_PRESETS[key]);
        refresh();
      });
      choices[key] = choice;
      presets.append(choice);
    }
    for (const [key, label, icon, suffix] of [
      ['hp', '敌军生命', 'heart', '%'], ['damage', '敌军伤害', 'strike', '%'],
      ['gold', '开局金币', 'coin', ''], ['assist', '空盘补线', 'dice', '%'],
    ]) {
      const row = el('div', 'difficulty-field');
      const input = el('input');
      input.id = 'difficulty-' + key;
      input.type = 'range';
      Object.assign(input, DIFFICULTY_LIMITS[key]);
      const caption = el('label');
      caption.htmlFor = input.id;
      caption.append(glyph(icon), label);
      const output = el('output');
      output.setAttribute('for', input.id);
      output.setAttribute('aria-hidden', 'true');
      controls[key] = { input, output, suffix };
      input.addEventListener('input', () => {
        draft[key] = input.valueAsNumber;
        refresh();
      });
      row.append(caption, output, input);
      fields.append(row);
    }
    refresh();
    const applyDifficulty = button('difficulty-apply', '应用到新一局', () => {
      difficultyChoice = rules.normalizeDifficulty(draft);
      try {
        localStorage.setItem(difficultyKey, JSON.stringify(difficultyChoice));
      } catch { /* The choice still applies while this page is open. */ }
      closeSheet();
      renderDifficultyButton();
    }, { className: 'primary' });
    openSheet('difficulty', '难度设置', [presets, fields,
      el('p', 'difficulty-note', '首转必成线。之后遇到空盘时，按设定概率尝试补成一线。'), applyDifficulty]);
  }

  function renderDifficultyButton() {
    const preset = matchingDifficulty(difficultyChoice);
    const control = $('difficulty');
    control.dataset.tuned = String(preset !== 'fast');
    describe(control, '难度设置 · ' + (difficultyNames[preset] ?? '自定义'));
  }

  function showGuide(fromPause = false) {
    const faster = !fromPause || state.fastPlay === true;
    const controls = el('div', 'guide-controls');
    for (const [icon, label] of [['dice', '转符'], ['army', '守军'], ['kit', '军备'], ['flag', '迎敌'], ['seal', '军略']]) {
      const item = el('span', 'guide-control');
      item.append(glyph(icon), label);
      controls.append(item);
    }
    const tips = [
      sectionNote('转符与拨符', ['横、竖、斜连三个同纹就出兵。空盘后每波可上下拨一列。',
        faster ? '三次付费整盘连中后，送一次免费转符。' : '一列整体移一格，另一端随机补进新符。']),
      sectionNote('入阵和培养', ['拖新兵入阵或培养守军。拖已上阵的守军可以移位或互换。', '积满两格经验即可转职。山水相邻增盾，风助火威提升溅射。']),
      sectionNote('军略与重彩', ['解锁军略后可累计装三件。空转和吞噬积墨魂，可点化岩卫或焰师。',
        faster ? '第二波起每波能急转一次。连线后，有空位就补兵，满阵则加盾并反击在场敌军。' : '后两波可急转一次，连线后有空位就补兵，满阵为关门加盾。']),
    ];
    openSheet(fromPause ? 'pause-guide' : 'guide', '守关说明', [controls, ...tips]);
  }

  function showPause() {
    rememberRun();
    const actions = el('div', 'sheet-options');
    actions.append(button('unpause', '继续守关', closeSheet, { className: 'primary' }),
      button('pause-help', '守关说明', () => showGuide(true)),
      button('back-to-cover', '返回封面', showCover));
    const wave = closingBattle?.wave ?? state.wave;
    openSheet('pause', '暂歇', [el('p', '', chapterFor(state).name + ' · 第 ' + wave + ' 波 · ' + waveFor(state, wave).name), actions]);
  }

  function showChapters() {
    const cards = CHAPTERS.map((chapter, index) => {
      const available = unlocked(index);
      const completed = clearedChapters.has(chapter.id);
      const shot = el('img', 'chapter-image');
      shot.src = chapter.image;
      shot.alt = '';
      const info = el('span', 'chapter-intro');
      const heading = el('span', 'chapter-heading');
      heading.append(el('strong', '', chapter.name), el('span', 'chapter-status', completed ? '已守住' : available ? '可挑战' : '未解锁'));
      info.append(heading, el('span', 'chapter-detail', available
        ? chapter.waves.length + ' 波 · ' + chapter.note : '守住' + CHAPTERS[index - 1].name + '后解锁'));
      const choice = button('chapter-' + chapter.id, undefined, () => startChapter(chapter), {
        className: 'chapter-card', disabled: !available,
      });
      choice.append(shot, info);
      return choice;
    });
    openSheet('chapters', '守关图', cards);
  }

  function showCoreChoices() {
    const offered = rules.coreOffer(state);
    const choices = el('div', 'sheet-options stratagem-choices');
    for (const key of offered) {
      const core = CORES[key];
      choices.append(card('core-' + key, core.name, core.detail, () => {
        if (apply({ type: 'core', key })) closeSheet();
      }));
    }
    const toolbar = el('div', 'stratagem-tools');
    if (offered.length && !state.coreRefreshes?.[state.cores.length]) {
      const refresh = button('refresh-core', undefined, () => {
        if (!apply({ type: 'refresh-core' })) return;
        showCoreChoices();
        $('core-' + rules.coreOffer(state)[0])?.focus({ preventScroll:true });
      }, { className:'small-button refresh-core', disabled:!rules.canRefreshCore(state) });
      refresh.append(el('span', '', '换两张'), metric('drop', 1, '消耗 1 点墨魂'));
      describe(refresh, '换两张军略，消耗 1 点墨魂');
      toolbar.append(refresh);
    }
    toolbar.append(button('show-rune-bag', '符袋', showRuneBag, {className:'small-button'}),
      button('show-inscriptions', '刻印册', showInscriptions, {className:'small-button'}));
    const active = state.cores.map(key => sectionNote(CORES[key].name, [CORES[key].detail]));
    const summary = el('p', '', '军略 ' + state.cores.length + '/3');
    openSheet('core', offered.length ? '选择军略' : '已装备军略',
      [summary, toolbar, ...(offered.length ? [choices] : []), ...active]);
  }

  function showRuneBag() {
    const weights = rules.runeWeights(state, state.excludedRune ?? null);
    const sum = Object.values(weights).reduce((total, weight) => total + weight, 0);
    const list = el('div', 'rune-bag');
    for (const [kind, weight] of Object.entries(weights)) {
      const row = el('div', 'rune-bag-line');
      const chance = weight / sum;
      const bar = el('progress', 'rune-bag-chance');
      bar.max = 1;
      bar.value = chance;
      bar.setAttribute('aria-label', KINDS[kind].glyph + '符落符概率');
      row.append(el('strong', '', KINDS[kind].glyph), bar, el('span', '', (chance * 100).toFixed(1) + '%'));
      list.append(row);
    }
    openSheet('rune-bag', '下一转符袋', [el('p', '', '每个新落符格的基础概率。留列会保留现有符纹。'), list,
      button('core-back', '返回军略', showCoreChoices, {className:'small-button'})]);
  }

  function showInscriptions() {
    const list = el('div', 'inscription-list');
    for (const mark of Object.values(MARKS)) {
      const row = el('div', 'inscription-entry');
      row.append(el('strong', '', mark.name), el('span', '', mark.detail));
      list.append(row);
    }
    openSheet('inscriptions', '刻印册', [el('p', '', '招募时获得，吞噬时可以选择继承。'), list,
      button('core-back', '返回军略', showCoreChoices, {className:'small-button'})]);
  }

  function showSoul() {
    const cards = el('div', 'sheet-options');
    state.army.forEach((unit, cell) => {
      if (!rules.canGild(state, cell)) return;
      const upgraded = { ...unit, grade: 'gilded' };
      const choice = card('gild-' + cell, '点化 ' + nameOf(upgraded), positionOf(cell) + ' · ' + GILDED[unit.kind].detail, () => {
        if (apply({ type: 'gild', cell })) closeSheet();
      });
      choice.classList.add('promotion-card');
      choice.prepend(unitPortrait(upgraded));
      cards.append(choice);
    });
    const details = [el('p', '', '墨魂 ' + state.soul + '/' + SOUL_CAP + '。整盘空转与每波首次消耗吞噬材料可积墨魂。'),
      el('p', '', '墨魂集满可将一名岩卫或焰师点化为重彩。')];
    if (cards.childElementCount) details.push(cards);
    openSheet('soul', '墨魂点化', details);
  }

  function showReward() {
    const choices = el('div', 'sheet-options');
    for (const [key, relic] of Object.entries(RELICS)) {
      choices.append(card('relic-' + key, relic.name, relic.detail, () => {
        if (apply({ type: 'relic', key })) closeSheet();
      }));
    }
    openSheet('reward', '精锐已退', [el('p', '', '选一件遗物，助守' + chapterFor(state).name + '。'), choices]);
  }

  function nameOf(unit) {
    const kind = KINDS[unit.kind];
    const pathName = kind.paths[unit.path]?.name;
    if (unit.grade === 'gilded') return pathName ? '鎏金' + pathName : GILDED[unit.kind].name;
    return (unit.grade === 'scarlet' ? '朱印·' : '') + (pathName ?? kind.name);
  }

  function damageText(value) {
    return Number(value.toFixed(1));
  }

  function positionOf(cell) {
    return (cell < 3 ? '前排' : '后排') + columns[cell % 3];
  }

  function positionBenefit(unit, cell) {
    if (cell < 3) return unit.kind === 'mountain' ? '主动接敌' : '可提前出手';
    return unit.kind === 'mountain' ? '保护后排' : '扩大横向支援';
  }

  function unitAt(cell) {
    return state.army[cell];
  }

  function selectedCell() {
    return state.army.findIndex(unit => unit?.id === selection);
  }

  function selectedUnit() {
    return unitAt(selectedCell()) ?? state.waiting.find(unit => unit.id === selection);
  }

  function canTarget(cell) {
    if (target?.type === 'assign') return true;
    if (target?.type === 'feed') return Boolean(unitAt(cell) && unitAt(cell).id !== selection);
    if (target?.type === 'move') return cell !== selectedCell();
    if (target?.type === 'equip') return Boolean(unitAt(cell));
    return false;
  }

  function clearSelection() {
    selection = null;
    target = null;
    choosePath = false;
  }

  function selectArrival(unit = state.waiting[0]) {
    selection = unit?.id ?? null;
    target = unit ? { type: 'assign' } : null;
  }

  function chooseUnit(unit) {
    if (state.waiting.some(item => item.id === unit.id)) selectArrival(unit);
    else {
      selection = unit.id;
      target = null;
      mode = 'army';
    }
    choosePath = false;
    notice = '';
    render();
  }

  function previewFeed(cell) {
    target = { type: 'feed', cell, returnMode: target.returnMode ?? mode };
    mode = 'army';
    notice = '';
    panel.scrollTop = 0;
    render();
  }

  function handleSlot(cell) {
    if (state.phase !== 'prepare' || rolling) return;
    const unit = unitAt(cell);
    if (canTarget(cell)) {
      if (target.type === 'assign') {
        if (unit) previewFeed(cell);
        else apply({ type: 'deploy', id: selection, cell });
      }
      else if (target.type === 'move') apply({ type: 'move', from: selectedCell(), cell });
      else if (target.type === 'feed') previewFeed(cell);
      else if (target.type === 'equip') apply({ type: 'equip', id: target.id, cell });
      return;
    }
    if (target) {
      notice = '请选择标亮的阵位。';
      renderHint(true);
      return;
    }
    if (unit) chooseUnit(unit);
    else if (state.waiting.length === 1) {
      apply({ type: 'deploy', id: state.waiting[0].id, cell });
    } else {
      notice = state.waiting.length ? '先选一名新兵。' : '先转符招兵。';
      renderHint(true);
    }
  }

  const slotButtons = cells.map(({ x, y }, cell) => {
    const node = button('slot-' + cell, '', () => handleSlot(cell), { className: 'slot' });
    node.style.setProperty('--cell-x', x / WIDTH * 100 + '%');
    node.style.setProperty('--cell-y', (y - 6) / HEIGHT * 100 + '%');
    bindFieldDrag(node, { from: cell });
    $('slots').append(node);
    return node;
  });

  const gateWarning = el('span', 'gate-warning');
  gateWarning.append(glyph('enemy'), '敌军逼近关门');
  warnings.append(gateWarning);

  function trainingPips(unit) {
    const track = el('span', 'training-pips');
    track.setAttribute('aria-hidden', 'true');
    if (unit.path) track.classList.add('promoted');
    for (let pip = 1; pip <= PROMOTION_XP; pip++) {
      track.append(el('i', unit.xp >= pip ? 'learned' : ''));
    }
    return track;
  }

  function renderSlots(lesson) {
    slotButtons.forEach((node, cell) => {
      const unit = unitAt(cell);
      const active = Boolean(unit && unit.id === selection);
      const valid = canTarget(cell);
      const location = positionOf(cell);
      node.classList.toggle('occupied', Boolean(unit));
      node.classList.toggle('selected', active);
      node.classList.toggle('target', valid);
      node.classList.toggle('recipient', target?.type === 'feed' && target.cell === cell);
      node.toggleAttribute('data-recommended', lesson?.cell === cell);
      node.classList.toggle('scarlet', unit?.grade === 'scarlet');
      node.classList.toggle('gilded', unit?.grade === 'gilded');
      if (valid) node.dataset.target = target.type === 'assign' ? (unit ? 'train' : 'deploy')
        : target.type === 'feed' ? 'train' : target.type;
      else delete node.dataset.target;
      if (unit && state.phase === 'prepare') {
        node.dataset.kind = unit.kind;
        const profile = rules.combatProfile(state, cell);
        const kind = KINDS[unit.kind];
        const pathName = kind.paths[unit.path]?.name;
        const summary = el('span', pathName ? 'slot-summary specialized' : 'slot-summary');
        summary.append(el('strong', 'unit-rune', pathName ?? kind.glyph), metric('heart', profile.hp, '生命'));
        if (unit.xp) summary.append(trainingPips(unit));
        if (profile.gear) summary.append(glyph(GEAR[profile.gear].icon ?? 'kit'));
        node.replaceChildren(summary);
        describe(node, location + ' ' + nameOf(unit) + ' 生命 ' + profile.hp + ' 攻击 ' + damageText(profile.damage)
          + ' 经验 ' + unit.xp + (profile.gear ? ' 装备 ' + GEAR[profile.gear].name : '') + '。拖动可换位。');
      } else {
        node.textContent = '';
        describe(node, location + ' 空位');
      }
      node.setAttribute('aria-pressed', String(active));
      node.disabled = state.phase !== 'prepare' || rolling;
    });
  }

  function unitButton(id, unit, cell, onClick) {
    const profile = rules.combatProfile(state, cell, unit);
    const node = button(id, undefined, onClick, { className: 'unit-card', pressed: unit.id === selection });
    node.dataset.kind = unit.kind;
    node.classList.toggle('scarlet', unit.grade === 'scarlet');
    node.classList.toggle('gilded', unit.grade === 'gilded');
    const kind = KINDS[unit.kind];
    const tags = el('span', 'unit-tags');
    const name = kind.paths[unit.path]?.name ?? kind.name;
    tags.append(el('strong', 'unit-name', name));
    if (unit.grade !== 'plain') tags.append(glyph(unit.grade === 'gilded' ? 'gild' : 'rare'));
    if (unit.mark || unit.secondMark) tags.append(glyph('seal'));
    const stats = el('span', 'unit-metrics');
    stats.append(metric('heart', profile.hp, '生命'), metric('strike', damageText(profile.damage), '攻击'));
    const content = el('span', 'unit-card-content');
    content.append(tags, stats);
    node.append(content);
    describe(node, nameOf(unit) + ' · ' + kind.role + ' · 生命 ' + profile.hp + ' · 攻击 ' + damageText(profile.damage)
      + (unit.mark ? ' · 刻印 ' + MARKS[unit.mark].name : '')
      + (unit.secondMark ? ' · 副印 ' + MARKS[unit.secondMark].name : '')
      + (unit.xp ? ' · 经验 ' + unit.xp : '')
      + (cell >= 0 ? ' · ' + positionOf(cell) : ''));
    return node;
  }

  function feedOutcomes(donor, recipient, inherit = false) {
    const consumed = rules.feedResult(state, donor, recipient, { inherit });
    const retained = state.cores.includes('chain') && !donor.retained
      ? rules.feedResult(state, donor, recipient, { consumed: false, inherit }) : consumed;
    return { consumed, retained };
  }

  function inheritedMark(before, after) {
    if (after.secondMark && after.secondMark !== before.secondMark) return '副印·' + MARKS[after.secondMark].name;
    if (after.mark && after.mark !== before.mark) return MARKS[after.mark].name;
    return null;
  }

  function markDetails({ mark, secondMark }) {
    const lines = [];
    if (mark) lines.push('刻印·' + MARKS[mark].name + '  ' + MARKS[mark].detail);
    if (secondMark) lines.push('副印·' + MARKS[secondMark].name + '  ' + MARKS[secondMark].detail);
    return lines;
  }

  function valueRange(lower, upper) {
    return lower === upper ? String(upper) : lower + '–' + upper;
  }

  function bindFieldDrag(source, { from = null, recruit = null, item = null }) {
    let gesture;
    let suppressClick = false;
    const moving = from !== null;
    const gear = item ? GEAR[item.key] : null;
    const prompt = gear ? '拖到守军身上' : '拖到阵眼';
    if (!moving) source.classList.add(gear ? 'draggable-gear' : 'draggable-unit');

    function cellUnderPointer(event) {
      const cell = slotButtons.indexOf(document.elementFromPoint(event.clientX, event.clientY)?.closest('.slot'));
      return cell === from || (gear && !unitAt(cell)) ? -1 : cell;
    }

    function clearDrop(cell) {
      const slot = slotButtons[cell];
      if (!slot) return;
      slot.classList.remove('drop-aim');
      delete slot.dataset.dropAction;
      slot.querySelector('.drop-preview')?.remove();
    }

    function clearDrag(event, drop = false) {
      if (!gesture || event.pointerId !== gesture.id) return;
      const { ghost, cell, id, unit } = gesture;
      const destination = drop ? cellUnderPointer(event) : -1;
      gesture = null;
      if (source.hasPointerCapture(id)) source.releasePointerCapture(id);
      if (!ghost) return;
      ghost.remove();
      source.classList.remove('being-dragged');
      clearDrop(cell);
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      if (destination < 0 || state.phase !== 'prepare' || rolling) return;
      if (gear) {
        apply({ type: 'equip', id: item.id, cell: destination });
        return;
      }
      if (moving) {
        if (unitAt(from)?.id === unit.id) {
          apply({ type: 'move', from, cell: destination }, { keepPanel: true });
        }
        return;
      }
      if (!state.waiting.some(candidate => candidate.id === unit.id)) return;
      selectArrival(unit);
      if (unitAt(destination)) previewFeed(destination);
      else apply({ type: 'deploy', id: unit.id, cell: destination });
    }

    source.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary || rolling || state.phase !== 'prepare') return;
      if (gear && event.pointerType === 'touch' && !event.target.closest('.gear-emblem')) return;
      const unit = moving ? unitAt(from) : recruit;
      if (!unit && !gear) return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, cell: -1, ghost: null, unit };
      source.setPointerCapture(event.pointerId);
    });
    source.addEventListener('pointermove', event => {
      if (!gesture || event.pointerId !== gesture.id) return;
      const { clientX: x, clientY: y } = event;
      const { unit } = gesture;
      if (!gesture.ghost) {
        if (Math.hypot(x - gesture.x, y - gesture.y) < 8) return;
        const ghost = el('div', 'drag-token' + (gear ? ' drag-gear' : unit.grade === 'gilded' ? ' gilded' : ''));
        ghost.setAttribute('aria-hidden', 'true');
        if (unit) ghost.dataset.kind = unit.kind;
        ghost.append(gear ? gearEmblem(item.key) : unitPortrait(unit),
          el('strong', '', gear ? gear.name : nameOf(unit)), el('span', 'drag-detail', prompt));
        document.body.append(ghost);
        gesture.ghost = ghost;
        source.classList.add('being-dragged');
      }
      const cell = cellUnderPointer(event);
      if (cell !== gesture.cell) {
        clearDrop(gesture.cell);
        const recipient = unitAt(cell);
        let text = prompt;
        if (cell >= 0) {
          const slot = slotButtons[cell];
          const action = gear ? 'equip' : moving ? 'move' : recipient ? 'train' : 'deploy';
          let label = moving ? (recipient ? '换位' : '移入') : '入阵';
          if (gear) {
            const equipped = state.inventory.find(entry => entry.unit === recipient.id);
            label = equipped?.id === item.id ? '已装备' : equipped ? '替换装备' : '装备';
            const replacement = equipped && equipped.id !== item.id ? ' · 换下' + GEAR[equipped.key].name : '';
            text = nameOf(recipient) + replacement + '\n' + gear.detail;
          } else if (action === 'train') {
            const { consumed, retained } = feedOutcomes(unit, recipient);
            const transfer = inheritedMark(consumed, rules.feedResult(state, unit, recipient, { inherit: true }));
            label = '经验 +' + valueRange(retained.gained, consumed.gained);
            text = nameOf(recipient) + (transfer ? ' · 可继承' + transfer : ' · 培养');
          } else {
            text = positionOf(cell) + ' · ' + positionBenefit(unit, cell);
          }
          const preview = el('span', 'drop-preview', label);
          preview.setAttribute('aria-hidden', 'true');
          slot.append(preview);
          slot.dataset.dropAction = action;
          slot.classList.add('drop-aim');
        }
        gesture.ghost.lastElementChild.textContent = text;
      }
      gesture.cell = cell;
      const halfWidth = gesture.ghost.offsetWidth / 2 + 5;
      gesture.ghost.style.left = Math.max(halfWidth, Math.min(innerWidth - halfWidth, x)) + 'px';
      gesture.ghost.style.top = Math.max(48, y - (gear ? 38 : 17)) + 'px';
    });
    source.addEventListener('pointerup', event => clearDrag(event, true));
    source.addEventListener('pointercancel', clearDrag);
    source.addEventListener('lostpointercapture', clearDrag);
    source.addEventListener('click', event => {
      if (suppressClick) event.stopImmediatePropagation();
    }, { capture: true });
  }

  function arrivals() {
    if (!state.waiting.length) return null;
    const row = el('div', 'arrivals');
    for (const unit of state.waiting) {
      const recruit = unitButton('recruit-' + unit.id, unit, -1, () => chooseUnit(unit));
      recruit.classList.add('arrival-card');
      recruit.prepend(unitPortrait(unit));
      bindFieldDrag(recruit, { recruit: unit });
      row.append(recruit);
    }
    return row;
  }

  function corePanel() {
    const node = el('div', 'core-stage');
    const count = state.cores.length + '/3';
    if (rules.coreReady(state) || state.cores.length) {
      const choice = button('choose-core', undefined, showCoreChoices, { disabled: rolling, className: 'small-button core-choice' });
      choice.append(glyph('seal'), el('span', '', rules.coreReady(state) ? '选军略' : '军略'), el('b', '', count));
      choice.classList.toggle('ready', rules.coreReady(state));
      describe(choice, (rules.coreReady(state) ? '选择军略' : '军略') + ' · ' + count);
      node.append(choice);
    } else {
      node.append(glyph('seal'), el('span', '', '军略'), el('b', '', Math.min(state.totalSpins, CORE_AFTER) + '/' + CORE_AFTER));
      node.title = '转符 ' + CORE_AFTER + ' 次或守完首波后解锁军略';
    }
    return node;
  }

  function renderReel(emergency = false, animateOutcome = false) {
    return reelView.render(state, { motion: rollMotion, coreNode: emergency ? null : corePanel(),
      fightNode: emergency ? null : fight, emergency, animateOutcome });
  }

  function unitPortrait(unit) {
    const portrait = el('span', 'portrait');
    const form = formIndex(unit);
    const upgraded = form >= 0;
    const gildedBranch = form >= GILDED_FORM_OFFSET;
    const sprite = gildedBranch ? form - GILDED_FORM_OFFSET : upgraded ? form : KINDS[unit.kind].sprite;
    const columns = gildedBranch ? 2 : upgraded ? 4 : 3;
    const rows = upgraded && !gildedBranch ? 3 : 2;
    portrait.style.backgroundPosition = sprite % columns * 100 / (columns - 1) + '% '
      + Math.floor(sprite / columns) * 100 / (rows - 1) + '%, center';
    portrait.classList.toggle('form-portrait', upgraded);
    portrait.classList.toggle('gilded-form-portrait', gildedBranch);
    portrait.classList.toggle('gilded', unit.grade === 'gilded');
    portrait.dataset.kind = unit.kind;
    portrait.setAttribute('aria-hidden', 'true');
    return portrait;
  }

  function renderArmy() {
    const block = el('div', 'armory');
    const unit = selectedUnit();
    if (unit && target?.type === 'feed' && target.cell !== null) return renderFeedPreview(unit, target.cell);

    if (!unit) {
      const roster = el('div', 'roster');
      state.army.forEach((soldier, cell) => {
        if (!soldier) return;
        const node = unitButton('roster-' + cell, soldier, cell, () => chooseUnit(soldier));
        roster.append(node);
      });
      block.append(roster);
      return block;
    }

    const kind = KINDS[unit.kind];
    const cell = selectedCell();
    const head = el('div', 'armory-head');
    const portrait = unitPortrait(unit);
    const stats = el('div', 'unit-stats');
    const profile = rules.combatProfile(state, cell, unit);
    const attributes = el('dl', 'attributes');
    const numbers = [['heart', '生命', profile.hp], ['strike', '攻击', damageText(profile.damage)],
      ['clock', '攻击间隔（秒）', (profile.interval / TICKS).toFixed(2) + 's']];
    if (profile.shield) numbers.push(['gate', '护盾', profile.shield]);
    for (const [icon, label, value] of numbers) {
      const attribute = el('div');
      const term = el('dt');
      term.title = label;
      term.append(glyph(icon), el('span', 'ui-sr-only', label));
      attribute.append(term, el('dd', '', String(value)));
      attributes.append(attribute);
    }
    stats.append(el('h2', '', nameOf(unit)), el('p', 'detail', kind.role + (cell >= 0 ? ' · ' + positionOf(cell) : '')), attributes);
    if (cell >= 0) stats.append(el('p', 'detail', positionBenefit(unit, cell)));
    if (unit.grade === 'scarlet' && cell < 0) stats.append(el('p', 'detail', '朱印加成 · 生命 +4 · 攻击 +28%'));
    if (cell >= 0) {
      const training = el('div', 'training-line detail');
      const xp = unit.path ? '经验 ' + unit.xp : unit.xp + '/' + PROMOTION_XP + ' 转职';
      training.append(trainingPips(unit), el('span', '', xp));
      stats.append(training);
    }
    if (profile.gear) {
      const equipped = GEAR[profile.gear];
      const gearLine = el('div', 'unit-gear');
      const copy = el('div');
      copy.append(el('strong', '', equipped.name), el('p', 'detail', equipped.detail));
      gearLine.append(gearEmblem(profile.gear), copy);
      stats.append(gearLine);
    }
    for (const line of markDetails(unit)) stats.append(el('p', 'detail', line));
    if (profile.resonance) stats.append(el('p', 'resonance', profile.resonance));
    if (unit.grade === 'gilded') stats.append(el('p', 'resonance gilded-effect', GILDED[unit.kind].detail));
    if (unit.path) stats.append(el('p', 'detail', kind.paths[unit.path].detail));
    head.append(portrait, stats);
    block.append(head);

    const commands = el('div', 'armory-commands');
    if (cell >= 0) {
      commands.append(button('move', '换位', () => setTarget('move'), { pressed: target?.type === 'move' }));
      commands.append(button('feed', '选作吞噬材料', () => setTarget('feed'),
        { pressed: target?.type === 'feed', disabled: !state.army.some(other => other && other.id !== unit.id) }));
      if (rules.canGild(state, cell)) commands.append(button('gild-selected', '点化重彩', showSoul));
    }
    if (rules.canPromote(unit)) {
      commands.append(button('promote', '选择转职', () => {
        target = null;
        choosePath = !choosePath;
        notice = '';
        render();
      }, { pressed: choosePath }));
    }
    if (commands.childElementCount) block.append(commands);
    if (choosePath) {
      const choices = el('div', 'choice-grid');
      for (const [path, branch] of Object.entries(kind.paths)) {
        const promoted = { ...unit, path };
        const option = card('promotion-' + path, nameOf(promoted), branch.detail, () => apply({ type: 'promote', cell, path }));
        option.classList.add('promotion-card');
        option.prepend(unitPortrait(promoted));
        choices.append(option);
      }
      block.prepend(choices);
    }
    return block;
  }

  function renderFeedPreview(donor, cell) {
    const recipient = unitAt(cell);
    const gains = feedOutcomes(donor, recipient);
    const transfers = [...new Set([donor.mark, donor.secondMark].filter(Boolean))].flatMap(inherit => {
      const outcomes = feedOutcomes(donor, recipient, inherit);
      const transfer = inheritedMark(gains.consumed, outcomes.consumed);
      return transfer ? [{inherit, outcomes, transfer}] : [];
    });
    const nextXp = recipient.xp + gains.consumed.gained;
    const safeXp = recipient.xp + gains.retained.gained;
    const unlocks = !recipient.path && recipient.xp < PROMOTION_XP && nextXp >= PROMOTION_XP;
    const block = el('div', 'armory feed-preview');
    const heading = el('div', 'feed-preview-head');
    heading.append(el('h2', '', '培养' + positionOf(cell) + '的' + nameOf(recipient)),
      button('cancel-feed', '取消', () => {
        mode = target.returnMode;
        if (state.waiting.some(unit => unit.id === donor.id)) selectArrival(donor);
        else target = null;
        notice = '';
        render();
      }));
    block.append(heading);
    const before = rules.combatProfile(state, cell);
    const promotion = unlocks ? (safeXp >= PROMOTION_XP ? ' · 可转职' : ' · 消耗材料可转职') : '';
    const training = el('div', 'training-preview');
    const portraits = el('div', 'training-pair');
    portraits.append(unitPortrait(donor), el('span', 'training-arrow', '→'), unitPortrait(recipient));
    const result = el('div', 'training-result');
    const marks = [donor.mark, donor.secondMark].filter(Boolean).map(mark => MARKS[mark].name);
    result.append(el('p', 'detail', [nameOf(donor), ...marks].join(' · ')),
      el('p', 'feed-progress', '经验 ' + recipient.xp + ' → ' + valueRange(safeXp, nextXp) + promotion),
      trainingPips({ ...recipient, xp: safeXp }));
    training.append(portraits, result);
    block.append(training);
    if (state.cores.includes('chain') && !donor.retained) {
      const text = safeXp === nextXp ? CORES.chain.name + '有机会保留材料，每名材料最多生效一次。'
        : CORES.chain.name + '若保留重彩材料，这次获得 ' + gains.retained.gained + ' 点经验。';
      block.append(el('p', 'detail', text));
    }
    const options = el('div', 'choice-grid');
    for (const [index, { inherit, outcomes, transfer }] of [{inherit:false,outcomes:gains}, ...transfers].entries()) {
      const { mark, secondMark } = outcomes.consumed;
      const after = rules.combatProfile(state, cell, { ...recipient, xp: nextXp, mark, secondMark });
      const retained = safeXp === nextXp ? after : rules.combatProfile(state, cell, {
        ...recipient, xp: safeXp, mark: outcomes.retained.mark, secondMark: outcomes.retained.secondMark,
      });
      const title = !transfers.length ? '确认吞噬' : inherit ? '吞噬并继承' + transfer
        : (mark ? '吞噬并保留' + MARKS[mark].name : '只吞噬取经验');
      const life = '生命 ' + before.hp + ' → ' + valueRange(retained.hp, after.hp);
      const id = !transfers.length ? 'confirm-feed' : ['feed-keep', 'feed-transfer', 'feed-transfer-secondary'][index];
      const option = card(id, title, life, () => apply({ type: 'feed', donor: donor.id, cell, inherit }));
      option.append(el('span', '', '攻击 ' + damageText(before.damage) + ' → ' + valueRange(damageText(retained.damage), damageText(after.damage))));
      for (const line of markDetails(outcomes.consumed)) option.append(el('span', 'mark-effect', line));
      options.append(option);
    }
    block.append(options);
    return block;
  }

  function setTarget(type) {
    target = target?.type === type && selectedCell() >= 0 ? null : { type, cell: null };
    choosePath = false;
    notice = '';
    render();
  }

  function selectGear(id) {
    clearSelection();
    mode = 'gear';
    target = { type: 'equip', id };
    notice = '';
    render();
  }

  function gearCard(key, item = null) {
    const gear = GEAR[key];
    const node = button(item ? 'item-' + item.id : 'buy-' + key, undefined,
      () => item ? selectGear(item.id) : apply({ type: 'buy', key }), {
        className: 'item gear-card',
        pressed: item ? target?.type === 'equip' && target.id === item.id : undefined,
        disabled: !item && state.gold < gear.cost,
      });
    const heading = el('span', 'gear-heading');
    heading.append(gearEmblem(key), el('strong', '', gear.name));
    if (!item) heading.append(metric('coin', gear.cost, '购买价'));
    node.append(heading);
    if (item) {
      const unit = state.army.find(candidate => candidate?.id === item.unit);
      node.append(el('span', 'gear-owner', unit ? '装备 · ' + nameOf(unit) : '未装备'));
      bindFieldDrag(node, { item });
    }
    node.append(el('span', 'gear-proc', gear.detail));
    return node;
  }

  function renderGear() {
    const block = el('div', 'armory gear-panel');
    if (state.inventory.length) {
      const inventory = el('div', 'gear-grid');
      for (const item of state.inventory) inventory.append(gearCard(item.key, item));
      block.append(el('h2', 'gear-section-title', '已购军备'), inventory);
    }
    const stock = rules.market(state).gear.filter(key => !state.inventory.some(item => item.key === key));
    if (stock.length) {
      const shop = el('div', 'gear-grid');
      for (const key of stock) shop.append(gearCard(key));
      block.append(el('h2', 'gear-section-title', '本波军备'), shop);
    }
    if (state.relic) {
      const relic = RELICS[state.relic];
      const activeRelic = el('div', 'active-relic');
      activeRelic.append(el('strong', '', relic.name), el('p', 'detail', relic.detail));
      block.append(activeRelic);
    }
    return block;
  }

  function enemyRoster(wave) {
    const groups = {};
    for (const [, kind] of wave.order) groups[kind] = (groups[kind] ?? 0) + 1;
    return groups;
  }

  function showIntel() {
    const wave = waveFor(state);
    const troops = Object.entries(enemyRoster(wave)).map(([kind, count]) => ENEMIES[kind].name + ' ×' + count);
    openSheet('intel', wave.name, [el('p', '', wave.threat), sectionNote('敌军编成', [troops.join(' · ')]), el('p', '', wave.tactic)]);
  }

  function renderIntel() {
    const intel = $('intel');
    intel.hidden = state.phase !== 'prepare';
    $('last-report').hidden = !state.reports.length;
    $('last-report').disabled = rolling;
    if (intel.hidden) return;
    const wave = waveFor(state);
    $('threat').textContent = wave.threat;
    const group = enemyRoster(wave);
    const total = wave.order.length;
    const tags = [];
    if (Object.keys(group).some(kind => ENEMIES[kind].boss)) tags.push(['首', '首领']);
    else if (group.elite) tags.push(['精', '精锐']);
    if (group.lantern) tags.push(['灯', '引灯护阵']);
    if (group.shade) tags.push(['绕', '绕过前排']);
    if (wave.order.some(([, , turnTo]) => turnTo !== undefined)) tags.push(['转', '战场横移']);
    if (!tags.length && group.swarm) tags.push(['群', '群袭']);
    const summary = button('enemy-intel', undefined, showIntel, { className: 'enemy-intel', disabled: rolling });
    summary.append(glyph('enemy'), el('b', 'enemy-intel-total', String(total)), el('span', '', '来敌'));
    for (const [seal, name] of tags) {
      const mark = el('span', 'enemy-seal', seal);
      mark.title = name;
      mark.dataset.seal = seal;
      summary.append(mark);
    }
    describe(summary, ['查看敌情', total + ' 敌', ...tags.map(([, name]) => name)].join(' · '));
    $('intel-overview').replaceChildren(summary);
  }

  function leakText(report) {
    const leaked = report.leaks.reduce((sum, count) => sum + count, 0);
    const damage = report.laneDamage.reduce((sum, amount) => sum + amount, 0);
    return leaked ? '漏敌 ' + leaked + ' · 关门 −' + damage : '敌军全数击退';
  }

  function bestText(report) {
    const best = report?.best;
    return best ? positionOf(best.cell) + '的' + nameOf(best) + '造成 ' + Math.round(best.damage) + ' 伤害' : '';
  }

  function defeatTip(report) {
    const lane = report.laneDamage.indexOf(Math.max(...report.laneDamage));
    const arriving = waveFor(state, report.wave).order.filter(([side, , turnTo = side]) => turnTo === lane);
    const enemies = arriving.map(([, kind]) => kind);
    if (enemies.includes('shade') && !state.army.slice(3).some(unit => unit?.kind === 'mountain')) return '后排留一名能承伤的岩卫，拦住潜影。';
    if (enemies.includes('lanternBoss') || enemies.includes('lantern')) return '让焰师的溅射波及引灯使，或让风弦加快破盾。';
    if (enemies.some(kind => ENEMIES[kind].boss)) return '让岩卫拖住首领，把装备和经验集中给一名单体主力。';
    if (enemies.includes('swarm')) return '让焰师站在后排，清掉成群的墨螟。';
    return '补强一名前排，给后排多留几次出手机会。';
  }

  function showReports(last = false) {
    const reports = last ? state.reports.slice(-1) : state.reports.slice().reverse();
    const cards = reports.map((report, index) => {
      const card = el('details', 'brief-card report-card');
      card.open = index === 0;
      card.append(el('summary', '', '第 ' + report.wave + ' 波 · ' + waveFor(state, report.wave).name),
        el('p', '', '击退 ' + report.defeated + ' · 倒下 ' + report.down + ' · 关门 ' + report.gateAfter + '/' + MAX_GATE),
        el('p', '', leakText(report)));
      const best = bestText(report);
      if (best) card.append(el('p', '', '最高伤害 · ' + best));
      if (report.reward) card.append(el('p', '', '结算 +' + report.reward + ' 金' + (report.healed ? ' · 关门修复 +' + report.healed : '')));
      return card;
    });
    openSheet('reports', last ? '上一波战报' : chapterFor(state).name + '战报', cards);
  }

  function renderBattle() {
    const block = el('div', 'battle-report');
    const status = el('p', 'battle-counts');
    status.id = 'enemy-count';
    const tip = el('p', 'battle-tip');
    tip.id = 'battle-tip';
    tip.hidden = true;
    const summary = el('div', 'battle-summary');
    summary.append(status, tip);
    block.append(summary);
    if (rules.surgeAvailable(state)) {
      const cell = rules.surgeCell(state);
      const note = el('p', 'surge-tip');
      note.id = 'surge-tip';
      if (cell === null) note.textContent = '成线加盾';
      else {
        note.append(el('span', '', '成线补兵'), el('b', '', positionOf(cell)));
        note.title = '成线可向' + positionOf(cell) + '补兵';
      }
      const price = rules.surgePrice(state);
      const action = button('surge', undefined, () => apply({ type: 'surge' }),
        { className: 'primary surge-button', disabled: !rules.canSurge(state) });
      action.append(el('span', 'surge-action-name', '急转'), glyph('coin'), el('b', '', String(price)));
      describe(action, '急转 · ' + price + ' 金');
      const controls = el('div', 'surge-controls');
      controls.append(note, action);
      block.append(controls);
    }
    return block;
  }

  function updateBattleHud() {
    $('gate').value = state.gate;
    const guard = rollMotion?.previousGuard ?? state.battle?.gateShield ?? 0;
    $('gate-value').textContent = state.gate + '/' + MAX_GATE + (guard ? ' +' + guard : '');
    const enemies = state.battle?.enemies ?? [];
    warnings.hidden = state.phase !== 'battle' || !enemies.some(enemy => enemy.progress >= .86);
    if (state.phase !== 'battle') return;
    const { queue, next } = state.battle;
    const remaining = queue.length - next + enemies.length;
    const counter = $('enemy-count');
    if (!counter) return;
    const protectedCount = enemies.filter(enemy => rules.wardSource(state, enemy)).length;
    const tally = remaining + '/' + state.battle.defeated + '/' + protectedCount;
    if (counter.dataset.tally !== tally) {
      counter.dataset.tally = tally;
      counter.replaceChildren(metric('enemy', remaining, '剩余敌军'), metric('strike', state.battle.defeated, '本波击退'));
      if (protectedCount) counter.append(el('span', 'ward-count', '护 ' + protectedCount));
    }
    const boss = enemies.find(enemy => enemy.boss);
    const tip = $('battle-tip');
    const bossPhase = boss?.enraged ? 'enraged' : boss ? 'armored' : '';
    if (tip.dataset.boss !== bossPhase) {
      tip.dataset.boss = bossPhase;
      tip.hidden = !boss;
      if (boss) tip.replaceChildren(boss.enraged
        ? metric('enemy', '↑', '首领破甲，速度与伤害提高')
        : metric('army', '', '首领带甲，半血后提速'));
    }
    const surge = $('surge');
    if (surge && state.fastPlay === true && rules.surgeCell(state) === null) {
      const targets = enemies.filter(enemy => enemy.hp > 0).length;
      surge.classList.toggle('surge-ready', !surge.disabled && targets >= 3);
      const note = $('surge-tip');
      if (note.dataset.targets !== String(targets)) {
        note.dataset.targets = String(targets);
        note.replaceChildren(el('span', '', '成线加盾'), el('b', '', targets ? '反击 ' + targets + ' 敌' : '待敌入场'));
        note.title = targets ? '成线为关门加盾，并反击全部 ' + targets + ' 名在场敌军' : '当前没有敌军在场，成线仍可为关门加盾';
      }
    }
  }

  function focusRollResult() {
    const recruit = state.waiting[0];
    const spin = $('spin');
    const next = recruit ? $('recruit-' + recruit.id)
      : panel.querySelector('[data-suggested="true"]') ?? (spin?.disabled ? fight : spin);
    next?.focus({ preventScroll: true });
  }

  function openingLesson() {
    if (screen !== 'play' || state.phase !== 'prepare' || mode !== 'reel' || rolling) return null;
    if (chapterFor(state).id !== 'wudu') return null;
    if (state.wave === 2 && !target && !state.waiting.length) {
      if (!state.cores.length && rules.coreReady(state)) return { step: 'core', text: '选一件军略，改变后续转符。' };
      if (!unitAt(5)) return { step: 'flank', cell: 5, text: '潜影从右侧绕过前排，可在后排右侧放一名守军。' };
    }
    if (firstWavePlayed || state.wave !== 1) return null;
    if (target?.type === 'assign') {
      const kind = selectedUnit()?.kind;
      const positions = kind === 'mountain' ? [2, 0, 1, 5, 3, 4] : [5, 3, 4, 2, 0, 1];
      const cell = positions.find(position => !unitAt(position));
      if (cell !== undefined) return { step: 'deploy', cell, text: '点亮起的' + positionOf(cell) + '，让新兵上阵。' };
      return { step: 'deploy', text: '拖新兵到已有守军身上，可以培养主力。' };
    }
    if (target) return null;
    if (!state.totalSpins) return { step: 'spin', text: '点转符，横、竖、斜三枚同纹就能招兵。' };
    if (rules.canNudge(state)) return { step: 'nudge', text: '可以向上或向下拨一列，补进一个新符。' };
    if (state.army.filter(Boolean).length > 2 || state.fed) {
      return { step: 'fight', text: '点迎敌，新兵会跟其他守军一起自动作战。' };
    }
    return null;
  }

  function renderHint(showNotice = false, lesson = openingLesson()) {
    const guided = lesson && !showNotice;
    let hint = guided ? lesson.text : notice;
    if (!hint) {
      if (rolling) hint = '符盘正在落定。';
      else if (state.phase === 'battle') hint = '';
      else if (state.phase === 'reward') hint = '守住三波后可带走一件遗物。';
      else if (target?.type === 'assign') hint = state.army.some(unit => !unit)
        ? '空位入阵 · 拖到守军可培养' : '拖到守军身上培养';
      else if (target?.type === 'feed') {
        if (target.cell === null) hint = '点要培养的守军。';
        else hint = state.cores.includes('chain') && !selectedUnit()?.retained ? '' : '吞噬会消耗材料。';
      }
      else if (target?.type === 'move') hint = '点亮起的阵位换位，也可直接拖动守军。';
      else if (target?.type === 'equip') {
        const item = state.inventory.find(entry => entry.id === target.id);
        hint = '点守军装上' + GEAR[item.key].name + '，也可拖动军备图标。';
      }
      else if (mode === 'gear' && state.inventory.length) hint = '拖图标到守军身上，或依次点选军备和守军。';
      else if (state.waiting.length) hint = '选一名新兵，让它入阵或拿来培养主力。';
      else if (rules.coreReady(state)) hint = '军略可选。每局可装三件。';
      else if (mode === 'gear') hint = '军备和转符共用金币，余额留到下一波。';
      else if (mode === 'army') hint = '2 点经验即可二选一转职。';
      else if (state.wave === 1 && !state.totalSpins) hint = state.fastPlay === true
        ? '首转必成线，拖动守军可换位。' : '点转符招兵，已上阵的守军可拖动换位。';
      else if (mode === 'reel' && state.heldColumn != null) hint = '点转符保留选中的列，再点同一列可取消。';
      else if (mode === 'reel' && state.excludedRune) hint = '下一转的新落符会跳过' + KINDS[state.excludedRune].glyph + '符。';
      else if (rules.canNudge(state)) hint = '看准了就把这一列向上或向下拨一格。';
      else if (state.gold < rules.spinPrice(state)) hint = '可以迎敌，剩余金币会留到下一波。';
      else hint = '每波越转越贵，可以留钱给下一波。';
    }
    const node = $('hint');
    node.textContent = hint;
    node.hidden = !hint;
    node.classList.toggle('field-hint', Boolean(guided));
    if (guided) game.dataset.lesson = lesson.step;
    else delete game.dataset.lesson;
    const gearHint = state.phase === 'prepare' && mode === 'gear' && state.inventory.length;
    node.classList.toggle('ui-sr-only', !showNotice && !guided && (rolling || (!target && !gearHint)));
  }

  function render(animateOutcome = false) {
    const ready = state.phase === 'prepare';
    const active = screen === 'play';
    const terminal = state.phase === 'win' || state.phase === 'loss';
    const previous = document.activeElement?.id;
    const scroll = panel.scrollTop;
    const emergency = !terminal && state.phase === 'battle' && (rolling || surgeRevealUntil > 0);
    const renderedMode = ready ? mode : emergency ? 'emergency' : state.phase;
    const previousMode = panel.dataset.mode;
    const current = chapterFor(state);
    const backdrop = active ? current : frontier();
    for (const image of game.querySelectorAll('.landscape, .terrain, #cover-landscape')) {
      if (image.getAttribute('src') !== backdrop.image) image.src = backdrop.image;
    }
    game.dataset.chapter = backdrop.id;
    game.dataset.screen = screen;
    game.dataset.phase = state.phase;
    game.dataset.battlefield = state.battle ? 'battle' : 'preparation';
    $('work').dataset.mode = renderedMode;
    cover.hidden = active;
    $('field').inert = $('work').inert = !active || terminal;
    $('pause').disabled = !active || terminal || rolling || state.phase === 'reward';
    if (!active) {
      $('resume-run').hidden = !savedRun;
      $('saved-run').hidden = !savedRun;
      $('start').classList.toggle('secondary', Boolean(savedRun));
      $('cover-title').textContent = backdrop.name;
      $('start').textContent = '进入' + backdrop.name;
      if (savedRun) {
        const savedChapter = chapterFor(savedRun.state);
        $('saved-run').replaceChildren(el('span', '', savedChapter.name),
          metric('waves', savedRun.state.wave + '/' + savedChapter.waves.length, '存档波次'),
          metric('gate', savedRun.state.gate + '/' + MAX_GATE, '关门耐久'));
      }
      renderDifficultyButton();
    }
    $('chapter-title').textContent = current.name;
    const waveCount = current.waves.length;
    const waveLabel = '第 ' + state.wave + ' / ' + waveCount + ' 波 · ' + waveFor(state).name;
    $('wave').title = waveLabel;
    $('wave').textContent = '第 ' + state.wave + ' / ' + waveCount + ' 波';
    $('wave-track').replaceChildren(...current.waves.map((_, i) => el('span', i + 1 === state.wave ? 'current' : i + 1 < state.wave ? 'past' : '')));
    renderIntel();
    const pending = state.waiting.length && !rolling ? state.waiting.length : 0;
    $('count').textContent = pending || '';
    describe(tabs.army, pending ? '守军 · ' + pending + ' 名新兵待安排' : '守军');
    $('gold').replaceChildren(metric('coin', state.gold, '金币'));
    const soul = $('soul');
    soul.replaceChildren(glyph('drop'), el('b', '', state.soul + '/' + SOUL_CAP));
    describe(soul, '墨魂 ' + state.soul + '/' + SOUL_CAP + '，查看重彩点化');
    soul.classList.toggle('charged', state.soul >= SOUL_CAP);
    soul.disabled = !ready || rolling;
    for (const tab of modes) {
      tabs[tab].disabled = !ready || rolling;
      tabs[tab].setAttribute('aria-pressed', String(ready && mode === tab));
    }
    const docked = renderedMode !== 'reel';
    if (docked && fight.parentElement !== commandDock) commandDock.append(fight);
    fight.disabled = (!ready && state.phase !== 'reward') || rolling || state.waiting.length > 0;
    fight.hidden = terminal || state.phase === 'battle';
    commandDock.hidden = !docked || fight.hidden;
    const choosingReward = state.phase === 'reward';
    fight.replaceChildren(glyph(choosingReward ? 'gild' : 'flag'), el('span', '', choosingReward ? '选择遗物' : '迎敌'));
    describe(fight, choosingReward ? '选择遗物' : pending ? '安排新兵后迎敌' : '迎敌');
    if (ready) {
      const content = mode === 'reel' ? renderReel(false, animateOutcome) : mode === 'army' ? renderArmy() : renderGear();
      panel.replaceChildren(content);
    } else if (emergency) {
      panel.replaceChildren(renderReel(true, animateOutcome));
    } else if (state.phase === 'battle') {
      panel.replaceChildren(renderBattle());
    } else {
      panel.replaceChildren();
    }
    const showArrivals = ready && !rolling && mode !== 'gear' && !choosePath
      && !(target?.type === 'feed' && target.cell !== null);
    const recruits = showArrivals && arrivals();
    arrivalTray.hidden = !recruits;
    arrivalTray.replaceChildren(...(recruits ? [recruits] : []));
    panel.dataset.mode = renderedMode;
    panel.scrollTop = previousMode === renderedMode ? scroll : 0;
    const lesson = openingLesson();
    renderSlots(lesson);
    updateBattleHud();
    renderHint(false, lesson);
    if (active && state.phase === 'reward' && !sheet.open) showReward();
    if (previous && document.activeElement === document.body) $(previous)?.focus({ preventScroll: true });
  }

  function showBeat(label, grade = '', icon = 'check', count) {
    clearTimeout(beatTimer);
    const reveal = icon === 'gild' || icon === 'rare';
    beat.replaceChildren(glyph(icon), el('span', reveal ? 'beat-caption' : 'ui-sr-only', label));
    beat.title = label;
    if (count !== undefined) {
      const value = el('b', '', String(count));
      value.setAttribute('aria-hidden', 'true');
      beat.append(value);
    }
    beat.dataset.grade = grade;
    beat.classList.remove('show');
    void beat.offsetWidth;
    beat.classList.add('show');
    beatTimer = setTimeout(() => beat.classList.remove('show'), 1450);
  }

  function highlightGilded() {
    clearTimeout(spotlightTimer);
    game.dataset.spotlight = 'gilded';
    spotlightTimer = setTimeout(() => { delete game.dataset.spotlight; }, 650);
  }

  function showRecruitTrail() {
    if (!state.waiting.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bounds = game.getBoundingClientRect();
    state.waiting.forEach((unit, order) => {
      const group = state.roll.groups[order] ?? state.roll.groups[0];
      const card = $('recruit-' + unit.id);
      if (!group || !card) return;
      const destination = card.querySelector('.portrait').getBoundingClientRect();
      const line = group.lines[0].cells;
      const anchor = $('rune-' + line[1])?.getBoundingClientRect();
      if (!anchor) return;
      const x = anchor.left + anchor.width / 2;
      const y = anchor.top + anchor.height / 2;
      const dx = destination.left + destination.width / 2 - x;
      const dy = destination.top + destination.height / 2 - y;
      const slip = el('span', 'recruit-slip ' + unit.grade, KINDS[unit.kind].glyph);
      slip.setAttribute('aria-hidden', 'true');
      slip.dataset.kind = unit.kind;
      slip.style.left = x - bounds.left + 'px';
      slip.style.top = y - bounds.top + 'px';
      game.append(slip);
      const delay = 100 + order * 52;
      const jump = slip.animate([
        { opacity: 0, transform: 'translate(-50%,-50%) rotate(-14deg) scale(.78)' },
        { opacity: 1, transform: 'translate(calc(-50% + ' + dx * .47 + 'px),calc(-50% + ' + (dy * .28 - 22) + 'px)) rotate(8deg) scale(1.04)', offset: .46 },
        { opacity: 1, transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) rotate(0) scale(.84)', offset: .85 },
        { opacity: 0, transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) scale(.65)' },
      ], { duration: 300, delay, easing: 'cubic-bezier(.24,.72,.36,1)', fill: 'backwards' });
      jump.finished.finally(() => slip.remove()).catch(() => {});
      card.animate([
        { opacity: .58, transform: 'translateY(-4px) scale(.97)' },
        { opacity: 1, transform: 'translateY(1px) scale(1.018)', offset: .5 },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ], { duration: 215, delay: delay + 222, easing: 'cubic-bezier(.2,.72,.35,1)', fill: 'backwards' });
    });
  }

  function showEnding() {
    const won = state.phase === 'win';
    const chapter = chapterFor(state);
    const next = won ? CHAPTERS[CHAPTERS.indexOf(chapter) + 1] : null;
    $('end-seal').textContent = won ? '守' : '破';
    $('end-title').textContent = won ? '守住' + chapter.name : chapter.name + '失守';
    $('end-note').textContent = won ? '守过 ' + chapter.waves.length + ' 波，关门剩余 ' + state.gate + ' 点耐久。'
      : '守过 ' + (state.wave - 1) + ' 波，第 ' + state.wave + ' 波失守。';
    $('end-defeated').textContent = state.defeated;
    $('end-fed').textContent = state.fed;
    $('end-rare').textContent = state.scarlets;
    $('end-gilded').textContent = state.gilded;
    const report = state.reports.at(-1);
    $('end-insight').replaceChildren(el('p', '', '第 ' + report.wave + ' 波 · ' + leakText(report)),
      ...(report.best ? [el('p', '', bestText(report))] : []),
      ...(won ? [] : [el('p', 'retry-tip', defeatTip(report))]));
    $('next-stage').hidden = !next;
    if (next) $('next-stage').textContent = '前往' + next.name;
    $('again').className = next ? 'small-button again-secondary' : 'primary';
    $('field').inert = $('work').inert = true;
    ending.hidden = false;
    $(next ? 'next-stage' : 'again').focus({ preventScroll: true });
  }

  function consumeEvents(battle = Boolean(state.battle), previousEnemies, feedFromCell = -1) {
    if (!state.events.length) return;
    const visuals = state.events.map(event => {
      if (event.type !== 'gild' && event.type !== 'place' && event.type !== 'feed' && event.type !== 'promote') return event;
      const unit = unitAt(event.cell);
      return { ...event, kind: unit?.kind, grade: unit?.grade, path: unit?.path, xp: unit?.xp,
        name: unit && (event.type === 'gild' || event.type === 'promote') ? nameOf(unit) : event.name,
        fromCell: event.type === 'feed' && feedFromCell >= 0 ? feedFromCell : undefined };
    });
    field.record(visuals, clock, battle, previousEnemies);
    for (const event of state.events) {
      switch (event.type) {
        case 'spin':
        case 'nudge':
        case 'pincer':
        case 'surge':
          if (event.count) {
            field.record([{ type: 'recruit', count: event.count, colorful: event.colorful }], clock, battle);
            if (event.colorful) {
              sound.cue('gild');
              highlightGilded();
              showBeat('重彩出阵', 'gilded', 'gild', event.count);
            } else if (event.rare) {
              sound.cue('scarlet');
              showBeat('朱印出阵', 'reward', 'rare', event.count);
            } else if (!event.freeEarned) {
              sound.cue('combo');
            }
          }
          if (event.freeEarned) sound.cue('free-spin');
          if (event.type === 'surge') {
            if (Number.isInteger(event.cell)) {
              const unit = unitAt(event.cell);
              field.record([{ type: 'place', cell: event.cell, kind: unit.kind, grade: unit.grade }], clock, true);
              if (unit.grade !== 'gilded') sound.cue('place');
              notice = '援军已到' + positionOf(event.cell) + '。';
            } else if (event.guard || event.strikeCount) {
              const notes = [];
              if (event.guard) notes.push('关门护盾 +' + event.guard);
              if (event.strikeCount) notes.push(event.strikeKills ? '急转击退 ' + event.strikeKills + ' 敌' : '急转命中 ' + event.strikeCount + ' 敌');
              showBeat(event.strikeKills ? '击退 ' + event.strikeKills + ' 敌' : event.strikeCount ? '墨阵反攻' : '墨阵护关',
                'reward', event.strikeCount ? 'strike' : 'gate', event.strikeKills || event.strikeCount || '+' + event.guard);
              notice = notes.join(' · ') + '。';
            } else {
              notice = '急转落空。';
            }
          }
          break;
        case 'feed':
          notice = '经验 +' + event.gained + (event.retained ? ' · ' + CORES.chain.name + '保留了材料' : '');
          sound.cue('feed');
          break;
        case 'gild':
          notice = '重彩点化完成。';
          highlightGilded();
          sound.cue('gild');
          break;
        case 'promote':
          notice = '已转职为' + event.name;
          sound.cue('promote');
          break;
        case 'move':
          notice = event.swapped ? '两名守军已互换。' : '已移至' + positionOf(event.cell) + '。';
          sound.cue('place');
          break;
        case 'elite-arrival':
          sound.cue(event.type);
          showBeat(event.name + '入阵', '', 'enemy');
          break;
        case 'boss-arrival':
          sound.cue(event.type);
          showBeat(event.name, '', 'enemy');
          break;
        case 'frenzy':
          sound.cue(event.type);
          if (!state.events.some(signal => signal.type === 'surge-strike')) showBeat('破甲提速', 'reward', 'enemy', '↑');
          break;
        case 'breach':
          updateBattleHud();
          sound.cue(event.absorbed ? 'place' : 'breach');
          showBeat(event.absorbed ? '墨盾御敌' : '关门受袭', '', 'gate');
          break;
        case 'place':
          if (unitAt(event.cell)?.grade === 'gilded') {
            highlightGilded();
            sound.cue('gild');
          } else sound.cue('place');
          break;
        case 'attack':
          sound.cue('attack-' + event.kind);
          break;
        case 'gear-impact':
          if (event.guard && state.phase === 'battle') updateBattleHud();
          break;
        case 'start':
          sound.cue(event.type);
          break;
      }
    }
  }

  function finishWave() {
    closingBattle = null;
    const clear = state.events.find(event => event.type === 'clear');
    if (clear) {
      mode = 'reel';
      notice = '守住一波，获得 ' + clear.reward + ' 金' + (clear.healed ? '，关门修复 +' + clear.healed : '') + '。';
      sound.cue('clear');
      showBeat('守住一波', 'reward', 'coin', '+' + clear.reward);
      if (state.phase === 'reward') sound.cue('reward');
    } else if (state.phase === 'win' || state.phase === 'loss') {
      sound.cue(state.phase);
      showEnding();
    }
    render();
  }

  function finishReel() {
    if (!rolling) return;
    const emergency = rollMotion.type === 'surge';
    const previousEnemies = rollMotion.previousEnemies;
    rolling = false;
    rollMotion = null;
    if (emergency) {
      surgeRevealUntil = clock + .73;
    } else {
      selectArrival();
    }
    consumeEvents(Boolean(state.battle), previousEnemies);
    render(true);
    if (!emergency) {
      showRecruitTrail();
      focusRollResult();
    }
  }

  function apply(intent, { keepPanel = false } = {}) {
    const incomingDonor = intent?.type === 'feed' && state.waiting.some(unit => unit.id === intent.donor);
    const feedFromCell = intent?.type === 'feed' ? state.army.findIndex(unit => unit?.id === intent.donor) : -1;
    const previousReel = state.roll?.reel;
    const previousGuard = state.battle?.gateShield ?? 0;
    const previousEnemies = intent?.type === 'surge' ? state.battle?.enemies?.map(enemy => ({ ...enemy })) : undefined;
    if (screen !== 'play' || rolling || closingBattle || !rules.dispatch(state, intent)) return false;
    notice = '';
    target = null;
    choosePath = false;
    switch (intent.type) {
      case 'spin':
      case 'nudge':
      case 'pincer':
      case 'surge':
        mode = 'reel';
        selection = null;
        rolling = true;
        rollMotion = { type: intent.type, previousReel, previousGuard: intent.type === 'surge' ? previousGuard : undefined,
          previousEnemies, column: intent.column, direction: intent.direction, hideCell: state.events[0]?.cell };
        sound.cue(intent.type === 'nudge' || intent.type === 'pincer' ? 'nudge' : intent.type === 'surge' ? 'surge' : 'reel-start');
        break;
      case 'hold':
      case 'seal':
        mode = 'reel';
        sound.cue('hold-column');
        break;
      case 'deploy':
        mode = 'reel';
        selectArrival();
        if (!state.waiting.length) notice = nameOf(state.army[intent.cell]) + '已入阵。';
        break;
      case 'feed': {
        const recipient = state.army[intent.cell];
        choosePath = rules.canPromote(recipient);
        mode = choosePath || !incomingDonor ? 'army' : 'reel';
        if (mode === 'army') selection = recipient.id;
        else selectArrival();
        break;
      }
      case 'move':
        if (!keepPanel) mode = 'army';
        if (mode === 'army') selection = state.army[intent.cell].id;
        else if (mode === 'reel') selectArrival();
        else selection = null;
        break;
      case 'gild':
        selection = state.army[intent.cell].id;
        mode = 'army';
        break;
      case 'promote':
        if (state.waiting.length) {
          mode = 'reel';
          selectArrival();
        } else {
          selection = state.army[intent.cell].id;
          mode = 'army';
        }
        break;
      case 'buy':
        clearSelection();
        mode = 'gear';
        target = { type: 'equip', id: intent.key };
        break;
      case 'relic':
        mode = 'reel';
        notice = RELICS[intent.key].name + '已生效。';
        sound.cue('reward');
        break;
      case 'equip': {
        const item = state.inventory.find(entry => entry.id === intent.id);
        notice = GEAR[item.key].name + '已装备给' + nameOf(state.army[intent.cell]) + '。';
        break;
      }
      case 'core':
        if (state.waiting.length && mode === 'reel') selectArrival(state.waiting.find(unit => unit.id === selection));
        notice = CORES[intent.key].name + '已生效。';
        break;
      case 'refresh-core':
        if (state.waiting.length && mode === 'reel') selectArrival(state.waiting.find(unit => unit.id === selection));
        sound.cue('hold-column');
        break;
      case 'fight':
        clearSelection();
        clearTimeout(beatTimer);
        beat.classList.remove('show');
        accumulator = 0;
        break;
    }
    rememberRun();
    if (!rolling) consumeEvents(Boolean(state.battle), undefined, feedFromCell);
    render();
    if (intent.type === 'buy') $('item-' + intent.key)?.focus();
    if (intent.type === 'hold') $('hold-' + intent.column)?.focus({ preventScroll: true });
    if (intent.type === 'seal') $('seal-' + intent.kind)?.focus({ preventScroll: true });
    if (rolling) reelView.play();
    return true;
  }

  function enterRun(run, tempo = 1) {
    closeSheet();
    screen = 'play';
    state = run;
    speed = tempo === 2 ? 2 : 1;
    mode = 'reel';
    clearSelection();
    if (state.phase === 'prepare') selectArrival();
    notice = '';
    rolling = false;
    rollMotion = null;
    surgeRevealUntil = 0;
    closingBattle = null;
    accumulator = 0;
    reelView.cancel();
    clearTimeout(beatTimer);
    clearTimeout(spotlightTimer);
    delete game.dataset.spotlight;
    beat.classList.remove('show');
    field.reset();
    ending.hidden = true;
    updateSpeedButton();
    rememberRun({ takeOver: true });
    render();
    if (!sheet.open) {
      if (state.phase === 'prepare') focusRollResult();
      else $('pause').focus({ preventScroll: true });
    }
    return true;
  }

  function restart(seed = nextSeed(), { boostedRolls = true, fastPlay = boostedRolls, difficulty = difficultyChoice,
    chapter = chapterFor(state).id } = {}) {
    return enterRun(rules.createGame(seed, { boostedRolls, fastPlay, difficulty, chapter }));
  }

  function retry(seed) {
    return restart(seed, { boostedRolls: state.boostedRolls === true, fastPlay: state.fastPlay === true,
      difficulty: state.difficulty ?? null });
  }

  function startChapter(chapter) {
    if (!unlocked(CHAPTERS.indexOf(chapter))) return;
    const start = () => restart(fixedSeed ?? nextSeed(), { chapter: chapter.id });
    if (savedRun) {
      openSheet('new-run', '进入' + chapter.name, [el('p', '', '新的一局会覆盖当前保存的守关进度。'),
        button('confirm-start', '开始守关', start, { className: 'primary' })]);
    } else start();
  }

  function showCover() {
    rememberRun();
    closeSheet();
    closingBattle = null;
    screen = 'cover';
    ending.hidden = true;
    render();
    $(savedRun ? 'resume-run' : 'start').focus({ preventScroll: true });
  }

  function updateSpeedButton() {
    $('speed').textContent = speed + '×';
    describe($('speed'), '战斗速度 ' + speed + ' 倍，点按切换');
  }

  for (const tab of modes) {
    tabs[tab].addEventListener('click', () => {
      if (state.phase !== 'prepare' || rolling) return;
      mode = tab;
      notice = '';
      clearSelection();
      if (tab === 'reel') selectArrival();
      render();
    });
  }
  fight.addEventListener('click', () => state.phase === 'reward' ? showReward() : apply({ type: 'fight' }));
  $('start').addEventListener('click', () => startChapter(frontier()));
  $('resume-run').addEventListener('click', () => {
    if (savedRun) enterRun(structuredClone(savedRun.state), savedRun.speed);
  });
  $('difficulty').addEventListener('click', showDifficulty);
  $('chapters').addEventListener('click', showChapters);
  $('cover-help').addEventListener('click', () => showGuide());
  $('pause').addEventListener('click', showPause);
  $('last-report').addEventListener('click', () => showReports(true));
  $('sheet-close').addEventListener('click', () => sheetKind === 'pause-guide' ? showPause() : closeSheet());
  sheet.addEventListener('cancel', event => {
    if (sheetKind === 'reward' || sheetKind === 'pause-guide') event.preventDefault();
    if (sheetKind === 'pause-guide') showPause();
  });
  sheet.addEventListener('close', () => {
    if (!sheet.open) sheetKind = null;
    previousFrame = 0;
  });
  $('speed').addEventListener('click', () => {
    speed = speed === 1 ? 2 : 1;
    updateSpeedButton();
    sound.cue('speed');
    rememberRun();
  });
  $('soul').addEventListener('click', showSoul);
  $('next-stage').addEventListener('click', () => {
    const next = CHAPTERS[CHAPTERS.indexOf(chapterFor(state)) + 1];
    if (state.phase === 'win' && next) restart(fixedSeed ?? nextSeed(), {
      chapter: next.id, difficulty: state.difficulty ?? difficultyChoice,
    });
  });
  $('again').addEventListener('click', () => retry());
  $('same-seed').addEventListener('click', () => retry(state.seed));
  $('debrief').addEventListener('click', () => showReports());
  $('end-home').addEventListener('click', showCover);
  $('sound').addEventListener('click', async () => {
    const control = $('sound');
    control.disabled = true;
    try {
      soundOn = await sound.setEnabled(!soundOn);
    } catch {
      soundOn = false;
    }
    control.querySelector('.ui-icon').classList.toggle('is-muted', !soundOn);
    control.setAttribute('aria-pressed', String(soundOn));
    describe(control, soundOn ? '关闭声音' : '开启声音');
    control.disabled = false;
  });

  addEventListener('pagehide', rememberRun);
  addEventListener('storage', event => {
    const completed = CHAPTERS.find(chapter => event.key === clearKey(chapter.id));
    if (event.newValue !== '1' || !completed || clearedChapters.has(completed.id)) return;
    clearedChapters.add(completed.id);
    if (screen === 'cover') {
      render();
      if (sheetKind === 'chapters') showChapters();
    }
  });
  document.addEventListener('visibilitychange', () => {
    previousFrame = 0;
    if (document.hidden) rememberRun();
  });

  function frame(now) {
    const dt = previousFrame ? Math.min(.1, (now - previousFrame) / 1000) : 0;
    previousFrame = now;
    if (dt > 0) fps += (1 / dt - fps) * .08;
    if (screen === 'play' && !sheet.open && !document.hidden) {
      clock += dt;
      if (closingBattle && clock >= closingBattle.until) finishWave();
      if (surgeRevealUntil && clock >= surgeRevealUntil) {
        surgeRevealUntil = 0;
        if (state.phase === 'battle') render();
      }
      if (state.phase === 'battle' && !rolling && !surgeRevealUntil) {
        accumulator += dt * speed;
        while (accumulator >= 1 / TICKS && state.phase === 'battle') {
          accumulator -= 1 / TICKS;
          const battle = state.battle;
          const wave = state.wave;
          rules.advance(state);
          consumeEvents(true);
          if (state.phase !== 'battle') {
            rememberRun();
            const tail = field.battleTail(clock);
            if (tail > 0) {
              closingBattle = { battle, wave, until: clock + tail };
              const surge = $('surge');
              if (surge) surge.disabled = true;
              if (state.phase === 'win' || state.phase === 'loss') $('pause').disabled = true;
            } else finishWave();
          } else if (state.battle.tick % 7 === 0) updateBattleHud();
        }
        if (state.phase === 'battle' && state.ticks - lastSavedTick >= TICKS * 3) rememberRun();
      }
      if (closingBattle) field.render({ ...state, phase: 'battle', battle: closingBattle.battle }, clock);
      else if (rolling && rollMotion.type === 'surge') {
        const army = state.army.map((unit, cell) => cell === rollMotion.hideCell ? null : unit);
        field.render({ ...state, army, battle: { ...state.battle, enemies: rollMotion.previousEnemies ?? [] } }, clock);
      } else field.render(state, clock);
    }
    requestAnimationFrame(frame);
  }

  function checkCampaign() {
    const run = rules.createGame(5);
    const spin = { type: 'spin' };
    const fight = { type: 'fight' };
    const surge = { type: 'surge' };
    const route = [
      [spin, { type: 'deploy', id: 3, cell: 3 }, spin, { type: 'deploy', id: 4, cell: 5 },
        spin, { type: 'deploy', id: 5, cell: 0 }, spin, { type: 'deploy', id: 6, cell: 2 }],
      [],
      [{ type: 'move', from: 0, cell: 4 }, spin, { type: 'feed', donor: 7, cell: 4, inherit: false },
        spin, { type: 'feed', donor: 8, cell: 4, inherit: false }, { type: 'promote', cell: 4, path: 'siege' }],
      [{ type: 'relic', key: 'banner' }],
      [],
      [],
    ];
    for (const [index, orders] of route.entries()) {
      for (const order of orders) if (!rules.dispatch(run, order)) return false;
      if (index === 0 && !run.roll.free) return false;
      if (!rules.dispatch(run, fight)) return false;
      const surgeAt = index === 1 ? 70 : index >= 2 ? 95 : -1;
      for (let tick = 0; tick < TICKS * 45 && run.phase === 'battle'; tick++) {
        if (tick === surgeAt && (!rules.dispatch(run, surge) || !run.events[0]?.strikeCount)) return false;
        rules.advance(run);
      }
    }
    return run.phase === 'win' && run.reports.length === chapterFor(run).waves.length;
  }

  globalThis.__omGame = {
    getState: () => ({
      selfId: 'player-1',
      players: { 'player-1': { connected: true, x: state.army.filter(Boolean).length, y: state.wave, z: 0 } },
      phase: screen === 'cover' || (state.phase === 'prepare' && state.wave === 1 && !state.totalSpins) ? 'ready'
        : closingBattle || ['prepare', 'battle', 'reward'].includes(state.phase) ? 'playing' : state.phase,
      phaseName: screen === 'cover' ? 'cover' : closingBattle ? 'battle' : state.phase,
      result: screen === 'play' && !closingBattle && ['loss', 'win'].includes(state.phase) ? state.phase : null,
      ...structuredClone({
        chapter: chapterFor(state).id,
        wave: closingBattle?.wave ?? state.wave, gate: state.gate, gold: state.gold, waiting: state.waiting, army: state.army, roll: state.roll,
        cores: state.cores, relic: state.relic, inventory: state.inventory, scarlets: state.scarlets, fed: state.fed,
        soul: state.soul, gilded: state.gilded, nudgeUsed: state.nudgeUsed, surgeUsed: state.surgeUsed,
        heldColumn: state.heldColumn ?? null, holdUsed: state.holdUsed === true,
        excludedRune: state.excludedRune ?? null, coreSpent: state.coreSpent ?? [], coreRefreshes: state.coreRefreshes ?? [],
        gateShield: state.battle?.gateShield ?? 0, rolling,
        defeated: state.defeated, totalSpins: state.totalSpins, nextPrice: rules.spinPrice(state), seed: state.seed,
        boostedRolls: state.boostedRolls === true, fastPlay: state.fastPlay === true, difficulty: state.difficulty,
        spinStreak: state.spinStreak ?? 0, freeSpin: state.freeSpin === true,
        reports: state.reports, speed, dialog: sheetKind,
      }),
    }),
    getStats: () => ({ fps: Math.round(fps), drawCalls: 1, triangles: 0,
      entities: state.army.filter(Boolean).length + (state.battle?.enemies.length ?? 0), tick: state.ticks }),
    sendAction: intent => intent?.type === 'restart' ? restart(intent.seed) : apply(intent),
    runSelfTests: () => ({ campaign: checkCampaign() }),
  };

  render();
  requestAnimationFrame(frame);
})();
