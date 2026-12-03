(function () {
  'use strict';

  const TICKS = 30;
  const MAX_GATE = 12;
  const START_GOLD = 14;
  const FAST_SPIN_CAP = 5;
  const STREAK_TARGET = 3;
  const FAST_CLEAR_BONUS = 4;
  const CORE_AFTER = 3;
  const MID_WAVE = 3;
  const PROMOTION_XP = 2;
  const REROLL_COST = 2;
  const SOUL_CAP = 5;
  const GILD_CHANCE = .10;
  const BOOSTED_GILD_CHANCE = .26;
  const CHAIN_CHANCE = .40;
  const SURGE_WAVE = 5;
  const FAST_SURGE_WAVE = 2;
  const FAST_SURGE_COST = 4;
  const SURGE_GUARD_CAP = 8;
  const CROSSING_START = .29;
  const CROSSING_END = .49;
  const LANTERN_WARD_REACH = .22;
  const LANTERN_WARD_FRACTION = .55;
  const LANTERN_WARD_REFILL = Math.round(2.4 * TICKS);
  const DIFFICULTY_PRESETS = Object.freeze({
    easy: Object.freeze({ hp: 75, damage: 75, gold: 28, assist: 85 }),
    fast: Object.freeze({ hp: 100, damage: 100, gold: 22, assist: 66 }),
    hard: Object.freeze({ hp: 140, damage: 135, gold: 16, assist: 38 }),
  });
  const DIFFICULTY_LIMITS = Object.freeze({
    hp: Object.freeze({ min: 50, max: 175, step: 5 }),
    damage: Object.freeze({ min: 50, max: 175, step: 5 }),
    gold: Object.freeze({ min: 8, max: 36, step: 1 }),
    assist: Object.freeze({ min: 0, max: 100, step: 1 }),
  });
  const REAR_FIRST = [3, 4, 5, 0, 1, 2];
  const PAYLINES = [
    { cells: [0, 1, 2], mark: 'line' }, { cells: [3, 4, 5], mark: 'line' }, { cells: [6, 7, 8], mark: 'line' },
    { cells: [0, 3, 6], mark: 'guard' }, { cells: [1, 4, 7], mark: 'guard' }, { cells: [2, 5, 8], mark: 'guard' },
    { cells: [0, 4, 8], mark: 'curl' }, { cells: [2, 4, 6], mark: 'curl' },
  ];
  const MARKS = {
    line: { name: '直锋', detail: '对满血敌人增伤 30%。' },
    curl: { name: '回锋', detail: '触发一次邻近溅射，或给第一名溅射目标附加 19% 攻击伤害。' },
    guard: { name: '藏锋', detail: '生命上限 +4。' },
    chisel: { name: '断砚', detail: '攻击忽略敌人最多 1.6 点护甲。' },
    execute: { name: '沉锋', detail: '对生命不超过 40% 的敌人增伤 30%。' },
    focus: { name: '叠痕', detail: '连续攻击同一主目标时，从第二击起对它增伤 20%。' },
    momentum: { name: '掠毫', detail: '攻击击杀敌人后，下一次攻击提前 0.2 秒。' },
    drag: { name: '曳墨', detail: '主攻击的减速时间增加 0.6 秒，原先没有减速也生效。' },
    fray: { name: '锁毫', detail: '对已经减速的敌人增伤 25%。' },
    veil: { name: '压绢', detail: '每波首次受击时减伤 65%。' },
    shelter: { name: '护页', detail: '开战时为相邻友军各加 2 点护盾。' },
    mend: { name: '缝墨', detail: '每第三击为附近生命比例最低的伤兵恢复 2 点生命。' },
  };
  const MARK_POOLS = {
    line: ['line', 'chisel', 'execute', 'focus'],
    curl: ['curl', 'momentum', 'drag', 'fray'],
    guard: ['guard', 'veil', 'shelter', 'mend'],
  };
  const RARE_MARKS = Object.values(MARK_POOLS).flatMap(pool => pool.slice(1));
  const KINDS = {
    mountain: { name: '岩卫', glyph: '山', role: '拦截', sprite: 0, hp: 17, damage: 3.6, interval: 26, reach: .43, paths: {
      bastion: { name: '镇关', detail: '生命增加，承受攻击更少。', hp: 9, armor: 1.5 },
      shove: { name: '崩崖', detail: '提前迎击，重击能减速。', damage: 1.9, reach: -.10, slow: 21 },
    } },
    wind: { name: '风弦', glyph: '风', role: '远射', sprite: 1, hp: 8, damage: 2.75, interval: 15, reach: .075, paths: {
      pierce: { name: '穿云', detail: '箭矢能追击邻近目标，射程提前。', splash: .60, reach: -.025 },
      patrol: { name: '巡山', detail: '横向射程扩大，射速加快。', range: 1, interval: -3 },
    } },
    water: { name: '水祝', glyph: '水', role: '迟滞', sprite: 2, hp: 12, damage: 2.35, interval: 17, reach: .12, slow: 17, paths: {
      spring: { name: '回泉', detail: '攻击时恢复附近一名友军的生命。', heal: 2.3 },
      frost: { name: '凝溪', detail: '减速更久，伤害提高。', slow: 22, damage: 1.65 },
    } },
    fire: { name: '焰师', glyph: '火', role: '溅射', sprite: 3, hp: 10, damage: 3.9, interval: 20, reach: .18, splash: .26, paths: {
      spread: { name: '漫焰', detail: '墨焰波及更多敌人，溅射加重。', splash: .24 },
      siege: { name: '焚垒', detail: '对重敌和首领造成额外伤害。', heavy: 1.8, damage: .6 },
    } },
  };
  const RUNES = Object.keys(KINDS);
  const CORES = {
    echo: { name: '随笔', detail: '随培养最深的守军调整符盘，让同类符更常出现。' },
    refund: { name: '回墨', detail: '准备阶段付费整盘转符未连线时返还 1 金。' },
    edge: { name: '砺锋', detail: '拨列连线招募的守军自带 1 点经验。' },
    breeze: { name: '借风', detail: '拨列新落的风符可借形，补成一道符线。' },
    chain: { name: '续契', detail: '献祭时有 40% 机会保留祭兵，每名祭兵至多保留一次。' },
    laststand: { name: '背水', detail: '关门耐久至多 6 时，本波准备阶段的首次连线加送一名同类普通守军。' },
    alchemist: { name: '炼墨', detail: '整盘转符未连线时额外获得 1 点墨魂。' },
    still: { name: '定盘', detail: '拨列少花 1 金。' },
    anchor: { name: '留列', detail: '每波可留一次。看完盘面选一列，下一次整盘转符只转其余两列。' },
    seal: { name: '封符', detail: '每波可选一种符纹。下一次整盘转符的落符排除它，原样保留的列照常结算。' },
    vanguard: { name: '先声', detail: '本波首次横线招来的守军，额外获得 1 点经验。' },
    credit: { name: '留筹', detail: '每波第一次付费整盘落空后，下次付费整盘少花 2 金，最低花 1 金。' },
    glean: { name: '引墨', detail: '每波第一次招募出现斜线时，立即获得 1 点墨魂。' },
    pincer: { name: '合翼', detail: '空盘可选一行。若左右同符，花 1 金补上中间一格并结算连线。每波一次。' },
    cross: { name: '并曜', detail: '同波首次招齐不同系别时，凑齐的那一盘新兵各多 1 点经验。' },
    relay: { name: '接脉', detail: '每波首次消耗异系祭兵时，主力额外获得 1 点经验。' },
    formation: { name: '成阵', detail: '以至少三种守军开战，关门初始获得 3 点护盾。' },
    dualmark: { name: '叠印', detail: '吞噬时可保留一枚主印，再继承另一枚不同的副印。' },
    reprise: { name: '回卷', detail: '本波首次付费整盘连成至少两线，送一次免费转符。' },
    mend: { name: '安营', detail: '守住一波且没有漏敌时，修复关门 2 点耐久。' },
    supply: { name: '伏甲', detail: '以至少 8 金开战时，每位前排守军初始获得 3 点护盾。' },
  };
  const CORE_TIERS = [
    ['echo', 'refund', 'edge'], ['breeze', 'chain', 'laststand'], ['alchemist', 'still', 'anchor'],
  ];
  const CORE_EXTRAS = [
    ['seal', 'vanguard', 'credit', 'glean'],
    ['pincer', 'cross', 'relay', 'formation'],
    ['dualmark', 'reprise', 'mend', 'supply'],
  ];
  const PINCER_PRICE = 1;
  const GILDED = {
    mountain: { name: '鎏金岩卫', detail: '额外获得 5 点生命，开战时为相邻友军各加 3 点护盾。', hp: 5, allyShield: 3 },
    fire: { name: '鎏金焰师', detail: '每第五次攻击引发一次更广的爆焰，额外打击附近敌人。', burstEvery: 5 },
  };
  const GEAR = {
    stone: { name: '玄铁重盾', icon: 'gate', detail: '承伤时反震近敌，关门得 2 点护盾。约每秒触发一次。',
      cost: 4, hp: 9, armor: 1.5 },
    bell: { name: '落翎弓', icon: 'strike', detail: '攻速加快，每第三击向主目标身边再打出两道追击。',
      cost: 4, interval: -6 },
    inkstone: { name: '朱砂砚', icon: 'blaze', detail: '攻击留下余烬，2 秒内再次命中会引爆附近敌军。',
      cost: 5, damage: 2.8 },
    sash: { name: '洛水玉瓶', icon: 'drop', detail: '每第三击治一人，余量化成护盾。回泉的每次治疗都触发。',
      cost: 4, shield: 8 },
    talisman: { name: '阴阳佩', icon: 'seal', detail: '吞噬经验翻倍，可兼修两枚刻印，对重敌额外增伤。',
      cost: 5, heavy: 1.35 },
  };
  const RELICS = {
    banner: { name: '山口旗', detail: '每一名守军的生命上限增加 4。' },
    chest: { name: '积墨匣', detail: '立即获得 3 金，守住第四、第五波时各再获得 3 金。' },
    lamp: { name: '照关灯', detail: '立即修复 4 点关门耐久，守住第四、第五波时各再修复 1 点。' },
  };
  const ENEMIES = {
    scout: { name: '游墨', hp: 7, hit: 2, size: 34, speed: .158, damage: 1.8 },
    shade: { name: '潜影', hp: 9, hit: 2, size: 37, speed: .178, damage: 2.8, flank: true },
    heavy: { name: '沉墨', hp: 19, hit: 3, size: 46, speed: .128, damage: 4.2, heavy: true },
    elite: { name: '披砚兽', hp: 44, hit: 4, size: 59, speed: .122, damage: 5.4, armor: 2.1, heavy: true, elite: true },
    swarm: { name: '墨螟', hp: 8, hit: 1, size: 26, speed: .198, damage: 1.6 },
    boss: { name: '伏潮墨兽', hp: 152, hit: MAX_GATE, size: 76, speed: .115, damage: 7.2,
      armor: 2, heavy: true, boss: true },
    raider: { name: '折锋客', hp: 9, hit: 2, size: 41, speed: .175, damage: 2.4 },
    gorgeBoss: { name: '断崖石魁', hp: 164, hit: MAX_GATE, size: 83, speed: .115, damage: 7.5,
      armor: 2.2, heavy: true, boss: true },
    lantern: { name: '引灯使', hp: 13, hit: 2, size: 42, speed: .124, damage: 2.1, wardMax: 16 },
    lanternBoss: { name: '照夜将', hp: 146, hit: MAX_GATE, size: 79, speed: .114, damage: 7.0,
      armor: 1.8, heavy: true, boss: true },
  };
  const WAVES = [
    { name: '山门试锋', threat: '游墨从峡口和两翼陆续接近', tactic: '岩卫上前接敌，风弦在后排支援。',
      spacing: .70, hpBonus: 0, order: [[1,'scout'],[1,'scout'],[0,'scout'],[2,'scout'],[1,'scout'],[2,'scout']] },
    { name: '长雾绕关', threat: '潜影从右侧绕开前排', tactic: '在潜影接近的一侧留一名后排守军。',
      spacing: .55, hpBonus: 2, order: [[2,'shade'],[1,'scout'],[0,'scout'],[2,'shade'],[1,'scout'],[2,'shade'],[0,'scout'],[1,'scout']] },
    { name: '披砚渡峡', threat: '披砚兽披甲入场，潜影趁机绕后', tactic: '让岩卫接住披砚兽，水祝减速，给主力争取连打重敌的时间。',
      spacing: .48, hpBonus: 4, order: [[0,'elite'],[1,'scout'],[2,'shade'],[0,'scout'],[2,'shade'],[0,'heavy'],[1,'scout'],[2,'scout'],[0,'scout']] },
    { name: '百螟过滩', threat: '大批墨螟成群涌进河滩', tactic: '把焰师放到后排，溅射前进中的墨螟群。', spacing: .32, hpBonus: 2,
      order: [[1,'swarm'],[0,'swarm'],[1,'swarm'],[2,'swarm'],[0,'swarm'],[2,'swarm'],[1,'swarm'],[1,'swarm'],
        [2,'swarm'],[0,'scout'],[1,'swarm'],[0,'swarm'],[2,'swarm'],[2,'swarm'],[0,'swarm'],[1,'swarm'],[0,'swarm']] },
    { name: '三汊合潮', threat: '重敌在前缠斗，潜影从侧面绕后', tactic: '稳住前排，并让后排互相支援，避免潜影落到孤立的守军身上。', spacing: .39, hpBonus: 6,
      order: [[2,'heavy'],[0,'shade'],[1,'swarm'],[2,'scout'],[0,'shade'],[1,'heavy'],[0,'swarm'],[2,'heavy'],
        [1,'scout'],[0,'heavy'],[2,'scout'],[1,'swarm'],[0,'shade'],[2,'swarm']] },
    { name: '伏潮叩关', threat: '伏潮墨兽冲进军阵，半血后提速', tactic: '用高耐久前排拖住首领，让转职后的主力和减速在后面接上。', spacing: .40, hpBonus: 6,
      order: [[1,'scout'],[0,'heavy'],[2,'shade'],[1,'boss'],[2,'swarm'],[0,'scout'],[1,'swarm'],[2,'shade'],
        [0,'heavy'],[2,'scout'],[1,'scout'],[0,'swarm'],[2,'heavy']] },
  ];
  const STORES = [
    ['stone','bell','sash'], ['bell','inkstone','sash'], ['inkstone','stone','talisman'],
    ['bell','sash','talisman'], ['inkstone','sash','stone'], ['stone','bell','inkstone','sash','talisman'],
  ];
  const GORGE_WAVES = [
    { name: '索径试锋', threat: '折锋客入峡后会横移，向场中央汇合', tactic: '让岩卫先行截住合流的敌军，水祝在后面叠减速。',
      spacing: .68, hpBonus: 0, order: [[0,'raider',1],[1,'scout'],[2,'scout'],[0,'raider',1],[0,'scout'],[2,'scout'],[2,'raider',1]] },
    { name: '双索夺道', threat: '折锋客向左侧汇聚，潜影从另一侧贴近后排', tactic: '前排靠近折锋客，另一侧安排后排接应潜影。',
      spacing: .49, hpBonus: 1, order: [[1,'raider',0],[2,'shade'],[0,'scout'],[1,'raider',0],[1,'scout'],[2,'shade'],
        [2,'raider',1],[1,'scout'],[2,'shade'],[1,'raider',0]] },
    { name: '夹壁沉砚', threat: '披砚兽横移到侧翼，墨螟从另一边压来', tactic: '用单体主力对付披砚兽，让焰师吸引并清理聚在一起的墨螟。',
      spacing: .48, hpBonus: 3, order: [[0,'swarm'],[1,'elite',2],[0,'swarm'],[0,'swarm'],[0,'raider',1],[2,'heavy'],
        [0,'swarm'],[1,'raider',2],[1,'scout'],[0,'swarm'],[2,'scout']] },
    { name: '回风合围', threat: '重敌在军阵中央合围，潜影从侧翼绕后', tactic: '给前排岩卫配盾或安排水祝治疗，把耐打的后排放到潜影过来的方向。',
      spacing: .40, hpBonus: 5, order: [[2,'heavy',1],[0,'shade'],[0,'raider',1],[2,'scout'],[0,'heavy',1],[0,'shade'],
        [1,'swarm'],[2,'raider',1],[1,'heavy'],[2,'scout'],[0,'shade'],[2,'swarm'],[1,'raider',2]] },
    { name: '石魁横峡', threat: '石魁横穿军阵，半血后破甲冲锋', tactic: '把擅打重敌的主力摆在石魁最终接近的一侧，留后排守军拦潜影。',
      spacing: .42, hpBonus: 4, order: [[1,'scout'],[2,'raider',1],[0,'shade'],[0,'gorgeBoss',2],[1,'swarm'],[1,'heavy'],
        [0,'shade'],[2,'swarm'],[0,'raider',1],[0,'scout'],[2,'raider',1],[2,'heavy'],[0,'shade'],[1,'scout']] },
  ];
  const LANTERN_WAVES = [
    { name: '引灯入关', threat: '引灯使为前方游墨挡伤', tactic: '用焰师同时烧到游墨和身后的引灯使。',
      spacing: .56, hpBonus: 0, order: [[1,'scout'],[1,'lantern'],[0,'scout'],[2,'scout'],[1,'scout'],[0,'scout'],
        [2,'swarm'],[1,'swarm']] },
    { name: '双灯并进', threat: '沉墨和潜影从两侧来袭，近处的引灯使为它们挡伤', tactic: '用岩卫拖住沉墨，穿云和漫焰可以击中后方的引灯使。',
      spacing: .43, hpBonus: 1, order: [[0,'heavy'],[0,'lantern'],[2,'shade'],[2,'lantern'],[1,'scout'],[0,'scout'],
        [1,'swarm'],[2,'shade'],[2,'swarm'],[1,'swarm'],[0,'scout']] },
    { name: '重甲映灯', threat: '披砚兽身后有两名引灯使，潜影从另一侧来袭', tactic: '护盾破掉约 2.4 秒后恢复。用溅射削弱引灯使，趁盾破打披砚兽。',
      spacing: .39, hpBonus: 3, order: [[0,'elite'],[0,'lantern'],[1,'scout'],[2,'shade'],[2,'lantern'],[0,'lantern'],
        [1,'swarm'],[1,'swarm'],[2,'scout'],[0,'heavy'],[1,'scout'],[2,'swarm']] },
    { name: '群螟逐灯', threat: '引灯使紧跟成群的墨螟', tactic: '用穿云和漫焰削薄敌群，同时打到墨螟身后的引灯使。',
      spacing: .30, hpBonus: 3, order: [[0,'swarm'],[1,'swarm'],[0,'lantern'],[2,'swarm'],[1,'swarm'],[1,'lantern'],
        [2,'swarm'],[2,'lantern'],[0,'swarm'],[1,'swarm'],[2,'swarm'],[0,'swarm'],[0,'lantern'],[2,'swarm'],
        [1,'swarm'],[0,'scout'],[2,'swarm']] },
    { name: '照夜叩关', threat: '照夜将居中推进，能得到更远处引灯使的护盾', tactic: '先清引灯使，用岩卫和减速留住照夜将。首领半血后破甲提速。',
      spacing: .36, hpBonus: 4, order: [[0,'scout'],[2,'shade'],[1,'lanternBoss'],[0,'lantern'],[2,'lantern'],[1,'swarm'],
        [0,'heavy'],[2,'swarm'],[1,'lantern'],[0,'swarm'],[2,'scout'],[1,'heavy'],[2,'lantern'],[0,'scout'],[2,'swarm']] },
  ];
  const CHAPTERS = [
    { id: 'wudu', name: '雾渡', image: 'assets/pass.webp', note: '稳住军阵，迎战伏潮墨兽。', waves: WAVES, stores: STORES,
      starters: [[1, 'mountain'], [4, 'wind']] },
    { id: 'gorge', name: '回风峡', image: 'assets/gorge.webp', note: '敌军会横穿峡谷，按它们的去向布阵。', waves: GORGE_WAVES,
      stores: [['stone','inkstone','bell'], ['sash','bell','stone'], ['talisman','inkstone','sash'],
        ['stone','sash','talisman'], ['stone','bell','inkstone','sash','talisman']],
      starters: [[1, 'mountain'], [4, 'water']] },
    { id: 'lantern', name: '照夜关', image: 'assets/lantern-pass.webp', note: '击破引灯使的护盾，再迎战照夜将。', waves: LANTERN_WAVES,
      stores: [['inkstone','bell','stone'], ['bell','sash','stone'], ['talisman','inkstone','stone'],
        ['inkstone','sash','bell'], ['stone','bell','inkstone','sash','talisman']],
      starters: [[1, 'mountain'], [4, 'fire']] },
  ];

  function chapterFor(state) {
    return CHAPTERS.find(chapter => chapter.id === state.chapter) ?? CHAPTERS[0];
  }

  function waveFor(state, wave = state.wave) {
    return chapterFor(state).waves[wave - 1];
  }

  function pathLane({ lane, origin, turnTo, progress }) {
    if (turnTo === undefined) return lane;
    const portion = Math.max(0, Math.min(1, (progress - CROSSING_START) / (CROSSING_END - CROSSING_START)));
    return origin + (turnTo - origin) * portion * portion * (3 - 2 * portion);
  }

  function random(state, stream = 'randomSeed') {
    state[stream] = (state[stream] + 0x6D2B79F5) >>> 0;
    let n = state[stream];
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  }

  function normalizeDifficulty(options) {
    return Object.fromEntries(Object.entries(DIFFICULTY_LIMITS).map(([key, { min, max }]) => {
      const input = options?.[key];
      const value = typeof input === 'string' && input.trim() ? Number(input) : input;
      const normalized = Number.isFinite(value)
        ? Math.min(max, Math.max(min, Math.round(value)))
        : DIFFICULTY_PRESETS.fast[key];
      return [key, normalized];
    }));
  }

  function createGame(seed = 1, { boostedRolls = true, fastPlay = boostedRolls, difficulty, chapter } = {}) {
    const stage = chapterFor({ chapter });
    const army = Array(6).fill(null);
    for (const [index, [cell, kind]] of stage.starters.entries()) {
      army[cell] = { id: index + 1, kind, xp: 0, mark: null, grade: 'plain', path: null };
    }
    const settings = difficulty == null ? null : normalizeDifficulty(difficulty);
    return {
      seed: seed >>> 0, randomSeed: seed >>> 0, gradeSeed: (seed ^ 0xA5A5A5A5) >>> 0,
      chainSeed: (seed ^ 0x9E3779B9) >>> 0, boostedRolls, assistSeed: (seed ^ 0x85EBCA6B) >>> 0,
      chapter: stage.id, phase: 'prepare', wave: 1, gate: MAX_GATE,
      gold: settings?.gold ?? (fastPlay === true ? DIFFICULTY_PRESETS.fast.gold : START_GOLD),
      ...(settings ? { difficulty: settings } : {}),
      fastPlay: fastPlay === true, spinStreak: 0, freeSpin: false,
      army,
      waiting: [], roll: null, spins: 0, totalSpins: 0, nextId: stage.starters.length + 1,
      cores: [], relic: null, inventory: [], nudgeUsed: false, surgeUsed: false, laststandUsed: false,
      heldColumn: null, holdUsed: false,
      excludedRune: null, spinCredit: 0, coreSpent: [], coreRefreshes: [], waveKinds: [],
      soul: 0, soulFed: false, events: [], battle: null, reports: [],
      defeated: 0, raised: 0, scarlets: 0, gilded: 0, fed: 0, ticks: 0,
    };
  }

  function groupsFor(reel) {
    const remaining = PAYLINES.filter(({ cells }) => reel[cells[0]] && cells.every(cell => reel[cell] === reel[cells[0]]));
    const groups = [];
    while (remaining.length) {
      const first = remaining.shift();
      const lines = [first];
      const cells = new Set(first.cells);
      for (const line of lines) {
        for (let i = remaining.length - 1; i >= 0; i--) {
          if (!remaining[i].cells.some(cell => line.cells.includes(cell))) continue;
          const [overlap] = remaining.splice(i, 1);
          lines.push(overlap);
          overlap.cells.forEach(cell => cells.add(cell));
        }
      }
      const rare = lines.length > 1;
      groups.push({ kind: reel[first.cells[0]], cells: [...cells].sort((a, b) => a - b), lines,
        grade: rare ? 'scarlet' : 'plain', mark: rare ? 'guard' : first.mark });
    }
    return groups;
  }

  function nearMisses(reel, includeColumns = false) {
    return PAYLINES.flatMap(({ cells }) => {
      if (!includeColumns && cells[0] % 3 === cells[1] % 3) return [];
      const [a, b, c] = cells.map(cell => reel[cell]);
      if (a === b && a !== c) return [{ cells, kind: a, cell: cells[2] }];
      if (a === c && a !== b) return [{ cells, kind: a, cell: cells[1] }];
      if (b === c && b !== a) return [{ cells, kind: b, cell: cells[0] }];
      return [];
    });
  }

  function runeWeights(state, excludedRune = null) {
    const weights = Object.fromEntries(RUNES.map(key => [key, 1]));
    if (state.cores.includes('echo')) {
      const lead = state.army.filter(Boolean).reduce((best, unit) => !best || unit.xp > best.xp ? unit : best, null);
      if (lead) weights[lead.kind] += 1.25;
    }
    if (RUNES.includes(excludedRune)) weights[excludedRune] = 0;
    return weights;
  }

  function spinPrice(state) {
    const fast = state.fastPlay === true;
    if (state.freeSpin === true) return 0;
    const price = fast ? Math.min(3 + state.spins, FAST_SPIN_CAP) : 3 + state.spins;
    return Math.max(1, price - (state.spinCredit ?? 0));
  }

  function showRoll(state, reel, matches, { rebate = 0, rerolledColumn = null, nudgeDirection = null,
    breezeCell = null, pincerCell = null, emergency = false } = {}) {
    const gildChance = state.boostedRolls === true ? BOOSTED_GILD_CHANCE : GILD_CHANCE;
    const groups = matches.map(group => {
      if (group.grade !== 'plain' || !GILDED[group.kind] || random(state, 'gradeSeed') >= gildChance) return group;
      return { ...group, grade: 'gilded' };
    });
    const gildedCells = groups.filter(group => group.grade === 'gilded').flatMap(group => group.cells).sort((a, b) => a - b);
    state.roll = { reel, groups, rebate, rerolledColumn, nudgeDirection, breezeCell, emergency, gildedCells };
    if (pincerCell !== null) state.roll.pincerCell = pincerCell;
    return groups;
  }

  function rollQuality(groups) {
    return { rare: groups.some(group => group.grade === 'scarlet'), colorful: groups.some(group => group.grade === 'gilded') };
  }

  function lineCount(groups) {
    return groups.reduce((total, group) => total + group.lines.length, 0);
  }

  function recruitMark(state, mark, grade, id) {
    if (!mark) return mark;
    const rare = grade === 'scarlet' || grade === 'gilded';
    if (!rare && state.wave < 2) return mark;
    const pool = rare ? RARE_MARKS : MARK_POOLS[mark];
    if (!pool) return mark;
    // A recruit's identity supplies a repeatable draw across saved runs.
    const stream = { randomSeed: (state.seed ^ Math.imul(id, 0x9E3779B9) ^ 0xB5297A4D) >>> 0 };
    return pool[Math.floor(random(stream) * pool.length)];
  }

  function makeRecruit(state, { kind, mark, grade }, xp = 0) {
    const id = state.nextId++;
    state.raised++;
    if (grade === 'scarlet') state.scarlets++;
    if (grade === 'gilded') state.gilded++;
    return { id, kind, mark: recruitMark(state, mark, grade, id), grade, xp, path: null };
  }

  function recruit(state, reel, matches, options) {
    const groups = showRoll(state, reel, matches, options);
    const nudged = state.roll.rerolledColumn !== null;
    const pinched = options?.pincerCell != null;
    const xp = nudged && state.cores.includes('edge') ? 1 : 0;
    const leading = groups.findIndex(group => group.lines.some(line => line.mark === 'line'));
    const vanguard = leading >= 0 && triggerCore(state, 'vanguard');
    const previousKinds = state.waveKinds ?? [];
    const waveKinds = [...new Set([...previousKinds, ...groups.map(group => group.kind)])];
    const cross = waveKinds.length >= 2 && waveKinds.length > previousKinds.length && triggerCore(state, 'cross');
    state.waveKinds = waveKinds;
    if (groups.some(group => group.lines.some(line => line.mark === 'curl')) && triggerCore(state, 'glean')) addSoul(state, 1);
    state.waiting = groups.map((group, index) => makeRecruit(state, group, xp + Number(vanguard && index === leading) + Number(cross)));
    if (groups.length && state.cores.includes('laststand') && state.gate <= 6 && !state.laststandUsed) {
      state.laststandUsed = true;
      state.waiting.push(makeRecruit(state, { kind: groups[0].kind, mark: null, grade: 'plain' }));
    }
    const count = state.waiting.length;
    state.roll.recruited = count;
    state.events = [{ type: pinched ? 'pincer' : nudged ? 'nudge' : 'spin', count, ...rollQuality(groups) }];
  }

  function addSoul(state, amount) {
    state.soul = Math.min(SOUL_CAP, state.soul + amount);
  }

  function coreAvailable(state, key) {
    return state.cores.includes(key) && !state.coreSpent?.includes(key);
  }

  function spendCore(state, key) {
    (state.coreSpent ??= []).push(key);
  }

  function triggerCore(state, key) {
    if (!coreAvailable(state, key)) return false;
    spendCore(state, key);
    (state.roll.coreBonuses ??= []).push(key);
    return true;
  }

  function fullReel(state, guaranteeLine = false, heldColumn = null, excludedRune = null) {
    const draw = runeDrawer(state, excludedRune);
    const reel = Array.from({ length: 9 }, (_, cell) => cell % 3 === heldColumn ? state.roll.reel[cell] : draw());
    let groups = groupsFor(reel);
    const assistChance = (state.difficulty?.assist ?? DIFFICULTY_PRESETS.fast.assist) / 100;
    if (!groups.length && ((state.boostedRolls === true && random(state, 'assistSeed') < assistChance) || guaranteeLine)) {
      const candidates = nearMisses(reel, true).filter(({ cell, kind }) => cell % 3 !== heldColumn && kind !== excludedRune);
      if (candidates.length) {
        const { cell, kind } = candidates[Math.floor(random(state, 'assistSeed') * candidates.length)];
        reel[cell] = kind;
      } else if (guaranteeLine) {
        const line = heldColumn === null ? PAYLINES[0] : PAYLINES[3 + (heldColumn + 1) % 3];
        for (const cell of line.cells) reel[cell] = reel[line.cells[0]];
      }
      groups = groupsFor(reel);
    }
    if (!groups.length) addSoul(state, state.cores.includes('alchemist') ? 2 : 1);
    return { reel, groups };
  }

  function runeDrawer(state, excludedRune = null) {
    const weights = runeWeights(state, excludedRune);
    const choices = RUNES.filter(kind => weights[kind] > 0);
    const weight = choices.reduce((sum, kind) => sum + weights[kind], 0);
    return () => {
      let value = random(state) * weight;
      return choices.find(kind => (value -= weights[kind]) < 0) || choices.at(-1);
    };
  }

  function spin(state) {
    const cost = spinPrice(state);
    if (state.waiting.length || cost > state.gold) return false;
    const fast = state.fastPlay === true;
    const free = cost === 0;
    const heldColumn = validColumn(state.heldColumn) && canHoldColumn(state) ? state.heldColumn : null;
    const excludedRune = sealOptions(state).includes(state.excludedRune) ? state.excludedRune : null;
    const { reel, groups } = fullReel(state, fast && state.totalSpins === 0, heldColumn, excludedRune);
    const rebate = cost > 0 && state.cores.includes('refund') && !groups.length ? 1 : 0;
    state.gold -= cost - rebate;
    if (!free) {
      state.spins++;
      state.spinCredit = 0;
    }
    state.totalSpins++;
    state.heldColumn = null;
    state.excludedRune = null;
    recruit(state, reel, groups, { rebate });
    if (excludedRune !== null) {
      spendCore(state, 'seal');
      state.roll.excludedRune = excludedRune;
    }
    if (heldColumn !== null) {
      state.holdUsed = true;
      state.roll.heldColumn = heldColumn;
    }
    if (!free && !groups.length && triggerCore(state, 'credit')) state.spinCredit = 2;
    const lines = lineCount(groups);
    const bonusGold = fast && lines >= 2 ? Math.min(lines, 3) : 0;
    if (fast && !free) state.spinStreak = lines ? (state.spinStreak ?? 0) + 1 : 0;
    const streakEarned = fast && !free && state.spinStreak >= STREAK_TARGET;
    const freeEarned = streakEarned || !free && lines >= 2 && triggerCore(state, 'reprise');
    state.freeSpin = freeEarned;
    if (streakEarned) state.spinStreak = 0;
    if (fast || free || freeEarned) {
      state.gold += bonusGold;
      const benefits = { bonusGold, free, freeEarned };
      Object.assign(state.roll, benefits);
      Object.assign(state.events[0], benefits);
    }
    return true;
  }

  function nudgePrice(state) { return REROLL_COST - Number(state.cores.includes('still')); }

  function canHoldColumn(state) {
    return state.phase === 'prepare' && state.cores.includes('anchor') && !state.holdUsed
      && !state.waiting.length && state.roll?.reel?.length === 9
      && (validColumn(state.heldColumn) || state.gold >= spinPrice(state));
  }

  function holdColumn(state, column) {
    if (!validColumn(column) || !canHoldColumn(state)) return false;
    state.heldColumn = state.heldColumn === column ? null : column;
    return true;
  }

  function sealOptions(state) {
    if (state.phase !== 'prepare' || !coreAvailable(state, 'seal') || state.waiting.length
      || (state.excludedRune == null && state.gold < spinPrice(state))) return [];
    return RUNES.slice();
  }

  function sealRune(state, kind) {
    if (!sealOptions(state).includes(kind)) return false;
    if (state.gold < spinPrice(state) && state.excludedRune !== kind) return false;
    state.excludedRune = state.excludedRune === kind ? null : kind;
    return true;
  }

  function pincerOptions(state) {
    if (state.phase !== 'prepare' || !coreAvailable(state, 'pincer') || state.gold < PINCER_PRICE
      || state.waiting.length || state.roll?.groups?.length !== 0 || state.roll.reel?.length !== 9) return [];
    return [0, 1, 2].flatMap(row => {
      const left = row * 3;
      const kind = state.roll.reel[left];
      return kind === state.roll.reel[left + 2] && RUNES.includes(kind) ? [{row, cell:left + 1, kind}] : [];
    });
  }

  function pincer(state, row) {
    const choice = pincerOptions(state).find(option => option.row === row);
    if (!choice) return false;
    const reel = state.roll.reel.slice();
    reel[choice.cell] = choice.kind;
    state.gold -= PINCER_PRICE;
    state.heldColumn = null;
    spendCore(state, 'pincer');
    recruit(state, reel, groupsFor(reel), { pincerCell: choice.cell });
    return true;
  }

  function canNudge(state) {
    return state.phase === 'prepare' && state.roll?.groups.length === 0 && !state.nudgeUsed
      && !state.waiting.length && state.gold >= nudgePrice(state);
  }

  function validColumn(column) {
    return Number.isInteger(column) && column >= 0 && column < 3;
  }

  function validNudge(column, direction) {
    return validColumn(column) && (direction === -1 || direction === 1);
  }

  function shiftColumn(reel, column, direction) {
    const entrance = direction === 1 ? column : column + 6;
    const exit = direction === 1 ? column + 6 : column;
    const middle = column + 3;
    const shifted = reel.slice();
    shifted[exit] = reel[middle];
    shifted[middle] = reel[entrance];
    shifted[entrance] = null;
    return { shifted, entrance };
  }

  function lineEntrances(reel, entrance) {
    const compatible = new Set();
    for (const { cells } of PAYLINES) {
      if (!cells.includes(entrance)) continue;
      const [a, b] = cells.filter(cell => cell !== entrance).map(cell => reel[cell]);
      if (a === b) compatible.add(a);
    }
    return RUNES.filter(kind => compatible.has(kind));
  }

  function nudgePreview(reel, column, direction) {
    if (!Array.isArray(reel) || reel.length !== 9 || !validNudge(column, direction)) return { certain: false, kinds: [] };
    const { shifted, entrance } = shiftColumn(reel, column, direction);
    return { certain: groupsFor(shifted).length > 0, kinds: lineEntrances(shifted, entrance) };
  }

  function nudge(state, column, direction) {
    if (!validNudge(column, direction) || !canNudge(state)) return false;
    const { shifted, entrance } = shiftColumn(state.roll.reel, column, direction);
    const incoming = runeDrawer(state)();
    let breezeCell = null;
    shifted[entrance] = incoming;
    if (incoming === 'wind' && state.cores.includes('breeze')) {
      const kinds = lineEntrances(shifted, entrance);
      if (kinds.length && !kinds.includes(incoming)) {
        shifted[entrance] = kinds[0];
        breezeCell = entrance;
      }
    }
    state.gold -= nudgePrice(state);
    state.nudgeUsed = true;
    state.heldColumn = null;
    recruit(state, shifted, groupsFor(shifted), { rerolledColumn: column, nudgeDirection: direction, breezeCell });
    return true;
  }

  function coreOffer(state) {
    if (state.phase !== 'prepare') return [];
    const slot = state.cores.length;
    const base = CORE_TIERS[slot];
    const open = slot === 0 ? state.totalSpins >= CORE_AFTER || state.wave >= 2 : state.wave >= slot + 2;
    if (!base || !open) return [];
    const extras = CORE_EXTRAS[slot];
    const source = { draftSeed: (state.seed ^ Math.imul(slot + 1, 0x9e3779b9)) >>> 0 };
    const extrasIndex = 1 + Math.floor(random(source, 'draftSeed') * (extras.length - 1));
    const shown = [extras[0], extras[extrasIndex]];
    const offered = state.coreRefreshes?.[slot] ? extras.filter(key => !shown.includes(key)) : shown;
    return [...offered, ...base];
  }

  function coreReady(state) { return coreOffer(state).length > 0; }

  function canRefreshCore(state) {
    return coreReady(state) && state.soul >= 1 && !state.coreRefreshes?.[state.cores.length];
  }

  function refreshCore(state) {
    if (!canRefreshCore(state)) return false;
    state.soul--;
    (state.coreRefreshes ??= [])[state.cores.length] = true;
    return true;
  }

  function validCell(cell) { return Number.isInteger(cell) && cell >= 0 && cell < 6; }
  function canPromote(unit) { return Boolean(unit && unit.xp >= PROMOTION_XP && !unit.path); }
  function market(state) {
    return { gear: chapterFor(state).stores[state.wave - 1], relics: [] };
  }

  function experienceFrom(donor, consumed = true) {
    return 1 + Math.floor(donor.xp / 2) + (consumed && donor.grade === 'gilded' ? 2 : 0);
  }

  function equippedGear(state, unit) {
    return state.inventory.find(item => item.unit === unit.id)?.key ?? null;
  }

  function relayApplies(state, donor, recipient, consumed) {
    return consumed && donor.kind !== recipient.kind && coreAvailable(state, 'relay');
  }

  function donorMark(donor, choice) {
    if (choice === true) return donor.mark ?? donor.secondMark;
    return choice && (choice === donor.mark || choice === donor.secondMark) ? choice : null;
  }

  function feedResult(state, donor, recipient, { consumed = true, inherit = false } = {}) {
    const pendant = equippedGear(state, recipient) === 'talisman';
    const gained = experienceFrom(donor, consumed) * (pendant ? 2 : 1) + Number(relayApplies(state, donor, recipient, consumed));
    let { mark, secondMark = null } = recipient;
    const incoming = donorMark(donor, inherit);
    if (incoming && incoming !== mark && incoming !== secondMark) {
      if ((pendant || state.cores.includes('dualmark')) && mark) secondMark = incoming;
      else mark = incoming;
    }
    return { gained, mark, secondMark };
  }

  function feed(state, action) {
    const target = state.army[action.cell];
    if (!validCell(action.cell) || !target || target.id === action.donor) return false;
    const pending = state.waiting.findIndex(unit => unit.id === action.donor);
    const placed = state.army.findIndex(unit => unit?.id === action.donor);
    if (pending < 0 && placed < 0) return false;
    const donor = pending >= 0 ? state.waiting[pending] : state.army[placed];
    if (typeof action.inherit === 'string' && !donorMark(donor, action.inherit)) return false;
    const retained = state.cores.includes('chain') && !donor.retained && random(state, 'chainSeed') < CHAIN_CHANCE;
    if (retained) donor.retained = true;
    else {
      if (pending >= 0) state.waiting.splice(pending, 1);
      else state.army[placed] = null;
      const item = state.inventory.find(gear => gear.unit === donor.id);
      if (item) item.unit = null;
      if (!state.soulFed) {
        addSoul(state, 1);
        state.soulFed = true;
      }
    }
    const { gained, mark, secondMark } = feedResult(state, donor, target, { consumed: !retained, inherit: action.inherit });
    if (relayApplies(state, donor, target, !retained)) spendCore(state, 'relay');
    target.xp += gained;
    target.mark = mark;
    if (secondMark) target.secondMark = secondMark;
    state.fed++;
    state.events = [{ type: 'feed', cell: action.cell, gained, retained }];
    return true;
  }

  function canGild(state, cell) {
    if (state.phase !== 'prepare' || state.soul < SOUL_CAP || !validCell(cell)) return false;
    const unit = state.army[cell];
    return Boolean(unit && unit.grade !== 'gilded' && GILDED[unit.kind]);
  }

  function gild(state, cell) {
    if (!canGild(state, cell)) return false;
    state.army[cell].grade = 'gilded';
    state.soul -= SOUL_CAP;
    state.gilded++;
    state.events = [{ type: 'gild', cell }];
    return true;
  }

  function buy(state, key) {
    if (!market(state).gear.includes(key) || state.inventory.some(item => item.key === key) || state.gold < GEAR[key].cost) return false;
    state.gold -= GEAR[key].cost;
    state.inventory.push({ id: key, key, unit: null });
    return true;
  }

  function chooseRelic(state, key) {
    if (!Object.hasOwn(RELICS, key)) return false;
    state.relic = key;
    if (key === 'chest') state.gold += 3;
    if (key === 'lamp') state.gate = Math.min(MAX_GATE, state.gate + 4);
    state.phase = 'prepare';
    state.events = [{ type: 'relic', key }];
    return true;
  }

  function neighbors(cell) {
    if (!validCell(cell)) return [];
    const column = cell % 3;
    const adjacent = [(cell + 3) % 6];
    if (column > 0) adjacent.push(cell - 1);
    if (column < 2) adjacent.push(cell + 1);
    return adjacent;
  }

  function hasMark(unit, mark) {
    return unit.mark === mark || unit.secondMark === mark;
  }

  function combatProfile(state, cell, unit = state.army[cell]) {
    if (!unit) return null;
    const kind = KINDS[unit.kind];
    const path = kind.paths[unit.path] || {};
    const key = equippedGear(state, unit);
    const gear = GEAR[key] ?? {};
    const gilded = unit.grade === 'gilded' ? GILDED[unit.kind] : null;
    const rare = unit.grade === 'scarlet' || Boolean(gilded);
    const adjacent = neighbors(cell).map(neighbor => state.army[neighbor]?.kind);
    const mountainWater = unit.kind === 'mountain' && adjacent.includes('water');
    const fireWind = unit.kind === 'fire' && adjacent.includes('wind');
    return {
      kind: unit.kind, id: unit.id, mark: unit.mark, secondMark: unit.secondMark ?? null, gear: key,
      hp: kind.hp + Math.min(unit.xp, 6) * 2 + (rare ? 4 : 0) + (hasMark(unit, 'guard') ? 4 : 0)
        + (path.hp || 0) + (gear.hp || 0) + (gilded?.hp || 0) + (state.relic === 'banner' ? 4 : 0),
      armor: (path.armor || 0) + (gear.armor || 0), shield: (gear.shield || 0) + (mountainWater ? 4 : 0),
      damage: (kind.damage + Math.min(unit.xp, 8) * .7 + (path.damage || 0) + (gear.damage || 0)) * (rare ? 1.28 : 1),
      interval: Math.max(9, kind.interval + (path.interval || 0) + (gear.interval || 0)),
      reach: kind.reach + (path.reach || 0), range: Math.max(path.range || 0, cell >= 3 ? 1 : 0),
      slow: (kind.slow || 0) + (path.slow || 0) + (hasMark(unit, 'drag') ? .6 * TICKS : 0),
      splash: (kind.splash || 0) + (path.splash || 0) + (fireWind ? .16 : 0),
      heavy: (path.heavy || 1) * (gear.heavy || 1), heal: path.heal || 0,
      allyShield: (gilded?.allyShield || 0) + (hasMark(unit, 'shelter') ? 2 : 0),
      burstEvery: gilded?.burstEvery || 0,
      resonance: mountainWater ? '山水共鸣 · 开战护盾 +4' : fireWind ? '风火共鸣 · 溅射 +16%' : null,
    };
  }

  function fieldDepth(cell) { return cell < 3 ? .61 : .79; }

  function makeDefender(state, cell, attackAt) {
    const profile = combatProfile(state, cell);
    return profile && { ...profile, x: cell % 3, depth: fieldDepth(cell), maxHp: profile.hp, maxShield: profile.shield, attackAt, attacks: 0 };
  }

  function startBattle(state) {
    if (state.waiting.length || !state.army.some(Boolean)) return false;
    const wave = waveFor(state);
    const difficulty = state.difficulty ?? DIFFICULTY_PRESETS.fast;
    const hpScale = difficulty.hp / 100;
    const damageScale = difficulty.damage / 100;
    const queue = wave.order.map(([lane, kind, turnTo], id) => {
      const base = ENEMIES[kind];
      const hp = Math.max(1, Math.round((base.hp + (base.boss ? 0 : wave.hpBonus)) * hpScale));
      const hit = base.boss ? base.hit : Math.max(1, Math.round(base.hit * damageScale));
      return { ...base, id, lane, kind, hp, maxHp: hp, hit, damage: base.damage * damageScale,
        ...(base.wardMax ? { wardHp: base.wardMax, wardRefillAt: 0 } : {}),
        ...(turnTo === undefined ? {} : { origin: lane, turnTo }),
        progress: 0, slowUntil: 0, strikeAt: 0,
        spawnAt: Math.round((.30 + id * wave.spacing) * TICKS) };
    });
    const defenders = state.army.map((_, cell) => makeDefender(state, cell, cell * 2));
    const events = [{ type: 'start' }];
    if (state.cores.includes('supply') && state.gold >= 8) {
      for (const defender of defenders.slice(0, 3)) {
        if (!defender) continue;
        defender.shield += 3;
        defender.maxShield += 3;
      }
    }
    for (const [cell, defender] of defenders.entries()) {
      if (!defender?.allyShield) continue;
      const targets = [];
      for (const neighbor of neighbors(cell)) {
        const ally = defenders[neighbor];
        if (!ally) continue;
        ally.shield += defender.allyShield;
        ally.maxShield += defender.allyShield;
        targets.push({ cell: neighbor, amount: defender.allyShield });
      }
      if (targets.length) events.push({ type: 'ward', cell, targets });
    }
    const formation = state.cores.includes('formation') && new Set(state.army.filter(Boolean).map(unit => unit.kind)).size >= 3;
    state.battle = { queue, next: 0, enemies: [], tick: 0, defenders, gateBefore: state.gate, defeated: 0,
      gateShield: formation ? 3 : 0, leaks: [0, 0, 0], laneDamage: [0, 0, 0], down: 0, dealt: Array(6).fill(0) };
    state.heldColumn = null;
    state.excludedRune = null;
    state.phase = 'battle';
    state.events = events;
    return true;
  }

  function surgePrice(state) { return state.fastPlay === true ? FAST_SURGE_COST : 5 + state.spins; }

  function surgeCell(state) {
    return REAR_FIRST.find(cell => !state.army[cell] && !state.battle?.defenders[cell]) ?? null;
  }

  function surgeAvailable(state) {
    const firstWave = state.fastPlay === true ? FAST_SURGE_WAVE : SURGE_WAVE;
    return state.phase === 'battle' && Boolean(state.battle) && state.wave >= firstWave && state.wave <= chapterFor(state).waves.length
      && !state.surgeUsed;
  }

  function canSurge(state) {
    return surgeAvailable(state) && state.gold >= surgePrice(state);
  }

  function strikeSurge(state, wins, kind, event) {
    const { battle } = state;
    const targets = battle.enemies.filter(enemy => enemy.hp > 0);
    if (!targets.length) return;
    const damage = 12 + (lineCount(wins) - 1) * 3 + (event.rare || event.colorful ? 4 : 0);
    const before = battle.defeated;
    for (const enemy of targets) hurt(state, enemy, damage, null);
    const killed = battle.defeated - before;
    event.strikeCount = targets.length;
    if (killed) event.strikeKills = killed;
    const hits = targets.map(hitPosition);
    state.events.push({ type: 'surge-strike', kind, hits, killed });
    battle.enemies = targets.filter(enemy => enemy.hp > 0);
  }

  function surge(state) {
    if (!canSurge(state)) return false;
    state.gold -= surgePrice(state);
    state.surgeUsed = true;
    const battle = state.battle;
    const { reel, groups } = fullReel(state);
    const wins = showRoll(state, reel, groups, { emergency: true });
    const quality = rollQuality(wins);
    const event = { type: 'surge', count: 0, guard: 0, ...quality };
    state.events = [event];
    if (wins.length) {
      const cell = surgeCell(state);
      const strongest = wins.find(group => group.grade === 'gilded') || wins.find(group => group.grade === 'scarlet') || wins[0];
      if (cell === null) {
        const guard = 3 + wins.length + Number(quality.rare || quality.colorful);
        event.guard = Math.min(SURGE_GUARD_CAP - battle.gateShield, guard);
        battle.gateShield += event.guard;
        if (state.fastPlay === true) strikeSurge(state, wins, strongest.kind, event);
      } else {
        const unit = makeRecruit(state, strongest);
        state.army[cell] = unit;
        battle.defenders[cell] = makeDefender(state, cell, battle.tick + 2);
        if (unit.kind === 'wind') {
          for (const neighbor of neighbors(cell)) {
            const ally = battle.defenders[neighbor];
            if (ally?.kind !== 'fire') continue;
            const { splash, resonance } = combatProfile(state, neighbor);
            Object.assign(ally, { splash, resonance });
          }
        }
        event.count = 1;
        event.cell = cell;
      }
    }
    return true;
  }

  function dispatch(state, action) {
    if (!action) return false;
    if (state.phase === 'reward') return action.type === 'relic' && chooseRelic(state, action.key);
    if (state.phase === 'battle') return action.type === 'surge' && surge(state);
    if (state.phase !== 'prepare') return false;
    const previousEvents = state.events;
    state.events = [];
    const accepted = prepare(state, action);
    if (!accepted) state.events = previousEvents;
    return accepted;
  }

  function prepare(state, action) {
    switch (action.type) {
      case 'spin': return spin(state);
      case 'nudge': return nudge(state, action.column, action.direction);
      case 'hold': return holdColumn(state, action.column);
      case 'seal': return sealRune(state, action.kind);
      case 'pincer': return pincer(state, action.row);
      case 'refresh-core': return refreshCore(state);
      case 'gild': return gild(state, action.cell);
      case 'core':
        if (!coreOffer(state).includes(action.key)) return false;
        state.cores.push(action.key);
        return true;
      case 'deploy': {
        const index = state.waiting.findIndex(unit => unit.id === action.id);
        if (index < 0 || !validCell(action.cell) || state.army[action.cell]) return false;
        const [unit] = state.waiting.splice(index, 1);
        state.army[action.cell] = unit;
        state.events = [{ type: 'place', cell: action.cell }];
        return true;
      }
      case 'move': {
        const { from, cell } = action;
        if (!validCell(from) || !validCell(cell) || from === cell || !state.army[from]) return false;
        const swapped = Boolean(state.army[cell]);
        [state.army[from], state.army[cell]] = [state.army[cell], state.army[from]];
        state.events = [{ type: 'move', from, cell, swapped }];
        return true;
      }
      case 'feed': return feed(state, action);
      case 'promote': {
        const unit = state.army[action.cell];
        if (!validCell(action.cell) || !canPromote(unit) || !Object.hasOwn(KINDS[unit.kind].paths, action.path)) return false;
        unit.path = action.path;
        state.events = [{ type: 'promote', cell: action.cell, name: KINDS[unit.kind].paths[unit.path].name }];
        return true;
      }
      case 'buy': return buy(state, action.key);
      case 'equip': {
        const unit = state.army[action.cell];
        const item = state.inventory.find(item => item.id === action.id);
        if (!validCell(action.cell) || !unit || !item) return false;
        const equipped = state.inventory.find(other => other.unit === unit.id);
        if (equipped) equipped.unit = null;
        item.unit = unit.id;
        return true;
      }
      case 'fight': return startBattle(state);
      default: return false;
    }
  }

  function wardSource(state, enemy) {
    if (state.chapter !== 'lantern' || !state.battle || enemy.kind === 'lantern' || enemy.hp <= 0) return null;
    const targetLane = pathLane(enemy);
    const width = enemy.kind === 'lanternBoss' ? 1.55 : 1.05;
    let source = null;
    let closest = Infinity;
    for (const lantern of state.battle.enemies) {
      if (lantern.kind !== 'lantern' || lantern.hp <= 0 || !(lantern.wardHp > 0)) continue;
      const distance = enemy.progress - lantern.progress;
      if (distance < 0 || distance > LANTERN_WARD_REACH || distance >= closest
        || Math.abs(pathLane(lantern) - targetLane) > width) continue;
      source = lantern;
      closest = distance;
    }
    return source;
  }

  function hurt(state, enemy, damage, cell, ignoredArmor = 0) {
    if (enemy.hp <= 0) return;
    const before = enemy.hp;
    const armor = Math.max(0, (enemy.armor || 0) - ignoredArmor);
    let incoming = Math.max(.45, damage - armor);
    const lantern = wardSource(state, enemy);
    if (lantern) {
      const amount = Math.min(lantern.wardHp, incoming * LANTERN_WARD_FRACTION);
      lantern.wardHp -= amount;
      incoming -= amount;
      const broken = lantern.wardHp === 0;
      if (broken) lantern.wardRefillAt = state.battle.tick + LANTERN_WARD_REFILL;
      state.events.push({ type: 'lantern-ward', lantern: hitPosition(lantern), target: hitPosition(enemy), amount, broken });
    }
    enemy.hp = Math.max(0, enemy.hp - incoming);
    if (cell !== null) state.battle.dealt[cell] += before - enemy.hp;
    if (enemy.hp === 0) {
      state.defeated++;
      state.battle.defeated++;
      state.events.push({ type: 'vanish', ...enemyPosition(enemy), boss: Boolean(enemy.boss) });
    } else if (enemy.boss && !enemy.enraged && enemy.hp <= enemy.maxHp / 2) {
      enemy.enraged = true;
      enemy.armor = 0;
      enemy.speed *= 1.5;
      enemy.damage *= 1.55;
      state.events.push({ type: 'frenzy', ...enemyPosition(enemy) });
    }
  }

  function attackEnemy(state, actor, target, cell, fraction = 1) {
    const opening = hasMark(actor, 'line') && target.hp === target.maxHp ? 1.30 : 1;
    const heavy = target.heavy || target.boss ? actor.heavy : 1;
    const execution = hasMark(actor, 'execute') && target.hp <= target.maxHp * .4 ? 1.30 : 1;
    const slowed = hasMark(actor, 'fray') && target.slowUntil > state.battle.tick ? 1.25 : 1;
    const ignoredArmor = hasMark(actor, 'chisel') ? 1.6 : 0;
    hurt(state, target, actor.damage * fraction * opening * heavy * execution * slowed, cell, ignoredArmor);
  }

  function neighborsAt(enemies, target, reach) {
    return enemies.filter(enemy => enemy !== target && enemy.hp > 0
      && Math.abs(pathLane(enemy) - pathLane(target)) <= 1.05 && Math.abs(enemy.progress - target.progress) < reach);
  }

  function enemyPosition({ lane, progress, origin, turnTo }) {
    return { lane, progress, ...(turnTo === undefined ? {} : { origin, turnTo }) };
  }

  function hitPosition(enemy) {
    return { id: enemy.id, ...enemyPosition(enemy) };
  }

  function splashFrom(state, actor, target, cell, burst) {
    const nearby = neighborsAt(state.battle.enemies, target, burst ? .27 : .17);
    const regular = nearby.filter(enemy => Math.abs(enemy.progress - target.progress) < .17).slice(0, actor.splash >= .4 ? 3 : 1);
    const extra = burst ? nearby.filter(enemy => !regular.includes(enemy)).slice(0, 4 - regular.length) : [];
    for (const [index, enemy] of regular.entries()) {
      const curl = index === 0 && hasMark(actor, 'curl') ? .19 : 0;
      attackEnemy(state, actor, enemy, cell, actor.splash + curl + (burst ? .5 : 0));
    }
    for (const enemy of extra) attackEnemy(state, actor, enemy, cell, .5);
    return [...regular, ...extra].map(hitPosition);
  }

  function strikeGear(state, actor, target, attack, hits) {
    const { gear, attacks } = actor;
    const { enemies } = state.battle;
    let ratio, reach;
    if (gear === 'bell' && attacks % 3 === 0) {
      ratio = .52;
      reach = .24;
    } else if (attack.gear === 'inkstone') {
      ratio = .62;
      reach = .23;
    } else return;
    const nearby = neighborsAt(enemies, target, reach)
      .sort((a, b) => Math.abs(a.progress - target.progress) - Math.abs(b.progress - target.progress))
      .slice(0, 2);
    if (nearby.length) attack.gear = gear;
    for (const enemy of nearby) {
      const hit = hits.find(contact => contact.id === enemy.id);
      if (hit) hit.gear = gear;
      else hits.push({ ...hitPosition(enemy), gear });
      attackEnemy(state, actor, enemy, attack.cell, ratio);
    }
  }

  function healAllies(state, actor, cell) {
    const vessel = actor.gear === 'sash' && (actor.heal || actor.attacks % 3 === 0);
    const stitch = hasMark(actor, 'mend') && actor.attacks % 3 === 0 ? 2 : 0;
    const healing = actor.heal + stitch + (vessel ? 1.7 : 0);
    if (!healing) return;
    const { defenders } = state.battle;
    let to = -1;
    for (const [index, ally] of defenders.entries()) {
      if (!ally || ally.hp <= 0 || Math.abs(ally.x - actor.x) > 1.18) continue;
      const cap = ally.overflowLimit ?? ally.maxShield + 4;
      if (ally.hp === ally.maxHp && (!vessel || ally.shield >= cap)) continue;
      const current = defenders[to];
      if (!current || ally.hp / ally.maxHp < current.hp / current.maxHp) to = index;
    }
    const ally = defenders[to];
    if (!ally) return;
    const amount = Math.min(healing, ally.maxHp - ally.hp);
    if (amount > 0) {
      ally.hp += amount;
      state.events.push({ type: 'heal', cell, to, amount });
    }
    if (!vessel || amount >= healing) return;
    ally.overflowLimit ??= ally.maxShield + 4;
    const shield = Math.min(healing - amount, ally.overflowLimit - ally.shield);
    if (shield <= 0) return;
    ally.shield += shield;
    ally.maxShield = Math.max(ally.maxShield, ally.shield);
    state.events.push({ type: 'ward', cell, targets: [{ cell: to, amount: shield }], gear: 'sash' });
  }

  function stepToward(value, aim, step) {
    return value + Math.sign(aim - value) * Math.min(step, Math.abs(aim - value));
  }

  function moveDefenders(state) {
    const { defenders, enemies } = state.battle;
    const claims = new Map();
    for (const [cell, actor] of defenders.entries()) {
      if (!actor || actor.hp <= 0) continue;
      const home = cell % 3;
      const front = cell < 3;
      const depth = fieldDepth(cell);
      actor.x ??= home;
      actor.depth ??= depth;
      let target;
      let priority = -Infinity;
      for (const enemy of enemies) {
        if (enemy.hp <= 0 || enemy.progress < (front ? .16 : .32) || front && enemy.flank) continue;
        const x = pathLane(enemy);
        const score = enemy.progress - Math.abs(home - x) * .14
          - (front ? (claims.get(enemy.id) ?? 0) * .22 : 0) + (!front && enemy.flank ? .15 : 0);
        if (score > priority) { target = enemy; priority = score; }
      }
      let nextX = home;
      let nextDepth = depth;
      if (target) {
        if (front) claims.set(target.id, (claims.get(target.id) ?? 0) + 1);
        const intercepting = front || target.flank || target.progress >= .66;
        nextX = home + (pathLane(target) - home) * (intercepting ? .73 : .28);
        if (front) nextDepth = Math.max(.48, Math.min(.64, target.progress + .09));
        else if (intercepting) nextDepth = .78;
      }
      actor.moving = Math.abs(actor.x - nextX) > .014 || Math.abs(actor.depth - nextDepth) > .002;
      actor.x = stepToward(actor.x, nextX, front ? .038 : .033);
      actor.depth = stepToward(actor.depth, nextDepth, front ? .0048 : .003);
    }
  }

  function canReach(actor, cell, enemy, horizontal) {
    if (actor.kind === 'mountain') {
      return horizontal <= .70 && Math.abs(actor.depth - enemy.progress) <= .18 + (.43 - actor.reach);
    }
    const width = actor.kind === 'wind' ? 1.94 : 1.55;
    return horizontal <= width + actor.range * .19
      && enemy.progress >= Math.max(.025, actor.reach + actor.depth - fieldDepth(cell));
  }

  function fireDefenders(state) {
    const { defenders, enemies, tick } = state.battle;
    for (let i = 0; i < defenders.length; i++) {
      const actor = defenders[i];
      if (!actor || actor.hp <= 0 || tick < actor.attackAt) continue;
      let target;
      let priority = -Infinity;
      for (const enemy of enemies) {
        const horizontal = Math.abs(pathLane(enemy) - actor.x);
        if (enemy.hp <= 0 || !canReach(actor, i, enemy, horizontal)) continue;
        const score = enemy.progress - horizontal * .045;
        if (score > priority) { target = enemy; priority = score; }
      }
      if (!target) continue;
      actor.attackAt = tick + actor.interval;
      actor.attacks++;
      const burst = actor.burstEvery > 0 && actor.attacks % actor.burstEvery === 0;
      const { path, grade } = state.army[i];
      const attack = { type: 'attack', cell: i, kind: actor.kind, targetId: target.id,
        ...enemyPosition(target), path, grade };
      if (actor.gear === 'inkstone') {
        const warmed = target.emberUntil >= tick;
        target.emberUntil = warmed ? 0 : tick + TICKS * 2;
        if (warmed) attack.gear = 'inkstone';
        else attack.ember = true;
      }
      state.events.push(attack);
      if (burst) {
        attack.burst = true;
        state.events.push({ type: 'burst', cell: i, ...enemyPosition(target) });
      }
      const defeated = state.battle.defeated;
      let strength = attack.gear === 'inkstone' ? 1.25 : 1;
      if (hasMark(actor, 'focus')) {
        if (actor.focusId === target.id) strength *= 1.2;
        actor.focusId = target.id;
      }
      attackEnemy(state, actor, target, i, strength);
      target.slowUntil = Math.max(target.slowUntil, tick + actor.slow);
      const hits = actor.splash || hasMark(actor, 'curl') || burst ? splashFrom(state, actor, target, i, burst) : [];
      if (actor.gear) strikeGear(state, actor, target, attack, hits);
      if (hits.length) attack.hits = hits;
      if (hasMark(actor, 'momentum') && state.battle.defeated > defeated) actor.attackAt -= .2 * TICKS;
      healAllies(state, actor, i);
    }
  }

  function shieldCounter(state, defender, enemy, cell) {
    const { battle } = state;
    if (defender.gear !== 'stone' || (defender.counterAt ?? 0) > battle.tick) return;
    defender.counterAt = battle.tick + TICKS;
    const nearby = neighborsAt(battle.enemies, enemy, .15).slice(0, 2);
    const targets = [enemy, ...nearby];
    const guard = Math.min(2, SURGE_GUARD_CAP - battle.gateShield);
    battle.gateShield += guard;
    state.events.push({ type: 'gear-impact', gear: 'stone', cell, guard, hits: targets.map(hitPosition) });
    for (const target of targets) hurt(state, target, 3.8 + defender.armor * .65, cell);
  }

  function walkEnemies(state) {
    const { enemies, defenders, tick, leaks, laneDamage } = state.battle;
    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue;
      const x = pathLane(enemy);
      let cell = -1;
      let closest = Infinity;
      for (const [index, actor] of defenders.entries()) {
        if (!actor || actor.hp <= 0 || enemy.flank && index < 3) continue;
        const depth = enemy.progress - actor.depth;
        const horizontal = Math.abs(actor.x - x);
        if (depth < -.045 || depth > .09 || horizontal > .66) continue;
        const distance = horizontal + Math.abs(depth) * 4;
        if (distance < closest) { cell = index; closest = distance; }
      }
      const blocking = defenders[cell];
      if (blocking) {
        if (enemy.strikeAt <= tick) {
          enemy.strikeAt = tick + (enemy.heavy ? 28 : 23);
          let damage = Math.max(.65, enemy.damage - blocking.armor);
          if (hasMark(blocking, 'veil') && !blocking.veilSpent) {
            blocking.veilSpent = true;
            damage *= .35;
          }
          const absorbed = Math.min(blocking.shield, damage);
          const before = blocking.hp;
          blocking.shield -= absorbed;
          blocking.hp = Math.max(0, blocking.hp - (damage - absorbed));
          state.events.push({ type: 'enemy-strike', cell, ...hitPosition(enemy),
            heavy: Boolean(enemy.heavy), boss: Boolean(enemy.boss), absorbed, wounds: before - blocking.hp });
          if (!blocking.hp) {
            state.battle.down++;
            state.events.push({ type: 'down', cell });
          } else shieldCounter(state, blocking, enemy, cell);
        }
      } else {
        enemy.progress += enemy.speed * (enemy.slowUntil > tick ? .59 : 1) / TICKS;
        if (enemy.turnTo !== undefined) enemy.lane = Math.round(pathLane(enemy));
      }
      if (enemy.progress >= 1) {
        const absorbed = enemy.boss ? 0 : Math.min(state.battle.gateShield, enemy.hit);
        state.battle.gateShield -= absorbed;
        const damage = enemy.boss ? state.gate : Math.min(state.gate, enemy.hit - absorbed);
        state.gate -= damage;
        leaks[enemy.lane]++;
        laneDamage[enemy.lane] += damage;
        enemy.hp = 0;
        state.events.push({ type: 'breach', lane: enemy.lane, progress: 1, ...(absorbed ? { absorbed } : {}) });
        if (state.gate === 0) break;
      }
    }
  }

  function recordWave(state, reward = 0, healed = 0) {
    const { gateBefore, defeated, leaks, laneDamage, down, dealt } = state.battle;
    let best = null;
    for (const [cell, damage] of dealt.entries()) {
      if (damage <= (best?.damage ?? 0)) continue;
      const { id, kind, path, grade } = state.army[cell];
      best = { id, kind, path, grade, damage, cell };
    }
    state.reports.push({ wave: state.wave, gateBefore, gateAfter: state.gate, defeated, leaks, laneDamage, down, reward, healed, best });
  }

  function advance(state) {
    state.events = [];
    if (state.phase !== 'battle') return;
    const battle = state.battle;
    state.ticks++;
    battle.tick++;
    while (battle.next < battle.queue.length && battle.queue[battle.next].spawnAt <= battle.tick) {
      const enemy = battle.queue[battle.next++];
      battle.enemies.push(enemy);
      if (enemy.boss || enemy.elite) {
        state.events.push({ type: enemy.boss ? 'boss-arrival' : 'elite-arrival', name: enemy.name, ...enemyPosition(enemy) });
      }
    }
    if (state.chapter === 'lantern') {
      for (const enemy of battle.enemies) {
        if (enemy.wardRefillAt > 0 && enemy.wardRefillAt <= battle.tick) {
          enemy.wardHp = enemy.wardMax;
          enemy.wardRefillAt = 0;
        }
      }
    }
    moveDefenders(state);
    fireDefenders(state);
    walkEnemies(state);
    battle.enemies = battle.enemies.filter(enemy => enemy.hp > 0);
    if (state.gate === 0) {
      recordWave(state);
      state.phase = 'loss';
      state.events.push({ type: 'loss' });
      return;
    }
    if (battle.next < battle.queue.length || battle.enemies.length) return;
    if (state.wave === chapterFor(state).waves.length) {
      recordWave(state);
      state.phase = 'win';
      state.events.push({ type: 'win' });
      return;
    }
    const reward = 7 + state.wave + (state.relic === 'chest' ? 3 : 0) + (state.fastPlay === true ? FAST_CLEAR_BONUS : 0);
    const quietCamp = state.cores.includes('mend') && state.battle.leaks.every(leaks => !leaks);
    const healed = Math.min(MAX_GATE - state.gate, Number(state.relic === 'lamp') + (quietCamp ? 2 : 0));
    state.gold += reward;
    state.gate += healed;
    recordWave(state, reward, healed);
    state.wave++;
    state.spins = 0;
    state.nudgeUsed = false;
    state.heldColumn = null;
    state.holdUsed = false;
    state.excludedRune = null;
    state.spinCredit = 0;
    state.coreSpent = [];
    state.waveKinds = [];
    state.surgeUsed = false;
    state.laststandUsed = false;
    state.soulFed = false;
    state.battle = null;
    state.roll = null;
    state.phase = state.wave === MID_WAVE + 1 ? 'reward' : 'prepare';
    state.events.push({ type: 'clear', reward, ...(healed ? { healed } : {}) });
    if (state.phase === 'reward') state.events.push({ type: 'reward' });
  }

  globalThis.InkPassRules = { TICKS, MAX_GATE, START_GOLD, CORE_AFTER, MID_WAVE, PROMOTION_XP, REROLL_COST, PINCER_PRICE,
    SOUL_CAP, STREAK_TARGET, SURGE_GUARD_CAP, KINDS, MARKS, CORES, GILDED, GEAR, RELICS, ENEMIES, WAVES, CHAPTERS,
    chapterFor, waveFor, pathLane, fieldDepth, wardSource, CROSSING_START, CROSSING_END,
    DIFFICULTY_PRESETS, DIFFICULTY_LIMITS, normalizeDifficulty, createGame, groupsFor, nearMisses, runeWeights,
    market, spinPrice, canNudge, nudgePrice, nudgePreview, canHoldColumn, sealOptions, pincerOptions,
    coreOffer, coreReady, canRefreshCore, canPromote, experienceFrom, feedResult, canGild, surgeAvailable, canSurge, surgePrice, surgeCell,
    combatProfile, dispatch, advance };
})();
