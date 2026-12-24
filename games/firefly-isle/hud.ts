// Firefly Isle: what the play screen shows over the island, painted ahead under the boot screen.
//   Chips: the score, the hearts and the day (core slots), the fireflies carried, the stones lit, and
//   the thing to do now. Landscape: one row and the goal under it; portrait: a second and a third row.
//   The little map (top right, under the pause button; a tap opens the big one): north up, the walker,
//   fireflies nearby, stones, camps and campers who want something.
//   In the world: the breath ring beside the walker (only while it is not full), what USE does here,
//   bubbles over the campers' heads, and a marker towards the stone, gate or camper to go to next.
//   Messages: a banner in the upper third and one line of text under it, one after the other.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, labelAt, fitWidth, glyphAtlas, GlyphText, hudChip, bake, inputMode, touchIconTexture,
  HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP, type Hud, type HudChip, type LabelStyle,
} from '@core';
import { THREE } from '@core/three';
import { STONE_COST, TREE_COST, HALF, C, N } from './defs';
import { MAP_PX, makeArt } from './art';
import { AMBER, INK, css } from './paint';
import { isleOf, landOf, type IsleView } from './view';
import { kitReady } from './kit';
import type { Sim } from './sim';

export const S_BANNER: LabelStyle = { size: 60, fill: ['#fffce6', '#ffe79a', '#ffb93a'], stroke: INK, strokeWidth: 10 };
export const S_LAST: LabelStyle = { size: 60, fill: ['#ffffff', '#ffd6c0', '#ff7a5a'], stroke: INK, strokeWidth: 10 };
export const S_SUB: LabelStyle = { size: 28, color: '#fff8e2', stroke: INK, strokeWidth: 6 };
export const S_PLACE: LabelStyle = { size: 46, fill: ['#ffffff', '#dff5d0', '#9fe08a'], stroke: INK, strokeWidth: 9 };
const S_TOAST: LabelStyle = { size: 25, color: '#fff8e2', stroke: INK, strokeWidth: 6 };
export const S_POP: LabelStyle = { size: 30, fill: ['#ffffff', '#fff0b0', '#ffc845'], stroke: INK, strokeWidth: 7 };
const S_DIST: LabelStyle = { size: 19, color: '#fff8e2', stroke: INK, strokeWidth: 5 };
const POP_GLYPHS = '0123456789+-−×/ m';

const TOASTS = [
  'm_first', 'm_five', 'm_high', 'm_rocks', 'm_swim', 'm_tired', 'm_animal', 'm_friend', 'm_bees', 'm_prick', 'm_boulder', 'm_fall', 'm_drown', 'm_acorn', 'm_chestHeart', 'm_chestFlies', 'm_rest',
  'm_allFarm', 'm_allSoup', 'm_dog', 'm_dogHome', 'm_go', 'm_late', 'm_reward', 'm_dusk', 'm_edge', 'm_needFlies', 'm_needStones', 'm_noTravel', 'm_horse', 'm_vent',
];

export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (const [k, ch] of [['fi-key-f', 'F'], ['fi-pad-x', 'X']] as const) bake(scene, k, 60, 60, (c) => {
    if (ch === 'X') { c.beginPath(); c.arc(30, 30, 25, 0, 6.3); } else { c.beginPath(); c.roundRect(5, 5, 50, 50, 11); }
    c.fillStyle = '#c9b48a'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    if (ch === 'X') { c.beginPath(); c.arc(30, 28, 20, 0, 6.3); } else { c.beginPath(); c.roundRect(10, 8, 40, 38, 8); }
    c.fillStyle = '#fffaf0'; c.fill(); c.fillStyle = INK; c.font = '800 30px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 30, 29);
  });
  for (let r = 0; r < 7; r++) labelTexture(scene, t('r' + r), S_PLACE);
  labelTexture(scene, t('newPlace'), S_SUB);
  for (const k of ['b_stone', 'b_win']) labelTexture(scene, t(k), S_BANNER);
  labelTexture(scene, t('b_last'), S_LAST);
  for (const k of ['b_lastSub', 'b_leaf', 'b_all', 'b_winSub']) labelTexture(scene, t(k), S_SUB);
  for (let n = 1; n <= 5; n++) labelTexture(scene, t('b_stones', { n }), S_SUB);
  for (const k of TOASTS) labelTexture(scene, t(k), S_TOAST);
  for (const k of ['m_pumpkin', 'm_shroom']) for (let n = 1; n < 5; n++) labelTexture(scene, t(k, { n }), S_TOAST);
  glyphAtlas(scene, S_POP, POP_GLYPHS); glyphAtlas(scene, S_DIST, POP_GLYPHS);
  // the island's ground and trees, once for the whole visit
  if (kitReady()) landOf();
}

