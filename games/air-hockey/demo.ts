import Phaser from 'phaser';
import {
  L, R, T, B, MID, CR, GOAL_L, GOAL_R, POST_R, PUCK_R, MAL_R, RED, BLUE, GOLD, VIOLET, tableKey, makeHockeyTextures,
} from './table';
import { menuField, adoptInto } from './frame';
import { FIELD_REGION, paintSides } from './sides';
import { MAX_PUCK, FRICTION, WALL_E, WALL_SLIDE, MALLET_E, MIN_HIT, STEP_PX } from './PlayScene';

// The menu's live backdrop, an arcade cabinet's attract mode: two bots play on the real table
// (the Play scene's table texture, puck, mallets, trail and sparks, at the Play scene's place),
// with the Play scene's puck physics constants. It never touches the score, the best, the platform
// or the sound; after a goal the puck comes back to the side that conceded. It opens mid-rally and
// sits at depth -100 and below, under the menu theme's vignette (-50). Stopped with the menu.

interface Bot {
  x: number; y: number; vx: number; vy: number; tx: number; ty: number;
  think: number; strike: number; aim: number; bottom: boolean; col: number;
  img: Phaser.GameObjects.Image; pulse: number;
}

const D = -100;

export function attractTable(scene: Phaser.Scene): void {
  makeHockeyTextures(scene);
  // landscape: the table framed as in the Play scene (frame.ts), on the arena floor
  const field = menuField(scene, FIELD_REGION, D - 6);
  if (field.land) {
    const key = 'ah-sides-menu';
    if (!scene.textures.exists(key)) {
      const tex = scene.textures.createCanvas(key, scene.scale.width, scene.scale.height);
      if (tex) { paintSides(tex.getContext(), tex.width, tex.height, field.screen, RED, BLUE, false); tex.refresh(); }
    }
    scene.add.image(0, 0, key).setOrigin(0).setDepth(D - 8);
  }
  const mark = scene.children.list.length;
  scene.add.image(0, 0, tableKey(scene, RED, BLUE)).setOrigin(0).setDepth(D - 6);
  const lo = scene.add.graphics().setDepth(D - 5);
  const hi = scene.add.graphics().setDepth(D - 1);
  let sparkCols = [0xffffff];
  const sparks = scene.add.particles(0, 0, 'ah-dot', {
    speed: { min: 70, max: 330 }, angle: { min: 0, max: 360 }, lifespan: { min: 180, max: 480 },
    scale: { start: 0.75, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, emitting: false,
    tint: { onEmit: () => sparkCols[(Math.random() * sparkCols.length) | 0] },
  } as Phaser.Types.GameObjects.Particles.ParticleEmitterConfig).setDepth(D - 2);
  const glow = scene.add.image(0, 0, 'ah-glow').setDepth(D - 4).setBlendMode(Phaser.BlendModes.ADD).setTint(GOLD);
  const puckImg = scene.add.image(0, 0, 'ah-puck').setDepth(D - 3);
  const trail = scene.add.particles(0, 0, 'ah-dot', {
    speed: 0, lifespan: 300, scale: { start: 1.5, end: 0 }, alpha: { start: 0.45, end: 0 }, frequency: 14,
    tint: GOLD, blendMode: Phaser.BlendModes.ADD,
  }).setDepth(D - 4);
  trail.startFollow(puckImg);

  // it opens mid-rally: the red mallet has just struck the puck up the table
  const p = { x: 430, y: 900, vx: -620, vy: -1450, sc: 1, alpha: 1 };
  const bot = (bottom: boolean, col: number, key: string, x: number, y: number): Bot => ({
    x, y, vx: 0, vy: 0, tx: x, ty: y, think: 0, strike: 0, aim: 360, bottom, col,
    img: scene.add.image(x, y, key).setDepth(D - 2), pulse: 0,
  });
  const bots = [bot(true, RED, 'ah-mallet-red', 470, 1010), bot(false, BLUE, 'ah-mallet-blue', 330, T + 130)];
  let goalT = 0, still = 0, serveTo = 0;
  const shock: Array<{ x: number; y: number; t: number; col: number; max: number }> = [];

  const clampM = (m: Bot, x: number, y: number): [number, number] => [
    Phaser.Math.Clamp(x, L + MAL_R, R - MAL_R),
    Phaser.Math.Clamp(y, m.bottom ? MID + MAL_R : T + MAL_R, m.bottom ? B - MAL_R : MID - MAL_R),
  ];

  /** The bot's plan, worked out as the top player (own goal at T): the bottom bot sees the table turned. */
  const think = (m: Bot): void => {
    const f = m.bottom ? -1 : 1;
    const px = m.bottom ? 720 - p.x : p.x, py = m.bottom ? T + B - p.y : p.y;
    const pvx = p.vx * f, pvy = p.vy * f;
    const mx = m.bottom ? 720 - m.x : m.x, my = m.bottom ? T + B - m.y : m.y;
    const reach = MAL_R + PUCK_R;
    let tx: number, ty: number;
    if (py > MID - 4 || pvy > 300) {
      // the other half: guard the goal, shadowing the puck
      tx = 360 + (px - 360) * 0.45; ty = T + 130;
      m.aim = GOAL_L + 30 + Math.random() * (GOAL_R - GOAL_L - 60);
    } else if (pvy < -550) {
      // a shot coming: play goalie where it will cross
      const gy = T + 100, tHit = (gy - py) / pvy;
      tx = Phaser.Math.Clamp(px + pvx * tHit, GOAL_L - 40, GOAL_R + 40); ty = gy;
    } else if (py < T + reach - 6) {
      // pinned on the back rail: sweep it out sideways
      const out = px < 360 ? -1 : 1;
      tx = px - out * (reach + 10); ty = T + MAL_R + 60;
      if (Math.abs(mx - px) < reach + 14) { tx = px + out * 80; ty = py; m.strike = 0.2; }
    } else {
      // attack: get behind the puck on the line to a spot in the goal, then drive through it
      let dx = m.aim - px, dy = B + 20 - py;
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const ox = mx - px, oy = my - py, proj = ox * dx + oy * dy, lat = ox * -dy + oy * dx;
      if (py - dy * (reach + 26) < T + MAL_R + 2) { tx = px + dx * 80; ty = py + dy * 80; m.strike = 0.2; }
      else if (proj < -reach * 0.55 && Math.abs(lat) < 26) { tx = px + dx * 150; ty = py + dy * 150; m.strike = 0.28; }
      else if (proj > -reach * 0.2) {
        const side = lat >= 0 ? 1 : -1;
        tx = px - dy * side * (reach + 22) - dx * 24; ty = py + dx * side * (reach + 22) - dy * 24;
      } else { tx = px - dx * (reach + 26); ty = py - dy * (reach + 26); }
    }
    tx += (Math.random() - 0.5) * 24;
    m.tx = m.bottom ? 720 - tx : tx; m.ty = m.bottom ? T + B - ty : ty;
  };

  const steer = (m: Bot, dt: number): [number, number] => {
    m.think -= dt; m.strike = Math.max(0, m.strike - dt);
    if (m.think <= 0) { m.think = 0.1 + Math.random() * 0.08; think(m); }
    const maxSp = 1250 * (m.strike > 0 ? 1.5 : 1), acc = 11000 * (m.strike > 0 ? 1.5 : 1);
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), want = Math.min(maxSp, d * 9);
    let ax = (d > 0.5 ? (dx / d) * want : 0) - m.vx, ay = (d > 0.5 ? (dy / d) * want : 0) - m.vy;
    const la = Math.hypot(ax, ay), max = acc * dt;
    if (la > max) { ax *= max / la; ay *= max / la; }
    m.vx += ax; m.vy += ay;
    return clampM(m, m.x + m.vx * dt, m.y + m.vy * dt);
  };

  const wall = (speed: number, x: number, y: number): void => {
    if (speed > 520) { sparkCols = [VIOLET, 0xffffff, GOLD]; sparks.explode(Math.min(10, 3 + Math.round(speed / 200)), x, y); }
  };

  /** One sub-step of the puck against the rails, corners and posts (as PlayScene.stepPuck). */
  const stepPuck = (h: number): number => {
    p.x += p.vx * h; p.y += p.vy * h;
    const inMouth = p.x > GOAL_L && p.x < GOAL_R;
    if (inMouth && (p.y < T - 6 || p.y > B + 6)) return p.y < MID ? 1 : -1;
    if (p.x < L + PUCK_R) { p.x = L + PUCK_R; if (p.vx < 0) { wall(-p.vx, L, p.y); p.vx = -p.vx * WALL_E; p.vy *= WALL_SLIDE; } }
    if (p.x > R - PUCK_R) { p.x = R - PUCK_R; if (p.vx > 0) { wall(p.vx, R, p.y); p.vx = -p.vx * WALL_E; p.vy *= WALL_SLIDE; } }
    if (!inMouth) {
      if (p.y < T + PUCK_R) { p.y = T + PUCK_R; if (p.vy < 0) { wall(-p.vy, p.x, T); p.vy = -p.vy * WALL_E; p.vx *= WALL_SLIDE; } }
      if (p.y > B - PUCK_R) { p.y = B - PUCK_R; if (p.vy > 0) { wall(p.vy, p.x, B); p.vy = -p.vy * WALL_E; p.vx *= WALL_SLIDE; } }
    }
    for (let i = 0; i < 4; i++) {
      const gx = i & 1 ? GOAL_R : GOAL_L, gy = i < 2 ? T : B;
      const dx = p.x - gx, dy = p.y - gy, min = PUCK_R + POST_R, d = Math.hypot(dx, dy);
      if (d < min && d > 0) {
        const nx = dx / d, ny = dy / d;
        p.x = gx + nx * min; p.y = gy + ny * min;
        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) { p.vx -= (1 + WALL_E) * vn * nx; p.vy -= (1 + WALL_E) * vn * ny; }
      }
    }
    for (let i = 0; i < 4; i++) {
      const cx = i & 1 ? R - CR : L + CR, cy = i < 2 ? T + CR : B - CR;
      if (!((cx < 360 ? p.x < cx : p.x > cx) && (cy < MID ? p.y < cy : p.y > cy))) continue;
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy), max = CR - PUCK_R;
      if (d > max) {
        const nx = dx / d, ny = dy / d;
        p.x = cx + nx * max; p.y = cy + ny * max;
        const vn = p.vx * nx + p.vy * ny;
        if (vn > 0) { p.vx -= (1 + WALL_E) * vn * nx; p.vy -= (1 + WALL_E) * vn * ny; }
      }
    }
    return 0;
  };

  /** Mallet against puck, as PlayScene.collide: a moving mallet hits harder. */
  const collide = (m: Bot): void => {
    const dx = p.x - m.x, dy = p.y - m.y, min = PUCK_R + MAL_R, d2 = dx * dx + dy * dy;
    if (d2 >= min * min) return;
    const d = Math.sqrt(d2);
    const nx = d > 0.001 ? dx / d : 0, ny = d > 0.001 ? dy / d : (m.bottom ? -1 : 1);
    p.x = m.x + nx * min; p.y = m.y + ny * min;
    const rvx = p.vx - m.vx, rvy = p.vy - m.vy, vn = rvx * nx + rvy * ny;
    if (vn >= 0) return;
    p.vx = m.vx + rvx - (1 + MALLET_E) * vn * nx;
    p.vy = m.vy + rvy - (1 + MALLET_E) * vn * ny;
    const out = p.vx * nx + p.vy * ny;
    if (out < MIN_HIT) { p.vx += nx * (MIN_HIT - out); p.vy += ny * (MIN_HIT - out); }
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > MAX_PUCK) { p.vx *= MAX_PUCK / sp; p.vy *= MAX_PUCK / sp; }
    const hard = -vn > 950;
    sparkCols = [m.col, 0xffffff];
    sparks.explode(hard ? 14 : 5, p.x - nx * PUCK_R, p.y - ny * PUCK_R);
    if (hard) shock.push({ x: p.x - nx * PUCK_R, y: p.y - ny * PUCK_R, t: 0, col: m.col, max: 90 });
    m.pulse = Math.min(1, 0.4 + -vn / 1400);
  };

  const goal = (top: boolean): void => {
    const col = top ? RED : BLUE, gy = top ? T : B, gx = Phaser.Math.Clamp(p.x, GOAL_L + 20, GOAL_R - 20);
    sparkCols = [col, GOLD, 0xffffff];
    sparks.explode(40, gx, gy);
    shock.push({ x: gx, y: gy, t: 0, col, max: 220 });
    goalT = 1.6; serveTo = top ? 1 : 0;
    trail.stop();
  };

  const serve = (): void => {
    p.x = 360 + Phaser.Math.Between(-70, 70); p.y = serveTo === 0 ? MID + 170 : MID - 170;
    p.vx = Phaser.Math.Between(-60, 60); p.vy = 0; p.sc = 0; p.alpha = 1; still = 0;
    scene.tweens.add({ targets: p, sc: 1, duration: 380, ease: 'Back.easeOut' });
    trail.start();
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    if (goalT > 0) {
      // the puck slides on into the pocket and fades, then the next serve
      goalT -= dt;
      p.x += p.vx * dt * 0.25; p.y = Phaser.Math.Clamp(p.y + p.vy * dt * 0.25, T - 36, B + 36);
      p.alpha = Math.max(0, p.alpha - dt * 2);
      if (goalT <= 0) serve();
    }
    const ends = bots.map((m) => steer(m, dt));
    const moves = bots.map((m, i) => [ends[i][0] - m.x, ends[i][1] - m.y]);
    const travel = Math.max(...moves.map(([x, y]) => Math.hypot(x, y)), Math.hypot(p.vx, p.vy) * dt);
    const n = Phaser.Math.Clamp(Math.ceil(travel / STEP_PX), 2, 30), h = dt / n;
    const starts = bots.map((m) => [m.x, m.y]);
    bots.forEach((m, i) => { m.vx = moves[i][0] / dt; m.vy = moves[i][1] / dt; });
    for (let i = 1; i <= n; i++) {
      bots.forEach((m, k) => { m.x = starts[k][0] + moves[k][0] * (i / n); m.y = starts[k][1] + moves[k][1] * (i / n); });
      if (goalT > 0) continue;
      const g = stepPuck(h);
      if (g) { goal(g > 0); break; }
      for (const m of bots) collide(m);
      // a puck squeezed on a rail pushes the mallet back
      const bx = p.x, by = p.y;
      stepPuck(0);
      if (bx !== p.x || by !== p.y) {
        for (const m of bots) {
          const dx = m.x - p.x, dy = m.y - p.y, min = PUCK_R + MAL_R, d = Math.hypot(dx, dy);
          if (d < min - 0.5 && d > 0.001) [m.x, m.y] = clampM(m, p.x + (dx * min) / d, p.y + (dy * min) / d);
        }
      }
    }
    if (goalT <= 0) {
      const f = Math.exp(-FRICTION * dt);
      p.vx *= f; p.vy *= f;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp < 25 && Math.abs(p.y - MID) < PUCK_R + 4) p.vy += (p.y < MID ? -1 : 1) * 70 * dt;
      // a stalled rally starts again from the centre
      still = sp < 30 ? still + dt : 0;
      if (still > 3) { serveTo = p.y > MID ? 0 : 1; serve(); }
    }
    render(dt);
  };

  const render = (dt: number): void => {
    lo.clear(); hi.clear();
    const sp = Math.hypot(p.vx, p.vy);
    puckImg.setPosition(p.x, p.y).setScale(p.sc).setAlpha(p.alpha);
    glow.setPosition(p.x, p.y).setAlpha(p.alpha * Math.min(0.9, 0.12 + sp / 2600)).setScale(p.sc * (0.9 + sp / 2400));
    if (goalT <= 0 && sp > 760) {
      const ux = p.vx / sp, uy = p.vy / sp, len = Math.min(170, (sp - 700) * 0.14), a = Math.min(0.55, (sp - 760) / 1500);
      for (const o of [-16, 0, 16]) {
        const bx = p.x - ux * (PUCK_R + 4) - uy * o, by = p.y - uy * (PUCK_R + 4) + ux * o, l = o === 0 ? len : len * 0.6;
        lo.lineStyle(o === 0 ? 4 : 2.5, 0xffffff, a).lineBetween(bx, by, bx - ux * l, by - uy * l);
      }
    }
    for (const m of bots) {
      m.pulse = Math.max(0, m.pulse - dt * 4);
      m.img.setPosition(m.x, m.y).setScale(1 + 0.14 * m.pulse);
      if (m.pulse > 0) hi.lineStyle(6, m.col, m.pulse * 0.8).strokeCircle(m.x, m.y, MAL_R + 8 + (1 - m.pulse) * 26);
    }
    for (let i = shock.length - 1; i >= 0; i--) {
      const s = shock[i];
      s.t += dt;
      const k = s.t / 0.45;
      if (k >= 1) { shock.splice(i, 1); continue; }
      hi.lineStyle(10 * (1 - k) + 2, s.col, (1 - k) * 0.85).strokeCircle(s.x, s.y, 20 + s.max * Phaser.Math.Easing.Cubic.Out(k));
    }
  };

  adoptInto(scene, field.root, mark);
  render(0);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
