import { FIELD, SIDE } from './world.mjs';

const COLORS = {
  [SIDE.player]: { ink: '#164b40', wash: '#458273', light: '#b4c9a7', pale: '#e4e6c6' },
  [SIDE.enemy]: { ink: '#813827', wash: '#ac5b41', light: '#d8926b', pale: '#f6d7ad' },
  [SIDE.neutral]: { ink: '#4e493c', wash: '#837258', light: '#c8b18a', pale: '#eee0b5' },
};
const paper = '#f9eecb';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const roof = new Path2D('M-26 4Q-20-5-15-7Q-9-7 0-15Q9-7 15-7Q20-5 26 4Q12 2 0 4Q-12 2-26 4Z');
const flag = new Path2D('M0 0Q8-5 15 0Q21 3 25-1L21 8Q14 13 9 8Q5 5 0 8Z');

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function polygon(ctx, points, fill, outline) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.stroke();
  }
}

function paintRoof(ctx, y, scale, shade) {
  ctx.save();
  ctx.translate(0, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = shade.ink;
  ctx.fill(roof);
  ctx.strokeStyle = shade.light;
  ctx.lineWidth = 0.85;
  ctx.stroke(roof);
  ctx.globalAlpha *= 0.52;
  for (const x of [-15, -9, -3, 3, 9, 15]) {
    ctx.beginPath();
    ctx.moveTo(x * 0.54, -8 + Math.abs(x) * 0.3);
    ctx.quadraticCurveTo(x * 0.8, -2, x, 2);
    ctx.stroke();
  }
  ctx.restore();
}

function banner(ctx, x, y, scale, shade, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = shade.ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 23);
  ctx.lineTo(0, -2);
  ctx.stroke();
  ctx.transform(1, reduced.matches ? 0 : Math.sin(t * 3 + x) * 0.13, 0, 1, 0, 0);
  ctx.fillStyle = shade.wash;
  ctx.fill(flag);
  ctx.strokeStyle = shade.light;
  ctx.lineWidth = 0.9;
  ctx.stroke(flag);
  ctx.restore();
}

function walls(ctx, width, top, bottom, shade) {
  polygon(ctx, [[-width, top], [width - 5, top], [width, top + 5], [width, bottom - 4], [width - 6, bottom], [-width + 6, bottom], [-width, bottom - 4]], shade.light, shade.ink);
  polygon(ctx, [[width - 5, top], [width, top + 5], [width, bottom - 4], [width - 6, bottom]], shade.wash);
  ctx.fillStyle = shade.ink;
  ctx.beginPath();
  ctx.moveTo(-4.5, bottom);
  ctx.lineTo(-4.5, bottom - 7);
  ctx.quadraticCurveTo(0, bottom - 12, 4.5, bottom - 7);
  ctx.lineTo(4.5, bottom);
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = shade.ink;
  ctx.globalAlpha *= 0.38;
  ctx.lineWidth = 1;
  for (let x = -width + 7; x < width - 5; x += 5) {
    ctx.beginPath();
    ctx.moveTo(x, top + 4);
    ctx.lineTo(x, top + 7);
    ctx.stroke();
  }
  ctx.restore();
}

function siteShape(ctx, kind, shade, t) {
  ctx.lineWidth = 1.15;
  if (kind === 'keep' || kind === 'gate') {
    const keep = kind === 'keep';
    walls(ctx, keep ? 32 : 28, -4, 13, shade);
    ctx.fillStyle = shade.wash;
    ctx.fillRect(-16, -19, 32, 16);
    ctx.fillStyle = shade.pale;
    for (const x of [-12, -2, 8]) ctx.fillRect(x, -15, 4, 7);
    paintRoof(ctx, -18, 0.92, shade);
    if (keep) {
      ctx.fillStyle = shade.wash;
      ctx.fillRect(-9, -28, 18, 11);
      ctx.fillStyle = shade.pale;
      ctx.fillRect(-3, -26, 6, 6);
      paintRoof(ctx, -27, 0.57, shade);
    }
    banner(ctx, 22, -27, 0.7, shade, t);
    return;
  }
  if (kind === 'relay') {
    polygon(ctx, [[-13, 10], [-8, -14], [9, -14], [14, 10]], shade.wash, shade.ink);
    polygon(ctx, [[-14, -12], [14, -12], [11, -22], [-11, -22]], shade.light, shade.ink);
    paintRoof(ctx, -22, 0.69, shade);
    ctx.fillStyle = shade.ink;
    ctx.fillRect(-2, -21, 4, 8);
    ctx.strokeStyle = shade.pale;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7, -10);
    ctx.lineTo(7, 9);
    ctx.moveTo(7, -10);
    ctx.lineTo(-7, 9);
    ctx.stroke();
    banner(ctx, 14, -28, 0.72, shade, t);
    return;
  }
  if (kind === 'granary') {
    walls(ctx, 24, -5, 11, shade);
    for (const x of [-13, 11]) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.fillStyle = shade.light;
      ctx.fillRect(-8, -15, 16, 13);
      paintRoof(ctx, -15, 0.47, shade);
      ctx.restore();
    }
    banner(ctx, 19, -22, 0.6, shade, t);
    return;
  }
  ellipse(ctx, 0, 7, 33, 10, '#6d8d7b81');
  polygon(ctx, [[-29, 1], [28, 1], [20, 11], [-18, 10]], shade.ink, shade.light);
  ctx.strokeStyle = shade.ink;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 2);
  ctx.stroke();
  polygon(ctx, [[-2, -24], [-18, -5], [-2, -5]], shade.light, shade.ink);
  polygon(ctx, [[2, -24], [17, -5], [2, -5]], shade.wash, shade.ink);
  banner(ctx, 0, -28, 0.49, shade, t);
}