/** Seconds as m:ss or s. */
const V3 = new THREE.Vector3();
export interface Target { x: number; y: number; z: number; icon: string }

export class PlayHud {
  readonly flies: HudChip; readonly stones: HudChip; readonly goal: HudChip;
  private prompt: HudChip; private promptKey = '';
  private mini: MiniMap;
  private ring: Phaser.GameObjects.Graphics; private ringA = 0;
  private marker: Phaser.GameObjects.Container; private markIcon: Phaser.GameObjects.Image; private markArrow: Phaser.GameObjects.Image; private markDist: GlyphText; private markA = 0; private dist = '';
  private danger: Phaser.GameObjects.Container; private dangerArrow: Phaser.GameObjects.Image; private dangerA = 0;
  private asks: Phaser.GameObjects.Image[] = [];
  private shown = { flies: -1, stones: -1, goal: '', day: '', hearts: -1, max: -1 };
  private bannerBox: Phaser.GameObjects.Container | null = null;
  private queue: string[] = []; private toastImg: Phaser.GameObjects.Image | null = null; private toastT = 0; private lastToast = '';
  private land = isLandscape();
  private on = true;

  constructor(private scene: Phaser.Scene, private hud: Hud, private view: IsleView, private touch: boolean, openMap: () => void) {
    this.flies = hudChip(scene, 0, HUD_ROW_Y, { icon: 'fi-fly', iconSize: 36, text: '0', minWidth: 92 });
    this.stones = hudChip(scene, 0, HUD_ROW_Y, { icon: 'fi-stone-lit', iconSize: 34, text: '0/6', minWidth: 104 });
    this.goal = hudChip(scene, HUD_MARGIN, this.land ? HUD_ROW2_Y : HUD_ROW2_Y + 64, { icon: 'fi-goal', iconSize: 30, text: '', size: 21 });
    this.prompt = hudChip(scene, scene.scale.width / 2, 0, { align: 'center', icon: 'fi-key-f', iconSize: 34, text: '', size: 23 });
    this.prompt.setVisible(false).setDepth(8800);
    this.mini = new MiniMap(scene, scene.scale.width - 90, this.land ? 200 : 218, view, openMap);
    this.ring = scene.add.graphics().setDepth(8700).setScrollFactor(0);
    this.markArrow = scene.add.image(0, 0, 'fi-point').setDisplaySize(26, 26);
    this.markIcon = scene.add.image(0, 0, 'fi-stone').setDisplaySize(46, 46);
    this.markDist = new GlyphText(scene, 0, 36, '', S_DIST, 0.5, POP_GLYPHS);
    this.marker = scene.add.container(0, 0, [this.markArrow, this.markIcon, this.markDist]).setDepth(8600).setScrollFactor(0).setAlpha(0);
    this.dangerArrow = scene.add.image(0, 0, 'fi-point').setDisplaySize(24, 24);
    this.danger = scene.add.container(0, 0, [this.dangerArrow, scene.add.image(0, 0, 'fi-rock').setDisplaySize(62, 62)]).setDepth(8650).setScrollFactor(0).setAlpha(0);
  }

  setVisible(v: boolean): void {
    if (v === this.on) return;
    this.on = v;
    for (const o of [this.flies, this.stones, this.goal]) o.setVisible(v);
    this.hud.setVisible(v); this.mini.setVisible(v);
    if (!v) { this.ring.clear(); this.prompt.setVisible(false); this.marker.setAlpha(0); this.danger.setAlpha(0); this.markA = this.dangerA = 0; this.asks.forEach((a) => a.setVisible(false)); }
    this.shown = { flies: -1, stones: -1, goal: '', day: '', hearts: -1, max: -1 };
  }

