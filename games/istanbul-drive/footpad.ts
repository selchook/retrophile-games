// Istanbul Drive: the controls of the player on foot. Keys and a pad's stick walk where the camera looks from, a mouse held down (or a
// thumb on the right half of the screen, or the right stick) looks about; on touch a stick rises under the left thumb, with icons to run, to
// jump and to get back in (or to sit down, before a bench). The button that gets out of the car lives here too.
import Phaser from 'phaser';
import { padAxes, TouchFace, type Controls } from '@core';
import type { Want } from './onfoot';

const REACH = 74, D = 9100;
export class FootPad {
  readonly want: Want = { x: 0, z: 0, run: false }; private stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }; private look = { id: -1, x: 0, y: 0, dx: 0, dy: 0 }; private base: Phaser.GameObjects.Arc; private knob: Phaser.GameObjects.Arc; private runner: TouchFace | null = null; private door: TouchFace | null = null; private hopper: TouchFace | null = null; /** Asked to jump since the last look. */ private hops = false; private hopping = -1; private running = false; private on = false; /** Pressed since the last look: get out or in. */ private asked = false; private held = -1; private keys: Record<'shift' | 'space' | 'q' | 'e', Phaser.Input.Keyboard.Key>;
  constructor(readonly s: Phaser.Scene, readonly touch: boolean) {
    this.base = s.add.circle(0, 0, 84, 0x0a0503, 0.30).setStrokeStyle(4, 0xffffff, 0.55).setScrollFactor(0).setDepth(D).setVisible(false); this.knob = s.add.circle(0, 0, 38, 0xffffff, 0.75).setScrollFactor(0).setDepth(D + 1).setVisible(false);
    if (touch) { this.runner = new TouchFace(s, 1176, 604, { icon: 'dash', radius: 66, depth: D }); this.door = new TouchFace(s, 1040, 634, { icon: 'drive', radius: 50, depth: D }); this.hopper = new TouchFace(s, 1204, 446, { icon: 'jump', radius: 54, depth: D }); this.hopper.setVisible(false); this.runner.setVisible(false); this.door.setVisible(false); }
    const kb = s.input.keyboard!; this.keys = { shift: kb.addKey('SHIFT', false), space: kb.addKey('SPACE', false), q: kb.addKey('Q', false), e: kb.addKey('E', false) };
    s.input.addPointer(2); s.input.on('pointerdown', this.down, this); s.input.on('pointermove', this.move, this); s.input.on('pointerup', this.up, this); s.input.on('pointerupoutside', this.up, this);
  }
  /** On foot, or at the wheel. */
  walk(on: boolean): void { this.on = on; this.stick.id = this.look.id = -1; this.running = false; this.want.x = this.want.z = 0; this.want.run = false; this.base.setVisible(false); this.knob.setVisible(false); this.runner?.setVisible(on).setHeld(false); this.hopper?.setVisible(on).setHeld(false); this.hops = false; Phaser.Input.Keyboard.JustDown(this.keys.space); if (this.door && on) this.door.setIcon('drive').setPosition(1040, 634); }
  /** The button by the wheel that gets out (the car stands) or back in (it is near), or sits down and gets up; none while neither makes sense. */
  offer(way: 'out' | 'in' | 'sit' | null): void { const d = this.door; if (!d) return; if (way === 'out') d.setIcon('walk').setPosition(1118, 164 + 100); else if (way) d.setIcon(way === 'in' ? 'drive' : 'sit').setPosition(1040, 634); d.setVisible(!!way); }
  /** Asked to get out or in since the last time? */
  take(): boolean { const a = this.asked; this.asked = false; return a; }
  /** Asked to jump since the last time? */
  hop(): boolean { const a = this.hops; this.hops = false; return a; }
  private down(p: Phaser.Input.Pointer, over: unknown[]): void {
    const { x, y } = p, d = this.door; if (d?.root.visible && Math.hypot(x - d.x, y - d.y) < d.radius + 12) { d.setHeld(true); this.held = p.id; this.asked = true; return; } if (!this.on || over?.length) return; const j = this.hopper; if (j?.root.visible && Math.hypot(x - j.x, y - j.y) < j.radius + 10) { j.setHeld(true); this.hopping = p.id; this.hops = true; return; } const r = this.runner; if (r && Math.hypot(x - r.x, y - r.y) < r.radius + 12) { this.running = !this.running; r.setHeld(this.running); return; } if (x > 1160 && y < 120) return;
    if (this.touch && x < 600 && this.stick.id < 0) { this.stick = { id: p.id, ox: x, oy: y, x, y }; this.base.setPosition(x, y).setVisible(true); this.knob.setPosition(x, y).setVisible(true); } else if (this.look.id < 0) this.look = { id: p.id, x, y, dx: this.look.dx, dy: this.look.dy };
  }
  private move(p: Phaser.Input.Pointer): void { const { x, y } = p, s = this.stick, l = this.look; if (p.id === s.id) { const dx = x - s.ox, dy = y - s.oy, d = Math.hypot(dx, dy), k = Math.min(1, REACH / (d || 1)); s.x = s.ox + dx * k; s.y = s.oy + dy * k; this.knob.setPosition(s.x, s.y); } else if (p.id === l.id) { l.dx += x - l.x; l.dy += y - l.y; l.x = x; l.y = y; } }
  private up(p: Phaser.Input.Pointer): void { if (p.id === this.hopping) { this.hopping = -1; this.hopper?.setHeld(false); } if (p.id === this.held) { this.held = -1; this.door?.setHeld(false); } if (p.id === this.stick.id) { this.stick.id = -1; this.base.setVisible(false); this.knob.setVisible(false); } if (p.id === this.look.id) this.look.id = -1; }
  /** What the hands want, for a camera that looks that way; turn: how far the view is moved (radians left, down). */
  read(dt: number, yaw: number, k: Controls, turn: (x: number, y: number) => void): Want {
    const pad = padAxes(), s = this.stick, w = this.want; let ax = k.axisX, ay = -k.axisY; if (s.id >= 0) { ax = (s.x - s.ox) / REACH; ay = -(s.y - s.oy) / REACH; } else if (Math.hypot(pad.lx, pad.ly) > 0.15) { ax = pad.lx; ay = -pad.ly; } const l = Math.hypot(ax, ay); if (l > 1) { ax /= l; ay /= l; }
    const S = Math.sin(yaw), C = Math.cos(yaw); w.x = S * ay - C * ax; w.z = C * ay + S * ax; if (l < 0.1 && this.running && s.id < 0 && this.touch) { this.running = false; this.runner?.setHeld(false); } if (Phaser.Input.Keyboard.JustDown(this.keys.space)) this.hops = true; w.run = this.keys.shift.isDown || this.running || pad.rt > 0.4;
    const g = this.look, m = this.touch ? 0.0062 : 0.0052; let tx = -g.dx * m - pad.rx * dt * 2.7, ty = g.dy * m * 0.8 + pad.ry * dt * 1.8; g.dx = g.dy = 0; if (this.keys.q.isDown) tx += dt * 2.1; if (this.keys.e.isDown) tx -= dt * 2.1; turn(tx, ty); return w;
  }
}