function position(link, progress) {
  const portion = Math.max(0, Math.min(1, progress));
  const leftover = 1 - portion;
  return {
    x: leftover * leftover * link.a.x + 2 * leftover * portion * link.x + portion * portion * link.b.x,
    y: leftover * leftover * link.a.y + 2 * leftover * portion * link.y + portion * portion * link.b.y,
  };
}

function makeLink(edge, state) {
  const a = state.forts[edge.a];
  const b = state.forts[edge.b];
  const index = edge.id.split('').reduce((total, character) => total + character.charCodeAt(0), 0);
  const bend = (index % 2 === 0 ? 1 : -1) * (edge.kind === 'water' ? 30 : 15);
  const x = (a.x + b.x) / 2 + (b.y - a.y) / edge.length * bend;
  const y = (a.y + b.y) / 2 - (b.x - a.x) / edge.length * bend;
  const path = new Path2D();
  path.moveTo(a.x, a.y);
  path.quadraticCurveTo(x, y, b.x, b.y);
  return { a, b, x, y, path, water: edge.kind === 'water' };
}

function drawLink(ctx, link, emphasized, t) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = emphasized ? '#f3e5bbdf' : '#f9e9c4b6';
  ctx.lineWidth = emphasized ? 10 : 5;
  ctx.stroke(link.path);
  ctx.strokeStyle = emphasized ? '#245e4d' : link.water ? '#517867c9' : '#6a5439af';
  ctx.lineWidth = emphasized ? 3 : 1.7;
  ctx.setLineDash(link.water ? [4, 8] : emphasized ? [8, 6] : [2, 5]);
  if (emphasized && !reduced.matches) ctx.lineDashOffset = -t * 12;
  ctx.stroke(link.path);
  ctx.restore();
}