  // ---------------------------------------------------------------- where to go

  private objective(sim: Sim): { text: string; target: Target | null } {
    const is = sim.isle;
    if (sim.course) {
      const g = is.courses[sim.course.id].gates, q = g[sim.course.next];
      return { text: t('o_course', { n: sim.course.next, of: g.length, s: Math.ceil(sim.course.left) }), target: { x: q.x, y: q.y, z: q.z, icon: 'fi-point' } };
    }
    if (!sim.said.has('keeper1') && !sim.flies.size && !sim.stones.size) { const k = is.npcs[0]; return { text: t('o_talk'), target: { x: k.x, y: k.y + 2.6, z: k.z, icon: 'fi-ask' } }; }
    const near = <T extends { x: number; y: number; z: number }>(list: T[], ok: (o: T, n: number) => boolean): T | null => { let b: T | null = null, bd = 1e9; list.forEach((o, n) => { const d = Math.hypot(o.x - sim.x, o.z - sim.z); if (d < bd && ok(o, n)) { bd = d; b = o; } }); return b; };
    const stonesLeft = sim.stones.size < 6;
    if (stonesLeft && sim.carried >= STONE_COST) { const s = near(is.stones, (_s, n) => !sim.stones.has(n)); return { text: t('o_light'), target: s && { x: s.x, y: s.y + 4, z: s.z, icon: 'fi-stone' } }; }
    if (!stonesLeft && sim.carried >= TREE_COST) return { text: t('o_peak'), target: { x: is.tree.x, y: is.tree.y + 9, z: is.tree.z, icon: 'fi-tree' } };
    const give = near(is.npcs, (p) => !!p.task && sim.tasks[p.task] === 2);
    const f = give ?? near(is.flies, (q) => !sim.flies.has((q as unknown as { id: number }).id));
    return {
      text: stonesLeft ? t('o_collect', { n: sim.carried, of: STONE_COST }) : t('o_tree', { n: sim.carried, of: TREE_COST }),
      target: f && (give || Math.hypot(f.x - sim.x, f.z - sim.z) > 26) ? { x: f.x, y: f.y + (give ? 2.6 : 0.6), z: f.z, icon: give ? 'fi-give' : 'fi-fly' } : null,
    };
  }

  // ---------------------------------------------------------------- a frame

