(function () {
  'use strict';

  const { KINDS, PROMOTION_XP, waveFor, pathLane, fieldDepth, wardSource, CROSSING_START, CROSSING_END } = globalThis.InkPassRules;
  const WIDTH = 360;
  const HEIGHT = 640;
  const PREP_GROUND = 372;
  const BATTLE_GROUND = 502;
  const columns = [82, 180, 278];
  const cells = [223, 296].flatMap(y => columns.map(x => ({ x, y })));
  const battleCells = [334, 410].flatMap(y => columns.map(x => ({ x, y })));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ink = { mountain: '#594638', wind: '#3d5d53', water: '#45616c', fire: '#974636' };
  const gold = '#c9a04f';
  const paleGold = '#f7dfa0';
  const jade = { deep: '#133d31', mineral: '#2e8b57', edge: '#3b9c73' };
  const lacquer = { deep: '#541e21', mineral: '#c83e2b', edge: '#aa2925', blue: '#2a5caa' };
  const lanternInk = { dark: '#293d35', jade: '#719782', amber: '#d3a65c', light: '#edd293' };
  const skillInk = {
    mountain: { dark: '#4b3930', pigment: '#85633f', light: '#e0ae63' },
    wind: { dark: '#263c35', pigment: '#496f59', light: '#f4d68e' },
    water: { dark: '#274751', pigment: '#3f828d', light: '#c2e2db' },
    fire: { dark: '#49201f', pigment: '#b7442f', light: '#ffcb6d' },
    bastion: { dark: '#3d352c', pigment: '#86683b', light: '#e1bd75' },
    shove: { dark: '#4b3125', pigment: '#a46b39', light: '#ecc983' },
    pierce: { dark: '#234438', pigment: '#4b9b75', light: '#ffe4a0' },
    patrol: { dark: '#283e31', pigment: '#679854', light: '#fcdf9b' },
    spring: { dark: '#18584f', pigment: '#479677', light: '#d8eac2' },
    frost: { dark: '#183d56', pigment: '#3e82ad', light: '#d9eee8' },
    spread: { dark: '#492024', pigment: '#c93f2f', light: '#ffce72' },
    siege: { dark: '#412021', pigment: '#b52f20', light: '#ffbc61' },
  };
  const formSlots = { bastion: 0, shove: 1, pierce: 2, patrol: 3, spring: 4, frost: 5, spread: 6, siege: 7 };
  const GILDED_FORM_OFFSET = 10;
  const gildedBranches = { bastion: 0, shove: 1, spread: 2, siege: 3 };
  const bodyMotions = {
    mountain: {
      gather: { hip: -.049, shoulder: -.125, squeeze: .096 },
      drive: { hip: .077, shoulder: .188, squeeze: .143 },
      settle: { hip: -.012, shoulder: -.038, squeeze: .027 },
      driveTime: .036, rebound: .067, recover: .105,
    },
    wind: {
      gather: { hip: -.032, shoulder: -.126, squeeze: .034 },
      drive: { hip: .010, shoulder: .053, squeeze: -.041 },
      settle: { hip: -.011, shoulder: -.066, squeeze: .018 },
      driveTime: .019, rebound: .037, recover: .080,
    },
    water: {
      gather: { hip: -.045, shoulder: -.146, squeeze: .063 },
      drive: { hip: .040, shoulder: .159, squeeze: -.074 },
      settle: { hip: .009, shoulder: .026, squeeze: .024 },
      driveTime: .055, rebound: .058, recover: .118,
    },
    fire: {
      gather: { hip: -.026, shoulder: -.141, squeeze: -.046 },
      drive: { hip: .051, shoulder: .141, squeeze: -.094 },
      settle: { hip: -.016, shoulder: -.058, squeeze: .045 },
      driveTime: .041, rebound: .057, recover: .121,
    },
  };
  // Weapon offsets are measured from the grounded sprite origin, as fractions of its size.
  const weaponOffsets = {
    mountain: [.290, -.458], wind: [.305, -.745], water: [.216, -.604], fire: [.246, -.661],
  };
  const formWeaponOffsets = [
    [.331, -.507], [.373, -.279], [.406, -.615], [.332, -.504],
    [.274, -.633], [.386, -.412], [.379, -.642], [.391, -.568],
    [.375, -.474], [.291, -.701], [-.125, -.477], [.363, -.178], [.279, -.733], [.309, -.587],
  ];
  const shield = { pivot: [.67, .46], inner: .43, falloff: .22, hem: .99 };
  const tallShield = { ...shield, pivot: [.72, .45], inner: .49 };
  const jadeShield = { ...shield, pivot: [.28, .43], inner: .45, backhand: true };
  const hammer = { pivot: [.64, .61], inner: .41, falloff: .23, hem: .91 };
  const bow = { pivot: [.737, .214], inner: .37, falloff: .19, hem: .68,
    bow: { top: [.524, .018], bottom: [.674, .516], hand: [.447, .289] } };
  const crossbow = { pivot: [.70, .334], inner: .40, falloff: .25, hem: .75 };
  const patrolBow = { pivot: [.761, .517], inner: .47, falloff: .24, hem: .92 };
  const guardWeapons = { 0: tallShield, 1: hammer, 8: tallShield, 10: jadeShield, 11: hammer };
  const archerWeapons = { 2: crossbow, 3: patrolBow };
  // Each caster rig follows the hands and implements painted in its tile.
  const waterFan = { gather: [-.46, -.060, .045], release: [.60, .096, -.071], hold: .022, recover: .108 };
  const waterCharm = { gather: [.25, -.053, .062], release: [-.23, .109, -.088], hold: .034, recover: .108 };
  const frostFan = { gather: [.31, -.063, .013], release: [-.43, .097, -.072], hold: .021, recover: .103 };
  const fireStaff = { gather: [-.36, -.067, .049], release: [.34, .104, -.057], hold: .031, recover: .105 };
  const pairedFans = { gather: [-.57, -.057, .035], release: [.57, .106, -.081], hold: .026, recover: .115 };
  const siegeStaff = { gather: [-.39, -.071, .083], release: [.29, .136, -.047], hold: .041, recover: .100 };
  const trailingStaff = { backhand: true, inner: .60, falloff: .19, hem: .92,
    gather: [-.21, .019, -.043], release: [.17, -.027, .035] };
  const plantedStaff = { ...trailingStaff, gather: [-.18, .018, -.052], release: [.10, -.016, .058] };
  const trailingFan = { backhand: true, inner: .60, falloff: .19, top: .30, hem: .77,
    gather: [.25, .068, -.027], release: [-.31, -.085, .026] };
  const casterWeapons = {
    water: {
      [-1]: { pivot: [.64, .38], anchor: [.755, .33], inner: .48, falloff: .22, top: .17, hem: .60, cast: waterFan },
      4: { pivot: [.758, .304], anchor: [.773, .254], inner: .54, falloff: .23, top: .085, hem: .59, cast: waterCharm },
      5: { pivot: [.778, .598], anchor: [.904, .557], inner: .52, falloff: .23, top: .31, hem: .82, cast: frostFan },
    },
    fire: {
      [-1]: { pivot: [.739, .278], anchor: [.729, .219], inner: .52, falloff: .23, top: .070, hem: .56, cast: fireStaff,
        support: { ...trailingStaff, pivot: [.225, .43] } },
      6: { pivot: [.799, .289], anchor: [.917, .218], inner: .55, falloff: .23, top: .035, hem: .54, cast: pairedFans,
        support: { ...trailingFan, pivot: [.267, .548] } },
      7: { pivot: [.755, .385], anchor: [.834, .388], inner: .52, falloff: .23, top: .18, hem: .65, cast: siegeStaff,
        support: { ...plantedStaff, pivot: [.247, .455] } },
      9: { pivot: [.796, .266], anchor: [.806, .20], inner: .52, falloff: .23, top: .060, hem: .59, cast: fireStaff,
        support: { ...trailingStaff, pivot: [.361, .44], inner: .54 } },
      12: { pivot: [.724, .303], anchor: [.855, .245], inner: .51, falloff: .23, top: .063, hem: .58, cast: pairedFans,
        support: { ...trailingFan, pivot: [.244, .552], top: .25, hem: .85 } },
      13: { pivot: [.78, .388], anchor: [.824, .35], inner: .51, falloff: .23, top: .17, hem: .65, cast: siegeStaff,
        support: { ...plantedStaff, pivot: [.278, .477] } },
    },
  };
  const weaponColumns = [0, .445, .55, .735, 1];
  const backhandColumns = weaponColumns.map(edge => 1 - edge).reverse();
  const weaponRows = [0, .21, .29, .52, .75, 1];
  const casterColumns = [0, .48, .60, .75, 1];
  const twoHandColumns = [0, .23, .365, .51, .67, .82, 1];
  const casterRows = [0, .21, .35, .50, .66, .81, 1];
  const relaxedWeapon = { cos: 1, sin: 0, slide: 0, lift: 0, draw: 0, ring: 0 };
  const restPose = { hip: 0, shoulder: 0, squeeze: 0, left: 0 };
  const waist = .43;
  const strikeMotions = {
    mountain: { charge: .103, flight: .067, echo: .29, height: 3 },
    wind: { charge: .096, flight: .082, echo: .21, height: 13 },
    water: { charge: .070, flight: .134, echo: .32, height: 8 },
    fire: { charge: .066, flight: .124, echo: .31, height: 13 },
    bastion: { charge: .104, flight: .065, echo: .31, height: 3 },
    shove: { charge: .119, flight: .075, echo: .34, height: 3 },
    pierce: { charge: .084, flight: .083, echo: .25, height: 14 },
    patrol: { charge: .078, flight: .072, echo: .22, height: 13 },
    spring: { charge: .068, flight: .131, echo: .33, height: 8 },
    frost: { charge: .080, flight: .132, echo: .37, height: 10 },
    spread: { charge: .076, flight: .131, echo: .35, height: 12 },
    siege: { charge: .083, flight: .134, echo: .37, height: 13 },
  };
  const gildedStrikeInk = {
    mountain: { dark: '#203c33', pigment: '#559169', light: paleGold },
    fire: { dark: '#303851', pigment: '#ba432e', light: '#ffd281' },
  };
  const pathProps = {
    bastion: [[24,-45],[29,-49],[29,-54],[35,-54],[35,-49],[41,-49],[41,-20],[33,-12],[26,-20]],
    shove: [[-18,-24],[-34,-31],[-42,-43],[-35,-57],[-32,-52],[-26,-61],[-19,-48],[-15,-45]],
    pierce: [[25,-30],[38,-53],[39,-68],[42,-55],[42,-44],[31,-29],[28,-24]],
    patrol: [[-13,-42],[-38,-57],[-41,-51],[-32,-43],[-42,-43],[-32,-37],[-19,-38]],
    spring: [[26,-30],[34,-31],[36,-42],[32,-51],[41,-52],[44,-46],[42,-36],[38,-31],[38,-24],[32,-22]],
    frost: [[26,-39],[37,-48],[41,-58],[45,-45],[40,-42],[44,-37],[34,-35],[29,-32]],
    spread: [[25,-35],[37,-48],[34,-41],[44,-46],[42,-40],[47,-39],[39,-35],[40,-30],[31,-32]],
    siege: [[24,-31],[37,-40],[43,-53],[45,-39],[39,-34],[41,-28],[32,-30],[30,-26]],
  };
  const stoneAngles = [.035, -.034, .054, -.046, .022, -.019];
  const stoneEdge = [
    [-1, -.04], [-.84, -.57], [-.47, -.87], [.02, -1], [.56, -.88], [.88, -.55],
    [1, -.05], [.91, .47], [.57, .75], [.12, .96], [-.46, .88], [-.86, .53],
  ];
  const shieldPlate = [[.55,.33],[.76,.22],[.81,.15],[.86,.21],[.84,.43],[.81,.62],[.74,.85],[.65,.76],[.58,.62],[.53,.49]];
  const robePanels = [[.40,.52],[.54,.50],[.65,.59],[.76,.67],[.86,.74],[.77,.79],[.62,.78],[.53,.72],[.39,.85],[.34,.83],[.38,.70],[.29,.75],[.27,.69]];
  const scarletPanels = [
    [[[.18,.22],[.38,.19],[.54,.41],[.55,.51],[.32,.50],[.18,.55],[.14,.37]], [[.18,.50],[.34,.47],[.47,.54],[.37,.73],[.20,.81],[.11,.76]]],
    [[[.26,.19],[.46,.13],[.61,.31],[.52,.44],[.34,.48],[.23,.45]], [[.28,.47],[.55,.41],[.65,.55],[.78,.67],[.71,.77],[.59,.72],[.40,.84],[.26,.79],[.19,.71]]],
    [[[.50,.24],[.58,.23],[.70,.35],[.75,.55],[.69,.72],[.76,.81],[.70,.87],[.56,.84],[.57,.77],[.52,.67],[.44,.66],[.36,.59],[.45,.48]], [[.52,.34],[.63,.24],[.73,.25],[.81,.33],[.73,.37],[.59,.40]]],
    [robePanels, [[.16,.29],[.22,.28],[.29,.39],[.24,.43],[.15,.42],[.10,.48],[.06,.41]]],
  ];
  const silhouettes = {
    scout: { art: 0, sprite: 4, width: .91, height: .97, stride: 77, leap: 2.6, wake: '#4c40363b', tail: 9 },
    shade: { art: 1, sprite: 4, width: 1.28, height: .72, stride: 89, leap: 1.1, wake: '#305c6572', tail: 19 },
    heavy: { art: 2, sprite: 5, width: 1.10, height: .86, stride: 58, leap: 1.4, wake: '#69503c56', tail: 9 },
    elite: { art: 3, sprite: 5, width: 1.04, height: 1.10, stride: 54, leap: 1.2, wake: '#72533760', tail: 12 },
    swarm: { art: 4, sprite: 4, width: .77, height: .91, stride: 104, leap: 3.1, wake: '#4c403650', tail: 7 },
    boss: { art: 5, sprite: 5, width: 1.24, height: 1.05, stride: 49, leap: 1.4, wake: '#793b3260', tail: 15 },
    raider: { art: 1, sprite: 4, width: .89, height: .96, stride: 95, leap: 1.9, wake: '#365e5c62', tail: 17 },
    lantern: { art: 0, sprite: 4, width: .77, height: 1.06, stride: 57, leap: 1.45, wake: '#79815f68', tail: 14 },
    lanternBoss: { art: 5, sprite: 5, width: 1.13, height: 1.08, stride: 43, leap: .92, wake: '#8b6c4c82', tail: 19 },
  };
  const durations = {
    attack: .35, 'enemy-strike': .32, 'gear-impact': .43, vanish: .48, down: .45, breach: .60, place: .56, feed: .76, promote: .89,
    gild: 1.02, ward: .89, 'lantern-ward': .32, heal: .67, block: .33, recruit: .44,
    'elite-arrival': .92, 'boss-arrival': 1.10, frenzy: .78, 'surge-strike': .78,
  };
  const surgeLead = .045;
  const surgeTravel = .33;
  const surgeEcho = .16;
  const unitEffects = new Set(['place', 'feed', 'gild', 'promote', 'down', 'ward', 'heal', 'block']);
  const arrivals = {
    'elite-arrival': { size: 30, pigment: '#765433', seam: '#ac8250' },
    'boss-arrival': { size: 48, pigment: '#74443a', seam: '#ad7044' },
    frenzy: { size: 44, pigment: '#a13b2d', seam: '#c67a42' },
  };

  function clamp(value) {
    return Math.max(0, Math.min(1, value));
  }

  function smooth(value) {
    const p = clamp(value);
    return p * p * (3 - 2 * p);
  }

  function weaponRig(kind, index) {
    if (kind === 'mountain') return guardWeapons[index] ?? shield;
    if (kind === 'wind') return archerWeapons[index] ?? bow;
    const casters = casterWeapons[kind];
    return casters ? casters[index] ?? casters[-1] : null;
  }

  function armedGesture(rig, charge, age) {
    const load = smooth(age / (charge * .83));
    const drawn = load * (1 - smooth((age - charge) / (rig.bow ? .035 : .045)));
    const drive = smooth((age - charge * .64) / (charge * .36 + .021))
      * (1 - smooth((age - charge - .027) / .115));
    const ring = age >= charge ? Math.sin((age - charge) * 165) * (1 - smooth((age - charge) / .082)) : 0;
    const archer = rig === bow || rig === patrolBow || rig === crossbow;
    const tilt = archer ? -.17 * drawn + .082 * drive + .032 * ring
      : (rig === hammer ? -.51 : -.24) * drawn + (rig === hammer ? .46 : .29) * drive;
    const rotation = rig.backhand ? -tilt : tilt;
    const slide = archer ? .024 * drawn + (rig === crossbow ? -.064 : .040) * drive
      : -.057 * drawn + .145 * drive;
    const lift = archer ? -.047 * drawn + .013 * drive
      : (rig === hammer ? -.139 : -.092) * drawn + .054 * drive;
    return { cos: Math.cos(rotation), sin: Math.sin(rotation), slide, lift, draw: drawn, ring };
  }

  function castHand({ gather, release }, load, drive) {
    const rotation = gather[0] * load + release[0] * drive;
    return { cos: Math.cos(rotation), sin: Math.sin(rotation),
      slide: gather[1] * load + release[1] * drive, lift: gather[2] * load + release[2] * drive };
  }

  function castingGesture(rig, charge, age) {
    const { cast, support } = rig;
    const load = smooth(age / (charge * .56)) * (1 - smooth((age - charge * .63) / (charge * .37)));
    const drive = smooth((age - charge * .54) / (charge * .46))
      * (1 - smooth((age - charge - cast.hold) / cast.recover));
    const pose = castHand(cast, load, drive);
    if (support) pose.support = castHand(support, load, drive);
    return pose;
  }

  function blendWeapon(pose, previous, blend) {
    for (const key of Object.keys(pose)) {
      if (key === 'support') blendWeapon(pose.support, previous.support, blend);
      else pose[key] = previous[key] + (pose[key] - previous[key]) * blend;
    }
  }

  function weaponGesture(attack, age) {
    const { rig, motion, previousWeapon = relaxedWeapon } = attack;
    const charge = motion.charge;
    if (!rig) return relaxedWeapon;
    const recovery = rig.cast ? rig.cast.hold + rig.cast.recover : .143;
    if (age >= charge + recovery) return relaxedWeapon;
    if (age <= 0) return previousWeapon;
    const pose = rig.cast ? castingGesture(rig, charge, age) : armedGesture(rig, charge, age);
    if (age < .028 && previousWeapon !== relaxedWeapon) {
      blendWeapon(pose, previousWeapon, smooth(age / .028));
    }
    return pose;
  }

  function weaponLocal(rig, gesture, u, v) {
    const [px, py] = rig.pivot;
    const side = rig.backhand ? 1 - u : u;
    let weight = smooth((side - rig.inner) / rig.falloff) * smooth((rig.hem - v) / .13);
    if (rig.top !== undefined) weight *= smooth((v - rig.top) / .13);
    const dx = u - px;
    const dy = v - py;
    let x = u + ((gesture.cos - 1) * dx - gesture.sin * dy + gesture.slide) * weight;
    let y = v + (gesture.sin * dx + (gesture.cos - 1) * dy + gesture.lift) * weight;
    if (rig.bow && gesture.draw) {
      const [hx, hy] = rig.bow.hand;
      const hand = 1 - Math.hypot((u - hx) / .16, (v - hy) / .14);
      x -= (smooth(hand) * .103 + Math.abs(dy) * .37 * weight) * gesture.draw;
    }
    if (gesture.support) {
      const [offX, offY] = weaponLocal(rig.support, gesture.support, u, v);
      x += offX - u;
      y += offY - v;
    }
    return [x, y];
  }

  function formIndex(unit) {
    if (!unit) return -1;
    if (unit.grade === 'gilded' && (unit.kind === 'mountain' || unit.kind === 'fire')) {
      if (Object.hasOwn(KINDS[unit.kind].paths, unit.path) && Object.hasOwn(gildedBranches, unit.path)) {
        return GILDED_FORM_OFFSET + gildedBranches[unit.path];
      }
      return unit.kind === 'mountain' ? 8 : 9;
    }
    return Object.hasOwn(formSlots, unit.path) ? formSlots[unit.path] : -1;
  }

  function trace(paint, points, closed = false) {
    const [first, ...rest] = points;
    paint.beginPath();
    paint.moveTo(first[0], first[1]);
    for (const [x, y] of rest) paint.lineTo(x, y);
    if (closed) paint.closePath();
  }

  function prepDepth(p) {
    // The approaches meet at the rules' front and rear contact points, with matching slopes.
    if (p < .61) {
      const t = p / .61;
      return 125 + t * (18 + 60 * t);
    }
    if (p < .79) {
      const t = (p - .61) / .18;
      return 203 + t * (41 + t * (77 - 45 * t));
    }
    return 276 + 70 * (p - .79) / .21;
  }

  function road(lane, progress, battle = true) {
    const p = clamp(progress);
    const opening = clamp(p / .61);
    const gate = clamp((p - .80) / .20);
    const far = battle ? 33 : 49;
    const spread = far + (98 - far) * opening * (2 - opening) - (battle ? 58 : 12) * gate * gate;
    return {
      x: columns[1] + (lane - 1) * spread,
      // Ground contact is about a foot-length above each battle rank.
      y: battle ? 104 + p * (304 + p * 70) : prepDepth(p),
    };
  }

  function stoneOutline(paint, radius, depth, offset) {
    paint.beginPath();
    for (const [index, [x, y]] of stoneEdge.entries()) {
      if (index === 0) paint.moveTo(x * radius, y * depth + offset);
      else paint.lineTo(x * radius, y * depth + offset);
    }
    paint.closePath();
  }

  function stone(paint, cell, index) {
    const radius = index < 3 ? 25 : 29;
    const depth = radius * .30;
    paint.save();
    paint.translate(cell.x, cell.y + 1);
    paint.rotate(stoneAngles[index]);
    paint.beginPath();
    paint.ellipse(1, depth * 1.1, radius * 1.16, depth * .93, 0, 0, Math.PI * 2);
    paint.fillStyle = '#524b3b2c';
    paint.fill();

    stoneOutline(paint, radius, depth, 5.5);
    paint.fillStyle = '#716959b9';
    paint.fill();
    paint.strokeStyle = '#50463773';
    paint.lineWidth = 1;
    paint.stroke();

    const glaze = paint.createLinearGradient(0, -depth, 0, depth);
    glaze.addColorStop(0, '#d8cebaec');
    glaze.addColorStop(.50, '#b6ae9bf0');
    glaze.addColorStop(1, '#978c77e8');
    stoneOutline(paint, radius, depth, 0);
    paint.fillStyle = glaze;
    paint.fill();
    paint.strokeStyle = '#6e605082';
    paint.lineWidth = .75;
    paint.stroke();

    paint.beginPath();
    paint.ellipse(0, -.15, radius * .75, depth * .70, 0, 0, Math.PI * 2);
    paint.strokeStyle = '#6258489e';
    paint.lineWidth = 1.05;
    paint.stroke();
    paint.beginPath();
    paint.ellipse(0, .65, radius * .73, depth * .64, 0, .12, Math.PI - .14);
    paint.moveTo(radius * -.89, depth * .22);
    paint.lineTo(radius * -.67, depth * .04);
    paint.moveTo(radius * .67, depth * -.34);
    paint.lineTo(radius * .90, depth * -.50);
    paint.strokeStyle = '#f1e2c9af';
    paint.lineWidth = .8;
    paint.stroke();
    paint.beginPath();
    paint.moveTo(radius * -.64, depth * .71);
    paint.lineTo(radius * -.54, depth * 1.23);
    paint.lineTo(radius * -.44, depth * 1.38);
    paint.moveTo(radius * .55, depth * .72);
    paint.lineTo(radius * .48, depth * 1.23);
    paint.strokeStyle = '#5a4e3b82';
    paint.lineWidth = .65;
    paint.stroke();
    paint.restore();
  }

  function terrainTexture(canvas, battle) {
    const height = battle ? BATTLE_GROUND : PREP_GROUND;
    const texture = document.createElement('canvas');
    texture.width = canvas.width;
    texture.height = Math.ceil(canvas.height * height / HEIGHT);
    const paint = texture.getContext('2d');
    paint.scale(texture.width / WIDTH, texture.height / height);
    paint.lineCap = 'round';
    paint.lineJoin = 'round';
    const dust = paint.createRadialGradient(180, height * .68, 14, 180, height * .68, 160);
    dust.addColorStop(0, '#e4d7b941');
    dust.addColorStop(.62, '#d3c2a025');
    dust.addColorStop(1, '#ad997100');
    paint.fillStyle = dust;
    paint.fillRect(0, 0, WIDTH, height);
    for (let index = 0; index < 34; index++) {
      const progress = .20 + index / 44;
      const horizontal = 1 + Math.sin(index * 2.40) * (1.03 + .18 * progress);
      const { x, y } = road(horizontal, progress, battle);
      const length = 2.5 + index % 6;
      paint.beginPath();
      paint.moveTo(x - length, y + 1);
      paint.quadraticCurveTo(x, y - 1.8, x + length, y - .2);
      paint.strokeStyle = index % 3 === 0 ? '#72614a47' : '#8a755234';
      paint.lineWidth = index % 3 === 0 ? .8 : .58;
      paint.stroke();
    }
    if (!battle) cells.forEach((cell, index) => stone(paint, cell, index));
    return texture;
  }

  function silhouette(enemy) {
    if (enemy.kind === 'lantern' || enemy.kind === 'lanternBoss') return silhouettes[enemy.kind];
    if (enemy.boss) return silhouettes.boss;
    if (enemy.kind === 'raider') return silhouettes.raider;
    if (enemy.elite) return silhouettes.elite;
    if (enemy.flank) return silhouettes.shade;
    if (enemy.kind === 'swarm') return silhouettes.swarm;
    return enemy.heavy ? silhouettes.heavy : silhouettes.scout;
  }

  function create(canvas, onCue = () => {}) {
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const atlas = new Image();
    atlas.src = 'assets/units.webp';
    const forms = new Image();
    forms.src = 'assets/forms.webp';
    const gildedForms = new Image();
    gildedForms.src = 'assets/gilded-forms.webp';
    const enemyAtlas = new Image();
    enemyAtlas.src = 'assets/enemies.webp';
    const enemyArt = { raider: new Image(), gorgeBoss: new Image(), lantern: new Image(), lanternBoss: new Image() };
    enemyArt.raider.src = 'assets/raider.webp';
    enemyArt.gorgeBoss.src = 'assets/gorge-boss.webp';
    enemyArt.lantern.src = 'assets/lantern-carrier.webp';
    enemyArt.lanternBoss.src = 'assets/lantern-boss.webp';
    const ground = [terrainTexture(canvas, false), terrainTexture(canvas, true)];
    const paintedAtlases = new Map();
    const cleanBows = new Map();
    const inkTints = new Map();
    const enemyHits = new Map();
    const enemiesBeforeImpact = new Map();
    const enemyFrames = new Map();
    const enemyOffense = new Map();
    const effects = [];
    const lastStrike = cells.map(() => null);
    const lastWound = cells.map(() => null);
    const moves = cells.map(() => null);
    const lastShields = cells.map(() => 0);
    const flashes = new Map();
    let lastBattle;
    let lastArmy = [];
    let brushGrain;

    function ellipse(x, y, width, height, angle = -.055) {
      ctx.beginPath();
      ctx.ellipse(x, y, width, height, angle, 0, Math.PI * 2);
    }

    function wash(x, y, width, height, color, angle) {
      ellipse(x, y, width, height, angle);
      ctx.fillStyle = color;
      ctx.fill();
    }

    function tintedInk(color) {
      if (inkTints.has(color)) return inkTints.get(color);
      if (!brushGrain) {
        brushGrain = document.createElement('canvas');
        brushGrain.width = 68;
        brushGrain.height = 48;
        const paint = brushGrain.getContext('2d');
        const grain = paint.createImageData(brushGrain.width, brushGrain.height);
        for (let row = 0; row < grain.height; row++) {
          for (let col = 0; col < grain.width; col++) {
            const x = (col + .5) / grain.width * 2 - 1;
            const y = (row + .5) / grain.height * 2 - 1;
            const theta = Math.atan2(y, x);
            const edge = .77 + .082 * Math.sin(theta * 5 + .85) + .056 * Math.sin(theta * 11 - .4);
            const fold = Math.sin(col * 2.43 + row * 4.79) * Math.cos(row * 1.93 - col * .90);
            const fibre = Math.sin(row * 2.7 + .95 * Math.sin(col * .19));
            const density = smooth((edge - Math.hypot(x, y) + fold * .061 + fibre * .045) / .23);
            grain.data[(row * grain.width + col) * 4 + 3] = Math.round(255 * density * (.76 + .14 * fold + .10 * fibre));
          }
        }
        paint.putImageData(grain, 0, 0);
      }
      const tint = document.createElement('canvas');
      tint.width = brushGrain.width;
      tint.height = brushGrain.height;
      const paint = tint.getContext('2d');
      paint.drawImage(brushGrain, 0, 0);
      paint.globalCompositeOperation = 'source-in';
      paint.fillStyle = color;
      paint.fillRect(0, 0, tint.width, tint.height);
      inkTints.set(color, tint);
      return tint;
    }

    function inkStamp(x, y, width, height, angle, color, opacity) {
      if (opacity < .012) return;
      const texture = tintedInk(color);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalAlpha = clamp(opacity);
      ctx.drawImage(texture, -width / 2, -height / 2, width, height);
      ctx.restore();
    }

    function paintArmor(paint, index, w, h, grade, across) {
      paint.save();
      paint.translate(index % across * w, Math.floor(index / across) * h);
      paint.scale(w, h);
      const tint = (points, highlight, shadow) => {
        const pigment = paint.createLinearGradient(.14, .14, .77, .91);
        pigment.addColorStop(0, highlight);
        pigment.addColorStop(1, shadow);
        trace(paint, points, true);
        paint.globalCompositeOperation = 'multiply';
        paint.globalAlpha = .86;
        paint.fillStyle = pigment;
        paint.fill();
        paint.globalAlpha = 1;
      };
      const inlay = (points, color, width) => {
        trace(paint, points);
        paint.globalCompositeOperation = 'source-over';
        paint.strokeStyle = '#201a17b8';
        paint.lineWidth = width + .010;
        paint.stroke();
        paint.strokeStyle = color;
        paint.lineWidth = width;
        paint.stroke();
      };

      if (index === 8) {
        tint([[.61,.39],[.79,.29],[.88,.21],[.94,.23],[.97,.38],[.94,.52],[.91,.66],
          [.88,.87],[.84,.94],[.77,.89],[.70,.76],[.64,.65],[.62,.51]], '#45ad79', jade.mineral);
        tint([[.18,.34],[.26,.26],[.39,.27],[.48,.33],[.49,.39],[.36,.46],[.27,.47]], '#71a66c', '#2f7354');
        tint([[.34,.62],[.47,.55],[.56,.58],[.59,.65],[.50,.73],[.45,.87],[.36,.82]], '#579470', '#2b775c');
        inlay([[.67,.39],[.81,.32],[.89,.24],[.936,.28],[.951,.39]], paleGold, .014);
        inlay([[.682,.54],[.783,.48],[.84,.53],[.884,.46]], '#9bd7ab', .017);
        inlay([[.738,.69],[.807,.62],[.863,.67],[.902,.58]], '#89bc8d', .014);
      } else if (index === 9) {
        tint([[.31,.53],[.43,.45],[.51,.48],[.61,.43],[.68,.52],[.64,.58],[.67,.67],
          [.58,.76],[.49,.78],[.47,.87],[.38,.86],[.31,.83],[.23,.79],[.26,.67]], '#e86442', lacquer.mineral);
        tint([[.17,.66],[.28,.56],[.35,.58],[.38,.67],[.46,.64],[.53,.69],[.43,.70],
          [.32,.80],[.23,.82],[.15,.78],[.10,.76]], '#5380c8', lacquer.blue);
        tint([[.63,.57],[.69,.55],[.74,.59],[.76,.68],[.82,.73],[.87,.75],[.87,.82],[.76,.86],[.66,.77]], '#5f85c9', '#2e59a3');
        tint([[.62,.13],[.72,.08],[.79,.045],[.87,.07],[.94,.13],[.94,.22],[.89,.29],[.79,.30],[.71,.24]], '#fca352', lacquer.mineral);
        inlay([[.37,.43],[.37,.51],[.40,.60],[.44,.74],[.48,.90]], gold, .013);
        inlay([[.67,.25],[.76,.28],[.86,.22],[.88,.12]], '#f6c76f', .015);
      } else if (across === 4) {
        const water = index === formSlots.spring || index === formSlots.frost;
        tint([[.17,.43],[.30,.42],[.45,.49],[.51,.56],[.59,.59],[.63,.73],[.58,.80],
          [.52,.77],[.48,.67],[.38,.65],[.23,.61],[.15,.54]], water ? '#d59486' : '#e86f51', water ? '#945650' : '#a42d27');
      } else if (grade === 'scarlet') {
        const water = index === KINDS.water.sprite;
        for (const panel of scarletPanels[index]) tint(panel, water ? '#d59486' : '#ef7957', water ? '#945650' : '#a42d27');
      } else if (index === 0) {
        tint(shieldPlate, jade.edge, jade.mineral);
        tint([[.17,.24],[.28,.20],[.40,.27],[.44,.35],[.40,.42],[.31,.44],[.23,.41],[.16,.37]], '#739d66', '#2b634c');
        inlay([[.56,.33],[.69,.27],[.80,.18],[.835,.22],[.824,.40]], gold, .019);
        inlay([[.56,.34],[.58,.57],[.65,.70],[.74,.83],[.79,.67]], '#a8874e', .013);
        inlay([[.60,.51],[.68,.43],[.74,.47],[.79,.40]], paleGold, .016);
        inlay([[.61,.61],[.69,.53],[.73,.56],[.77,.50]], '#83c9a0', .013);
      } else {
        tint(robePanels, '#e8633d', lacquer.mineral);
        tint([[.31,.32],[.41,.28],[.48,.32],[.53,.37],[.50,.49],[.55,.57],[.49,.69],[.41,.65],[.43,.54],[.34,.50],[.28,.43]], '#507ebe', lacquer.blue);
        tint([[.60,.22],[.61,.12],[.66,.08],[.79,.10],[.83,.22],[.79,.33],[.69,.34]], '#ff9750', '#be3926');
        tint(scarletPanels[3][1], '#eb7352', '#923229');
        inlay([[.20,.25],[.222,.40],[.237,.54],[.268,.73],[.30,.91]], gold, .014);
        inlay([[.34,.44],[.45,.38],[.52,.32]], '#90acd7', .013);
        inlay([[.35,.53],[.45,.49],[.52,.50],[.57,.55]], paleGold, .018);
        inlay([[.65,.26],[.70,.29],[.755,.24],[.766,.14]], '#f6bf65', .018);
      }
      paint.restore();
    }

    function paintedTexture(source, grade, across, rows) {
      const key = source === forms ? `form-${grade}` : grade;
      if (paintedAtlases.has(key)) return paintedAtlases.get(key);
      const texture = document.createElement('canvas');
      texture.width = source.naturalWidth;
      texture.height = source.naturalHeight;
      const paint = texture.getContext('2d');
      paint.drawImage(source, 0, 0);
      paint.lineCap = 'round';
      paint.lineJoin = 'round';
      const indexes = source === forms
        ? (grade === 'gilded' ? [8, 9] : [0, 1, 2, 3, 4, 5, 6, 7]) : (grade === 'gilded' ? [0, 3] : [0, 1, 2, 3]);
      for (const index of indexes) paintArmor(paint, index, texture.width / across, texture.height / rows, grade, across);
      // Keep the source silhouette when the multiply strokes meet the translucent ink edges.
      paint.globalCompositeOperation = 'destination-in';
      paint.drawImage(source, 0, 0);
      paintedAtlases.set(key, texture);
      return texture;
    }

    function drawTile(source, index, x, y, width, height, opacity, mirrored, across = 3, rows = 2, baseline = .93) {
      const w = (source.naturalWidth || source.width) / across;
      const h = (source.naturalHeight || source.height) / rows;
      ctx.globalAlpha = opacity;
      if (mirrored) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(-1, 1);
        x = 0;
        y = 0;
      }
      ctx.drawImage(source, index % across * w, Math.floor(index / across) * h, w, h,
        x - width / 2, y - height * baseline, width, height);
      if (mirrored) ctx.restore();
      ctx.globalAlpha = 1;
    }

    function flashTexture(source) {
      if (flashes.has(source)) return flashes.get(source);
      const flash = document.createElement('canvas');
      flash.width = source.naturalWidth;
      flash.height = source.naturalHeight;
      const paint = flash.getContext('2d');
      paint.drawImage(source, 0, 0);
      paint.globalCompositeOperation = 'source-in';
      paint.fillStyle = '#fff1c1';
      paint.fillRect(0, 0, flash.width, flash.height);
      flashes.set(source, flash);
      return flash;
    }

    function cleanBow(tile) {
      if (cleanBows.has(tile.source)) return cleanBows.get(tile.source);
      const art = document.createElement('canvas');
      art.width = tile.width;
      art.height = tile.height;
      const paint = art.getContext('2d');
      paint.drawImage(tile.source, tile.x, tile.y, tile.width, tile.height, 0, 0, art.width, art.height);
      paint.scale(art.width, art.height);
      paint.globalCompositeOperation = 'destination-out';
      paint.lineCap = 'round';
      paint.lineWidth = .018;
      // Clear the painted string in the clear space around the arms and the old arrowhead.
      for (const line of [
        [[.521,.034],[.466,.157]],
        [[.568,.403],[.656,.464],[.670,.496]],
        [[.776,.183],[.838,.163]],
      ]) {
        trace(paint, line);
        paint.stroke();
      }
      const clean = { ...tile, source: art, x: 0, y: 0 };
      cleanBows.set(tile.source, clean);
      return clean;
    }

    function defenderTile(unit, index) {
      const gilded = index >= GILDED_FORM_OFFSET;
      const original = gilded ? gildedForms : index >= 0 ? forms : atlas;
      if (!original.complete || !original.naturalWidth) return null;
      const across = gilded ? 2 : index >= 0 ? 4 : 3;
      const rows = original === forms ? 3 : 2;
      const tint = !gilded && (unit.grade === 'gilded' || unit.grade === 'scarlet');
      const source = tint ? paintedTexture(original, unit.grade, across, rows) : original;
      const frame = gilded ? index - GILDED_FORM_OFFSET : index >= 0 ? index : KINDS[unit.kind].sprite;
      const width = original.naturalWidth / across;
      const height = original.naturalHeight / rows;
      const tile = { source, x: frame % across * width, y: Math.floor(frame / across) * height,
        width, height, baseline: index >= 0 ? 242 / 256 : .93 };
      return index < 0 && unit.kind === 'wind' ? cleanBow(tile) : tile;
    }

    function defenderSprite(tile, size, opacity, mirror) {
      if (!tile) return;
      ctx.save();
      if (mirror) ctx.scale(-1, 1);
      ctx.globalAlpha = opacity;
      ctx.drawImage(tile.source, tile.x, tile.y, tile.width, tile.height, -size / 2, -size * tile.baseline, size, size);
      ctx.restore();
    }

    function bar(x, y, width, height, ratio, color) {
      const left = x - width / 2;
      ctx.fillStyle = '#f4e5cbd9';
      ctx.fillRect(left - 1, y - 1, width + 2, height + 2);
      ctx.fillStyle = '#362c26e6';
      ctx.fillRect(left, y, width, height);
      ctx.fillStyle = color;
      ctx.fillRect(left, y, width * clamp(ratio), height);
    }

    function wake(enemy, x, y, width, style, gait) {
      const drift = (enemy.lane - 1) * -6;
      const spread = width * .30;
      const length = style.tail;
      ctx.beginPath();
      ctx.moveTo(x - spread, y - 2);
      ctx.quadraticCurveTo(x - spread - 6, y - length * .58, x - spread + drift - 3, y - length);
      ctx.moveTo(x + spread, y);
      ctx.quadraticCurveTo(x + spread + 7, y - length * .43, x + spread + drift + 5, y - length - 2);
      ctx.strokeStyle = style.wake;
      ctx.lineWidth = enemy.flank ? 2 : 1.45;
      ctx.globalAlpha = .60 + Math.abs(Math.sin(gait)) * .40;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function crown(enemy, x, y, width, height) {
      const red = enemy.boss && enemy.enraged;
      wash(x, y + 4, width * .43, enemy.boss ? 6.5 : 5, red ? '#a83b3752' : '#71503538');
      ellipse(x, y + 3, width * .40, enemy.boss ? 6 : 4.5);
      ctx.strokeStyle = red ? '#a33b32' : '#87633c';
      ctx.lineWidth = red ? 1.65 : 1.15;
      ctx.stroke();

      const top = y - height * .54;
      const spread = width * .43;
      ctx.beginPath();
      ctx.moveTo(x - spread + 4, y - 9);
      ctx.quadraticCurveTo(x - spread - 7, top + 10, x - spread + 2, top);
      ctx.moveTo(x + spread - 2, y - 13);
      ctx.quadraticCurveTo(x + spread + 7, top + 8, x + spread - 4, top - 4);
      ctx.strokeStyle = red ? '#9b3b30b8' : '#82613e92';
      ctx.lineWidth = red ? 2.5 : 1.5;
      ctx.stroke();
    }

    function drawEnemy(enemy, x, y, time, animate) {
      const style = silhouette(enemy);
      const progress = clamp(enemy.progress);
      const art = enemyArt[enemy.kind];
      const unique = art?.complete && art.naturalWidth ? art : null;
      const illustrated = enemyAtlas.complete && enemyAtlas.naturalWidth > 0;
      const approachScale = illustrated ? .78 + progress * (enemy.boss ? .38 : .47) : .70 + progress * .33;
      const size = enemy.size * approachScale;
      const width = size * (unique ? unique.naturalWidth / unique.naturalHeight : illustrated ? 1 : style.width);
      const height = size * (illustrated ? 1 : style.height);
      const source = unique ?? (illustrated ? enemyAtlas : atlas);
      const frame = unique ? 0 : illustrated ? style.art : style.sprite;
      const baseline = unique ? .978 : illustrated ? 242 / 256 : .93;
      const facingRight = unique ? enemy.turnTo > enemy.origin : enemy.lane === 2;
      const across = unique ? 1 : 3;
      const rows = unique ? 1 : 2;
      const gait = enemy.progress * style.stride + enemy.id * 1.9;
      const step = animate ? Math.sin(gait) * (enemy.flank ? 2.6 : 1.15) : 0;
      const hop = animate ? Math.abs(Math.cos(gait)) * style.leap : 0;
      let hitAge = .17;
      for (const contact of enemyHits.get(enemy.id) ?? []) {
        if (contact <= time) hitAge = Math.min(hitAge, time - contact);
      }
      const hit = clamp(1 - hitAge / .17);
      const kick = animate && hit > 0 ? Math.sin(clamp(hitAge / .14) * Math.PI) * hit : 0;
      const attack = enemyOffense.get(enemy.id);
      const attackAge = attack ? (time - attack.time) / .22 : 1;
      const lunge = animate && attackAge >= 0 && attackAge < 1
        ? smooth(attackAge / .19) * (1 - smooth((attackAge - .24) / .76)) * (enemy.boss ? 8.3 : enemy.heavy ? 6.6 : 4.6) : 0;
      const shake = animate && hit > 0 ? Math.sin(hitAge * 84) * hit * (enemy.boss ? 1.1 : 2.5) : 0;
      const contactX = x + step + shake + (attack ? Math.sign(attack.x - x) * lunge * .42 : 0);
      const contactY = y - hop * (1 - hit * .72) + lunge - kick * (enemy.boss ? 3.4 : 6.2);
      const squash = 1 + (kick * .05 - lunge * .003);
      const stretch = 1 + lunge * .006 - kick * .076;
      if (animate) wake(enemy, x + step, y, width, style, gait);
      wash(x, y + 4, width * .32, width * .074, '#3c2e2648');
      if (enemy.elite || enemy.boss) crown(enemy, x, y, width, height);
      if (source.complete && source.naturalWidth) {
        drawTile(source, frame, contactX, contactY, width * squash, height * stretch, enemy.flank ? .93 : 1, facingRight, across, rows, baseline);
      }
      if (hit > 0 && animate && source.complete && source.naturalWidth) {
        const flash = clamp(1 - hitAge / .105) ** 1.4 * .69;
        if (flash > .006) drawTile(flashTexture(source), frame, contactX, contactY, width * squash, height * stretch, flash, facingRight, across, rows, baseline);
      } else if (hit > 0 && !animate) {
        ellipse(x, y + 2, width * .35, 3.4);
        stroke('#bc8743', 1.35, .78);
      }

      if (enemy.flank) {
        ctx.beginPath();
        ctx.moveTo(x - width * .29, y + 6);
        ctx.quadraticCurveTo(x, y + 11, x + width * .26, y + 4);
        ctx.strokeStyle = '#3e686d9e';
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }
      return Math.max(96, y - height * .88 - (enemy.boss ? 7 : 3));
    }

    function enemyVitals(enemy, x, y) {
      if (enemy.boss) {
        const color = enemy.enraged ? '#bf4933' : '#853f32';
        bar(x, y, 62, 5.5, enemy.hp / enemy.maxHp, color);
        ctx.fillStyle = '#f1d4a8cc';
        ctx.fillRect(x - .5, y, 1, 5.5);
        ctx.beginPath();
        ctx.moveTo(x - 39, y + 2.75);
        ctx.lineTo(x - 35.5, y - .75);
        ctx.lineTo(x - 32, y + 2.75);
        ctx.lineTo(x - 35.5, y + 6.25);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        if (enemy.enraged) {
          ctx.fillStyle = '#f9db9f';
          ctx.fillRect(x - 36.25, y + 1.75, 1.5, 2);
        }
      } else if (enemy.elite || enemy.wardMax > 0 || enemy.hp < enemy.maxHp) {
        bar(x, y, enemy.elite ? 42 : enemy.size * .46, enemy.elite ? 4 : 2.4,
          enemy.hp / enemy.maxHp, enemy.elite ? '#8d6235' : '#a14a38');
      }
      if (enemy.wardMax > 0) {
        const width = enemy.elite ? 42 : enemy.size * .46;
        bar(x, y + (enemy.elite ? 6 : 4.5), width, 1.6, enemy.wardHp / enemy.wardMax, lanternInk.amber);
      }
    }

    function lanternThread(from, to) {
      const x = from.x;
      const y = from.y - from.enemy.size * .43;
      const endX = to.x - 5;
      const endY = to.y - 8;
      const bend = Math.abs(endX - x) < 24 ? -19 : -4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo((x + endX) / 2 + bend, (y + endY) / 2 - 8, endX, endY);
      stroke(lanternInk.dark, 3.8, .74);
      stroke(lanternInk.jade, 1.95, .81);
      ctx.setLineDash([7, 3, 1, 3]);
      stroke(lanternInk.light, .91, .85);
      ctx.setLineDash([]);
    }

    function lanternRim({ x, y, enemy }) {
      const breadth = enemy.size * (.36 + clamp(enemy.progress) * .12);
      const top = y - breadth * .85;
      ctx.beginPath();
      ctx.moveTo(x - breadth * .83, top + 3);
      ctx.bezierCurveTo(x - breadth * 1.34, y - 7, x - breadth * .56, y + 2, x, y + 5);
      ctx.bezierCurveTo(x + breadth * .61, y + 2, x + breadth * 1.24, y - 7, x + breadth * .94, top);
      stroke(lanternInk.dark, 4, .72);
      stroke(lanternInk.jade, 2.35, .88);
      stroke(lanternInk.amber, 1, .94);
    }

    function lanternImpact({ target, origin, hit, broken, amount, lantern }, p, actors) {
      const { x, y } = hit ?? target;
      const height = y - (hit?.height ?? 9);
      const fade = (1 - p) ** 1.7;
      const reach = 10 + Math.min(7, amount * .42) + 11 * Math.sqrt(p);
      ctx.beginPath();
      ctx.ellipse(x, height, reach, reach * .47, -.15, .10, Math.PI * 1.38);
      stroke(lanternInk.dark, 4.9, fade * .86);
      stroke(lanternInk.amber, 2.6, fade);
      ctx.beginPath();
      ctx.ellipse(x, height, reach * .78, reach * .38, -.15, .31, Math.PI * .96);
      stroke(lanternInk.light, 1.1, fade);
      if (!broken) return;

      const source = actors.get(lantern.id) ?? origin;
      const seamX = source.x + 6;
      const seamY = source.y - (source.enemy?.size ?? 44) * .40;
      trace(ctx, [[seamX - 5, seamY - 13], [seamX + 2, seamY - 4], [seamX - 3, seamY + 1],
        [seamX + 4, seamY + 6], [seamX + 2, seamY + 12]]);
      stroke(lanternInk.dark, 4, fade);
      stroke(lanternInk.light, 1.9, fade);
      trace(ctx, [[seamX - 2, seamY + 2], [seamX - 8, seamY + 5], [seamX - 12, seamY + 2]]);
      stroke(lanternInk.amber, 1.25, fade);
      scatter(seamX, seamY, 9 + 13 * p, p, lanternInk.amber, 6);
    }

    function guardMark(x, y, front, color, strength) {
      ctx.beginPath();
      if (front) {
        ctx.moveTo(x - 21, y + 3);
        ctx.quadraticCurveTo(x - 24, y - 5, x - 15, y - 10);
        ctx.quadraticCurveTo(x, y - 17, x + 15, y - 10);
        ctx.quadraticCurveTo(x + 24, y - 5, x + 21, y + 3);
      } else {
        ctx.moveTo(x - 16, y - 13);
        ctx.quadraticCurveTo(x - 25, y - 5, x - 17, y + 4);
        ctx.moveTo(x + 16, y - 13);
        ctx.quadraticCurveTo(x + 25, y - 5, x + 17, y + 4);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = front ? 1.9 : 1.45;
      ctx.globalAlpha = .50 + .39 * strength;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function lotus(x, y, width, height, color, lineWidth = 1.2) {
      ctx.beginPath();
      ctx.moveTo(x, y + height * .37);
      ctx.quadraticCurveTo(x - width * .48, y, x, y - height);
      ctx.quadraticCurveTo(x + width * .48, y, x, y + height * .37);
      ctx.moveTo(x, y + height * .37);
      ctx.quadraticCurveTo(x - width * .70, y + height * .32, x - width, y - height * .52);
      ctx.quadraticCurveTo(x - width * .42, y - height * .50, x, y + height * .37);
      ctx.quadraticCurveTo(x + width * .46, y - height * .50, x + width, y - height * .52);
      ctx.quadraticCurveTo(x + width * .70, y + height * .32, x, y + height * .37);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }

    function eliteBase(x, y, size, fire) {
      const radius = size * .37;
      const pigment = fire ? lacquer.deep : jade.deep;
      wash(x, y + 2, radius + 2, radius * .31, pigment + 'bc');
      if (fire) {
        ellipse(x, y + 2, radius + 1, radius * .30);
        ctx.strokeStyle = '#b97949';
        ctx.lineWidth = 1.15;
        ctx.stroke();
        lotus(x, y + 3, radius * .87, radius * .29, gold, 1.15);
        return;
      }
      ctx.save();
      ctx.translate(x, y + 3);
      ctx.scale(1, .32);
      const rim = Array.from({ length: 8 }, (_, index) => {
        const angle = (index + .5) * Math.PI / 4;
        return [radius * Math.cos(angle), radius * Math.sin(angle)];
      });
      trace(ctx, rim, true);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      for (let index = 0; index < 8; index++) {
        ctx.save();
        ctx.rotate(index * Math.PI / 4);
        ctx.beginPath();
        for (let line = 0; line < 3; line++) {
          const inner = radius - 3.5 - line * 3.2;
          const split = (index & (1 << line)) === 0;
          ctx.moveTo(-3, inner);
          ctx.lineTo(split ? -.65 : 3, inner);
          if (split) {
            ctx.moveTo(.65, inner);
            ctx.lineTo(3, inner);
          }
        }
        ctx.strokeStyle = index % 2 ? '#e1ba69b8' : paleGold;
        ctx.lineWidth = .85;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    function pennant(x, y, size, unit) {
      const gilded = unit.grade === 'gilded';
      if (!gilded && unit.grade !== 'scarlet') return;
      if (gilded && unit.path) return;
      const fire = unit.kind === 'fire';
      const pigment = gilded ? (fire ? lacquer.mineral : jade.mineral) : lacquer.edge;
      const outline = gilded ? gold : '#d67d51';
      ctx.save();
      ctx.translate(x, y);
      ctx.scale((fire ? -1 : 1) * size / 64, size / 64);
      if (gilded && !fire) {
        trace(ctx, [[-16,-26],[-25,-64]]);
        ctx.strokeStyle = '#382c25';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        trace(ctx, [[-25,-62],[-39,-55],[-35,-51],[-37,-47],[-33,-45],[-36,-42],[-23,-47]], true);
      } else if (gilded) {
        trace(ctx, [[-14,-48],[-28,-55],[-27,-47],[-36,-44],[-31,-41],[-31,-37],[-34,-34],[-24,-36],[-17,-43]], true);
      } else {
        trace(ctx, [[-12,-42],[-25,-50],[-34,-46],[-28,-42],[-32,-34],[-21,-36]], true);
      }
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.15;
      const silk = ctx.createLinearGradient(-41, -49, -21, -49);
      silk.addColorStop(0, gilded && !fire ? jade.deep : lacquer.deep);
      silk.addColorStop(.64, pigment);
      silk.addColorStop(1, pigment);
      ctx.fillStyle = silk;
      ctx.globalAlpha = gilded ? .83 : .92;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
      if (gilded) {
        const center = fire ? -28 : -31;
        const ridge = fire ? -43 : -50;
        trace(ctx, [[center - 3,ridge + 2],[center,ridge - 3],[center + 3,ridge + 1],[center,ridge + 4]], true);
        ctx.fillStyle = paleGold;
        ctx.fill();
      }
      ctx.restore();
    }

    function pathRelief(x, y, size, path, mirror) {
      const points = pathProps[path];
      if (!points) return;
      const brush = skillInk[path];
      ctx.save();
      ctx.translate(x, y);
      ctx.scale((mirror ? -1 : 1) * size / 64, size / 64);
      trace(ctx, points, true);
      ctx.fillStyle = brush.dark;
      ctx.fill();
      stroke(brush.light, 1.35, .96);
      trace(ctx, points.slice(1, 4));
      stroke(brush.pigment, 3.1, .82);
      ctx.restore();
    }

    function insignia(x, y, _size, unit, kind, battle) {
      if (!battle) return;
      const gilded = unit.grade === 'gilded';
      const seal = gilded ? '鎏' : unit.grade === 'scarlet' ? '朱' : '';
      const branch = kind.paths[unit.path]?.name;
      const name = branch || kind.glyph;
      const xp = Math.min(PROMOTION_XP, unit.xp || 0);
      const training = xp > 0 && !branch;
      const nameWidth = branch ? 30 : 17;
      const left = x - (nameWidth + (seal ? 12 : 0) + (training ? 14 : 0)) / 2;
      const nameX = left + (seal ? 12 : 0);
      const right = nameX + nameWidth + (training ? 14 : 0);
      const edge = seal ? gold : '#826c51';
      const deep = gilded && unit.kind === 'mountain' ? jade.deep : lacquer.deep;

      ctx.save();
      trace(ctx, [[left, y + 5], [right - 3, y + 5], [right, y + 8], [right, y + 17],
        [left + 3, y + 19], [left, y + 16]], true);
      ctx.fillStyle = gilded ? deep : '#f1e5cfcf';
      ctx.fill();
      stroke(edge, .85, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (seal) {
        ctx.fillStyle = gilded ? paleGold : '#8d3e33';
        ctx.fillRect(left + 2, y + 7, 11, 10);
        ctx.fillStyle = gilded ? deep : '#fff0d4';
        ctx.font = '700 8px "Songti SC", "Noto Serif CJK SC", serif';
        ctx.fillText(seal, left + 7.5, y + 12.5);
      }
      ctx.font = '700 11px "Songti SC", "Noto Serif CJK SC", serif';
      ctx.fillStyle = gilded ? paleGold : ink[unit.kind];
      ctx.fillText(name, nameX + nameWidth / 2, y + 12.5);
      if (training) {
        for (let point = 0; point < PROMOTION_XP; point++) {
          const at = nameX + nameWidth + point * 5;
          ctx.fillStyle = point < xp ? (gilded ? paleGold : '#a05a32') : '#806b5d45';
          ctx.fillRect(at, y + 9, 3.4, 6.5);
          ctx.strokeStyle = edge;
          ctx.lineWidth = .6;
          ctx.strokeRect(at, y + 9, 3.4, 6.5);
        }
      }
      ctx.restore();
    }

    function defenderSize(unit, cell, battle) {
      const mantle = unit.grade === 'gilded' ? .16 : unit.grade === 'scarlet' ? .10 : 0;
      const growth = Math.min(3, Math.max(0, unit.xp || 0)) * .052 + (unit.path ? .085 : 0);
      return (cell < 3 ? 57 : 62) * (1 + Math.min(battle ? .39 : .30, mantle + growth));
    }

    function availableForm(unit) {
      const index = formIndex(unit);
      if (index >= GILDED_FORM_OFFSET && gildedForms.complete && gildedForms.naturalWidth > 0) return index;
      if (index < 0 || !forms.complete || !forms.naturalWidth) return -1;
      return index >= GILDED_FORM_OFFSET ? formSlots[unit.path] : index;
    }

    function bendPose(from, to, p) {
      const ease = smooth(p);
      return {
        hip: from.hip + (to.hip - from.hip) * ease,
        shoulder: from.shoulder + (to.shoulder - from.shoulder) * ease,
        squeeze: from.squeeze + (to.squeeze - from.squeeze) * ease,
      };
    }

    function aimPose(pose, aim) {
      return { hip: pose.hip * aim, shoulder: pose.shoulder * aim, squeeze: pose.squeeze };
    }

    function strikePose(attack, age) {
      if (!attack) return restPose;
      const { motion, kind, previousPose, aim } = attack;
      const { gather, drive, settle, driveTime, rebound, recover } = bodyMotions[kind];
      const loaded = motion.charge * .53;
      const extended = motion.charge + driveTime;
      const eased = extended + rebound;
      const facing = aim < 0 ? 1 : 0;
      if (age >= eased + recover) return { ...restPose, left: facing };
      const turnTime = Math.min(.031, motion.charge * .65);
      const left = previousPose.left + (facing - previousPose.left) * smooth(age / turnTime);
      let pose;
      if (age < loaded) {
        pose = bendPose(previousPose, aimPose(gather, aim), age / loaded);
      } else if (age < extended) {
        pose = bendPose(aimPose(gather, aim), aimPose(drive, aim), (age - loaded) / (extended - loaded));
      } else if (age < eased) {
        pose = bendPose(aimPose(drive, aim), aimPose(settle, aim), (age - extended) / rebound);
      } else {
        pose = bendPose(aimPose(settle, aim), restPose, (age - eased) / recover);
      }
      return { ...pose, left };
    }

    function bodyHeight(pose, time, cell, animate) {
      return 1 - pose.squeeze + (animate ? Math.sin(time * 2 + cell) * .006 : 0);
    }

    function bodyShift(pose, height) {
      if (height <= waist) return pose.hip * height / waist;
      return pose.hip + (pose.shoulder - pose.hip) * (height - waist) / (1 - waist);
    }

    function paintDefenderFacing(tile, size, opacity, left) {
      if (left < .999) defenderSprite(tile, size, opacity * (1 - left), false);
      if (left > .001) defenderSprite(tile, size, opacity * left, true);
    }

    function paintBentDefender(tile, size, opacity, pose) {
      if (Math.abs(pose.hip) + Math.abs(pose.shoulder) < .0005) {
        paintDefenderFacing(tile, size, opacity, pose.left);
        return;
      }
      // Meet at a device-pixel boundary so the two sheared bands share a clean seam.
      const matrix = ctx.getTransform();
      const joint = (Math.round(matrix.f - size * waist * matrix.d) - matrix.f) / matrix.d;
      const lowerLean = -pose.hip / waist;
      const upperLean = (pose.hip - pose.shoulder) / (1 - waist);
      const upperOffset = pose.hip + upperLean * waist;
      const bands = [[joint, size * .19, lowerLean, 0], [-size * 1.03, joint, upperLean, upperOffset]];
      for (const [from, to, lean, offset] of bands) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-size * .79, from, size * 1.58, to - from);
        ctx.clip();
        ctx.transform(1, 0, lean, 1, offset * size, 0);
        paintDefenderFacing(tile, size, opacity, pose.left);
        ctx.restore();
      }
    }

    function weaponMesh(rig, gesture, pose, side, baseline) {
      const columns = rig.cast ? (rig.support ? twoHandColumns : casterColumns)
        : rig.backhand ? backhandColumns : weaponColumns;
      const rows = rig.cast ? casterRows : weaponRows;
      const vertices = rows.map(v => columns.map(u => {
        const [x, y] = weaponLocal(rig, gesture, u, v);
        return [(x - .5) * side + bodyShift(pose, baseline - y), y - baseline];
      }));
      return { columns, rows, vertices };
    }

    function meshAnchor({ columns, rows, vertices }, u, v) {
      // Sample the same triangle that draws the painted hand or weapon.
      const col = columns.findIndex((edge, i) => i > 0 && u <= edge) - 1;
      const row = rows.findIndex((edge, i) => i > 0 && v <= edge) - 1;
      const fx = (u - columns[col]) / (columns[col + 1] - columns[col]);
      const fy = (v - rows[row]) / (rows[row + 1] - rows[row]);
      const a = vertices[row][col];
      const c = vertices[row + 1][col + 1];
      const b = fx >= fy ? vertices[row][col + 1] : vertices[row + 1][col];
      const middle = Math.max(fx, fy) - Math.min(fx, fy);
      const last = Math.min(fx, fy);
      return [a[0] + (b[0] - a[0]) * middle + (c[0] - a[0]) * last,
        a[1] + (b[1] - a[1]) * middle + (c[1] - a[1]) * last];
    }

    function weaponPatch(tile, points, origin, right, down, u, v, width, height) {
      const horizontal = [right[0] / width, right[1] / width];
      const vertical = [down[0] / height, down[1] / height];
      const centerX = points.reduce((sum, point) => sum + point[0], 0) / points.length;
      const centerY = points.reduce((sum, point) => sum + point[1], 0) / points.length;
      ctx.save();
      // Subpixel overlap at the cut keeps the original ink wash continuous.
      trace(ctx, points.map(([x, y]) => [x + (x - centerX) * .017, y + (y - centerY) * .017]), true);
      ctx.clip();
      ctx.transform(...horizontal, ...vertical,
        origin[0] - horizontal[0] * u - vertical[0] * v, origin[1] - horizontal[1] * u - vertical[1] * v);
      ctx.drawImage(tile.source, tile.x, tile.y, tile.width, tile.height, 0, 0, 1, 1);
      ctx.restore();
    }

    function paintWeaponMesh(tile, { columns, rows, vertices }) {
      for (let row = 0; row < rows.length - 1; row++) {
        const v = rows[row];
        const height = rows[row + 1] - v;
        for (let col = 0; col < columns.length - 1; col++) {
          const u = columns[col];
          const width = columns[col + 1] - u;
          const [a, b] = [vertices[row][col], vertices[row][col + 1]];
          const [d, c] = [vertices[row + 1][col], vertices[row + 1][col + 1]];
          const right = [b[0] - a[0], b[1] - a[1]];
          const down = [d[0] - a[0], d[1] - a[1]];
          if (Math.abs(c[0] - b[0] - down[0]) + Math.abs(c[1] - b[1] - down[1]) < .0018) {
            weaponPatch(tile, [a, b, c, d], a, right, down, u, v, width, height);
          } else {
            weaponPatch(tile, [a, b, c], a, right, [c[0] - b[0], c[1] - b[1]], u, v, width, height);
            weaponPatch(tile, [a, c, d], a, [c[0] - d[0], c[1] - d[1]], down, u, v, width, height);
          }
        }
      }
    }

    function bowShape(mesh, rig, gesture, side) {
      const { top, bottom, hand } = rig.bow;
      const upper = meshAnchor(mesh, ...top);
      const lower = meshAnchor(mesh, ...bottom);
      const drawHand = meshAnchor(mesh, ...hand);
      const middle = [(upper[0] + lower[0]) / 2, (upper[1] + lower[1]) / 2];
      const grip = meshAnchor(mesh, ...rig.pivot);
      const draw = gesture.draw;
      const nock = [middle[0] + (drawHand[0] - middle[0]) * draw + gesture.ring * side * .020,
        middle[1] + (drawHand[1] - middle[1]) * draw];
      const tip = [grip[0] + (grip[0] - nock[0]) * .24, grip[1] + (grip[1] - nock[1]) * .24];
      return { upper, lower, nock, tip };
    }

    function paintBow(mesh, rig, gesture, side, loaded, opacity) {
      const { upper, lower, nock, tip } = bowShape(mesh, rig, gesture, side);
      trace(ctx, [upper, nock, lower]);
      stroke('#322c24', .010, opacity * (.69 + gesture.draw * .23));
      if (!loaded) return;
      trace(ctx, [nock, tip]);
      stroke('#392f25', .018, opacity * .96);
      stroke('#f3da9b', .006, opacity * .91);
      const [x, y] = tip;
      trace(ctx, [[x - side * .060, y + .032], tip, [x - side * .066, y - .006]]);
      stroke('#62513b', .012, opacity);
    }

    function paintArmedDefender(tile, size, opacity, pose, rig, attack, age) {
      if (!tile) return;
      const gesture = attack ? weaponGesture(attack, age) : relaxedWeapon;
      if (gesture === relaxedWeapon) paintBentDefender(tile, size, opacity, pose);
      if (!rig || gesture === relaxedWeapon && !rig.bow) return;
      const loaded = Boolean(rig.bow && attack && gesture.draw > .13 && age <= attack.motion.charge);
      ctx.save();
      ctx.scale(size, size);
      for (const [side, facing] of [[1, 1 - pose.left], [-1, pose.left]]) {
        const alpha = opacity * facing;
        if (alpha < .001) continue;
        const mesh = weaponMesh(rig, gesture, pose, side, tile.baseline);
        ctx.globalAlpha = alpha;
        if (gesture !== relaxedWeapon) paintWeaponMesh(tile, mesh);
        if (rig.bow) paintBow(mesh, rig, gesture, side, loaded, alpha);
      }
      ctx.restore();
    }

    function drawDefender(actor, state, time, animate, battle) {
      const { x, y, unit, cell } = actor;
      const kind = KINDS[unit.kind];
      const current = state.battle?.defenders[cell];
      const standing = !current || current.hp > 0;
      const front = cell < 3;
      const gilded = unit.grade === 'gilded';
      const scarlet = unit.grade === 'scarlet';
      const size = defenderSize(unit, cell, battle);
      const strike = animate && battle && standing ? lastStrike[cell] : null;
      const attack = strike?.unitId === undefined || strike.unitId === unit.id ? strike : null;
      const attackAge = attack ? time - attack.time : 0;
      const stance = strikePose(attack, attackAge);
      const wound = lastWound[cell];
      const age = wound ? (time - wound.time) / .21 : 1;
      const releaseBlend = attack ? smooth((attackAge - attack.motion.charge) / .10) : 1;
      const stagger = animate && battle && standing && age >= 0 && age < 1
        ? smooth(age / .17) * (1 - smooth((age - .17) / .83)) * (wound.wounds ? wound.heavy ? 1 : .73 : .36) * releaseBlend : 0;
      const pose = stagger ? { ...stance,
        shoulder: stance.shoulder + (Math.sign(x - wound.origin.x) || (stance.left > .5 ? -1 : 1)) * stagger * .15,
        squeeze: stance.squeeze + stagger * .077,
      } : stance;
      const height = bodyHeight(pose, time, cell, animate && standing);
      const index = availableForm(unit);
      const tile = defenderTile(unit, index);
      const rig = weaponRig(unit.kind, index);
      if (gilded && standing) {
        eliteBase(x, y, size, unit.kind === 'fire');
      } else if (scarlet && standing) {
        wash(x, y + 2, size * .37, 6.2, '#7b353564');
      }
      wash(x, y + 2.6, size * .29, 3.7, '#44372d55');
      if (current?.moving && standing && animate) {
        const drift = (time * 3.8 + cell * .27) % 1;
        wash(x + (cell % 2 ? -1 : 1) * drift * 13, y + drift * 4, 2.5 + 4 * drift, 1.6, '#78684e3f');
      }
      const mantleX = x + pose.shoulder * size * .68;
      const mantleY = y + (1 - height) * size * .57;
      if (standing) {
        pennant(mantleX, mantleY, size, unit);
        if (unit.path && index < 0) pathRelief(mantleX, mantleY, size, unit.path, pose.left > .5);
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, height);
      paintArmedDefender(tile, size, standing ? 1 : .23, pose, rig, attack?.rig === rig ? attack : null, attackAge);
      ctx.restore();
      if (standing && gilded && animate) {
        const t = (time * .43 + cell * .41) % 1;
        const moteX = mantleX + size * (Math.sin(cell + t * 3) * .23);
        ctx.globalAlpha = Math.sin(t * Math.PI) * .62;
        wash(moteX, mantleY - size * (.53 + .29 * t), 1.05, .83, paleGold);
        wash(moteX + 10, mantleY - size * (.30 + .22 * t), .7, .7, gold);
        ctx.globalAlpha = 1;
      }
      if (current && standing) {
        const healthY = y - size * .91 - 3;
        bar(x, healthY, size * .47, 2.8, current.hp / current.maxHp, '#52745c');
        const maxShield = current.maxShield ?? current.shield ?? 0;
        if (maxShield > 0) {
          const shield = clamp((current.shield ?? 0) / maxShield);
          const color = front ? '#98652f' : '#316b70';
          bar(x, healthY + 5, size * .47, 1.8, shield, color);
          if (shield > 0) guardMark(x, y, front, color, shield);
        }
      }
      if (standing) insignia(x, y, size, unit, kind, battle);
    }

    function combatPoint(cell, battle) {
      const base = battleCells[cell];
      const unit = battle?.defenders?.[cell];
      if (!unit || !Number.isFinite(unit.x) || !Number.isFinite(unit.depth)) return base;
      return { x: columns[1] + (unit.x - 1) * 98, y: base.y + (unit.depth - fieldDepth(cell)) * 402 };
    }

    function actorPoint(cell, positions, time, animate) {
      const point = positions === battleCells ? combatPoint(cell, lastBattle) : positions[cell];
      if (positions === battleCells && animate && lastBattle?.defenders?.[cell]?.moving) {
        return { x: point.x, y: point.y - Math.abs(Math.sin(time * 15 + cell * 1.2)) * 2.4 };
      }
      const move = moves[cell];
      if (!animate || move?.positions !== positions) return point;
      const p = clamp((time - move.time) / .25);
      const ease = p * p * (3 - 2 * p);
      return {
        x: move.origin.x + (point.x - move.origin.x) * ease,
        y: move.origin.y + (point.y - move.origin.y) * ease - Math.sin(p * Math.PI) * 4,
      };
    }

    function presentedEnemies(enemies, time, animate) {
      if (!animate || !enemiesBeforeImpact.size) return enemies;
      const visible = new Map(enemies.map(enemy => [enemy.id, enemy]));
      for (const [id, { enemy, contactAt, fixed }] of enemiesBeforeImpact) {
        if (time >= contactAt) {
          enemiesBeforeImpact.delete(id);
          continue;
        }
        const current = visible.get(id);
        visible.set(id, fixed || !current ? enemy : { ...current, hp: enemy.hp, enraged: enemy.enraged });
      }
      return visible.values();
    }

    function showWardUntilContact(enemies, time) {
      const pending = new Map();
      for (const effect of effects) {
        if (effect.type !== 'lantern-ward' || effect.time <= time) continue;
        const id = effect.lantern.id;
        pending.set(id, (pending.get(id) ?? 0) + effect.amount);
      }
      if (!pending.size) return enemies;
      return enemies.map(enemy => {
        const held = pending.get(enemy.id);
        if (!held) return enemy;
        return { ...enemy, wardHp: Math.min(enemy.wardMax, enemy.wardHp + held), wardRefillAt: 0 };
      });
    }

    function soldiers(state, enemies, time, animate, battle) {
      const positions = battle ? battleCells : cells;
      const actors = state.army.flatMap((unit, cell) => unit ? [{ ...actorPoint(cell, positions, time, animate), unit, cell }] : []);
      const lanternBattle = battle && state.chapter === 'lantern';
      const enemyActors = lanternBattle ? new Map() : null;
      for (const enemy of enemies) {
        const actor = { ...enemyPoint(enemy, battle), enemy };
        actors.push(actor);
        enemyActors?.set(enemy.id, actor);
      }
      const protectedActors = [];
      if (enemyActors && wardSource) {
        const wardState = { ...state, battle: { ...state.battle, enemies } };
        for (const actor of enemyActors.values()) {
          const source = wardSource(wardState, actor.enemy);
          const from = enemyActors.get(source?.id);
          if (!from) continue;
          lanternThread(from, actor);
          protectedActors.push(actor);
        }
      }
      actors.sort((a, b) => a.y - b.y);
      for (const actor of actors) {
        if (actor.unit) drawDefender(actor, state, time, animate, battle);
        else actor.vitalsY = drawEnemy(actor.enemy, actor.x, actor.y, time, animate);
      }
      if (enemyActors) {
        for (const actor of protectedActors) lanternRim(actor);
        for (const effect of effects) {
          if (effect.type !== 'lantern-ward') continue;
          const p = effectFrame(effect, time, animate);
          if (p !== undefined) lanternImpact(effect, p, enemyActors);
        }
      }
      let boss;
      for (const actor of actors) {
        if (actor.enemy?.boss) boss = actor;
        else if (actor.enemy) enemyVitals(actor.enemy, actor.x, actor.vitalsY);
      }
      if (boss) enemyVitals(boss.enemy, boss.x, boss.vitalsY);
    }

    function scatter(x, y, radius, p, color, count) {
      ctx.globalAlpha = .62 * (1 - p);
      for (let i = 0; i < count; i++) {
        const angle = i * 2.40 + .35;
        const spread = (.67 + i % 3 * .15) * radius;
        const width = (1 - p) * (1.15 + i % 3 * .68);
        wash(x + Math.cos(angle) * spread, y + Math.sin(angle) * spread * .48 - p * 9,
          width, width * .56, color, angle);
      }
      ctx.globalAlpha = 1;
    }

    function stroke(color, width, opacity) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.globalAlpha = opacity;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function wardThread(from, to, p, brush) {
      if (p >= .75) return;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const { width, lift } = brush;
      const head = clamp(p / .32);
      const tail = Math.max(0, head - .72 + p * .84);
      const mid = (head + tail) / 2;
      const endX = from.x + dx * head;
      const endY = from.y + dy * head - Math.sin(head * Math.PI) * lift;
      const fade = 1 - p / .75;
      ctx.beginPath();
      ctx.moveTo(from.x + dx * tail, from.y + dy * tail - Math.sin(tail * Math.PI) * lift);
      ctx.quadraticCurveTo(from.x + dx * mid, from.y + dy * mid - Math.sin(mid * Math.PI) * lift * 1.25, endX, endY);
      stroke(brush.dark, width * 1.95, fade * .68);
      stroke(brush.pigment, width, fade * .96);
      stroke(brush.light, Math.max(.78, width * .28), fade * .92);
    }

    function fillInk(color, opacity) {
      ctx.fillStyle = color;
      ctx.globalAlpha = opacity;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    function weaponPoint(effect, age, animate = true, rig = effect.rig) {
      const { cell, time, battle, aim, size, weapon, baseline } = effect;
      const now = time + age;
      const from = actorPoint(cell, battle ? battleCells : cells, now, animate);
      const pose = animate ? strikePose(effect, age) : restPose;
      const height = bodyHeight(pose, now, cell, animate);
      const [offsetX, offsetY] = weapon;
      if (rig && animate) {
        const gesture = weaponGesture(effect, age);
        const mesh = weaponMesh(rig, gesture, pose, aim, baseline);
        const [x, y] = rig.bow ? bowShape(mesh, rig, gesture, aim).tip
          : meshAnchor(mesh, ...(rig.anchor ?? [offsetX + .5, offsetY + baseline]));
        return { x: from.x + x * size, y: from.y + y * size * height };
      }
      return {
        x: from.x + (offsetX * aim + bodyShift(pose, -offsetY)) * size,
        y: from.y + offsetY * size * height,
      };
    }

    function loadStrike(effect, age) {
      const { aim, kind, brush, motion } = effect;
      if (kind !== 'water' && kind !== 'fire') return;
      const p = smooth((age / motion.charge - .25) / .75);
      const fade = 1 - smooth((age - motion.charge) / .026);
      const light = p * fade * .66;
      if (light < .008) return;
      const point = weaponPoint(effect, age);
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.scale(aim, 1);
      if (kind === 'water') {
        ctx.beginPath();
        ctx.ellipse(0, -p * 2.6, 4 + 2 * p, 2.5, -.55, -.7, Math.PI * 1.14);
        stroke(brush.pigment, 1.5, light);
        ctx.globalAlpha = light;
        wash(3, -4 - p * 3, 1.2, 1.55, brush.light, .4);
      } else {
        trace(ctx, [[-3,2],[1,-2],[2,-5 - p * 3],[5,-2],[3,2]], true);
        fillInk(brush.pigment, light);
        trace(ctx, [[.5,1],[2,-3],[3,1]], true);
        fillInk(brush.light, light);
      }
      ctx.restore();
    }

    function weaponWake(effect, age) {
      const { brush, motion, kind } = effect;
      const released = age - motion.charge;
      if (kind === 'wind' || released < 0 || released >= .079) return;
      const tip = weaponPoint(effect, age);
      const back = weaponPoint(effect, Math.max(0, age - .043));
      const middle = weaponPoint(effect, Math.max(0, age - .022));
      const width = Math.hypot(tip.x - back.x, tip.y - back.y);
      const fade = (1 - smooth(released / .079)) * Math.min(1, width / 8);
      ctx.beginPath();
      ctx.moveTo(back.x, back.y);
      ctx.quadraticCurveTo(middle.x, middle.y, tip.x, tip.y);
      stroke(brush.dark, kind === 'mountain' ? 5.2 : 3.1, fade * .40);
      stroke(brush.pigment, 1.6, fade * .76);
    }

    function shieldSweep(effect, from, to, p, scale, secondary, blend) {
      const { brush, path, grade } = effect;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const reach = Math.hypot(dx, dy);
      const jadeStrike = grade === 'gilded';
      const opacity = (.28 + .66 * smooth(p / .34)) * (1 - blend);
      const local = Math.min(p, 31 / Math.max(1, reach));
      const extension = p - local;
      if (secondary || extension > 0) {
        const opening = secondary ? 1 : smooth(extension / .14);
        const tail = Math.max(0, p - (path === 'shove' ? .44 : .32));
        const middle = (p + tail) * .5;
        trace(ctx, [[from.x + dx * tail, from.y + dy * tail + 3],
          [from.x + dx * middle + 4, from.y + dy * middle + 2],
          [from.x + dx * p, from.y + dy * p]]);
        stroke(brush.dark, (jadeStrike ? 3.8 : 2.65) * scale, opacity * opening * .73);
        stroke(brush.light, .9 * scale, opacity * opening * .79);
      }
      const swing = opacity * smooth(p / .18) * (1 - smooth(extension / .31));
      if (secondary || swing < .005) return;
      ctx.save();
      ctx.translate(from.x + dx * local, from.y + dy * local);
      ctx.rotate(Math.atan2(dy, dx) + .36 * (1 - p) * effect.aim);
      ctx.scale(scale * (.50 + .50 * smooth(p / .24)), scale);
      const breadth = path === 'bastion' ? 13 : path === 'shove' ? 10 : 8;
      inkStamp(-9, breadth * .2, 35, breadth * 2.1, -.25, brush.dark, swing * .49);
      ctx.beginPath();
      ctx.moveTo(-20, breadth * .96);
      ctx.quadraticCurveTo(-5, breadth * .10, 2, -breadth);
      ctx.quadraticCurveTo(9, -breadth * .76, 12, -breadth * .20);
      ctx.quadraticCurveTo(8, breadth * .55, -20, breadth * .96);
      ctx.closePath();
      fillInk(brush.dark, swing * .59);
      ctx.beginPath();
      ctx.moveTo(-15, breadth * .70);
      ctx.quadraticCurveTo(6, breadth * .38, 10, -breadth * .31);
      ctx.quadraticCurveTo(7, -breadth * .70, 3, -breadth * .80);
      stroke(brush.pigment, 2.6, swing * .86);
      ctx.beginPath();
      ctx.moveTo(-8, breadth * .55);
      ctx.quadraticCurveTo(6, breadth * .29, 8, -breadth * .35);
      stroke(brush.light, jadeStrike ? 1.48 : 1.02, swing * .92);
      if (jadeStrike) {
        trace(ctx, [[-3,4],[0,-2],[4,0],[2,4]], true);
        fillInk('#83b68b', swing);
      }
      ctx.restore();
    }

    function shaft(effect, opacity) {
      const { brush, path } = effect;
      const pierce = path === 'pierce';
      const patrol = path === 'patrol';
      const length = pierce ? 23 : patrol ? 17 : 19;
      trace(ctx, [[-length,0],[-3,0]]);
      stroke(brush.dark, 2.3, opacity);
      stroke('#e5c389', .85, opacity);
      trace(ctx, [[-length + 1,.6],[-length - 2,-3.5],[-length + 2,-2.1],[-length + 6,.6],
        [-length + 1,3.6],[-length - 3,2.9]], true);
      fillInk(brush.pigment, opacity);
      trace(ctx, [[-7,-(pierce ? 3.7 : 2.8)],[1,0],[-7,pierce ? 3.7 : 2.8],[-5,0]], true);
      fillInk(brush.dark, opacity);
      trace(ctx, [[-6,-1.65],[.8,0],[-6,1.3]], true);
      fillInk(brush.light, opacity);
      ctx.beginPath();
      ctx.moveTo(-length - (patrol ? 24 : 15), -2.3);
      ctx.quadraticCurveTo(-length - 9, -4, -length + 1, -2.3);
      ctx.moveTo(-length - (patrol ? 17 : 7), patrol ? 6.2 : 3.2);
      ctx.lineTo(-length + 2, patrol ? 4.2 : 1.8);
      stroke(brush.pigment, patrol ? 1.35 : 1, opacity * .53);
    }

    function tidalCrest(effect, opacity) {
      const { brush, path } = effect;
      if (path === 'frost') {
        trace(ctx, [[-20,2],[-9,-2],[-5,-6],[7,0],[-7,6]], true);
        fillInk(brush.dark, opacity * .8);
        trace(ctx, [[-10,1],[-5,-3],[5,0],[-7,3]], true);
        fillInk(brush.light, opacity * .98);
        trace(ctx, [[-23,5],[-17,2],[-12,5],[-17,7]], true);
        fillInk(brush.pigment, opacity * .65);
        return;
      }
      ctx.beginPath();
      ctx.moveTo(-22, 3);
      ctx.bezierCurveTo(-10, 6, -4, -7, 3, -6);
      ctx.bezierCurveTo(10, -5, 9, 3, 3, 4);
      ctx.quadraticCurveTo(-2, 4, 1, 0);
      ctx.bezierCurveTo(-5, 3, -11, 8, -22, 3);
      ctx.closePath();
      fillInk(brush.dark, opacity * .82);
      ctx.beginPath();
      ctx.moveTo(-17, 4);
      ctx.bezierCurveTo(-8, 4, -1, -6, 4, -4);
      ctx.quadraticCurveTo(8, -2, 5, 2);
      stroke(brush.pigment, 3.0, opacity);
      ctx.beginPath();
      ctx.moveTo(-10, 3.0);
      ctx.quadraticCurveTo(3, -7, 5, -2);
      stroke(brush.light, 1.25, opacity);
      ctx.globalAlpha = .75 * opacity;
      wash(-9, -4.5, 1.5, 1, brush.light, -.35);
      wash(-16, 0, 1.3, .7, brush.pigment, -.25);
      ctx.globalAlpha = 1;
    }

    function ember(effect, opacity, secondary) {
      const { brush, path, grade, burst } = effect;
      const siege = path === 'siege';
      const gilded = grade === 'gilded';
      const tail = secondary ? 15 : siege || burst ? 29 : 23;
      const belly = siege || burst ? 7 : 5.2;
      const pigment = ctx.createLinearGradient(-tail, 0, belly, 0);
      pigment.addColorStop(0, gilded ? '#32487724' : '#59282a22');
      pigment.addColorStop(.58, brush.dark);
      pigment.addColorStop(.87, brush.pigment);
      pigment.addColorStop(1, brush.light);
      ctx.beginPath();
      ctx.moveTo(belly, 0);
      ctx.bezierCurveTo(1, -belly, -tail * .52, -belly, -tail, -belly * .35);
      ctx.quadraticCurveTo(-tail * .77, -.95, -tail * .84, belly * .64);
      ctx.quadraticCurveTo(-tail * .39, belly * .14, -tail * .29, belly * .79);
      ctx.quadraticCurveTo(4, belly * 1.32, belly, 0);
      fillInk(pigment, opacity);
      if (gilded || path === 'spread') {
        ctx.beginPath();
        ctx.moveTo(-tail + 4, belly + 2);
        ctx.quadraticCurveTo(-tail * .46, belly + 3, -1, belly * .42);
        stroke(gilded ? '#4a77ae' : '#ac442f', 1.7, opacity * .82);
      }
      ctx.globalAlpha = opacity;
      wash(0, 0, siege ? 4.5 : 3.3, siege ? 2.2 : 1.4, brush.light, .03);
      wash(-tail * .68, -belly - 1.6, 1.45, .76, brush.pigment, -.10);
      wash(-tail * .40, belly + 1.65, .92, .66, brush.light, .2);
      ctx.globalAlpha = 1;
    }

    const projectiles = { wind: shaft, water: tidalCrest, fire: ember };
    const flightInk = { wind: [-28, 48, 4.5, .53], water: [-10, 31, 14, .72], fire: [-15, 40, 16, .78] };

    function flightPoint(effect, from, to, p, secondary) {
      const { kind, path } = effect;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const lift = kind === 'water' ? path === 'frost' ? 12 : 22
        : kind === 'fire' ? path === 'siege' ? 9 : 18
          : path === 'patrol' ? 6 : 0;
      const arc = Math.min(lift, Math.hypot(dx, dy) * .21) * (secondary ? .64 : 1);
      return {
        x: from.x + dx * p,
        y: from.y + dy * p - Math.sin(p * Math.PI) * arc,
        angle: Math.atan2(dy - Math.cos(p * Math.PI) * arc * Math.PI, dx),
      };
    }

    function flightProgress(kind, p) {
      if (kind === 'mountain') return p - .30 * p * (1 - p);
      if (kind === 'water') return p - .17 * Math.sin(p * Math.PI * 2) / (Math.PI * 2);
      return p + (kind === 'wind' ? .16 : .23) * p * (1 - p);
    }

    function travel(effect, from, to, p, scale, secondary, blend = 0) {
      const { kind } = effect;
      const head = flightProgress(kind, p);
      if (kind === 'mountain') {
        shieldSweep(effect, from, to, head, scale, secondary, blend);
        return;
      }
      const { x, y, angle } = flightPoint(effect, from, to, head, secondary);
      const length = .44 + .56 * smooth(p / .24);
      const ink = (.46 + .54 * smooth(p / .28)) * (1 - blend) ** 1.25;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale * length * (1 + .12 * blend), scale * (1 - .30 * blend));
      const [drag, tail, breadth, weight] = flightInk[kind];
      inkStamp(drag, 1, tail, breadth, 0, effect.brush.dark, weight * ink);
      projectiles[kind]?.(effect, ink, secondary);
      ctx.restore();
    }

    function stoneChip(x, y, size, angle, brush, opacity) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      trace(ctx, [[-size, .1],[-size * .43,-size * .63],[size * .30,-size * .83],
        [size * .86,-size * .05],[size * .36,size * .53]], true);
      fillInk(brush.dark, opacity);
      trace(ctx, [[-size,.1],[size * .30,-size * .83],[size * .55,-size * .35],[size * .36,.03]], true);
      fillInk(brush.pigment, opacity);
      trace(ctx, [[-size*.43,-size*.63],[size*.3,-size*.83],[size*.55,-size*.35]]);
      stroke(brush.light, .8, opacity * .76);
      ctx.restore();
    }

    function rockImpact(effect, hit, t, scale) {
      const { brush, path, grade, aim } = effect;
      const { x, y } = hit;
      const shove = path === 'shove';
      const bastion = path === 'bastion';
      const jadeStrike = grade === 'gilded';
      const fade = (1 - t) ** 1.3;
      const radius = (12 + Math.sqrt(t) * (shove ? 35 : 29)) * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(aim, 1);
      const pressure = (1 - t) ** 1.7;
      inkStamp(3 + radius * .28, -radius * .34, radius * 2.6, 7 + radius * .79, -.33, brush.pigment, pressure * .82);
      inkStamp(radius * .40, -radius * .54, radius * 1.44, 9 + radius * .41, -.54, brush.dark, pressure * .78);
      if (bastion) {
        const height = 12 + t * 13;
        const width = radius * .65;
        trace(ctx, [[-radius,-1],[-width,-4],[-width,-height],[-4,-height - 5],
          [3,-height - 5],[width,-height + 2],[width,-4],[radius,-2]]);
        stroke(brush.dark, 4.1 * scale, fade * .76);
        stroke(brush.light, 1.1 * scale, fade);
        trace(ctx, [[width * .71,-height + 2],[width * .85,-5],[radius * 1.02,-4]]);
        stroke(brush.pigment, 1.75 * scale, fade * .92);
      } else {
        const slash = shove ? 1.2 : .94;
        ctx.beginPath();
        ctx.moveTo(-radius * .88, 0);
        ctx.quadraticCurveTo(-radius * .31, -8, radius * .10, -radius * .32);
        ctx.quadraticCurveTo(radius * .57, -radius * .36, radius * slash, -radius * .70);
        stroke(brush.dark, 5.1 * fade + 1.0, fade * .82);
        stroke(brush.pigment, 2.6 * fade + .7, fade);
        ctx.beginPath();
        ctx.moveTo(-radius * .42, -3);
        ctx.quadraticCurveTo(radius * .57, -radius * .38, radius * slash, -radius * .70);
        stroke(brush.light, 1.25, fade * .97);
      }
      const fragments = [-.86, .65, -.45, 1.01, -1.11, .20];
      for (let i = 0; i < (shove || jadeStrike ? 6 : 4); i++) {
        const spread = fragments[i] * radius + t * (shove ? 11 : 0);
        const jump = 7 + Math.sin(t * Math.PI * .8) * (12 + i % 3 * 6);
        const size = (2.7 + i % 3 * 1.3) * scale * (1 - t * .42);
        stoneChip(spread, -jump * scale, size, i * 1.1 + t * (i % 2 ? 1 : -1), brush, fade);
      }
      if (jadeStrike) {
        const r = radius * .91;
        trace(ctx, [[-r,-4],[-r*.20,-r*.59],[r,-9],[r*.25,r*.03]], true);
        stroke('#658e69', 3.6 * scale, fade * .92);
        stroke(paleGold, 1.35 * scale, fade);
      }
      ctx.restore();
    }

    function arrowImpact(effect, hit, t, scale, origin) {
      const { brush, path, primary } = effect;
      const { x, y, angle } = flightPoint(effect, origin, hit.end, 1, hit !== primary);
      const cut = 3.4 + Math.sqrt(t) * (path === 'pierce' ? 16 : 10);
      const fade = (1 - t) ** 1.45;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      inkStamp(2, -.5, cut * 2.5 + 8, 4.5 + cut * .25, -.45, brush.dark, fade * .78);
      inkStamp(-3, -1, cut * 1.8 + 5, 2.25, -.38, brush.light, fade * .99);
      trace(ctx, [[-cut * .9,-cut],[-2,0],[-cut * .7,cut]]);
      stroke(brush.dark, 2.5, fade);
      stroke(brush.light, 1.1, fade);
      ctx.beginPath();
      ctx.moveTo(-1,-cut * .71);
      ctx.lineTo(cut * 1.06,-cut * 1.34);
      ctx.moveTo(0,cut * .55);
      ctx.lineTo(cut * .94,cut);
      stroke(brush.pigment, path === 'patrol' ? 2.0 : 1.35, fade);
      if (path === 'pierce') {
        trace(ctx, [[-1,0],[cut * 1.72,-.5],[cut * .17,2.1]], true);
        fillInk(brush.light, fade * .94);
      } else if (path === 'patrol') {
        ctx.beginPath();
        ctx.ellipse(4, 0, cut * .61, cut * 1.38, 0, -1.22, 1.22);
        stroke(brush.light, 1.05, fade);
      }
      ctx.restore();
    }

    function tideImpact(effect, hit, t, scale) {
      const { brush, path } = effect;
      const { x, y } = hit;
      const fade = (1 - t) ** 1.22;
      const radius = (10 + Math.sqrt(t) * 26) * scale;
      inkStamp(x - radius * .27, y - radius * .33, radius * 1.75, radius * .93, -.32, brush.dark, fade * .56);
      inkStamp(x + radius * .33, y - radius * .40, radius * 1.45, radius * .56, .38, brush.pigment, fade * .79);
      if (path === 'frost') {
        const rise = Math.min(1, .28 + t * 5) * scale;
        ctx.save();
        ctx.translate(x, y);
        for (let i = -2; i <= 2; i++) {
          const foot = i * (4.4 + t * 3) * scale;
          const tip = foot + i * (2.8 + t * 3) * scale;
          const height = (26 - Math.abs(i) * 6.2 + (i % 2) * 2) * rise;
          trace(ctx, [[foot - 3.3,0],[tip,-height],[foot + 4.6,-height * .35],[foot + 3.2,1]], true);
          fillInk(brush.dark, fade * .85);
          trace(ctx, [[foot - 2.4,-1],[tip,-height],[foot + 2.2,-height * .36]], true);
          fillInk(i % 2 ? '#73a6b5' : brush.light, fade * .90);
        }
        ctx.restore();
      } else if (path === 'spring') {
        ctx.globalAlpha = fade * .86;
        lotus(x, y - 5, radius * .78, radius * .62, brush.pigment, 2.7 * scale);
        lotus(x, y - 5, radius * .63, radius * .48, brush.light, 1.12 * scale);
        ctx.globalAlpha = 1;
      } else {
        ctx.beginPath();
        ctx.moveTo(x - radius, y);
        ctx.quadraticCurveTo(x - radius * .47, y - radius * .94, x - radius * .13, y - radius * .45);
        ctx.quadraticCurveTo(x + radius * .09, y - radius * .19, x - radius * .25, y - radius * .20);
        ctx.moveTo(x + radius * .89, y + 1);
        ctx.quadraticCurveTo(x + radius * .49, y - radius * .68, x + radius * .20, y - radius * .43);
        stroke(brush.dark, 2.5 * scale, fade * .78);
        stroke(brush.light, 1.05 * scale, fade);
        ctx.globalAlpha = fade * .84;
        wash(x - radius * .82, y - radius * .52, 1.55 * scale, 2.7 * scale, brush.pigment, -.50);
        wash(x + radius * .70, y - radius * .39, 1.12 * scale, 2.3 * scale, brush.light, .35);
        ctx.globalAlpha = 1;
      }
      scatter(x, y - 6, radius, t, brush.pigment, path === 'frost' ? 3 : 5);
    }

    function flameImpact(effect, hit, t, scale) {
      const { brush, path, grade, burst, primary } = effect;
      const { x, y } = hit;
      const gilded = grade === 'gilded';
      const bloom = burst && hit === primary;
      const spread = path === 'spread';
      const siege = path === 'siege';
      const fade = (1 - t) ** 1.33;
      const open = Math.sqrt(t);
      const span = (8 + open * (bloom ? 31 : spread ? 25 : 17)) * scale;
      const height = (6 + open * (bloom ? 28 : siege ? 29 : 16)) * scale;
      const center = y - 7 - height * .12;
      const rise = center - height * .49;
      inkStamp(x, rise + 4, span * 2.64, height * 1.94, -.09, brush.dark, fade * .91);
      inkStamp(x - span * .45, rise - height * .14, span * 1.78, height * 1.96, -.94, brush.pigment, fade * .86);
      inkStamp(x + span * .35, rise + height * .07, span * 1.66, height * 1.50, .55, brush.pigment, fade * .71);
      inkStamp(x, rise, span * 1.32, height * 1.20, .24, brush.light, fade * (1 - t * .7));
      if (spread || gilded || bloom) {
        ctx.globalAlpha = fade * (bloom ? .92 : .77);
        lotus(x, center, span, height * .88, brush.pigment, 2.25 * scale);
        lotus(x, center - 2, span * .56, height * .68, brush.light, 1.28 * scale);
        if (gilded) lotus(x, center + 3, span * 1.10, height * .65, '#4872aa', (bloom ? 2.15 : 1.35) * scale);
      }
      ctx.globalAlpha = 1;
      if (siege || bloom) {
        const tip = center - height * 1.35;
        trace(ctx, [[x - 3.7 * scale,center],[x,tip],[x + 4.3 * scale,center],[x,center + 2]], true);
        fillInk(brush.dark, fade * .84);
        trace(ctx, [[x - 2.4 * scale,center - 1],[x,tip + 4],[x + 1.9 * scale,center + 1]], true);
        fillInk(brush.light, fade * .94);
      }
      scatter(x, center, span * .91, t, brush.pigment, bloom ? 8 : 5);
      if (bloom || gilded) scatter(x, center - 3, span * 1.12, t, paleGold, bloom ? 8 : 4);
    }

    const strikeImpacts = { mountain: rockImpact, wind: arrowImpact, water: tideImpact, fire: flameImpact };

    function strikeGround(effect, p, animate) {
      const { kind, path, grade, brush, motion, hits, primary, burst, scale } = effect;
      if (kind === 'wind') return;
      for (const hit of hits) {
        const age = animate ? (p * effect.duration - hit.contact) / motion.echo : .26;
        if (age < 0 || age >= 1) continue;
        const subtle = hit === primary ? scale : scale * .65;
        const fade = (1 - age) ** 1.26 * (.48 + .52 * smooth(age / .10));
        const fan = kind === 'fire' && burst && hit === primary ? 30 : path === 'shove' ? 29 : 17;
        const radius = (7 + Math.sqrt(age) * fan) * subtle;
        const { x, y } = hit;
        inkStamp(x, y + 3, radius * 2.75, radius * .72, -.09, brush.dark, fade * (kind === 'water' ? .55 : .88));
        inkStamp(x - radius * .38, y + 2, radius * 1.75, radius * .43, .12, brush.pigment, fade * .72);
        if (kind === 'water') {
          ctx.beginPath();
          ctx.ellipse(x, y + 3, radius, Math.max(2.4, radius * .26), -.08, -.6, Math.PI * 1.18);
          stroke(brush.pigment, 2.00 * subtle, fade);
          ctx.beginPath();
          ctx.ellipse(x, y + 2, radius * .68, Math.max(1.6, radius * .16), .03, Math.PI * .03, Math.PI * 1.66);
          stroke(grade === 'gilded' ? paleGold : brush.light, 1.1 * subtle, fade * .90);
        }
        if (path === 'shove' || grade === 'gilded' && kind === 'mountain') {
          const side = effect.aim;
          trace(ctx, [[x - side * radius * .50,y],[x + side * radius * .03,y + 3],
            [x + side * radius * .21,y + 1],[x + side * radius * .76,y + 3],[x + side * radius * 1.1,y + 1]]);
          stroke(brush.dark, 2.1 * subtle, fade * .89);
          stroke(brush.light, .95 * subtle, fade * .64);
        }
      }
    }

    function enemyStrike(effect, t) {
      const { x, y, origin, heavy, boss, absorbed, wounds } = effect;
      const fade = (1 - t) ** 1.56;
      const size = (boss ? 1.32 : heavy ? 1.11 : .84) * (wounds ? 1 : .83);
      const angle = Math.atan2(y - origin.y, x - origin.x);
      const reach = (13 + Math.sqrt(t) * 13) * size;
      const color = boss ? '#8d4936' : absorbed && !wounds ? '#3e6c65' : '#674a3b';
      ctx.save();
      ctx.translate(x, y - 19);
      ctx.rotate(angle);
      const cut = t ** .55 * size;
      inkStamp(-8, 0, reach * 2.8, (10 + cut * 14) * size, -.44, '#302723', fade * .86);
      inkStamp(-3, 1, reach * 2.4, (5 + cut * 6) * size, .52, color, fade * .92);
      trace(ctx, [[-reach * .72,-reach * .63],[-2,0],[-reach * .78,reach * .58]]);
      stroke(absorbed && !wounds ? '#d5d3a3' : '#e8bc87', size * 1.65, fade * .97);
      ctx.restore();
      scatter(x, y - 15, reach * .93, t, color, heavy ? 7 : 4);
    }

    function shieldCounter(effect, p) {
      const { x, y, hits, guard } = effect;
      const fade = (1 - p) ** 1.65;
      const reach = 12 + Math.sqrt(p) * 33;
      ctx.beginPath();
      ctx.ellipse(x, y - 8, reach, reach * .32, -.04, Math.PI * 1.02, Math.PI * 1.94);
      stroke('#362e28', 5.1, fade * .83);
      stroke('#b89864', 2.3, fade);
      for (const [index, hit] of hits.entries()) {
        const width = (index ? .75 : 1) * (10 + Math.sqrt(p) * 15);
        inkStamp(hit.x, hit.y - 6, width * 2.6, width * 1.32, .17, '#514536', fade * .83);
        stoneChip(hit.x - width * p, hit.y - 4 - 28 * p, 4.2 * (1 - p), -p * 3, skillInk.mountain, fade);
        scatter(hit.x, hit.y - 6, width, p, '#bd9a60', index ? 4 : 7);
      }
      if (guard) {
        const gate = road(1, 1, true);
        const arrive = smooth((p - .13) / .35);
        const a = x + (gate.x - x) * arrive;
        const b = y + (gate.y - y) * arrive + 11;
        inkStamp(a, b, 17 + 20 * arrive, 10, -.07, '#b5ad77', fade * .68);
        if (arrive > .62) {
          ctx.beginPath();
          ctx.ellipse(gate.x, gate.y + 12, reach * .81, 8, 0, Math.PI, Math.PI * 2);
          stroke('#d0af71', 1.8, (1 - p) * arrive);
        }
      }
    }

    function emberMark(hit, p, burst, scale) {
      const { x, y } = hit;
      const rise = Math.sqrt(p);
      const fade = (1 - p) ** 1.37;
      const width = (burst ? 9 + 16 * rise : 3.2) * scale;
      const height = y - 9 - rise * (burst ? 19 : 12);
      inkStamp(x, height + 4, width * 2.5, width * 1.8, -.27, '#823f32', fade * .88);
      inkStamp(x + width * .25, height, width * 1.48, width * 1.31, .34, '#c25a3a', fade);
      trace(ctx, [[x - width * .28,height + 3],[x + width * .15,height - width * .46],
        [x + width * .30,height + 1]], true);
      fillInk('#e8ac64', fade * .95);
      if (burst) scatter(x, height + 8, width, p, '#d4894e', 7);
    }

    function strike(effect, p, animate) {
      const { motion, primary, start, hits, scale, extraStyle } = effect;
      const age = p * effect.duration;
      if (animate) {
        if (age < motion.charge + .026) loadStrike(effect, age);
        weaponWake(effect, age);
      }
      for (const hit of hits) {
        const direct = hit === primary;
        const spread = hit.gear === 'bell';
        const style = hit.gear ? extraStyle : effect;
        const strength = direct ? scale : scale * .68;
        const elapsed = animate ? age - hit.contact : motion.echo * .24;
        const origin = direct || spread ? start : primary.end;
        if (elapsed >= 0) {
          const blendTime = direct ? .046 : .034;
          if (animate && elapsed < blendTime) {
            travel(style, origin, hit.end, 1, strength, !direct, smooth(elapsed / blendTime));
          }
          if (elapsed < motion.echo) {
            const progress = elapsed / motion.echo;
            strikeImpacts[style.kind]?.(style, hit, progress, strength, origin);
            if (direct && (effect.ember || effect.gear === 'inkstone')) {
              emberMark(hit, progress, effect.gear === 'inkstone', strength);
            }
          }
          continue;
        }
        const release = direct || spread ? motion.charge : primary.contact;
        if (age >= release) travel(style, origin, hit.end, clamp((age - release) / (hit.contact - release)), strength, !direct);
      }
    }

    function followTargets(effect, enemies, time) {
      for (const hit of effect.hits) {
        if (hit.arrived) continue;
        const enemy = enemies.find(target => target.id === hit.id);
        if (enemy) {
          const { x, y } = enemyPoint(enemy, effect.battle);
          hit.x = x;
          hit.y = y;
          hit.end.x = x;
          hit.end.y = y - hit.height;
        }
        hit.arrived = time >= hit.contactAt;
      }
    }

    function surgeWash({ brush, limits, reach }, p) {
      const front = 1 - reach * clamp((p - surgeLead) / surgeTravel);
      const back = 1 - reach * clamp((p - surgeLead - .14) / surgeTravel);
      for (const [lane, limit] of limits.entries()) {
        const head = Math.max(front, limit);
        const tail = Math.max(back, limit);
        if (tail - head < .004) continue;
        const tip = road(lane, head);
        const root = road(lane, tail);
        const middle = road(lane, (head + tail) / 2);
        const breadth = Math.min(20, 4.5 + (root.y - tip.y) * .23);
        const fade = clamp((tail - head) * 28);
        const pigment = ctx.createLinearGradient(root.x, root.y, tip.x, tip.y);
        pigment.addColorStop(0, '#31261d12');
        pigment.addColorStop(.48, brush.dark);
        pigment.addColorStop(.86, brush.dark);
        pigment.addColorStop(1, brush.pigment);
        ctx.beginPath();
        ctx.moveTo(root.x + 3, root.y + 2);
        ctx.quadraticCurveTo(middle.x - breadth, middle.y + 3, tip.x - 4, tip.y + 1);
        ctx.quadraticCurveTo(tip.x - breadth * .32, tip.y - 7, tip.x + breadth * .66, tip.y - 6);
        ctx.quadraticCurveTo(middle.x + breadth, middle.y + 9, root.x + 3, root.y + 2);
        ctx.closePath();
        ctx.globalAlpha = fade * .88;
        ctx.fillStyle = pigment;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(middle.x - breadth * .61, middle.y - 1);
        ctx.quadraticCurveTo(tip.x - breadth * .83, tip.y + 3, tip.x + breadth * .41, tip.y - 5);
        stroke(gold, 2.1, fade * .84);
        ctx.beginPath();
        ctx.moveTo(root.x + 5, root.y - 2);
        ctx.quadraticCurveTo(middle.x + breadth * .87, middle.y + 3, tip.x + breadth * .88, tip.y - 6);
        stroke(brush.pigment, 1.65, fade * .59);
      }
    }

    function surgeStrike({ brush, hits }, p, animate) {
      for (const { x, y, contact } of hits) {
        const age = animate ? p - contact : .10;
        if (age < 0) continue;
        if (age < .34) {
          const t = age / .34;
          const radius = 8 + t ** .53 * 27;
          const fade = (1 - t) ** 1.15;
          ctx.globalAlpha = fade * .61;
          wash(x, y + 2, radius, radius * .26, brush.dark);
          ctx.beginPath();
          ctx.moveTo(x - radius * .97, y - 3);
          ctx.quadraticCurveTo(x - radius * .34, y - 12 - t * 13, x + radius, y - 11 - t * 9);
          stroke(brush.dark, 5.9 - t * 4, fade * .95);
          stroke(brush.pigment, 3.4 - t * 2.3, fade);
          stroke(paleGold, 1.25, fade);
        }
        if (hits.length > 1 && age >= surgeEcho && age < surgeEcho + .43) {
          const t = (age - surgeEcho) / .43;
          const radius = 20 + t ** .60 * 30;
          ctx.beginPath();
          ctx.ellipse(x, y + 2, radius, radius * .27, -.1, -.23, 1.11 * Math.PI);
          stroke(brush.pigment, 3.4 - t * 2.7, (1 - t) * .80);
          scatter(x, y - 6, radius, t, brush.dark, 9);
          scatter(x, y - 9, radius * .76, t, gold, 5);
        }
      }
    }

    function arrival(effect, p) {
      const { x, y } = effect;
      const { size, pigment, seam } = arrivals[effect.type];
      const radius = 7 + p * size;
      ctx.globalAlpha = .5 * (1 - p);
      wash(x, y + 3, radius * .86, radius * .23, pigment);
      ellipse(x, y + 3, radius, radius * .27);
      ctx.strokeStyle = pigment;
      ctx.lineWidth = 2.4 * (1 - p) + .55;
      ctx.stroke();
      ellipse(x, y + 5, radius * .77, radius * .19, .04);
      ctx.strokeStyle = seam;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.globalAlpha = 1;
      scatter(x, y - 4, radius * .94, p, pigment, 6);
    }

    function impact(effect, p) {
      const { x, y, type } = effect;
      const defeat = type === 'down';
      const size = effect.boss ? 43 : effect.elite ? 34 : defeat ? 22 : 25;
      const radius = 5 + p * size;
      const color = defeat ? '#453c35' : '#994633';
      ctx.globalAlpha = (1 - p) * (defeat ? .27 : .43);
      ellipse(x, y + 2, radius, radius * .24);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.15;
      ctx.stroke();
      if (defeat) wash(x - p * 4, y - 5 - p * 10, radius * .78, 3 + p * 2, color, -.18);
      ctx.globalAlpha = 1;
      scatter(x, y - (effect.boss ? 20 : 5), radius, p, color, effect.boss ? 9 : 5);
    }

    function inkBurst(effect, p) {
      const { x, y, boss } = effect;
      const breadth = boss ? 45 : 24;
      const radius = 4 + breadth * p ** .53;
      const fade = (1 - p) ** 1.25;
      const centerY = y - 8 - p * (boss ? 15 : 8);
      inkStamp(x, y + 1, radius * 2.65, radius * .62, -.09, '#352822', fade * .82);
      inkStamp(x, centerY - radius * .21, radius * 2.02, radius * 1.86, -.28, '#251d1a', fade * .88);
      inkStamp(x - radius * .30, centerY + 1, radius * 1.72, radius * 1.31, .37,
        boss ? '#7a3930' : '#573e32', fade * .71);
      ctx.globalAlpha = fade * .77;
      for (let index = 0; index < (boss ? 11 : 8); index++) {
        const angle = index * 2.399 + .3;
        const length = radius * (.72 + index % 3 * .17);
        const dx = Math.cos(angle) * length;
        const dy = Math.sin(angle) * length * .74;
        ctx.beginPath();
        ctx.moveTo(x + dx * .27 - 2, centerY + dy * .27 + 1.7);
        ctx.quadraticCurveTo(x + dx * .71 - 3, centerY + dy * .58, x + dx, centerY + dy);
        ctx.quadraticCurveTo(x + dx * .73 + 3, centerY + dy * .77 + 2, x + dx * .27 + 2, centerY + dy * .27 - .8);
        ctx.closePath();
        ctx.fillStyle = index % 3 ? '#302823' : '#644733';
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      scatter(x, centerY, radius * 1.37, p, '#352a25', boss ? 17 : 11);
    }

    function landing(effect, p) {
      const { x, y, kind, grade } = effect;
      if (grade === 'gilded' || grade === 'scarlet') {
        gilding(effect, p);
        return;
      }
      const pigment = ink[kind] || ink.mountain;
      const radius = 8 + 27 * p ** .57;
      ctx.globalAlpha = .44 * (1 - p) ** 1.3;
      wash(x - 1, y + 1.5, radius * .89, 3.2 + 4.8 * p, pigment);
      ellipse(x + 1, y + 2, radius, radius * .25);
      ctx.lineWidth = .9 + 1.8 * (1 - p);
      ctx.strokeStyle = pigment;
      ctx.stroke();
      ctx.globalAlpha = 1;
      scatter(x, y, radius, p, pigment, 12);
    }

    function upgradeLabel(effect, text, opacity, paper, letter, trim) {
      if (!text || opacity <= 0) return;
      const feeding = effect.type === 'feed';
      const gildedBranch = formIndex(effect) >= GILDED_FORM_OFFSET;
      ctx.save();
      ctx.font = (feeding ? '700 13px ' : gildedBranch ? '800 13px ' : '800 15px ') + '"Songti SC", "Noto Serif CJK SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const width = Math.ceil(ctx.measureText(text).width) + (feeding || gildedBranch ? 16 : 21);
      const stageWidth = canvas.clientWidth || WIDTH;
      const visibleWidth = canvas.parentElement?.clientWidth || stageWidth;
      const inset = Math.max(0, (stageWidth - visibleWidth) / stageWidth * WIDTH / 2);
      const margin = inset + width / 2 + 6;
      const x = Math.min(WIDTH - margin, Math.max(margin, effect.x));
      const y = effect.cell < 3 ? effect.y - (effect.battle ? 86 : 76) : effect.y + 30;
      const half = width / 2;
      const height = feeding || gildedBranch ? 9 : 10.5;
      trace(ctx, [[x - half + 3,y - height],[x + half - 5,y - height],[x + half,y - height + 4],
        [x + half - 1,y + height],[x - half + 2,y + height],[x - half,y + 3]], true);
      ctx.globalAlpha = opacity;
      ctx.fillStyle = paper;
      ctx.shadowColor = '#3f2c2359';
      ctx.shadowOffsetY = 2;
      ctx.shadowBlur = 4;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = trim;
      ctx.lineWidth = .85;
      ctx.stroke();
      ctx.fillStyle = letter;
      ctx.fillText(text, x, y + .2);
      ctx.restore();
    }

    function feedStream(from, to, p, size, direction) {
      const head = clamp(p / .43) ** 1.25;
      const tail = Math.max(0, head - .47);
      const fade = clamp((.52 - p) / .14);
      const bendX = from.x + (to.x - from.x) * .38 + direction * 9;
      const bendY = Math.min(from.y, to.y) - 17;
      const upper = [];
      const lower = [];
      let tip;
      for (let step = 0; step <= 6; step++) {
        const span = step / 6;
        const t = tail + (head - tail) * span;
        const u = 1 - t;
        const x = u * u * from.x + 2 * t * u * bendX + t * t * to.x;
        const y = u * u * from.y + 2 * t * u * bendY + t * t * to.y;
        const dx = u * (bendX - from.x) + t * (to.x - bendX);
        const dy = u * (bendY - from.y) + t * (to.y - bendY);
        const length = Math.hypot(dx, dy) || 1;
        const grain = Math.sin(span * 13 + t * 3) * .27;
        const width = (.35 + Math.sin(span * Math.PI * .70) * (size + grain)) * fade;
        upper.push([x - dy / length * width * .68, y + dx / length * width * .68]);
        lower.push([x + dy / length * width, y - dx / length * width]);
        tip = { x, y };
      }
      const glaze = ctx.createLinearGradient(from.x, from.y, tip.x + .01, tip.y);
      glaze.addColorStop(0, '#513d2c79');
      glaze.addColorStop(.68, '#5f432d');
      glaze.addColorStop(1, '#ac7643');
      trace(ctx, [...upper, ...lower.reverse()], true);
      ctx.fillStyle = glaze;
      ctx.fill();
      trace(ctx, upper.slice(2));
      stroke('#d6b475', 1, fade * .76);
      ctx.globalAlpha = fade;
      wash(tip.x, tip.y, size * .78 * fade, size * .95 * fade, '#694427', .32);
      wash(tip.x - .25, tip.y - .45, size * .39 * fade, size * .62 * fade, '#e3bb73', .32);
      ctx.globalAlpha = 1;
    }

    function feedOrb(effect, p, animate) {
      const { x, y, gained, retained, fromCell, battle } = effect;
      const amount = Number.isFinite(gained) ? gained : 1;
      const direction = x < columns[1] ? 1 : -1;
      const source = (battle ? battleCells : cells)[fromCell] || { x: x + direction * 32, y: y - 16 };
      const strength = clamp(amount / 4);
      if (animate && p < .51) feedStream(source, { x, y: y + 1 }, p, 2.6 + strength * 1.5, direction);

      const landed = animate ? clamp((p - .32) / .22) : 1;
      const settle = animate ? clamp((p - .47) / .53) : .29;
      if (landed > 0) {
        const width = 8 + 18 * landed;
        const fade = landed * (1 - settle) ** 1.6;
        ctx.save();
        ctx.globalAlpha = fade * .68;
        wash(x + 1.5, y + 1.1, width, 2.6 + 2.2 * landed, '#69442b');
        ctx.beginPath();
        ctx.ellipse(x, y, width, 2.5 + 3.6 * landed, 0, .17, Math.PI - .17);
        stroke('#f0cb82', 1.8, fade);
        for (const side of [-1, 1]) {
          trace(ctx, [[x + side * (6 + 10 * landed),y - 2 - 3 * settle],
            [x + side * (9 + 12 * landed),y - 7 - 7 * settle]]);
          stroke('#fce4a7', 1.35, fade);
        }
        if (retained) {
          ctx.globalAlpha = fade;
          ellipse(x + direction * 13, y - 8 - settle * 8, 2.8, 1.7, -.47);
          ctx.ellipse(x + direction * 17, y - 10 - settle * 8, 2.8, 1.7, -.47, 0, Math.PI * 2);
          stroke('#f5daa4', 1.05, fade);
        }
        ctx.restore();
      }

      const label = animate ? clamp((p - .26) / .13) * clamp((1 - p) / .18) : 1;
      upgradeLabel(effect, '经验 +' + amount, label, '#f5eacff2', '#674021', '#ab8252');
    }

    function scarletSeal(x, y, p) {
      const hold = clamp(p / .16);
      const fade = hold * (1 - clamp((p - .22) / .42));
      if (fade <= 0) return;
      ctx.save();
      ctx.globalAlpha = fade * .58;
      wash(x, y + 1.5, 23, 3.1, '#9b4036');
      ctx.translate(x + 24, y - 9);
      ctx.rotate(-.14);
      ctx.globalAlpha = fade;
      trace(ctx, [[-7,-7],[7,-7],[7,7],[-7,7.5]], true);
      ctx.fillStyle = '#92352c';
      ctx.fill();
      ctx.strokeStyle = '#d59465';
      ctx.lineWidth = .85;
      ctx.stroke();
      ctx.fillStyle = '#fce7bb';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 10px "Songti SC", "Noto Serif CJK SC", serif';
      ctx.fillText('朱', 0, .5);
      ctx.restore();
    }

    function gildTexture(fire) {
      const key = fire ? 'gild-wash-fire' : 'gild-wash-mountain';
      if (paintedAtlases.has(key)) return paintedAtlases.get(key);
      const index = fire ? 9 : 8;
      const width = forms.naturalWidth / 4;
      const height = forms.naturalHeight / 3;
      const texture = document.createElement('canvas');
      texture.width = width;
      texture.height = height * 2;
      const paint = texture.getContext('2d');
      for (const offset of [0, height]) {
        paint.drawImage(forms, index % 4 * width, Math.floor(index / 4) * height, width, height,
          0, offset, width, height);
      }
      const pigment = paint.createLinearGradient(0, height, width, height * 1.83);
      pigment.addColorStop(0, fire ? '#c75b34' : '#426b51');
      pigment.addColorStop(.46, fire ? '#b4422f' : '#4b9972');
      pigment.addColorStop(.79, fire ? '#3c5e9e' : '#2d7255');
      pigment.addColorStop(1, fire ? '#ad462e' : '#b99954');
      paint.globalCompositeOperation = 'source-atop';
      paint.fillStyle = '#302721';
      paint.fillRect(0, 0, width, height);
      paint.fillStyle = pigment;
      paint.fillRect(0, height, width, height);
      paintedAtlases.set(key, texture);
      return texture;
    }

    function gildWash(effect, p, fire) {
      if (!forms.complete || !forms.naturalWidth || p >= .77) return;
      const texture = gildTexture(fire);
      const width = texture.width;
      const height = texture.height / 2;
      const growth = Math.min(3, Math.max(0, effect.xp || 0)) * .052 + (effect.path ? .085 : 0);
      const size = (effect.cell < 3 ? 57 : 62) * (1 + Math.min(effect.battle ? .39 : .30, .16 + growth));
      const x = effect.x - size / 2;
      const y = effect.y - size * (242 / 256);
      const spread = clamp((p - .19) / .37);
      const line = 1 - spread ** .72;

      if (line > 0) {
        ctx.globalAlpha = clamp(p / .14) * (.69 - spread * .28);
        ctx.drawImage(texture, 0, 0, width, height * line, x, y, size, size * line);
      }
      if (line < 1) {
        ctx.globalAlpha = .43 * (1 - clamp((p - .53) / .24));
        ctx.drawImage(texture, 0, height + height * line, width, height * (1 - line),
          x, y + size * line, size, size * (1 - line));
      }
      ctx.globalAlpha = 1;
    }

    const armorStrokes = {
      mountain: [
        new Path2D('M13 2L21 -7L28 -17L32 -35L29 -48L23 -46L30 -54L36 -47L35 -33L31 -16L23 -6Z'),
        new Path2D('M-24 -8L-28 -20L-28 -35L-23 -38L-25 -29L-24 -19L-18 -17L-20 -13Z'),
        new Path2D('M18 -3L28 -14L32 -36L30 -47L27 -45M-24 -25L-24 -33L-21 -36M24 -11L29 -15L30 -20'),
      ],
      fire: [
        new Path2D('M19 -14Q30 -20 29 -34Q27 -47 32 -55Q35 -59 35 -63Q41 -53 34 -46Q31 -42 34 -35Q37 -24 25 -16Z'),
        new Path2D('M10 3Q-1 2 -10 -2Q-25 -3 -29 -13Q-32 -20 -26 -30Q-29 -18 -21 -12Q-16 -9 -9 -9Q-2 -7 10 3Z'),
        new Path2D('M27 -21Q33 -28 31 -38M32 -48Q34 -53 36 -56M-25 -14Q-21 -8 -11 -7M-4 -5L2 -2'),
      ],
    };

    function gilding(effect, p) {
      const { x, y, kind, grade } = effect;
      if (grade === 'scarlet') {
        scarletSeal(x, y, reduced.matches ? .29 : p);
        return;
      }
      if (reduced.matches) p = .64;
      const fire = kind === 'fire';
      const { deep, mineral } = fire ? lacquer : jade;
      const collect = clamp(p / .22);
      const spread = clamp((p - .16) / .42);
      const fade = collect * clamp((1 - p) / .28);
      const reach = 20 + 15 * spread;
      ctx.save();
      if (!reduced.matches && !effect.path) gildWash(effect, p, fire);

      ctx.globalAlpha = fade * .51;
      wash(x, y + 1.4, reach * .96, 3.4 + 2.8 * spread, '#332921');
      ctx.globalAlpha = fade * .78;
      wash(x, y + 1.4, reach * .78, 2.5 + 2.3 * spread, mineral);
      if (spread > 0 && !effect.path) {
        const [charge, lining, seams] = armorStrokes[fire ? 'fire' : 'mountain'];
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(.83 + .17 * spread, .23 + .77 * spread);
        const powder = ctx.createLinearGradient(-26, -12, 32, -48);
        powder.addColorStop(0, fire ? '#7e3025' : '#21543e');
        powder.addColorStop(.56, fire ? '#b74931' : '#387d59');
        powder.addColorStop(1, fire ? '#d7824e' : '#95a270');
        ctx.globalAlpha = fade * spread * .92;
        ctx.fillStyle = powder;
        ctx.fill(charge);
        ctx.fillStyle = fire ? '#41659a' : '#406b47';
        ctx.fill(lining);
        ctx.strokeStyle = fire ? '#eed0a0' : '#d8bc7b';
        ctx.lineWidth = 1.03;
        ctx.stroke(seams);
        ctx.restore();

        ctx.globalAlpha = fade * spread;
        if (fire) {
          lotus(x, y - .5, reach * .57, 5.8, paleGold, 1.16);
        } else {
          trace(ctx, [[x - 17,y + 2],[x - 10,y + 5],[x + 9,y + 5],[x + 17,y + 2]]);
          stroke(paleGold, 1.12, fade * spread);
        }
      }
      ctx.restore();
      const label = clamp((p - .32) / .18) * clamp((1 - p) / .22);
      upgradeLabel(effect, effect.name ?? globalThis.InkPassRules.GILDED[kind]?.name, label, deep, paleGold, gold);
    }

    const branchImpressions = {
      // Shield, stone hammer, crossbow, bow and trail pennant.
      bastion: [1, new Path2D('M-12 -12H-7V-17H-2V-13H3V-17H8V-13L13 -12L12 5Q9 13 0 18Q-10 12 -12 5Z'),
        new Path2D('M-8 3L-3 -3L0 1L6 -6L10 1M-7 -8H8M0 5V11')],
      shove: [1, new Path2D('M-12 14L-1 -7L-4 -13L6 -18L15 -13L15 -6L6 0L2 -3L-8 16Z'),
        new Path2D('M-1 -11L7 -13L12 -8M7 -13L6 -4M-9 11L-3 0')],
      pierce: [1, new Path2D('M-16 3L7 -2L5 -7L18 -2L9 5L8 1L-14 7Z'),
        new Path2D('M-13 -8Q0 -8 3 1Q3 10 -7 13M-13 -8L-7 13M6 -8L12 -8M7 9L17 6')],
      patrol: [-1, new Path2D('M-9 -17Q4 -20 14 -13L7 -10L13 -5Q1 -9 -8 -5L-12 13L-15 12Z'),
        new Path2D('M-7 -13Q2 -15 11 -13M-3 -2Q13 5 3 17L-3 -2M1 8L13 10')],
      // Spring gourd, crystal fan, paired fire fans and flame staff.
      spring: [1, new Path2D('M0 -17Q7 -10 3 -6Q14 -1 11 8Q8 17 -4 16Q-14 11 -10 4Q-9 0 -3 -4Q-7 -9 0 -17Z'),
        new Path2D('M-3 -3L4 -3M-6 9Q-3 13 1 12M-12 16Q-3 22 10 15M-9 -9Q-14 -5 -14 1')],
      frost: [1, new Path2D('M-2 15L-13 -3L-10 -11L-6 -8L-3 -15L2 -11L8 -18L10 -11L16 -9L13 -2Z'),
        new Path2D('M-2 12L-10 -7M-2 12L-3 -10M-2 12L7 -13M-2 12L13 -6M-12 11L-16 3')],
      spread: [-1, new Path2D('M-6 12Q-13 7 -14 0Q-7 -8 2 -5Q-1 4 -6 12ZM4 10Q0 1 1 -11Q8 -17 17 -14Q16 -6 4 10Z'),
        new Path2D('M-6 9L-11 0M-6 9L-4 -3M4 7L5 -11M4 7L11 -12M-11 -5Q-15 -6 -13 -12')],
      siege: [1, new Path2D('M-9 17L-3 -3Q-6 -9 2 -16Q2 -11 7 -11Q13 -13 12 -19Q22 -14 15 -5Q11 1 2 -1L-5 17Z'),
        new Path2D('M0 -6Q-1 -10 4 -10M5 -5Q12 -7 14 -12M-6 13L-2 2')],
    };

    function promotion(effect, p, animate) {
      const { x, y, kind, path, name } = effect;
      const brush = (effect.grade === 'gilded' ? gildedStrikeInk[kind] : skillInk[path]) || skillInk[kind] || skillInk.mountain;
      const symbol = formIndex(effect) >= GILDED_FORM_OFFSET ? null : branchImpressions[path];
      if (!animate) p = .62;
      const drawIn = clamp(p / .30);
      const open = clamp((p - .24) / .35);
      const hold = clamp((1 - p) / .29);
      const drawing = (1 - drawIn) * clamp(p / .08);
      ctx.save();
      if (drawing > 0) {
        const distance = 6 + 28 * (1 - drawIn) ** 2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x + side * (distance + 12), y - 6 - distance * .59);
          ctx.quadraticCurveTo(x + side * (distance + 7), y + 2, x + side * distance, y + 2);
          stroke(brush.dark, 2.2 + 2.9 * drawIn, drawing * .92);
          stroke(brush.pigment, .9, drawing);
        }
      }
      if (open > 0) {
        const reach = 12 + 20 * open ** .6;
        ctx.beginPath();
        ctx.moveTo(x - reach, y + 2);
        ctx.bezierCurveTo(x - reach * .62, y + 6, x + reach * .61, y + 6, x + reach, y + 1);
        stroke(brush.dark, 3.6, open * hold * .77);
        stroke(brush.light, 1.15, open * hold);
      }
      if (symbol && open > 0) {
        const [leading, silhouette, detail] = symbol;
        const side = x === columns[0] ? 1 : x === columns[2] ? -1 : leading;
        const flare = clamp(open / .36) * hold;
        const size = .68 + open * .27;
        ctx.translate(x + side * (26 + open * 15), y - 33 - 7 * open);
        ctx.scale(side * size, size);
        ctx.globalAlpha = flare;
        ctx.fillStyle = brush.dark;
        ctx.strokeStyle = brush.light;
        ctx.lineWidth = 1.35;
        ctx.fill(silhouette);
        ctx.stroke(silhouette);
        ctx.strokeStyle = brush.light;
        ctx.lineWidth = 1.03;
        ctx.stroke(detail);
      }
      ctx.restore();
      const caption = name || KINDS[kind]?.paths[path]?.name;
      const label = clamp((p - .26) / .21) * clamp((1 - p) / .23);
      upgradeLabel(effect, caption, label, brush.dark, '#fff0d0', brush.light);
    }

    function ward(effect, p) {
      const { x, y, targets } = effect;
      const brush = { dark: jade.deep, pigment: jade.edge, light: paleGold, width: 3.7, lift: 12 };
      const fade = 1 - p;
      guardMark(x, y - 18, true, jade.edge, fade);
      for (const target of targets) {
        wardThread({ x, y: y - 26 }, { x: target.x, y: target.y - 22 }, p, brush);
        if (p < .16) continue;
        const radius = 15 + p * 20;
        ellipse(target.x, target.y + 3, radius, 4 + p * 4);
        stroke(jade.deep, 3, fade * .80);
        stroke(paleGold, 1.2, fade * .92);
        ctx.beginPath();
        ctx.ellipse(target.x, target.y - 9, radius * .80, 12 + p * 4, 0, Math.PI, Math.PI * 2);
        stroke(jade.edge, 2.4, fade);
        stroke(paleGold, .85, fade);
        scatter(target.x, target.y - 12, radius * .72, p, gold, 6);
      }
    }

    function healing(effect, p) {
      const { from, x, y } = effect;
      const dx = x - from.x;
      const dy = y - from.y + 15;
      const rise = (t) => ({ x: from.x + dx * t, y: from.y - 26 + dy * t - Math.sin(t * Math.PI) * 24 });
      const flight = clamp(p / .26);
      if (p < .38 && Math.hypot(dx, y - from.y) > 2) {
        const head = rise(flight);
        const middle = rise(Math.max(0, flight - .19));
        const tail = rise(Math.max(0, flight - .43));
        const fade = 1 - clamp((p - .26) / .12);
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.quadraticCurveTo(middle.x, middle.y - 5, head.x, head.y);
        stroke('#396d59', 2.4, fade * .8);
        stroke('#aac892', .8, fade);
        ctx.globalAlpha = fade;
        wash(head.x, head.y, 2.25, 3.3, '#d3dc9f', .52);
        ctx.globalAlpha = 1;
      }
      if (p < .20) return;
      const t = clamp((p - .20) / .80);
      const radius = 8 + Math.sqrt(t) * 13;
      const fade = (1 - t) ** 1.25;
      const stem = y - 10 - t * 25;
      const plusX = x + (Math.sign(dx) || 1) * (9 + t * 6);
      const plusY = y - 29 - t * 16;
      ellipse(x, y + 2, radius, 3 + t * 3);
      stroke('#548664', 1.55, fade * .84);
      ctx.globalAlpha = fade;
      lotus(x, stem + 2, radius * .55, radius * .52, '#4a825e', 2);
      lotus(x, stem + 1, radius * .48, radius * .43, '#d8dc9e', .95);
      ctx.globalAlpha = 1;
      trace(ctx, [[plusX - 4,plusY],[plusX + 4,plusY]]);
      ctx.moveTo(plusX, plusY - 4);
      ctx.lineTo(plusX, plusY + 4);
      stroke('#285c45', 2.9, fade);
      stroke('#f4edb3', 1.35, fade);
      scatter(x, stem + 3, radius, t, '#6daa7d', 5);
    }

    function block(effect, p) {
      const { x, y } = effect;
      const radius = 10 + p * 17;
      ctx.beginPath();
      ctx.ellipse(x, y - 10, radius, 5 + p * 5, 0, Math.PI, Math.PI * 2);
      stroke(jade.deep, 4 * (1 - p) + 1, (1 - p) * .72);
      stroke('#b5d8a8', 1.5, (1 - p) * .95);
      scatter(x, y - 12, radius, p, gold, 6);
    }

    function reveal(effect, p) {
      const { x, y, colorful, count } = effect;
      const pigment = colorful ? gold : '#8d6845';
      const breadth = 25 + 6 * Math.min(3, count || 1);
      const radius = 7 + p ** .65 * breadth;
      ctx.globalAlpha = .52 * (1 - p);
      ellipse(x, y, radius, 2 + radius * .12);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = pigment;
      ctx.stroke();
      ctx.globalAlpha = 1;
      scatter(x, y, radius, p, pigment, colorful ? 9 : 5);
    }

    const overlays = { attack: strike, 'enemy-strike': enemyStrike, vanish: inkBurst, feed: feedOrb, promote: promotion, gild: gilding,
      ward, heal: healing, block, recruit: reveal, 'surge-strike': surgeStrike, 'gear-impact': shieldCounter };
    const stillFrames = { place: .40, feed: .73, promote: .30, gild: .36, ward: .44, 'lantern-ward': .26, 'enemy-strike': .24,
      heal: .44, block: .42, vanish: .31, breach: .32, 'gear-impact': .30, 'elite-arrival': .36, 'boss-arrival': .38,
      frenzy: .40, 'surge-strike': .40 };

    function shieldChanges(battle, time) {
      for (const cell of battleCells.keys()) {
        const unit = battle?.defenders[cell];
        const shield = unit?.shield ?? 0;
        if (battle === lastBattle && unit?.hp > 0 && shield < lastShields[cell]) {
          effects.push({ type: 'block', ...combatPoint(cell, battle), battle: true, time, duration: durations.block });
        }
        lastShields[cell] = shield;
      }
      lastBattle = battle;
    }

    function effectFrame(effect, time, animate) {
      if (time < (animate ? effect.time : effect.recordedAt ?? effect.time)) return undefined;
      if (animate) return clamp((time - effect.time) / effect.duration);
      if (effect.type === 'attack') return .28;
      return stillFrames[effect.type];
    }

    function render(state, time) {
      const animate = !reduced.matches;
      const battle = state.phase === 'battle' || (Boolean(state.battle) && (state.phase === 'win' || state.phase === 'loss'));
      lastArmy = state.army;
      if (!battle && lastBattle) {
        enemyHits.clear();
        enemyOffense.clear();
        enemiesBeforeImpact.clear();
        lastStrike.fill(null);
        lastWound.fill(null);
      }
      if (!animate) enemiesBeforeImpact.clear();
      for (const [id, contacts] of enemyHits) {
        const recent = contacts.filter(contact => time - contact < .17);
        if (recent.length) enemyHits.set(id, recent);
        else enemyHits.delete(id);
      }
      shieldChanges(battle ? state.battle : null, time);
      ctx.clearRect(0, 0, WIDTH, HEIGHT);

      let active = 0;
      let recoil = 0;
      for (const effect of effects) {
        const age = time - effect.time;
        if (effect.battle !== battle || age >= effect.duration) continue;
        effects[active++] = effect;
        if (battle && effect.cue && !effect.cued && time >= effect.cueAt) {
          effect.cued = true;
          onCue(effect.cue);
        }
        const unit = state.army[effect.cell];
        if (unit && unitEffects.has(effect.type) && effect.battle === battle) {
          effect.kind ??= unit.kind;
          effect.grade ??= unit.grade;
          effect.path ??= unit.path;
        }
        if (animate && effect.type === 'recruit' && effect.colorful && age >= 0 && age < .16) {
          const t = age / .16;
          recoil = Math.sin(t * Math.PI * 3) * (1 - t) * 1.45;
        }
        if (animate && effect.type === 'surge-strike' && effect.recoilAt !== null) {
          const t = (age - effect.recoilAt) / .19;
          if (t >= 0 && t < 1) recoil = Math.sin(t * Math.PI * 2.5) * (1 - t) ** 1.5 * 7;
        }
        if (animate && (effect.type === 'attack' && effect.burst || effect.type === 'enemy-strike' && effect.boss)) {
          const impactAge = (time - effect.cueAt) / .143;
          if (impactAge >= 0 && impactAge < 1) {
            const jolt = Math.sin(impactAge * 2 * Math.PI) * (1 - impactAge) ** 1.55 * 3.7;
            if (Math.abs(jolt) > Math.abs(recoil)) recoil = jolt;
          }
        }
      }
      effects.length = active;
      let enemies = [...presentedEnemies(state.battle?.enemies ?? [], time, animate)];
      if (animate && battle && state.chapter === 'lantern') enemies = showWardUntilContact(enemies, time);
      ctx.save();
      if (recoil) ctx.translate(recoil, -Math.abs(recoil) * .43);
      ctx.drawImage(ground[Number(battle)], 0, 0, WIDTH, battle ? BATTLE_GROUND : PREP_GROUND);
      if (state.chapter === 'gorge') crossingTrails(state, battle);
      for (const effect of effects) {
        const p = effectFrame(effect, time, animate);
        if (p === undefined) continue;
        if (Object.hasOwn(arrivals, effect.type)) arrival(effect, p);
        else if (effect.type === 'place') landing(effect, p);
        else if (effect.type === 'attack') {
          if (animate) followTargets(effect, enemies, time);
          strikeGround(effect, p, animate);
        }
        else if (animate && effect.type === 'surge-strike') surgeWash(effect, p);
      }
      soldiers(state, enemies, time, animate, battle);
      for (const effect of effects) {
        if (Object.hasOwn(arrivals, effect.type) || effect.type === 'place' || effect.type === 'lantern-ward') continue;
        const p = effectFrame(effect, time, animate);
        if (p !== undefined) (overlays[effect.type] || impact)(effect, p, animate);
      }
      ctx.restore();
      enemyFrames.clear();
      for (const enemy of state.battle?.enemies ?? []) enemyFrames.set(enemy.id, { ...enemy });
    }

    function enemyPoint(enemy, battle) {
      const { lane, progress } = enemy;
      if (Number.isInteger(lane) && lane >= 0 && lane < 3 && Number.isFinite(progress)) return road(pathLane(enemy), progress, battle);
      return null;
    }

    function crossingTrails(state, battle) {
      const order = battle ? state.battle.queue.filter(enemy => enemy.hp > 0 && enemy.progress < CROSSING_END)
        .map(({ origin, kind, turnTo }) => [origin, kind, turnTo]) : waveFor(state).order;
      const shown = new Set();
      for (const [origin, , turnTo] of order) {
        const key = origin + '>' + turnTo;
        if (turnTo === undefined || shown.has(key)) continue;
        shown.add(key);
        const path = Array.from({ length: 15 }, (_, index) => {
          const progress = CROSSING_START + (CROSSING_END - CROSSING_START) * index / 14;
          return road(pathLane({ origin, turnTo, progress }), progress, battle);
        });
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (const point of path.slice(1)) ctx.lineTo(point.x, point.y);
        ctx.setLineDash([2.5, 3.3]);
        stroke('#537b73', 1.05, battle ? .52 : .67);
        ctx.setLineDash([]);
        const tip = path.at(-1);
        const direction = Math.atan2(tip.y - path.at(-3).y, tip.x - path.at(-3).x);
        ctx.beginPath();
        ctx.moveTo(tip.x - Math.cos(direction - .55) * 7, tip.y - Math.sin(direction - .55) * 7);
        ctx.lineTo(tip.x, tip.y);
        ctx.lineTo(tip.x - Math.cos(direction + .55) * 7, tip.y - Math.sin(direction + .55) * 7);
        stroke('#537b73', 1.2, .72);
      }
    }

    function rememberHit(hit, time, previousEnemy) {
      if (!Number.isInteger(hit.id)) {
        let distance = .031;
        for (const enemy of enemyFrames.values()) {
          const difference = Math.abs(hit.progress - enemy.progress);
          if (enemy.lane === hit.lane && difference < distance) {
            distance = difference;
            hit.id = enemy.id;
          }
        }
      }
      const { id, contactAt } = hit;
      if (!Number.isInteger(id)) return;
      const contacts = enemyHits.get(id);
      if (contacts) contacts.push(contactAt);
      else enemyHits.set(id, [contactAt]);
      if (contactAt <= time) return;
      const pending = enemiesBeforeImpact.get(id);
      if (!previousEnemy && pending?.contactAt > time) return;
      const original = previousEnemy ?? enemyFrames.get(id) ?? lastBattle?.queue?.find(enemy => enemy.id === id);
      if (!original) return;
      const enemy = { ...original, progress: hit.progress, hp: original.hp > 0 ? original.hp : original.maxHp };
      enemiesBeforeImpact.set(id, { enemy, contactAt, fixed: Boolean(previousEnemy) });
    }

    function recordAttack(event, point, from, time, animate, battle) {
      const { kind, path, targetId, lane, progress } = event;
      const motion = strikeMotions[path] || strikeMotions[kind] || strikeMotions.mountain;
      const tracked = lastArmy[event.cell];
      const unit = { xp: path ? PROMOTION_XP : 0, ...tracked, kind, path, grade: event.grade };
      const previous = lastStrike[event.cell];
      const previousPose = animate && previous && previous.unitId === unit.id
        ? strikePose(previous, time - previous.time) : restPose;
      const dx = point.x - from.x;
      const aim = Math.abs(dx) > 8 ? Math.sign(dx) : previousPose.left > .5 ? -1 : 1;
      const size = defenderSize(unit, event.cell, battle);
      const form = availableForm(unit);
      const weapon = formWeaponOffsets[form] || weaponOffsets[kind];
      const rig = weaponRig(kind, form);
      const previousWeapon = animate && rig && previous?.rig === rig && previous.unitId === unit.id
        ? weaponGesture(previous, time - previous.time) : relaxedWeapon;
      const baseline = form >= 0 ? 242 / 256 : .93;
      const effect = { ...event, ...point, battle, time, motion, aim, size, weapon, rig, baseline,
        previousPose, previousWeapon, unitId: unit.id };
      const start = weaponPoint(effect, motion.charge, animate);
      const end = { x: point.x, y: point.y - motion.height };
      // The casting pose shifts the painted origin while the hit and sound keep their established timing.
      const timingOrigin = rig?.cast ? weaponPoint(effect, motion.charge, animate, null) : start;
      const distance = Math.hypot(end.x - timingOrigin.x, end.y - timingOrigin.y);
      const contact = motion.charge + motion.flight * (.69 + Math.min(1, distance / 166) * .31);
      const primary = { ...point, id: targetId, lane, progress, end, contact, height: motion.height,
        contactAt: time + (animate ? contact : 0) };
      const hits = [primary];
      rememberHit(primary, time);
      for (const splash of event.hits || []) {
        const point = enemyPoint(splash, battle);
        if (!point) continue;
        const arrow = splash.gear === 'bell';
        const height = arrow ? 12 : motion.height;
        const end = { x: point.x, y: point.y - height };
        const origin = arrow ? start : primary.end;
        const distance = Math.hypot(end.x - origin.x, end.y - origin.y);
        const arrival = arrow ? motion.charge + .050 + Math.min(1, distance / 172) * .075
          : contact + .045 + Math.min(1, distance / 113) * .081;
        const hit = { ...splash, ...point, end, height, contact: arrival, contactAt: time + (animate ? arrival : 0) };
        rememberHit(hit, time);
        hits.push(hit);
      }
      const duration = Math.max(...hits.map(hit => hit.contact)) + motion.echo;
      const gildedBrush = event.grade === 'gilded' ? gildedStrikeInk[kind] : undefined;
      const brush = gildedBrush || skillInk[path] || skillInk[kind] || skillInk.mountain;
      const scale = gildedBrush ? 1.16 : event.grade === 'scarlet' ? 1.08 : 1;
      const extraKind = event.gear === 'bell' ? 'wind' : 'fire';
      const extraStyle = event.gear ? { kind: extraKind, path: null, brush: skillInk[extraKind], aim } : null;
      const cue = event.burst ? 'hit-fire-burst' : event.gear === 'bell' ? 'gear-bell'
        : event.gear === 'inkstone' ? 'gear-ember' : 'hit-' + kind;
      Object.assign(effect, { duration, start, primary, hits, brush, scale, extraStyle, cue, cueAt: primary.contactAt });
      effects.push(effect);
      lastStrike[event.cell] = effect;
      return effect;
    }

    function recordSurge(event, time, previousEnemies) {
      const limits = [1, 1, 1];
      const hits = [];
      for (const hit of event.hits || []) {
        const point = enemyPoint(hit, true);
        if (!point) continue;
        const progress = clamp(hit.progress);
        limits[hit.lane] = Math.min(limits[hit.lane], progress);
        hits.push({ ...point, id: hit.id, lane: hit.lane, progress });
      }
      if (!hits.length) return [];
      const duration = durations['surge-strike'];
      const reach = Math.max(.24, 1 - Math.min(...limits));
      const before = new Map(previousEnemies.map(enemy => [enemy.id, enemy]));
      const animate = !reduced.matches;
      let firstContact = surgeLead + surgeTravel;
      for (const hit of hits) {
        hit.contact = surgeLead + (1 - hit.progress) / reach * surgeTravel;
        hit.contactAt = time + (animate ? hit.contact * duration : 0);
        firstContact = Math.min(firstContact, hit.contact);
        rememberHit(hit, time, animate ? before.get(hit.id) : undefined);
      }
      const brush = skillInk[event.kind] || skillInk.mountain;
      const recoilAt = event.killed >= 3 ? (firstContact + surgeEcho) * duration : null;
      effects.push({ type: 'surge-strike', brush, hits, limits, reach, recoilAt, time, duration, battle: true, cue: 'surge-strike',
        cueAt: time + (animate ? firstContact * duration : 0) });
      return hits;
    }

    function record(events, time, battle = false, previousEnemies = []) {
      const positions = battle ? battleCells : cells;
      const animate = !reduced.matches;
      const surge = battle && events.find(event => event.type === 'surge-strike');
      let currentHits = surge ? recordSurge(surge, time, previousEnemies) : [];
      let attack = null;
      for (const event of events) {
        const { type, cell } = event;
        const tile = positions[cell] && actorPoint(cell, positions, time, false);
        if (type === 'move' && tile && positions[event.from]) {
          const origin = actorPoint(event.from, positions, time, !reduced.matches);
          const other = actorPoint(cell, positions, time, !reduced.matches);
          moves[cell] = { origin, positions, time };
          moves[event.from] = event.swapped ? { origin: other, positions, time } : null;
          continue;
        }
        if (type === 'burst') {
          if (attack?.cell === cell) {
            attack.burst = true;
            attack.cue = 'hit-fire-burst';
          }
          continue;
        }
        if (type === 'enemy-strike') {
          const origin = enemyPoint(event, battle);
          if (battle && origin && tile) {
            const cue = event.heavy ? 'hit-enemy-heavy' : 'hit-enemy';
            const contact = { ...event, ...tile, origin, time, cue, cueAt: time, duration: durations[type], battle };
            enemyOffense.set(event.id, contact);
            lastWound[cell] = contact;
            effects.push(contact);
          }
          continue;
        }
        if (type === 'gear-impact' && battle && tile) {
          attack = null;
          currentHits = event.hits.flatMap(hit => {
            const point = enemyPoint(hit, battle);
            return point ? [{ ...hit, ...point, contactAt: time }] : [];
          });
          for (const hit of currentHits) rememberHit(hit, time);
          effects.push({ ...event, ...tile, hits: currentHits, time, duration: durations[type], battle,
            cue: 'gear-guard', cueAt: time });
          continue;
        }
        if (type === 'lantern-ward' && battle) {
          const target = enemyPoint(event.target, battle);
          const origin = enemyPoint(event.lantern, battle);
          if (!target || !origin) continue;
          const hit = currentHits.find(hit => hit.id === event.target.id);
          const contactAt = hit?.contactAt ?? time;
          effects.push({ ...event, target, origin, hit, time: contactAt, recordedAt: time, battle,
            duration: event.broken ? .47 : durations[type], cue: event.broken ? 'lantern-crack' : type, cueAt: contactAt });
          continue;
        }
        if (!Object.hasOwn(durations, type) || type === 'surge-strike') continue;
        let point = unitEffects.has(type) ? tile : enemyPoint(event, battle);
        if (type === 'recruit') point = { x: columns[1], y: battle ? 454 : 361 };
        if (type === 'heal') point = event.amount > 0 ? actorPoint(event.to, positions, time, false) : null;
        if (type === 'attack') {
          attack = tile && point ? recordAttack(event, point, actorPoint(cell, positions, time, animate), time, animate, battle) : null;
          currentHits = attack?.hits ?? [];
          continue;
        }
        if (!point) continue;
        const effect = { ...event, ...point, battle, time, duration: durations[type] };
        if (type === 'vanish' || type === 'frenzy') {
          const candidates = currentHits.filter(candidate => !candidate.result
            && candidate.lane === event.lane && candidate.progress === event.progress);
          const hit = candidates.find(candidate => {
            const enemy = lastBattle?.queue?.find(enemy => enemy.id === candidate.id);
            return type === 'vanish' ? enemy?.hp === 0 : enemy?.enraged;
          }) ?? candidates[0];
          if (hit) {
            hit.result = type;
            effect.recordedAt = time;
            effect.time = hit.contactAt;
            const pending = enemiesBeforeImpact.get(hit.id);
            if (pending && type === 'vanish') {
              pending.fixed = true;
              pending.contactAt = hit.contactAt;
              pending.enemy.progress = hit.progress;
            }
          }
        }
        if (type === 'heal') {
          if (!tile) continue;
          effect.from = actorPoint(cell, positions, time, animate);
          if (attack?.cell === cell) {
            effect.recordedAt = time;
            effect.time = attack.primary.contactAt;
          }
          effect.cue = 'heal';
          effect.cueAt = effect.time + (animate ? .16 : 0);
        }
        if (type === 'ward') {
          effect.targets = (event.targets || []).flatMap(target => positions[target.cell] ? [actorPoint(target.cell, positions, time, false)] : []);
          if (!effect.targets.length) continue;
          if (event.gear === 'sash' && attack?.cell === cell) {
            effect.recordedAt = time;
            effect.time = attack.primary.contactAt + (animate ? .10 : 0);
          }
          effect.cue = 'ward';
          effect.cueAt = effect.time;
        }
        if (type === 'place') moves[cell] = null;
        effects.push(effect);
      }
      if (effects.length > 60) effects.splice(0, effects.length - 60);
    }

    function battleTail(time) {
      let until = time;
      for (const effect of effects) {
        if (!effect.battle || !['attack', 'enemy-strike', 'gear-impact', 'lantern-ward', 'vanish', 'breach'].includes(effect.type)) continue;
        const end = reduced.matches ? (effect.recordedAt ?? effect.time) + .16 : effect.time + effect.duration;
        until = Math.max(until, end);
      }
      return until - time;
    }

    function reset() {
      effects.length = 0;
      lastStrike.fill(null);
      lastWound.fill(null);
      moves.fill(null);
      lastShields.fill(0);
      enemyHits.clear();
      enemyOffense.clear();
      enemiesBeforeImpact.clear();
      enemyFrames.clear();
      lastBattle = null;
      lastArmy = [];
    }

    return { render, record, reset, battleTail };
  }

  globalThis.InkPassField = { create, cells, battleCells, formIndex, GILDED_FORM_OFFSET, WIDTH, HEIGHT };
})();
