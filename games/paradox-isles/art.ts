// Generated textures: sky gradients, clouds, the goal pad, plates, the crank and slider knobs,
// sparkles, tile highlights. Drawn once on canvases (the first time a scene asks for them).
import Phaser from 'phaser';
import { HH, HW, VH } from './model';

const VH_PX = VH;

/** Sky colours per chapter: top, middle, horizon. */
export const SKIES: [string, string, string][] = [
  ['#7cc4f2', '#bfe3f7', '#ffe9c9'],   // Meadow: clear blue to a warm haze
  ['#f3a26b', '#f7c79a', '#c8b4e8'],   // Dunes: apricot to lilac dusk
  ['#25466f', '#4f7fae', '#a6e3e9'],   // Frost: deep blue to an icy glow
  ['#2fa9bf', '#9fe6df', '#fff0cc'],   // Lagoon: sea blue to a sunny sand haze
  ['#2a1d4e', '#86406c', '#f4a35e'],   // Ember: indigo night to a warm glow on the horizon
];

/** Accent colour per chapter (goal glow, sparkles, map). */
export const ACCENTS = [0xfff2a8, 0xffd27a, 0x9ff6ff, 0xb8fff0, 0xffc27a];

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

function diamond(c: CanvasRenderingContext2D, cx: number, cy: number, hw: number, hh: number): void {
  c.beginPath();
  c.moveTo(cx, cy - hh); c.lineTo(cx + hw, cy); c.lineTo(cx, cy + hh); c.lineTo(cx - hw, cy); c.closePath();
}