  update(dt: number, sim: Sim, quiet: boolean): void {
    this.runToasts(dt);
    if (!this.on) return;
    const sh = this.shown, s = this.scene;
    if (sim.carried !== sh.flies) { const more = sim.carried > sh.flies && sh.flies >= 0; sh.flies = sim.carried; this.flies.setText(String(sim.carried)); if (more) s.tweens.add({ targets: this.flies, scale: 1.14, duration: 110, yoyo: true }); }
    if (sim.stones.size !== sh.stones) { const more = sim.stones.size > sh.stones && sh.stones >= 0; sh.stones = sim.stones.size; this.stones.setText(sim.stones.size + '/6'); if (more) s.tweens.add({ targets: this.stones, scale: 1.2, duration: 160, yoyo: true }); }
    if (sim.hearts !== sh.hearts || sim.maxHearts !== sh.max) { sh.hearts = sim.hearts; sh.max = sim.maxHearts; this.hud.setLives(sim.hearts, sim.maxHearts); }
    const day = t('dayOf', { n: Math.min(sim.day, sim.tune.days), of: sim.tune.days }), icon = sim.night ? 'fi-moon' : 'fi-sun';
    if (day + icon !== sh.day) { sh.day = day + icon; this.hud.setRight(day, icon); }
    const o = this.objective(sim);
    if (o.text !== sh.goal) { sh.goal = o.text; this.goal.setText(o.text); }
    if (this.land) { this.flies.setAnchor(this.hud.scoreChip.right + HUD_GAP, HUD_ROW_Y, 'left'); this.stones.setAnchor(this.flies.right + HUD_GAP, HUD_ROW_Y, 'left'); } else { this.flies.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left'); this.stones.setAnchor(this.flies.right + HUD_GAP, HUD_ROW2_Y, 'left'); }
    this.mini.update(dt, sim, this.view.yaw, o.target);
    this.breath(dt, sim);
    this.doPrompt(sim, quiet);
    this.doBubbles(sim, quiet, quiet ? null : o.target);
    this.mark(dt, sim, quiet ? null : o.target);
    this.warn(dt, sim, quiet);
  }

  private at(x: number, y: number, z: number): { x: number; y: number; ok: boolean } {
    V3.set(x, y, z).project(this.view.w3.camera);
    const { width, height } = this.scene.scale;
    return { x: (V3.x * 0.5 + 0.5) * width, y: (0.5 - V3.y * 0.5) * height, ok: V3.z < 1 };
  }

  private breath(dt: number, sim: Sim): void {
    const k = sim.stamina / sim.maxStamina, show = k < 0.995;
    this.ringA = Phaser.Math.Clamp(this.ringA + (show ? dt * 8 : -dt * 3), 0, 1);
    const g = this.ring.clear();
    if (this.ringA <= 0) return;
    const h = this.view.hero, side = this.view.heading(1, 0), out = sim.mode === 'swim' ? 1.05 : 0.95, up = sim.mode === 'swim' ? 1.35 : 1.7, p = this.at(h.x + side.x * out, h.y + up, h.z + side.z * out), x = p.x + 16, y = p.y, a = this.ringA;
    const col = sim.tired || k < 0.25 ? (Math.sin(this.scene.time.now / 70) > 0 ? 0xff5a4a : 0xffa08a) : k < 0.5 ? 0xffc23c : 0x8ae05a;
    g.lineStyle(12, 0x0d2138, 0.85 * a).beginPath().arc(x, y, 18, 0, Math.PI * 2).strokePath();
    g.lineStyle(7, col, a).beginPath().arc(x, y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, k)).strokePath();
  }

  private promptText(sim: Sim): { text: string; ok: boolean } | null {
    const p = sim.prompt;
    if (!p) return null;
    switch (p.kind) {
      case 'light': return { text: p.ok ? t('p_light') : t('p_needFlies', { n: STONE_COST }), ok: p.ok };
      case 'tree': return { text: p.ok ? t('p_tree') : sim.stones.size < 6 ? t('p_needStones') : t('p_needFlies', { n: TREE_COST }), ok: p.ok };
      default: return { text: t('p_' + p.kind), ok: true };
    }
  }

  private doPrompt(sim: Sim, quiet: boolean): void {
    const q = quiet ? null : this.promptText(sim);
    if (!q) { if (this.prompt.visible) this.prompt.setVisible(false); this.promptKey = ''; return; }
    const icon = this.touch ? touchIconTexture(this.scene, 'use', 64) : inputMode() === 'gamepad' ? 'fi-pad-x' : 'fi-key-f', key = q.text + icon + q.ok;
    if (key !== this.promptKey) {
      this.promptKey = key;
      this.prompt.setIcon(icon, undefined, 34).setText(q.text);
      this.prompt.setTextColor(q.ok ? '#fff8e2' : '#ffc2a0');
      this.prompt.setVisible(true).setScale(0.7);
      this.scene.tweens.killTweensOf(this.prompt);
      this.scene.tweens.add({ targets: this.prompt, scale: 1, duration: 160, ease: 'Back.easeOut' });
    }
    const h = this.view.hero, p = this.at(h.x, h.y - (sim.mode === 'canoe' ? 1 : 0.1), h.z), { width, height } = this.scene.scale;
    this.prompt.setAnchor(width / 2, Math.min(height - (this.land ? 60 : 330), p.y + 52), 'center');
  }

