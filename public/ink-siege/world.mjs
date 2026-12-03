export const FIELD = { width: 640, height: 760 };
export const SIDE = { neutral: 0, player: 1, enemy: -1 };

export const FORT_KINDS = {
  keep: { title: '主城', mark: '城', rate: 1.25, cap: 86, armor: 1.16, tip: '守军有城墙加护。' },
  relay: { title: '驿站', mark: '驿', rate: 0.67, cap: 53, armor: 1, tip: '每占一座，全军行军加快 13%，最多加快 39%。' },
  granary: { title: '粮寨', mark: '粮', rate: 1.53, cap: 66, armor: 1, tip: '产兵最快，适合给前线持续补兵。' },
  gate: { title: '险关', mark: '关', rate: 0.78, cap: 63, armor: 1.42, tip: '守军以约 1.4 倍兵力抵挡攻城。' },
  ferry: { title: '渡口', mark: '渡', rate: 0.92, cap: 59, armor: 1, tip: '渡水行军更慢。掌握渡口可从两岸发兵。' },
};

export const DOCTRINES = {
  quick: { mark: '骑', name: '急递', category: '行军', text: '全军走陆路时加快 26%。' },
  ferry: { mark: '舟', name: '借潮', category: '行军', text: '全军渡水时加快 52%。' },
  grain: { mark: '禾', name: '满仓', category: '征兵', text: '粮寨额外产兵 65%。' },
  occupy: { mark: '旗', name: '回旗', category: '攻城', text: '每夺下一城，立刻增补 6 名守军。' },
  armor: { mark: '城', name: '筑垒', category: '守城', text: '我方主城和险关的城防再提高 28%。' },
  breach: { mark: '槌', name: '折门', category: '攻城', text: '攻打主城或险关时，兵力按 130% 计算。' },
  flank: { mark: '锋', name: '合锋', category: '攻城', text: '从另一条路在 4 秒内接着攻同一座城，兵力按 140% 计算。' },
  current: { mark: '浪', name: '半渡截击', category: '野战', text: '水路上与敌军交锋时，有效兵力提高 38%。' },
  scout: { mark: '风', name: '游骑', category: '野战', text: '12 人及以下的队伍，行军加快 33%，路战兵力提高 30%。' },
  levy: { mark: '募', name: '安营', category: '征兵', text: '新占的城池在 12 秒内产兵翻倍。' },
  signal: { mark: '烽', name: '长烽', category: '军令', text: '立得 1 点烽火，燃烽由 8 秒延长到 14 秒。' },
  reserve: { mark: '甲', name: '余勇', category: '征兵', text: '守军少于 14 人时，产兵加快 62%。' },
};

export const DIFFICULTIES = {
  calm: { title: '练兵', levy: 0.78, interval: 1.3, opening: 1.2 },
  standard: { title: '行军', levy: 0.96, interval: 1, opening: 1 },
  hard: { title: '鏖战', levy: 1.17, interval: 0.77, opening: 0.82 },
};

const fort = (id, name, kind, x, y, initialTroops, owner = SIDE.neutral) => ({ id, name, kind, x, y, initialTroops, owner });
const lane = (a, b, kind = 'land') => ({ id: [a, b].sort().join(':'), a, b, kind });

export const CHAPTERS = [
  {
    id: 'river', name: '烟水驿', description: '抢下两岸的粮寨和驿站，再渡河夹击北城。',
    terrain: '河谷', opening: 10.5, pace: 4.5, first: 'west',
    forts: [
      fort('south', '松口城', 'keep', 320, 644, 38, SIDE.player),
      fort('west', '蒲粮寨', 'granary', 142, 517, 9),
      fort('east', '白鹭驿', 'relay', 508, 533, 11),
      fort('ford', '烟水渡', 'ferry', 324, 386, 13),
      fort('watch', '石桥驿', 'relay', 158, 249, 16, SIDE.enemy),
      fort('court', '芦台关', 'gate', 484, 246, 15),
      fort('north', '北辰城', 'keep', 321, 119, 29, SIDE.enemy),
    ],
    edges: [
      lane('south', 'west'), lane('south', 'east'), lane('south', 'ford'), lane('west', 'ford'), lane('east', 'ford'),
      lane('ford', 'watch', 'water'), lane('ford', 'court', 'water'), lane('west', 'watch', 'water'),
      lane('east', 'court', 'water'), lane('watch', 'north'), lane('court', 'north'), lane('watch', 'court'),
    ],
  },
  {
    id: 'ridge', name: '横崖关', description: '主道狭窄。拿下侧翼驿站，两路兵才有机会同时抵达。',
    terrain: '山隘', opening: 8, pace: 3.8, first: 'path',
    forts: [
      fort('lantern', '青峰城', 'keep', 321, 659, 48, SIDE.player),
      fort('mill', '苔仓', 'granary', 152, 547, 15, SIDE.player),
      fort('ridge', '听风驿', 'relay', 493, 554, 12),
      fort('narrows', '横崖关', 'gate', 323, 408, 19),
      fort('path', '羊肠驿', 'relay', 163, 371, 11),
      fort('barrow', '悬松关', 'gate', 471, 311, 16),
      fort('depot', '栖石寨', 'granary', 176, 223, 21, SIDE.enemy),
      fort('lookout', '云台驿', 'relay', 463, 179, 16, SIDE.enemy),
      fort('peak', '云门城', 'keep', 320, 107, 33, SIDE.enemy),
    ],
    edges: [
      lane('lantern', 'mill'), lane('lantern', 'ridge'), lane('lantern', 'narrows'), lane('mill', 'path'),
      lane('ridge', 'barrow'), lane('ridge', 'narrows'), lane('path', 'narrows'), lane('path', 'depot'),
      lane('narrows', 'barrow'), lane('narrows', 'depot'), lane('barrow', 'lookout'), lane('depot', 'peak'), lane('lookout', 'peak'),
    ],
  },
  {
    id: 'isles', name: '潮门三屿', description: '海路绕开高墙，船队也可能在半途迎头相撞。',
    terrain: '海湾', opening: 7, pace: 3.15, first: 'salt',
    forts: [
      fort('outer', '濒海城', 'keep', 322, 654, 48, SIDE.player),
      fort('salt', '盐脊寨', 'granary', 158, 545, 10),
      fort('reed', '栖鸥驿', 'relay', 510, 548, 15, SIDE.player),
      fort('near', '潮门渡', 'ferry', 319, 469, 13),
      fort('shell', '螺屿关', 'gate', 146, 371, 17),
      fort('stone', '立石驿', 'relay', 502, 367, 14),
      fort('middle', '明沙寨', 'granary', 321, 299, 19, SIDE.enemy),
      fort('west', '帆山驿', 'relay', 140, 217, 17, SIDE.enemy),
      fort('east', '落潮渡', 'ferry', 505, 206, 16),
      fort('citadel', '观澜城', 'keep', 325, 120, 35, SIDE.enemy),
    ],
    edges: [
      lane('outer', 'salt'), lane('outer', 'reed'), lane('outer', 'near', 'water'), lane('salt', 'near', 'water'),
      lane('salt', 'shell'), lane('reed', 'stone'), lane('reed', 'near', 'water'), lane('near', 'middle', 'water'),
      lane('shell', 'middle', 'water'), lane('shell', 'west'), lane('stone', 'middle', 'water'), lane('stone', 'east'),
      lane('west', 'citadel', 'water'), lane('middle', 'citadel'), lane('east', 'citadel', 'water'),
    ],
  },
];
