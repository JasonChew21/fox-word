(function () {
  'use strict';

  const rules = globalThis.InkPassRules;
  const { KINDS } = rules;
  const kinds = Object.keys(KINDS);
  const columns = ['左', '中', '右'];
  const rows = ['上', '中', '下'];
  const sample = ['mountain', 'wind', 'water', 'fire', 'water', 'mountain', 'wind', 'mountain', 'fire'];
  const stopTimes = [350, 520, 720];
  const fastStopTimes = [265, 410, 575];
  const teaseDelay = 100;
  const swipeThreshold = 18;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function symbol(name, className = '') {
    const node = element('span', `ui-icon icon-${name} ${className}`.trim());
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function symbolAmount(name, value, className) {
    const node = element('span', className);
    node.append(symbol(name), String(value));
    return node;
  }

  function columnOf(reel, column) {
    return [reel[column], reel[column + 3], reel[column + 6]];
  }

  function tile(kind, cell) {
    const { glyph, name, sprite } = KINDS[kind];
    const node = element('span', 'ink-rune');
    const portrait = element('span', 'ink-rune-portrait');
    portrait.style.backgroundPosition = (sprite % 3 * 50) + '% ' + (Math.floor(sprite / 3) * 100) + '%';
    node.dataset.kind = kind;
    node.append(portrait, element('span', 'ink-rune-glyph', glyph));
    if (cell === undefined) {
      node.setAttribute('aria-hidden', 'true');
    } else {
      node.id = 'rune-' + cell;
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', name + '，' + glyph + '符');
    }
    return node;
  }

  function position(offset, bump = 0) {
    return `translate3d(0, calc(var(--ink-reel-step) * ${offset} + ${bump}px), 0)`;
  }

  function showColumn(track, runes) {
    track.runes = runes;
    track.tiles = runes.map((kind, row) => tile(kind, track.column + row * 3));
    track.strip.replaceChildren(...track.tiles);
    track.offset = 0;
    track.strip.style.transform = '';
    track.window.classList.remove('ink-reel-sliding');
  }

  function setStrip(track, sequence, start, end) {
    track.strip.replaceChildren(...sequence.map(kind => tile(kind)));
    track.offset = start;
    track.end = end;
    track.strip.style.transform = position(start);
    track.window.classList.add('ink-reel-sliding');
  }

  function fillStrip(track, initial, final, motion) {
    const filler = index => kinds[(index + track.column * 3) % kinds.length];
    if (motion.type === 'nudge') {
      if (motion.direction === 1) {
        setStrip(track, [filler(0), final[0], ...initial], -2, -1);
      } else {
        setStrip(track, [filler(0), ...initial, final[2], filler(1)], -1, -2);
      }
      return;
    }
    const travel = Array.from({ length: 5 + track.column * 3 }, (_, index) => filler(index + 1));
    setStrip(track, [filler(0), ...final, ...travel, ...initial], -4 - travel.length, -1);
  }

  function inkLines(board, groups, animated) {
    if (!groups.length) return;
    const overlay = element('div', 'ink-reel-ink' + (animated ? ' ink-reel-ink-revealing' : ''));
    overlay.setAttribute('aria-hidden', 'true');
    for (const group of groups) {
      for (const { cells } of group.lines) {
        const start = cells[0];
        const end = cells[cells.length - 1];
        const x = start % 3;
        const y = Math.floor(start / 3);
        const dx = end % 3 - x;
        const dy = Math.floor(end / 3) - y;
        const hue = group.grade === 'gilded' ? ' ink-reel-ink-gilded' : group.grade === 'scarlet' ? ' ink-reel-ink-scarlet' : '';
        const line = element('span', 'ink-reel-ink-line' + hue);
        line.style.left = `calc(var(--ink-reel-cell) * .5 + var(--ink-reel-step) * ${x})`;
        line.style.top = `calc(var(--ink-reel-cell) * .5 + var(--ink-reel-step) * ${y})`;
        line.style.width = `calc(var(--ink-reel-step) * ${Math.hypot(dx, dy)})`;
        line.style.transform = `translateY(-50%) rotate(${Math.atan2(dy, dx)}rad)`;
        overlay.append(line);
      }
    }
    board.append(overlay);
  }

  function showOutcome(session, animated) {
    const { result, tracks, board } = session;
    if (!result) return;
    const tileAt = cell => tracks[cell % 3].tiles[Math.floor(cell / 3)];
    for (const group of result.groups) {
      for (const cell of group.cells) {
        const node = tileAt(cell);
        node.classList.add('ink-rune-match');
        if (group.grade === 'scarlet') node.classList.add('ink-rune-scarlet');
      }
    }
    for (const cell of result.gildedCells ?? []) {
      const tile = tileAt(cell);
      tile.classList.add('ink-rune-gilded');
      if (animated) tile.classList.add('ink-rune-gilded-reveal');
    }
    const shifted = tracks[result.rerolledColumn];
    if (shifted) shifted.window.classList.add('ink-reel-shifted');
    inkLines(board, result.groups, animated);
  }

  function outcomeCount(result, emergency) {
    return emergency ? result.groups.reduce((count, group) => count + group.lines.length, 0)
      : result.recruited ?? result.groups.length;
  }

  function outcomeText(result, emergency) {
    if (!result) return '横、竖、斜连三个同纹招兵。';
    const { groups, rebate, bonusGold, rerolledColumn, gildedCells, breezeCell } = result;
    let summary = rerolledColumn != null ? '拨符未成线' : '未连线';
    if (groups.length) {
      const count = outcomeCount(result, emergency);
      summary = emergency ? count + ' 条连线' : '连线招募 ' + count + ' 名';
    }
    const words = !emergency && result.free ? ['免费转符', summary] : [summary];
    if (groups.some(group => group.grade === 'scarlet')) words.push('朱印');
    if (gildedCells?.length) words.push('重彩');
    if (breezeCell != null) words.push('借风');
    if (result.heldColumn != null) words.push('保留' + columns[result.heldColumn] + '列');
    if (result.excludedRune) words.push('封' + KINDS[result.excludedRune].glyph + '符');
    if (result.pincerCell != null) words.push('合翼 · ' + rows[Math.floor(result.pincerCell / 3)] + '排成线');
    for (const key of result.coreBonuses ?? []) words.push(rules.CORES[key].name);
    if (rebate) words.push('返 ' + rebate + ' 金');
    if (bonusGold) words.push('多线 +' + bonusGold + ' 金');
    return words.join(' · ');
  }

  function outcomeMarks(result, emergency) {
    if (!result) return [];
    const { groups, rebate, bonusGold, rerolledColumn, gildedCells, breezeCell } = result;
    const count = outcomeCount(result, emergency);
    const marks = [groups.length
      ? element('strong', 'ink-reel-win', (emergency ? '连线 ×' : '招兵 ×') + count)
      : element('span', 'ink-reel-miss', rerolledColumn != null ? '拨符未成线' : '未成线')];
    if (groups.some(group => group.grade === 'scarlet')) marks.push(symbolAmount('rare', '朱印', 'ink-reel-stat ink-reel-rare'));
    if (gildedCells?.length) marks.push(symbolAmount('gild', '重彩', 'ink-reel-stat ink-reel-gild'));
    if (breezeCell != null) marks.push(symbolAmount('waves', '借风', 'ink-reel-stat ink-reel-breeze'));
    if (result.pincerCell != null) marks.push(symbolAmount('seal', '合翼', 'ink-reel-stat ink-reel-breeze'));
    if (result.excludedRune) marks.push(element('span', 'ink-reel-stat ink-reel-sealed-result', '封' + KINDS[result.excludedRune].glyph));
    if (result.coreBonuses?.length) {
      const bonuses = result.coreBonuses.map(key => rules.CORES[key].name);
      const mark = symbolAmount('seal', bonuses.length > 1 ? '+' + bonuses.length : bonuses[0], 'ink-reel-stat ink-reel-core-bonus');
      mark.title = bonuses.join(' · ');
      marks.push(mark);
    }
    if (rebate) marks.push(element('span', 'ink-reel-stat ink-reel-gain', `返 ${rebate} 金`));
    if (bonusGold) marks.push(element('span', 'ink-reel-stat ink-reel-gain', `多线 +${bonusGold} 金`));
    return marks;
  }

  function runLabel({ state, result, emergency, busy, motion }, price, ready) {
    const action = emergency ? '急转' : '转符';
    if (busy) {
      if (motion.type === 'nudge') return '正在拨动' + columns[motion.column] + '列';
      if (motion.type === 'pincer') return '两侧符纹合拢';
      return !emergency && result?.free ? '免费转符中' : action + '中';
    }
    if (emergency && state.surgeUsed) return '急转已用，每波只能使用一次';
    const held = !emergency && state.heldColumn != null ? '，保留' + columns[state.heldColumn] + '列' : '';
    const sealed = !emergency && state.excludedRune ? '，新落符排除' + KINDS[state.excludedRune].glyph : '';
    const label = (price === 0 ? '免费转符' : action) + '，花费 ' + price + ' 金' + held + sealed;
    if (ready) return label;
    if (emergency && !rules.surgeAvailable(state)) return label + '，本波尚未开放急转';
    if (!emergency && state.phase !== 'prepare') return label + '，准备阶段可用';
    if (!emergency && state.waiting.length) return label + '，请先安排新兵';
    return label + '，金币不足';
  }

  function guideMark(cell, className, text) {
    const mark = element('span', className, text);
    mark.dataset.cell = cell;
    mark.style.gridColumn = cell % 3 + 1;
    mark.style.gridRow = Math.floor(cell / 3) + 1;
    return mark;
  }

  function showNudgeMarks(overlay, reel, option) {
    overlay.replaceChildren();
    if (!option) return;
    const { column, direction, mode, preview, arrow } = option;
    overlay.dataset.preview = mode;
    overlay.dataset.direction = direction === -1 ? 'up' : 'down';
    const frame = element('span', 'ink-reel-guide-column');
    frame.style.gridColumn = column + 1;
    overlay.append(frame);
    if (mode === 'none') return;

    // Map the projected line back to the runes that are still visible before the move.
    const sources = reel.map((_, cell) => {
      if (cell % 3 !== column) return cell;
      const source = cell - direction * 3;
      return source >= 0 && source < reel.length ? source : null;
    });
    const entrance = sources.indexOf(null);
    const shifted = sources.map(cell => cell === null ? null : reel[cell]);
    const matches = preview.certain ? rules.groupsFor(shifted)
      : rules.nearMisses(shifted, true).filter(line => line.cell === entrance && preview.kinds.includes(line.kind));
    const highlighted = new Set(matches.flatMap(({ cells }) => cells.map(cell => sources[cell])));
    highlighted.delete(null);
    for (const cell of highlighted) {
      const source = guideMark(cell, 'ink-reel-guide-source');
      if (cell % 3 === column) source.append(element('span', 'ink-reel-guide-arrow', arrow));
      overlay.append(source);
    }
    if (!preview.certain) overlay.append(guideMark(entrance, 'ink-reel-guide-entry', '?'));
  }

  function movesTrack(session, track) {
    const { motion, result } = session;
    if (!motion || motion.type === 'pincer') return false;
    if (motion.type === 'nudge') return motion.column === track.column;
    return motion.type !== 'spin' || result?.heldColumn !== track.column;
  }

  function create({ onAction, onStop, onNear, onFinish }) {
    let active;

    function later(session, duration, callback) {
      const timer = setTimeout(() => {
        session.timers.delete(timer);
        if (active === session) callback();
      }, duration);
      session.timers.add(timer);
      return timer;
    }

    function submit(session, action) {
      if (active === session && !session.busy) onAction(action);
    }

    function nudge(session, column, direction) {
      if (session.canNudge) submit(session, { type: 'nudge', column, direction });
    }

    function clearGesture(session) {
      const gesture = session.gesture;
      if (!gesture) return;
      session.gesture = null;
      gesture.track.strip.style.transform = '';
      const node = gesture.track.window;
      node.classList.remove('ink-reel-grabbed');
      session.previewNudge?.();
      if (node.hasPointerCapture?.(gesture.id)) node.releasePointerCapture(gesture.id);
    }

    function wireGesture(session, track) {
      const node = track.window;
      node.addEventListener('pointerdown', event => {
        if (!session.canNudge || session.gesture || event.isPrimary === false || event.button !== 0) return;
        session.gesture = { track, id: event.pointerId, x: event.clientX, y: event.clientY };
        if (event.isTrusted) node.setPointerCapture?.(event.pointerId);
        node.classList.add('ink-reel-grabbed');
      });
      node.addEventListener('pointermove', event => {
        const gesture = session.gesture;
        if (gesture?.id !== event.pointerId) return;
        const x = Math.abs(event.clientX - gesture.x);
        const y = event.clientY - gesture.y;
        if (x >= swipeThreshold && x > Math.abs(y) * 1.2) {
          clearGesture(session);
        } else {
          track.strip.style.transform = position(0, Math.max(-9, Math.min(9, y * .26)));
          if (Math.abs(y) >= 6 && Math.abs(y) > x * 1.2) session.previewNudge(track.column, Math.sign(y));
          else session.previewNudge();
        }
      });
      node.addEventListener('pointerup', event => {
        const gesture = session.gesture;
        if (gesture?.id !== event.pointerId) return;
        const x = Math.abs(event.clientX - gesture.x);
        const y = event.clientY - gesture.y;
        clearGesture(session);
        if (Math.abs(y) >= swipeThreshold && Math.abs(y) > x * 1.2) {
          nudge(session, track.column, Math.sign(y));
        }
      });
      for (const eventName of ['pointercancel', 'lostpointercapture']) {
        node.addEventListener(eventName, event => {
          if (session.gesture?.id === event.pointerId) clearGesture(session);
        });
      }
    }

    function nudgeControls(session) {
      const price = rules.nudgePrice(session.state);
      const reel = session.result.reel;
      const group = element('div', 'ink-reel-nudges');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', '拨符，花费 ' + price + ' 金');
      group.title = '上下滑动符盘上的一列，或点对应箭头。';
      const overlay = element('div', 'ink-reel-guide');
      overlay.setAttribute('aria-hidden', 'true');
      session.board.append(overlay);
      const side = element('div', 'ink-reel-nudge-side');
      const label = element('div', 'ink-reel-nudge-label', '拨符');
      label.append(symbolAmount('coin', price + ' 金', 'ink-reel-cost ink-reel-nudge-cost'));
      const detail = element('p', 'ink-reel-nudge-detail');
      side.append(label, detail);
      const directions = element('div', 'ink-reel-directions');
      const choices = [];
      let suggestion;
      let priority = 0;
      let shown = null;

      function select(option = suggestion) {
        if (shown === option) return;
        if (shown) delete shown.choice.dataset.active;
        shown = option;
        detail.dataset.preview = option?.mode ?? 'none';
        if (option) {
          option.choice.dataset.active = 'true';
          detail.replaceChildren(element('strong', 'ink-reel-nudge-move', option.move),
            element('span', 'ink-reel-nudge-brief', option.hint));
        } else detail.textContent = '本盘无可补线';
        showNudgeMarks(overlay, reel, option);
      }

      for (const column of [0, 1, 2]) {
        const pair = element('div', 'ink-reel-directions-pair');
        const columnName = element('span', 'ink-reel-column-name', columns[column] + '列');
        columnName.setAttribute('aria-hidden', 'true');
        pair.append(columnName);
        for (const direction of [-1, 1]) {
          const up = direction === -1;
          const preview = rules.nudgePreview(reel, column, direction);
          const glyphs = preview.kinds.map(kind => KINDS[kind]?.glyph ?? kind);
          const mode = preview.certain ? 'certain' : glyphs.length ? 'candidate' : 'none';
          const arrow = up ? '↑' : '↓';
          const move = columns[column] + '列' + (up ? '上拨' : '下拨');
          const hint = mode === 'certain' ? '必成线' : mode === 'candidate' ? '补到' + glyphs.join('或') + '才成线' : '无法成线';
          const caption = mode === 'certain' ? '必成' : mode === 'candidate' ? '可补' : '无解';
          const choice = element('button', 'ink-reel-nudge');
          choice.id = `nudge-${column}-${up ? 'up' : 'down'}`;
          choice.type = 'button';
          choice.dataset.preview = mode;
          const name = element('span', 'ink-reel-nudge-name');
          name.append(element('span', 'ink-reel-direction-arrow', arrow), caption);
          choice.append(name);
          if (mode === 'candidate') choice.append(element('span', 'ink-reel-nudge-preview', glyphs.join('/')));
          const option = { choice, column, direction, mode, preview, move, hint, arrow };
          choices.push(option);
          const rank = preview.certain ? kinds.length + 1 : glyphs.length;
          if (rank > priority) {
            priority = rank;
            suggestion = option;
          }
          const actionLabel = (up ? '上推' : '下推') + columns[column] + '列，花费 ' + price + ' 金，'
            + (preview.certain ? '确定成线' : hint);
          choice.setAttribute('aria-label', actionLabel);
          choice.title = actionLabel;
          choice.addEventListener('focus', () => select(option));
          choice.addEventListener('blur', () => select());
          choice.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') select(option); });
          choice.addEventListener('pointerleave', () => { if (!choice.matches(':focus-visible')) select(); });
          choice.addEventListener('pointerdown', () => select(option));
          choice.addEventListener('click', () => nudge(session, column, direction));
          pair.append(choice);
        }
        directions.append(pair);
      }
      if (suggestion) suggestion.choice.dataset.suggested = 'true';
      session.previewNudge = (column, direction) => select(choices.find(option => option.column === column && option.direction === direction));
      select();
      group.append(directions, side);
      return group;
    }

    function holdControls(session) {
      const { state, result, busy } = session;
      if (!state.cores.includes('anchor') || state.waiting.length && !busy) return null;
      const row = element('div', 'ink-reel-hold');
      const title = element('span', 'ink-reel-hold-title');
      title.append(symbol('seal'), '留列');
      row.append(title);
      if (busy) {
        if (result?.heldColumn == null) return null;
        row.append(element('span', 'ink-reel-hold-note', '已留' + columns[result.heldColumn] + '列'));
        return row;
      }
      if (state.holdUsed || !result) {
        row.append(element('span', 'ink-reel-hold-note', state.holdUsed ? '本波已用' : '转符后选列'));
        return row;
      }
      if (!rules.canHoldColumn(state)) return null;

      const choose = element('div', 'ink-reel-hold-choices');
      choose.setAttribute('role', 'group');
      choose.setAttribute('aria-label', '保留一列，下一次只转其余两列');
      const held = state.heldColumn ?? null;
      for (const [column, direction] of columns.entries()) {
        const runes = columnOf(result.reel, column);
        const guaranteed = runes.every(kind => kind === runes[0]);
        const active = held === column;
        const option = element('button', 'ink-reel-hold-choice');
        option.id = 'hold-' + column;
        option.type = 'button';
        option.setAttribute('aria-pressed', String(active));
        const label = active ? '取消保留' + direction + '列' : '保留' + direction + '列';
        const symbols = runes.map(kind => KINDS[kind].glyph).join('、');
        option.setAttribute('aria-label', label + '，' + symbols + (guaranteed ? '，必成一线' : ''));
        option.title = option.getAttribute('aria-label');
        option.append(element('strong', '', direction));
        if (guaranteed) option.append(element('small', 'ink-reel-hold-sure', '成'));
        option.addEventListener('click', () => submit(session, { type: 'hold', column }));
        choose.append(option);
      }
      const kept = held == null ? [] : columnOf(result.reel, held);
      const sure = kept.length > 0 && kept.every(kind => kind === kept[0]);
      const text = held == null ? '下次保留一列' : sure
        ? '必成' + KINDS[kept[0]].glyph + '符线'
        : '下转留' + columns[held] + '列';
      row.append(choose, element('span', 'ink-reel-hold-note', text));
      return row;
    }

    function sealControls(session) {
      const { state, busy } = session;
      if (busy || state.waiting.length || !state.cores.includes('seal')) return null;
      const choices = rules.sealOptions(state);
      if (!choices.length) return null;
      const panel = element('div', 'ink-reel-hold ink-reel-seal');
      const title = element('span', 'ink-reel-hold-title');
      title.append(symbol('seal'), '封符');
      const group = element('div', 'ink-reel-hold-choices');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', '选一个符纹从下一转的新落符中排除');
      for (const kind of choices) {
        const active = state.excludedRune === kind;
        const glyph = KINDS[kind].glyph;
        const button = element('button', 'ink-reel-hold-choice ink-reel-seal-choice', glyph);
        button.id = 'seal-' + kind;
        button.type = 'button';
        button.dataset.kind = kind;
        button.setAttribute('aria-pressed', String(active));
        button.setAttribute('aria-label', (active ? '取消封' : '封') + glyph + '符');
        button.title = button.getAttribute('aria-label');
        button.addEventListener('click', () => submit(session, { type: 'seal', kind }));
        group.append(button);
      }
      const note = state.excludedRune ? '避开' + KINDS[state.excludedRune].glyph + '符' : '下转排除';
      panel.append(title, group, element('span', 'ink-reel-hold-note', note));
      return panel;
    }

    function pincerControls(session) {
      if (session.busy || session.state.waiting.length) return null;
      const candidates = rules.pincerOptions(session.state);
      if (!candidates.length) return null;
      const panel = element('div', 'ink-reel-hold ink-reel-pincer');
      const title = element('span', 'ink-reel-hold-title');
      title.append(symbol('seal'), '合翼');
      const group = element('div', 'ink-reel-hold-choices');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', '左右同符，花 1 金补中间一格');
      for (const { row, kind } of candidates) {
        const label = rows[row] + '排' + KINDS[kind].glyph + '符';
        const button = element('button', 'ink-reel-hold-choice ink-reel-pincer-choice');
        button.id = 'pincer-' + row;
        button.type = 'button';
        button.append(element('span', '', rows[row]), element('strong', '', KINDS[kind].glyph));
        button.setAttribute('aria-label', '合翼补齐' + label + '，花费 1 金');
        button.title = button.getAttribute('aria-label');
        const highlight = enabled => {
          for (const [column, track] of session.tracks.entries()) {
            track.tiles[row]?.classList.toggle(column === 1 ? 'ink-rune-pincer-center' : 'ink-rune-pincer-edge', enabled);
          }
        };
        button.addEventListener('pointerenter', () => highlight(true));
        button.addEventListener('focus', () => highlight(true));
        button.addEventListener('pointerleave', () => { if (!button.matches(':focus-visible')) highlight(false); });
        button.addEventListener('blur', () => highlight(false));
        button.addEventListener('click', () => submit(session, { type: 'pincer', row }));
        group.append(button);
      }
      panel.append(title, group, symbolAmount('coin', rules.PINCER_PRICE + ' 金', 'ink-reel-hold-note ink-reel-pincer-price'));
      return panel;
    }

    function streakStatus(state) {
      const target = rules.STREAK_TARGET;
      const status = element('div', 'ink-spin-streak');
      const hasReward = state.freeSpin === true;
      const count = hasReward ? target : (state.spinStreak ?? 0);
      const label = hasReward ? '已获免费转符' : '付费整盘连中' + count + '/' + target;
      status.setAttribute('role', 'img');
      status.setAttribute('aria-label', label);
      status.title = hasReward ? label : label + '，满格后免费转符';
      status.classList.toggle('ink-spin-streak-ready', hasReward);
    const meter = element('span', 'ink-streak-meter');
    meter.setAttribute('aria-hidden', 'true');
    for (let index = 0; index < target; index++) {
      meter.append(element('i', index < count ? 'ink-streak-mark on' : 'ink-streak-mark'));
    }
    status.append(`连中 ${count}/${target}`, meter);
      return status;
    }

    function showControls(session, announce = false) {
      const { node, state, result, controls, strategies, emergency, busy, motion, fightNode, coreNode, board, announcement } = session;
      const price = emergency ? rules.surgePrice(state) : rules.spinPrice(state);
      const ready = emergency ? rules.canSurge(state) : state.phase === 'prepare' && !state.waiting.length && state.gold >= price;
      const type = emergency ? 'surge' : 'spin';
      const used = !busy && emergency && state.surgeUsed;
      const free = !emergency && (busy ? motion.type === 'spin' && result?.free === true : price === 0);
      const label = runLabel(session, price, ready);
      const actions = element('div', 'ink-reel-actions');
      const run = element('button', 'primary ink-reel-run');
      run.id = emergency ? 'surge-spin' : 'spin';
      run.type = 'button';
      run.disabled = busy || !ready;
      run.setAttribute('aria-label', label);
      run.title = label;
      const name = element('span', 'ink-reel-run-name');
      name.append(symbol(used ? 'check' : emergency ? 'strike' : 'dice', 'ink-reel-run-icon'), emergency ? '急转' : '转符');
      run.append(name);
      if (busy) run.append(symbol('clock'));
      if (free) run.append(element('span', 'ink-reel-run-note', '免费'));
      else if (used) run.append(element('span', 'ink-reel-run-note', '已用'));
      else if (!busy) run.append(symbolAmount('coin', price, 'ink-reel-cost'));
      run.classList.toggle('ink-reel-free', free);
      run.addEventListener('click', () => { if (!run.disabled) submit(session, { type }); });
      actions.append(run);
      if (!emergency && fightNode) actions.append(fightNode);

      const summary = busy ? (motion.type === 'pincer' ? '两侧符纹正在合拢。' : '转轴正在落定。') : outcomeText(result, emergency);
      const info = element('p', 'ink-reel-result');
      info.setAttribute('aria-hidden', 'true');
      info.title = summary;
      if (!busy) info.append(...outcomeMarks(result, emergency));
      if (announce) later(session, 0, () => { announcement.textContent = summary; });
      else announcement.textContent = summary;
      controls.replaceChildren(actions, info);
      const hold = emergency ? null : holdControls(session);
      if (hold) controls.append(hold);
      const extras = emergency ? [] : [sealControls(session), pincerControls(session)].filter(Boolean);
      strategies.replaceChildren(...extras);
      strategies.hidden = !extras.length;
      const showStreak = !busy && !emergency && state.fastPlay === true && (state.freeSpin || state.spinStreak > 0);
      if (showStreak || coreNode) {
        const meta = element('div', 'ink-reel-meta');
        if (showStreak) meta.append(streakStatus(state));
        if (coreNode) meta.append(coreNode);
        controls.append(meta);
      }
      session.canNudge = Boolean(!busy && !emergency && result && state.heldColumn == null && rules.canNudge(state));
      board.classList.toggle('ink-reel-nudgeable', session.canNudge);
      if (session.canNudge) {
        const nudges = nudgeControls(session);
        board.title = nudges.title;
        node.insertBefore(nudges, announcement);
      } else board.title = '横、竖或斜向相连的三个同纹可以成线。';
      board.setAttribute('aria-description', board.title);
    }

    function cancel() {
      if (!active) return;
      clearGesture(active);
      for (const timer of active.timers) clearTimeout(timer);
      if (active.busy) {
        for (const track of active.tracks) {
          track.strip.onanimationend = null;
          track.strip.style.animationName = 'none';
        }
      }
      active = null;
    }

    function render(state, { motion = null, coreNode = null, fightNode = null, emergency = false, animateOutcome = false } = {}) {
      if (motion && active?.motion === motion && active.result === state.roll) return active.node;
      cancel();
      const node = element('section', emergency ? 'ink-reel ink-reel-emergency' : 'ink-reel');
      const board = element('div', 'ink-reel-board');
      const controls = element('div', 'ink-reel-controls');
      const strategies = element('div', 'ink-reel-strategies');
      const announcement = element('p', 'ui-sr-only');
      announcement.setAttribute('role', 'status');
      announcement.setAttribute('aria-live', 'polite');
      announcement.setAttribute('aria-atomic', 'true');
      const result = state.roll;
      const reel = result?.reel ?? sample;
      const session = { node, board, controls, strategies, announcement, state, result, coreNode, fightNode, emergency, motion, busy: Boolean(motion),
        tracks: [], timers: new Set(), gesture: null };
      active = session;
      board.setAttribute('role', 'group');
      board.setAttribute('aria-label', '九宫符盘');
      if (session.busy) board.setAttribute('aria-busy', 'true');
      const held = emergency ? null : state.heldColumn ?? result?.heldColumn ?? null;
      for (const column of [0, 1, 2]) {
        const window = element('div', 'ink-reel-window');
        const strip = element('div', 'ink-reel-strip');
        const track = { column, window, strip };
        window.setAttribute('role', 'group');
        window.setAttribute('aria-label', columns[column] + '列' + (held === column ? '，留列' : ''));
        window.append(strip);
        session.tracks.push(track);
        const final = columnOf(reel, column);
        if (movesTrack(session, track)) {
          fillStrip(track, columnOf(motion.previousReel ?? sample, column), final, motion);
        } else {
          showColumn(track, motion?.type === 'pincer' ? columnOf(motion.previousReel ?? reel, column) : final);
        }
        if (held === column) {
          window.classList.add('ink-reel-held');
          const seal = element('span', 'ink-reel-hold-stamp', '留');
          seal.setAttribute('aria-hidden', 'true');
          window.append(seal);
        }
        wireGesture(session, track);
        board.append(window);
      }
      if (!motion) showOutcome(session, animateOutcome);
      node.append(board, controls, strategies, announcement);
      showControls(session, animateOutcome);
      return node;
    }

    function glide(session, track, target, duration, bump, done) {
      const style = track.strip.style;
      const animation = bump ? 'ink-reel-brake' : 'ink-reel-glide';
      const complete = () => {
        clearTimeout(fallback);
        session.timers.delete(fallback);
        track.offset = target;
        track.strip.onanimationend = null;
        style.transform = position(target);
        style.animationName = 'none';
        done();
      };
      track.strip.onanimationend = event => {
        if (event.target === track.strip && event.animationName === animation) complete();
      };
      style.setProperty('--ink-reel-travel-from', position(track.offset));
      style.setProperty('--ink-reel-travel-to', position(target));
      style.setProperty('--ink-reel-travel-bump', position(target, bump));
      style.animationDuration = duration + 'ms';
      style.animationName = animation;
      // Detached or throttled views may never emit animationend.
      const fallback = later(session, duration + 34, complete);
    }

    function settle(session, track) {
      showColumn(track, columnOf(session.result?.reel ?? sample, track.column));
      onStop({ column: track.column });
    }

    function finish(session) {
      if (active !== session) return;
      session.busy = false;
      session.board.removeAttribute('aria-busy');
      showOutcome(session, true);
      showControls(session, true);
      onFinish();
    }

    function playSpin(session) {
      const moving = session.tracks.filter(track => movesTrack(session, track));
      const last = moving.at(-1);
      const readyFirst = moving.slice(0, -1);
      const visible = session.tracks.filter(track => track !== last);
      const timing = session.state.fastPlay === true ? fastStopTimes : stopTimes;
      const coastTime = timing[moving.length - 2];
      let coasted = false;
      let braking = false;
      function brakeLast() {
        if (active !== session || !coasted || braking || visible.some(track => !track.runes)) return;
        braking = true;
        const known = Array.from({ length:9 }, (_, cell) => session.tracks[cell % 3].runes?.[Math.floor(cell / 3)] ?? null);
        const potential = rules.nearMisses(known);
        const highlight = potential.length === 1 ? potential[0].cells.filter(cell => cell !== potential[0].cell)
          .map(cell => session.tracks[cell % 3].tiles[Math.floor(cell / 3)]) : [];
        for (const tile of highlight) tile.classList.add('ink-rune-potential');
        if (highlight.length) onNear();
        if (active !== session) return;
        glide(session, last, last.end, timing[moving.length - 1] - coastTime + (highlight.length ? teaseDelay : 0), 3, () => {
          for (const tile of highlight) tile.classList.remove('ink-rune-potential');
          settle(session, last);
          finish(session);
        });
      }
      for (const [index, track] of readyFirst.entries()) {
        glide(session, track, track.end, timing[index], 3, () => {
          settle(session, track);
          brakeLast();
        });
      }
      glide(session, last, last.end - 3, coastTime, 0, () => {
        coasted = true;
        brakeLast();
      });
    }

    function play() {
      const session = active;
      if (!session?.busy || session.started) return;
      session.started = true;
      const { motion, tracks } = session;
      const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      if (motion.type === 'pincer') {
        const cell = session.result.pincerCell;
        const row = Math.floor(cell / 3);
        const track = tracks[1];
        const overlay = element('div', 'ink-reel-guide ink-pincer-motion');
        overlay.setAttribute('aria-hidden', 'true');
        overlay.append(guideMark(cell - 1, 'ink-pincer-wing ink-pincer-wing-left'),
          guideMark(cell + 1, 'ink-pincer-wing ink-pincer-wing-right'));
        if (!reduced) session.board.append(overlay);
        later(session, reduced ? 0 : 210, () => {
          overlay.remove();
          const kind = session.result.reel[cell];
          const next = tile(kind, cell);
          track.tiles[row].replaceWith(next);
          track.tiles[row] = next;
          track.runes[row] = kind;
          if (!reduced) next.classList.add('ink-rune-pincer-reveal');
          onStop({ column: 1 });
          finish(session);
        });
      } else if (reduced) {
        later(session, 0, () => {
          const moving = tracks.filter(track => movesTrack(session, track));
          for (const track of moving) {
            if (active !== session) return;
            settle(session, track);
          }
          finish(session);
        });
      } else if (motion.type === 'nudge') {
        const track = tracks[motion.column];
        glide(session, track, track.end, 240, motion.direction * 3, () => {
          settle(session, track);
          finish(session);
        });
      } else {
        playSpin(session);
      }
    }

    return { render, play, cancel };
  }

  globalThis.InkPassReel = { create };
})();