  private doBubbles(sim: Sim, quiet: boolean, goal: Target | null): void {
    const list = quiet ? [] : this.view.things.bubbles(sim, sim.x, sim.z);
    let u = 0;
    for (const b of list) {
      const p = this.at(b.x, b.y, b.z);
      if (goal && this.markA > 0.4 && goal.x === b.x && goal.z === b.z) continue; // the marker shows the same sign
      if (!p.ok || (this.bannerBox && Math.abs(p.x - this.bannerBox.x) < 300 && Math.abs(p.y - this.bannerBox.y) < 80)) continue;
      const im = this.asks[u] ?? (this.asks[u] = this.scene.add.image(0, 0, 'fi-ask').setDepth(8500).setScrollFactor(0).setOrigin(0.5, 0.95));
      u++;
      const d = Math.hypot(b.x - sim.x, b.z - sim.z), k = Phaser.Math.Clamp(9 / Math.max(6, d + 3), 0.34, 0.86);
      im.setTexture(b.kind === '!' ? 'fi-ask' : 'fi-give').setVisible(true).setPosition(p.x, p.y + Math.sin(this.scene.time.now / 260 + b.n) * 4).setScale(k);
    }
    for (; u < this.asks.length; u++) this.asks[u].setVisible(false);
  }

  private mark(dt: number, sim: Sim, tg: Target | null): void {
    const { width, height } = this.scene.scale;
    const d = tg ? Math.hypot(tg.x - sim.x, tg.z - sim.z) : 0, b = this.bannerBox, m = this.marker, under = !!b && Math.abs(m.x - b.x) < 330 && m.y > b.y - 100 && m.y < b.y + 110;
    const show = !!tg && !under && d > (tg.icon === 'fi-point' ? 3 : 11);
    this.markA = Phaser.Math.Clamp(this.markA + (show ? dt * 5 : -dt * 6), 0, 1);
    this.marker.setAlpha(this.markA * 0.95);
    if (!tg) return;
    const p = this.at(tg.x, tg.y, tg.z), cx = width / 2, cy = height * 0.46, rx = width / 2 - (this.land ? 190 : 80), ry = this.land ? height * 0.3 : height * 0.26;
    let dx = p.x - cx, dy = p.y - cy;
    if (!p.ok) { dx = -dx; dy = Math.abs(dy) + height * 0.3; }
    const k = Math.hypot(dx / rx, dy / ry), out = !p.ok || k > 1;
    let x = out ? cx + dx / k : p.x, y = out ? cy + dy / k : p.y - 24;
    // never over the walker's feet, where the prompt is: a goal behind sits at the side
    if (out && y > height * 0.6) { y = height * 0.6; x = cx + (dx < 0 ? -rx : rx); }
    this.marker.setPosition(x, y);
    if (this.markIcon.texture.key !== tg.icon) this.markIcon.setTexture(tg.icon).setDisplaySize(tg.icon === 'fi-ask' || tg.icon === 'fi-give' ? 40 : 46, 46);
    const a = Math.atan2(dy, dx) || 0;
    this.markArrow.setVisible(out).setPosition(Math.cos(a) * 40, Math.sin(a) * 40).setRotation(a + Math.PI / 2);
    const s = Math.round(d) + ' m';
    if (s !== this.dist) { this.dist = s; this.markDist.setText(s); }
  }

  /** A sign for a rock that is coming the walker's way, until the rock itself is in full view. */
  private warn(dt: number, sim: Sim, quiet: boolean): void {
    const o = quiet ? null : sim.rocks.threat(sim.x, sim.y, sim.z), { width, height } = this.scene.scale, p = o && this.at(o.x, o.y, o.z);
    const seen = !!o && !!p && o.st === 'roll' && p.ok && p.x > 20 && p.x < width - 20 && p.y > (this.land ? 76 : 200) && p.y < height;
    this.dangerA = Phaser.Math.Clamp(this.dangerA + (o && !seen ? dt * 7 : -dt * 4), 0, 1);
    const near = o ? Phaser.Math.Clamp(1.2 - Math.hypot(o.x - sim.x, o.z - sim.z) / 34, 0.2, 1) : 0.4;
    this.danger.setAlpha(this.dangerA).setScale(this.dangerA * (0.92 + 0.13 * Math.sin(this.scene.time.now / (o && o.st === 'roll' ? 70 : 120)) * near));
    if (!o || !p || seen) return;
    const top = this.land ? 118 : 262, side = this.land ? 200 : 60, low = height * 0.56;
    let x = p.x, y = p.y - 60;
    if (!p.ok) { x = width - x; y = low; if (Math.abs(x - width / 2) < width * 0.3) x = x < width / 2 ? side : width - side; }
    const qx = Phaser.Math.Clamp(x, side, width - side), qy = Phaser.Math.Clamp(y, top, low), out = !p.ok || qx !== x || qy !== y, a = Math.atan2(y - qy, x - qx);
    this.danger.setPosition(qx, qy);
    this.dangerArrow.setVisible(out).setPosition(Math.cos(a) * 43, Math.sin(a) * 43).setRotation(a + Math.PI / 2);
  }