export function makeArt(scene: Phaser.Scene): void {
  SKIES.forEach((s, i) => canvasTex(scene, `pi-sky-${i}`, 4, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, s[0]); g.addColorStop(0.55, s[1]); g.addColorStop(1, s[2]);
    c.fillStyle = g; c.fillRect(0, 0, 4, 512);
  }));

  // three cloud shapes: overlapping soft puffs with a flat, slightly shaded base
  const puffs: [number, number, number][][] = [
    [[60, 70, 42], [110, 52, 52], [165, 68, 40], [205, 80, 28], [30, 84, 26]],
    [[50, 64, 34], [95, 50, 44], [140, 62, 36]],
    [[70, 70, 36], [120, 58, 46], [175, 72, 34], [225, 82, 22]],
  ];
  puffs.forEach((set, i) => canvasTex(scene, `pi-cloud-${i}`, 260, 120, (c) => {
    for (const [x, y, r] of set) {
      const g = c.createRadialGradient(x, y - r * 0.3, r * 0.2, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.98)'); g.addColorStop(0.75, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    const base = c.createLinearGradient(0, 70, 0, 110);
    base.addColorStop(0, 'rgba(210,225,245,0)'); base.addColorStop(1, 'rgba(190,205,235,0.35)');
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = base; c.fillRect(0, 60, 260, 60);
  }));

  canvasTex(scene, 'pi-glow', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });

  // the goal pad: a glowing ring laid on a top face (iso-squashed)
  canvasTex(scene, 'pi-pad', 112, 66, (c) => {
    c.save();
    c.translate(56, 33); c.scale(1, HH / HW);
    const g = c.createRadialGradient(0, 0, 4, 0, 0, 44);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(255,250,210,0.6)'); g.addColorStop(1, 'rgba(255,240,180,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 44, 0, Math.PI * 2); c.fill();
    c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.beginPath(); c.arc(0, 0, 30, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.beginPath(); c.arc(0, 0, 40, 0, Math.PI * 2); c.stroke();
    c.restore();
  });

  // pressure plate: a round stone disc with a rim, on the top face
  canvasTex(scene, 'pi-plate', 112, 66, (c) => {
    c.save();
    c.translate(56, 33); c.scale(1, HH / HW);
    c.fillStyle = 'rgba(40,40,60,0.35)'; c.beginPath(); c.arc(0, 6, 36, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d9d4cc'; c.beginPath(); c.arc(0, 0, 36, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 27, 0, Math.PI * 2); c.fill();
    c.lineWidth = 3; c.strokeStyle = '#8a8478'; c.beginPath(); c.arc(0, 0, 36, 0, Math.PI * 2); c.stroke();
    c.restore();
  });

  // a top-face diamond, white: tinted for the tap target, the hint path and the selection
  canvasTex(scene, 'pi-tile', 112, 66, (c) => {
    diamond(c, 56, 33, HW - 2, HH - 2);
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.fill();
    c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.stroke();
  });

  // the crank knob: a wooden wheel with a curved arrow (one turn per tap)
  canvasTex(scene, 'pi-crank', 104, 104, (c) => {
    knobBase(c, '#c98a4b', '#8a5526');
    c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.arc(52, 52, 24, -Math.PI * 0.9, Math.PI * 0.45); c.stroke();
    const a = Math.PI * 0.45, ex = 52 + Math.cos(a) * 24, ey = 52 + Math.sin(a) * 24;
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(ex - 13, ey - 2); c.lineTo(ex + 9, ey - 9); c.lineTo(ex + 4, ey + 13); c.closePath(); c.fill();
    c.fillStyle = '#5a3416'; c.beginPath(); c.arc(52, 52, 6, 0, Math.PI * 2); c.fill();
  });

  // the slider knob: a stone disc with arrows both ways along its axis (drawn vertical)
  canvasTex(scene, 'pi-slide', 104, 104, (c) => {
    knobBase(c, '#6fa8dc', '#2f5f8f');
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(52, 16); c.lineTo(70, 40); c.lineTo(34, 40); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(52, 88); c.lineTo(70, 64); c.lineTo(34, 64); c.closePath(); c.fill();
    c.fillRect(46, 38, 12, 28);
  });

  // the island turn: a compass rose disc
  canvasTex(scene, 'pi-turn', 104, 104, (c) => {
    knobBase(c, '#9b7fe0', '#5b3fa8');
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.arc(52, 52, 25, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
    c.beginPath(); c.arc(52, 52, 25, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    c.fillStyle = '#ffffff';
    const tip = (a: number, s: number) => {
      const x = 52 + Math.cos(a) * 25, y = 52 + Math.sin(a) * 25;
      c.beginPath(); c.moveTo(x + s * 10, y - 9); c.lineTo(x - s * 1, y + 11); c.lineTo(x - s * 12, y - 4); c.closePath(); c.fill();
    };
    tip(Math.PI * 0.85, 1); tip(Math.PI * 1.85, -1);
    c.beginPath(); c.arc(52, 52, 7, 0, Math.PI * 2); c.fill();
  });

  canvasTex(scene, 'pi-spark', 32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(16, 0); c.lineTo(18.5, 13.5); c.lineTo(32, 16); c.lineTo(18.5, 18.5); c.lineTo(16, 32); c.lineTo(13.5, 18.5); c.lineTo(0, 16); c.lineTo(13.5, 13.5); c.closePath(); c.fill();
  });

  // the seam glow along a join's shared edge (one top-face edge long)
  canvasTex(scene, 'pi-seam', 80, 16, (c) => {
    const g = c.createLinearGradient(0, 0, 80, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.2, 'rgba(255,255,255,0.9)'); g.addColorStop(0.8, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 6, 80, 4);
    const h = c.createLinearGradient(0, 0, 0, 16);
    h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(0.5, 'rgba(255,255,255,0.35)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'destination-over';
    c.fillStyle = h; c.fillRect(8, 0, 64, 16);
  });

  canvasTex(scene, 'pi-shadow', 80, 30, (c) => {
    const g = c.createRadialGradient(40, 15, 2, 40, 15, 38);
    g.addColorStop(0, 'rgba(20,30,60,0.45)'); g.addColorStop(1, 'rgba(20,30,60,0)');
    c.save(); c.scale(1, 15 / 38); c.translate(0, 0);
    c.fillStyle = g; c.beginPath(); c.arc(40, 38, 38, 0, Math.PI * 2); c.fill();
    c.restore();
  });

  // ladders: wooden rails and rungs laid on a block's right face (+x) or, mirrored, its left face;
  // the rails reach a little above the top edge (the texture's first 10 px)
  for (const side of ['r', 'l'] as const) canvasTex(scene, `pi-ladder-${side}`, 56, 106, (c) => {
    if (side === 'l') { c.translate(56, 0); c.scale(-1, 1); }
    const topY = (f: number) => 10 + HH * (1 - f);
    const rail = (f: number) => {
      const x = f * HW;
      c.beginPath(); c.moveTo(x, topY(f) - 9); c.lineTo(x, topY(f) + VH_PX); c.stroke();
    };
    const rungs = () => {
      for (const h of [0.14, 0.39, 0.64, 0.89]) {
        c.beginPath(); c.moveTo(0.2 * HW, topY(0.2) + h * VH_PX); c.lineTo(0.8 * HW, topY(0.8) + h * VH_PX); c.stroke();
      }
    };
    c.lineCap = 'round';
    c.strokeStyle = '#4a2a14'; c.lineWidth = 7; rungs();
    c.strokeStyle = '#c98a4b'; c.lineWidth = 4; rungs();
    c.strokeStyle = '#4a2a14'; c.lineWidth = 8; rail(0.2); rail(0.8);
    c.strokeStyle = '#e2a663'; c.lineWidth = 5; rail(0.2); rail(0.8);
    c.strokeStyle = 'rgba(255,240,200,0.6)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0.2 * HW - 1, topY(0.2) - 8); c.lineTo(0.2 * HW - 1, topY(0.2) + VH_PX); c.stroke();
  });

  // the totem's calm face: two eyes across the front edge of its head (one on each side face)
  canvasTex(scene, 'pi-eyes', 112, 44, (c) => {
    for (const [x, tilt] of [[30, 0.25], [82, -0.25]] as const) {
      c.save();
      c.translate(x, 18); c.rotate(tilt);
      c.fillStyle = 'rgba(30,20,40,0.35)'; c.beginPath(); c.ellipse(0, 2, 11, 13, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2b1d33'; c.beginPath(); c.ellipse(0, 2, 5.5, 7, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(-2, -1.5, 2.2, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    c.fillStyle = 'rgba(255,140,150,0.45)';
    c.beginPath(); c.ellipse(16, 34, 7, 4, 0.25, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(96, 34, 7, 4, -0.25, 0, Math.PI * 2); c.fill();
  });

  // padlock for locked levels on the map
  canvasTex(scene, 'pi-padlock', 64, 64, (c) => {
    c.strokeStyle = '#ffffff'; c.lineWidth = 7;
    c.beginPath(); c.arc(32, 26, 12, Math.PI, 0); c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.roundRect(14, 26, 36, 28, 6); c.fill();
    c.fillStyle = '#5b6a8a'; c.beginPath(); c.arc(32, 38, 4.5, 0, Math.PI * 2); c.fill(); c.fillRect(30, 39, 4, 9);
  });
}

function knobBase(c: CanvasRenderingContext2D, face: string, rim: string): void {
  c.fillStyle = 'rgba(20,30,60,0.35)'; c.beginPath(); c.arc(52, 56, 46, 0, Math.PI * 2); c.fill();
  const g = c.createLinearGradient(0, 8, 0, 96);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.12, face); g.addColorStop(1, rim);
  c.fillStyle = g; c.beginPath(); c.arc(52, 50, 44, 0, Math.PI * 2); c.fill();
  c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(52, 50, 42, 0, Math.PI * 2); c.stroke();
}