function drawSite(ctx, fort, selected, highlighted, guide, t) {
  const shade = COLORS[fort.owner];
  ctx.save();
  ctx.translate(fort.x, fort.y);
  ellipse(ctx, 1, 10, 38, 12, '#362b2057');
  ellipse(ctx, 0, 8, 34, 12, '#bba776c2');
  ellipse(ctx, -1, 6, 33, 10, '#ede1b6dc');
  if (selected || highlighted || guide) {
    ctx.strokeStyle = selected ? '#205946' : '#a06d34';
    ctx.lineWidth = selected ? 3 : 2;
    ctx.setLineDash(selected ? [] : [5, 5]);
    ctx.beginPath();
    ctx.ellipse(ctx, 0, 8, guide ? 43 + Math.sin(t * 3) * 3 : 42, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  siteShape(ctx, fort.kind, shade, t);
  ctx.restore();
}

function drawArmy(ctx, link, army, t, lit) {
  const reverse = link.a.id !== army.from;
  const progress = reverse ? 1 - army.progress : army.progress;
  const facing = reverse ? -1 : 1;
  const center = position(link, progress);
  const front = position(link, progress + facing * 0.035);
  const rotation = Math.atan2(front.y - center.y, front.x - center.x);
  const shade = COLORS[army.owner];
  if (!reduced.matches) {
    for (let index = 6; index > 0; index -= 1) {
      const point = position(link, progress - facing * 0.013 * index);
      ellipse(ctx, point.x, point.y + 4, 3 + index * 0.48, 1.3 + index * 0.21, `${shade.wash}${index % 2 ? '34' : '45'}`);
    }
  }
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(rotation);
  if (link.water) {
    polygon(ctx, [[20, 0], [5, 8], [-16, 7], [-22, 0], [-16, -7], [5, -8]], shade.ink, shade.light);
    ellipse(ctx, -1, 0, 10, 3.5, shade.wash);
  }
  const ranks = Math.min(5, 2 + Math.floor(Math.sqrt(army.troops) * 0.53));
  for (let i = 0; i < ranks; i += 1) {
    const along = 9 - i * 8;
    const side = i === 0 ? 0 : i % 2 ? -6 : 6;
    const bounce = reduced.matches ? 0 : Math.sin(t * 17 + i * 1.3) * 1.6;
    ellipse(ctx, along, side + 2, 5.6, 3.3, '#262c2370');
    ellipse(ctx, along, side + bounce, 4.4, 3.8, shade.ink);
    ellipse(ctx, along + 2, side + bounce - 1.2, 2.6, 1.9, shade.light);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(center.x, center.y);
  banner(ctx, -1, -21, 0.65, shade, t);
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = lit ? '#825a1f' : shade.ink;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.strokeText(army.troops, -3, -30);
  ctx.fillStyle = lit ? '#ffdea1' : '#fff2cf';
  ctx.fillText(army.troops, -3, -30);
  ctx.restore();
}

function drawImpact(ctx, effect, now) {
  const age = Math.max(0, (now - effect.start) / effect.duration);
  if (age >= 1) return;
  const capture = effect.type === 'capture';
  const splash = effect.type === 'clash';
  const shade = effect.water ? '#456f62' : COLORS[effect.owner ?? SIDE.neutral].ink;
  ctx.save();
  ctx.translate(effect.x, effect.y);
  ctx.globalAlpha = (1 - age) * 0.83;
  const radius = 8 + (capture ? 45 : 29) * Math.sqrt(age);
  ctx.strokeStyle = capture ? '#bc7d39' : shade;
  ctx.lineWidth = 3.5 - age * 2.7;
  ctx.beginPath();
  ctx.ellipse(ctx, 0, 4, radius, radius * 0.53, -0.16, 0.1, Math.PI * 1.91);
  ctx.stroke();
  for (let i = 0; i < (reduced.matches ? 4 : 13); i += 1) {
    const angle = i * 2.399 + effect.id * 0.47;
    const reach = radius * (0.66 + (i % 5) * 0.19);
    const drift = reduced.matches ? 0 : -age * (splash ? 15 : 7);
    ellipse(ctx, Math.cos(angle) * reach, Math.sin(angle) * reach * 0.75 + drift, 1.4 + (i % 4) * 0.9 * (1 - age), 0.9 + (i % 3) * 0.6, i % 4 === 0 ? '#c59947' : shade);
  }
  if (capture || splash) {
    ctx.font = '750 17px "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    const label = capture ? '破城' : effect.water ? '截船' : '交锋';
    ctx.strokeStyle = paper;
    ctx.strokeText(label, 0, -38 - age * 15);
    ctx.fillStyle = shade;
    ctx.fillText(label, 0, -38 - age * 15);
  }
  ctx.restore();
}

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  let links = new Map();
  let effects = [];
  let activeChapter;
  let drawCalls = 0;
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);
  const resize = () => {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr()));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr()));
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    setChapter(state) {
      activeChapter = state.chapter.id;
      links = new Map([...state.edges].map(([id, edge]) => [id, makeLink(edge, state)]));
      effects = [];
    },
    impact(event, state, current) {
      if (!['clash', 'repel', 'capture', 'reinforce'].includes(event.type)) return;
      const location = event.edge ? position(links.get(event.edge), event.position) : state.forts[event.fort];
      effects.push({ ...event, x: location.x, y: location.y, start: current, duration: event.type === 'capture' ? 1330 : 730 });
    },
    render(state, ui, current) {
      if (activeChapter !== state.chapter.id) this.setChapter(state);
      const t = current / 1000;
      ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      for (const [id, link] of links) drawLink(ctx, link, ui.highlightedEdges.has(id), t);
      const lit = state.flameUntil > state.time;
      for (const army of state.armies) {
        const edge = state.links[army.from].get(army.to);
        drawArmy(ctx, links.get(edge.id), army, t, lit && army.owner === SIDE.player);
      }
      for (const fort of Object.values(state.forts)) drawSite(ctx, fort, ui.selected.has(fort.id), ui.hovered === fort.id, ui.guide === fort.id, t);
      effects = effects.filter(effect => current < effect.start + effect.duration);
      for (const effect of effects) drawImpact(ctx, effect, current);
      drawCalls = links.size + Object.keys(state.forts).length + state.armies.length + effects.length;
    },
    getDrawCalls: () => drawCalls,
  };
}