  // ---------------------------------------------------------------- words

  /** A big line (and a smaller one under it) in the upper third. */
  banner(text: string, style: LabelStyle, sub?: string, ms = 1900, y?: number): void {
    const s = this.scene, { width, height } = s.scale, room = width - (this.land ? 420 : 60);
    this.bannerBox?.destroy();
    const items: Phaser.GameObjects.Image[] = [fitWidth(labelAt(s, 0, 0, text, style), room)];
    if (sub) items.push(fitWidth(labelAt(s, 0, 52, sub, S_SUB), room));
    const box = this.bannerBox = s.add.container(width / 2, y ?? (this.land ? 178 : 372), items).setDepth(9200).setScrollFactor(0).setAlpha(0).setScale(0.7);
    s.tweens.add({ targets: box, alpha: 1, scale: 1, duration: 260, ease: 'Back.easeOut' });
    s.tweens.add({ targets: box, alpha: 0, y: box.y - 24, delay: ms, duration: 380, onComplete: () => { box.destroy(); if (this.bannerBox === box) this.bannerBox = null; } });
    void height;
  }

  /** One line of text; several wait their turn. `now`: it takes the place of the one on screen. */
  say(key: string, vars?: Record<string, string | number>, now = false): void {
    const text = t(key, vars);
    if (text === this.lastToast && this.toastT > 0) return;
    if (now) { this.queue.length = 0; this.toastT = Math.min(this.toastT, 0.01); }
    if (this.queue.length < 3 && !this.queue.includes(text)) this.queue.push(text);
  }

  private runToasts(dt: number): void {
    this.toastT -= dt;
    if (this.toastT > 0 || !this.queue.length) return;
    const s = this.scene, { width, height } = s.scale, text = this.queue.shift()!;
    const old = this.toastImg;
    if (old) s.tweens.add({ targets: old, alpha: 0, duration: 120, onComplete: () => old.destroy() });
    const im = this.toastImg = fitWidth(labelAt(s, width / 2, this.land ? 268 : 300, text, S_TOAST), width - 40).setDepth(9150).setScrollFactor(0).setAlpha(0);
    this.lastToast = text;
    this.toastT = 1.5 + text.length * 0.032;
    const k = im.scale;
    im.setScale(k * 0.8);
    s.tweens.add({ targets: im, alpha: 1, scale: k, duration: 180, ease: 'Back.easeOut' });
    s.tweens.add({ targets: im, alpha: 0, delay: this.toastT * 1000 + 700, duration: 300, onComplete: () => { im.destroy(); if (this.toastImg === im) this.toastImg = null; } });
  }

  /** A number floating up from a place in the world. */
  pop(text: string, x: number, y: number, z: number, dy = 0): void {
    const p = this.at(x, y, z), s = this.scene;
    if (!p.ok) return;
    const g = new GlyphText(s, p.x, p.y - 20 + dy, text, S_POP, 0.5, POP_GLYPHS).setDepth(8900).setScrollFactor(0).setScale(0.5);
    s.add.existing(g);
    s.tweens.add({ targets: g, scale: 1, duration: 160, ease: 'Back.easeOut' });
    s.tweens.add({ targets: g, y: g.y - 58, alpha: 0, delay: 420, duration: 520, ease: 'Quad.easeIn', onComplete: () => g.destroy() });
  }

  hitsMap(x: number, y: number): boolean { return this.on && this.mini.hits(x, y); }
}

// ------------------------------------------------------------------ the little map

const FACE = 120, SPAN = 104, PXM = MAP_PX / (N * C), ZOOM = FACE / (SPAN * PXM);

class MiniMap {
  private root: Phaser.GameObjects.Container; private map: Phaser.GameObjects.Image; private dots: Phaser.GameObjects.Image[] = []; private me: Phaser.GameObjects.Image; private eye: Phaser.GameObjects.Triangle;
  private pins: Phaser.GameObjects.Container; private t = 0;
  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, private view: IsleView, open: () => void) {
    const sea = scene.add.image(0, 0, 'fi-sea').setDisplaySize(FACE, FACE);
    this.map = scene.add.image(0, 0, 'fi-map').setOrigin(0).setScale(ZOOM);
    this.pins = scene.add.container(0, 0);
    this.eye = scene.add.triangle(0, 0, 0, 0, -26, -44, 26, -44, 0xffffff, 0.28).setOrigin(0, 0);
    this.me = scene.add.image(0, 0, 'fi-me').setDisplaySize(26, 26);
    const frame = scene.add.image(0, 0, 'fi-mini');
    this.root = scene.add.container(x, y, [sea, this.map, this.pins, this.eye, this.me, frame]).setDepth(9000).setScrollFactor(0);
    frame.setInteractive({ useHandCursor: true }).on('pointerup', open);
  }
  setVisible(v: boolean): void { this.root.setVisible(v); }
  hits(x: number, y: number): boolean { return this.root.visible && Math.abs(x - this.x) < 78 && Math.abs(y - this.y) < 78; }

  update(dt: number, sim: Sim, yaw: number, goal: Target | null): void {
    // the window of the map round the walker
    const ux = (sim.x + HALF) * PXM, uz = (sim.z + HALF) * PXM, r = (SPAN * PXM) / 2;
    const x0 = Math.max(0, ux - r), y0 = Math.max(0, uz - r), x1 = Math.min(MAP_PX, ux + r), y1 = Math.min(MAP_PX, uz + r);
    this.map.setCrop(x0, y0, x1 - x0, y1 - y0).setPosition(-ux * ZOOM, -uz * ZOOM);
    this.me.setRotation(Math.PI - sim.yaw); this.eye.setRotation(Math.PI - yaw);
    if ((this.t -= dt) > 0) return;
    this.t = 0.12;
    let u = 0;
    const lim = SPAN / 2 - 4, pin = (x: number, z: number, key: string, size: number, edge = false): void => {
      let dx = x - sim.x, dz = z - sim.z;
      const m = Math.max(Math.abs(dx), Math.abs(dz));
      if (m > lim) { if (!edge) return; dx *= lim / m; dz *= lim / m; }
      let im = this.dots[u];
      if (!im) { im = this.view.w3 && this.pins.scene.add.image(0, 0, key); this.dots[u] = im; this.pins.add(im); }
      u++;
      im.setVisible(true).setTexture(key).setDisplaySize(size, size).setPosition(dx * PXM * ZOOM, dz * PXM * ZOOM).setAlpha(m > lim ? 0.85 : 1);
    };
    const is = sim.isle;
    for (const f of is.flies) if (!sim.flies.has(f.id)) pin(f.x, f.z, 'fi-dot', 22);
    is.camps.forEach((c) => pin(c.x, c.z, 'fi-tent', 20));
    is.npcs.forEach((p) => { const s = p.task ? sim.tasks[p.task] : 3; if (s === 0 || s === 2) pin(p.x, p.z, s ? 'fi-give' : 'fi-ask', 20); });
    const full = sim.carried >= STONE_COST;
    is.stones.forEach((s, n) => pin(s.x, s.z, sim.stones.has(n) ? 'fi-stone-lit' : 'fi-stone', 24, full && goal?.x === s.x && goal.z === s.z));
    pin(is.tree.x, is.tree.z, 'fi-tree', 28, sim.stones.size === 6);
    for (; u < this.dots.length; u++) this.dots[u].setVisible(false);
  }
}

/** The island as data, for screens that place pins on the big map. */
export const isle = isleOf;
export const AMBER_CSS = css(AMBER);
