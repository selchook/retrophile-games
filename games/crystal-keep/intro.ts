// Crystal Keep's boot intro (src/core/intro-kit.ts `sceneIntro`): the pine-wood map seen from above
// at a tilt, a dirt road winding to the crystal keep. A crystal tower rises from its build plot in
// a puff of dust, two little saucers glide down the road, the tower charges and lobs violet bolts
// that pop them into sparkles and gold coins, and the keep's crystal flares; then the Crystal Keep
// logo lands. Canvas 2D only, with the menu's own crystal painter (theme.ts).
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { gem, CRYSTAL, STONE, shade, css } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const BUILD = 1.0;                      // the tower rises
const SHOTS = [{ at: 1.7, hit: 2.05, ufo: 0 }, { at: 2.3, hit: 2.62, ufo: 1 }];
// the road in board units (0..1 across, 0..1 down) for a landscape board; portrait swaps the axes
const ROAD = [[-0.06, 0.24], [0.3, 0.24], [0.3, 0.74], [0.62, 0.74], [0.62, 0.42], [0.86, 0.42]];
const KEEP = [0.88, 0.42], PLOT = [0.46, 0.5];

type Pt = { x: number; y: number };

let woodCache: { key: string; cv: HTMLCanvasElement } | null = null;

/** A low-poly pine: two stacked cones on a stub, lit from the left. */
function pine(c: CanvasRenderingContext2D, x: number, y: number, s: number, tone: number): void {
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.beginPath(); c.ellipse(x + 4 * s, y, 15 * s, 6 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#5a3a22'; c.fillRect(x - 3 * s, y - 8 * s, 6 * s, 8 * s);
  const greens = [['#2f7a46', '#1e5a34'], ['#3a8a4e', '#24663a'], ['#28703f', '#18502c']][tone % 3];
  for (const [base, top, half] of [[y - 6 * s, y - 30 * s, 16], [y - 20 * s, y - 44 * s, 12]] as const) {
    c.fillStyle = greens[1];
    c.beginPath(); c.moveTo(x - half * s, base); c.lineTo(x, top); c.lineTo(x + half * s, base); c.closePath(); c.fill();
    c.fillStyle = greens[0];
    c.beginPath(); c.moveTo(x - half * s, base); c.lineTo(x, top); c.lineTo(x + 2 * s, base); c.closePath(); c.fill();
  }
}

/** A stone drum (a round tower body) standing on (x, y), `r` across and `hgt` tall. */
function drum(c: CanvasRenderingContext2D, x: number, y: number, r: number, hgt: number, col: number): void {
  const g = c.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, css(shade(col, 0.3))); g.addColorStop(0.55, css(col)); g.addColorStop(1, css(shade(col, -0.45)));
  c.fillStyle = g;
  c.beginPath(); c.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI); c.lineTo(x - r, y - hgt); c.ellipse(x, y - hgt, r, r * 0.42, 0, Math.PI, 0, true); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(20,10,30,0.35)'; c.lineWidth = Math.max(1, r * 0.04);
  for (let k = 1; k < 4; k++) { const yy = y - (hgt * k) / 4; c.beginPath(); c.ellipse(x, yy, r, r * 0.42, 0, 0.15, Math.PI - 0.15); c.stroke(); }
  c.fillStyle = css(shade(col, 0.15));
  c.beginPath(); c.ellipse(x, y - hgt, r, r * 0.42, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#140a24'; c.lineWidth = Math.max(1, r * 0.06); c.stroke();
}

/** A little saucer drone: a grey disc with blinking lights under a violet glass dome. */
function saucer(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, seed: number): void {
  c.fillStyle = 'rgba(190,240,255,0.55)';
  c.beginPath(); c.ellipse(x, y - 12 * s, 14 * s, 13 * s, 0, Math.PI, 0); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.beginPath(); c.ellipse(x - 5 * s, y - 17 * s, 4 * s, 3 * s, -0.5, 0, Math.PI * 2); c.fill();
  const g = c.createLinearGradient(0, y - 14 * s, 0, y + 6 * s);
  g.addColorStop(0, '#e6e8f0'); g.addColorStop(1, '#7a7f92');
  c.fillStyle = g;
  c.beginPath(); c.ellipse(x, y - 6 * s, 30 * s, 10 * s, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#2a2440'; c.lineWidth = 1.5 * s; c.stroke();
  for (let i = 0; i < 5; i++) {
    const on = Math.floor(t * 8 + i + seed) % 5 === 0;
    c.fillStyle = on ? '#ffe680' : '#5ad1ff';
    c.beginPath(); c.arc(x + (i - 2) * 11 * s, y - 4 * s + Math.abs(i - 2) * -1.5 * s, 2.6 * s, 0, Math.PI * 2); c.fill();
  }
}

/** A four-point sparkle. */
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s);
  c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

export const KEEP_INTRO = sceneIntro({
  background: '#163a28',
  dimColor: '10,8,22',
  scene(c, t, w, h, u) {
    const land = w > h;
    // the board's box on screen and how a board point maps into it
    const bx0 = w * 0.04, bw = w * 0.92;
    const by0 = land ? h * 0.12 : h * 0.16, bh = land ? h * 0.66 : h * 0.66;
    const at = (p: number[]): Pt => land ? { x: bx0 + p[0] * bw, y: by0 + p[1] * bh } : { x: bx0 + (1 - p[1]) * bw, y: by0 + p[0] * bh };
    const road = ROAD.map(at);
    const lens = road.slice(1).map((p, i) => Math.hypot(p.x - road[i].x, p.y - road[i].y));
    const total = lens.reduce((a, b) => a + b, 0);
    const along = (k: number): Pt => {
      let d = Math.max(0, Math.min(1, k)) * total;
      for (let i = 0; i < lens.length; i++) {
        if (d <= lens[i] || i === lens.length - 1) { const q = Math.min(1, d / lens[i]); return { x: lerp(road[i].x, road[i + 1].x, q), y: lerp(road[i].y, road[i + 1].y, q) }; }
        d -= lens[i];
      }
      return road[road.length - 1];
    };
    const rw = (land ? 58 : 64) * u;

    // the grass and the road, painted once per size
    const key = `${w}x${h}`;
    if (woodCache?.key !== key) {
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(w); cv.height = Math.ceil(h);
      const g = cv.getContext('2d')!;
      const grass = g.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.7);
      grass.addColorStop(0, '#3d7a4e'); grass.addColorStop(1, '#1d4a32');
      g.fillStyle = grass; g.fillRect(0, 0, w, h);
      const r = introRng(3);
      for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,200,120,0.08)' : 'rgba(0,30,10,0.12)'; g.beginPath(); g.ellipse(r() * w, r() * h, (6 + r() * 26) * u, (3 + r() * 10) * u, 0, 0, Math.PI * 2); g.fill(); }
      g.lineJoin = 'round'; g.lineCap = 'round';
      const stroke = (col: string, width: number, dy = 0) => {
        g.strokeStyle = col; g.lineWidth = width;
        g.beginPath(); road.forEach((p, i) => (i ? g.lineTo(p.x, p.y + dy) : g.moveTo(p.x, p.y + dy))); g.stroke();
      };
      stroke('rgba(0,0,0,0.25)', rw + 14 * u, 6 * u);
      stroke('#7a4426', rw + 10 * u);
      stroke('#b9733f', rw);
      stroke('#cf8a52', rw * 0.5);
      for (let i = 0; i < 70; i++) {
        const p = along(r());
        g.fillStyle = 'rgba(90,50,25,0.35)'; g.beginPath(); g.arc(p.x + (r() - 0.5) * rw * 0.7, p.y + (r() - 0.5) * rw * 0.7, (1.5 + r() * 2.5) * u, 0, Math.PI * 2); g.fill();
      }
      woodCache = { key, cv };
    }
    c.drawImage(woodCache.cv, 0, 0, w, h);

    // depth-sorted pieces: trees, rocks, the tower, the keep, the saucers
    const items: { y: number; draw: () => void }[] = [];
    const nearRoad = (q: Pt, d: number) => {
      for (let i = 0; i < road.length - 1; i++) {
        const a = road[i], b = road[i + 1], L2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
        const k = Math.max(0, Math.min(1, ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / L2));
        if (Math.hypot(q.x - (a.x + k * (b.x - a.x)), q.y - (a.y + k * (b.y - a.y))) < d) return true;
      }
      return false;
    };
    const keep = at(KEEP), plot = at(PLOT);
    const tr = introRng(19);
    for (let i = 0; i < 110; i++) {
      const q = { x: tr() * (w + 40 * u) - 20 * u, y: tr() * (h + 40 * u) - 10 * u };
      const s = (1.25 + tr() * 0.7) * u, tone = Math.floor(tr() * 3), rock = tr() < 0.12;
      if (nearRoad(q, rw * 0.75 + 22 * u) || Math.hypot(q.x - keep.x, q.y - keep.y) < 130 * u || Math.hypot(q.x - plot.x, q.y - plot.y) < 90 * u) continue;
      items.push({ y: q.y, draw: rock ? () => {
        c.fillStyle = '#6a6380'; c.beginPath(); c.ellipse(q.x, q.y - 4 * s, 12 * s, 8 * s, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#8a84a0'; c.beginPath(); c.ellipse(q.x - 3 * s, q.y - 7 * s, 6 * s, 4 * s, 0, 0, Math.PI * 2); c.fill();
      } : () => pine(c, q.x, q.y, s, tone) });
    }

    // the keep: a wide stone drum crowned with a cluster of crystals that flare at the end
    const flare = E.out(seg(t, 2.85, 3.2));
    items.push({ y: keep.y, draw: () => {
      const r = 80 * u;
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(keep.x + 8 * u, keep.y + 4 * u, r * 1.15, r * 0.5, 0, 0, Math.PI * 2); c.fill();
      drum(c, keep.x, keep.y, r, 74 * u, STONE);
      const top = keep.y - 74 * u;
      const pulse = 1 + 0.06 * Math.sin(t * 4) + 0.25 * flare * (1 - seg(t, 3.2, 4));
      gem(c, keep.x - 34 * u, top - 22 * u, 28 * u, 0x8fd8ff, false);
      gem(c, keep.x + 36 * u, top - 20 * u, 26 * u, 0xff8fd8, false);
      gem(c, keep.x, top - 56 * u * pulse, 52 * u * pulse, CRYSTAL, true);
      if (flare > 0) {
        c.save(); c.globalAlpha = 0.5 * flare;
        c.fillStyle = 'rgba(230,200,255,0.6)';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + t * 0.5, cx = keep.x, cy = top - 56 * u;
          c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a - 0.07) * 120 * u, cy + Math.sin(a - 0.07) * 120 * u); c.lineTo(cx + Math.cos(a + 0.07) * 120 * u, cy + Math.sin(a + 0.07) * 120 * u); c.closePath(); c.fill();
        }
        c.restore();
      }
    } });

    // the crystal tower rising out of its plot
    const rise = E.outBack(seg(t, BUILD, BUILD + 0.4));
    const towerTop = { x: plot.x, y: plot.y - 120 * u * rise - 34 * u };
    items.push({ y: plot.y, draw: () => {
      // the plot: a ring of stones, glowing before the build
      const glow = seg(t, 0.5, BUILD) * (1 - seg(t, BUILD, BUILD + 0.3));
      c.fillStyle = `rgba(197,140,255,${0.15 + 0.5 * glow})`;
      c.beginPath(); c.ellipse(plot.x, plot.y, 56 * u, 24 * u, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#a89cc0'; c.lineWidth = 3 * u; c.setLineDash([8 * u, 6 * u]); c.stroke(); c.setLineDash([]);
      if (rise <= 0) return;
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(plot.x + 6 * u, plot.y + 3 * u, 52 * u, 21 * u, 0, 0, Math.PI * 2); c.fill();
      drum(c, plot.x, plot.y, 42 * u, 120 * u * rise, 0x7a7394);
      // the battlements
      const ty = plot.y - 120 * u * rise;
      c.fillStyle = css(shade(STONE, 0.25));
      for (const dx of [-34, -12, 12, 34]) c.fillRect(plot.x + dx * u - 8 * u, ty - 18 * u + Math.abs(dx) * 0.15 * u, 16 * u, 16 * u);
      const charge = SHOTS.reduce((m, s) => Math.max(m, seg(t, s.at - 0.35, s.at) * (t < s.at ? 1 : 0)), 0);
      gem(c, towerTop.x, towerTop.y - 8 * u * Math.sin(t * 3) * 0.3, (30 + 12 * charge) * u, CRYSTAL, true);
    } });
    // the build's dust puff
    const puff = seg(t, BUILD + 0.05, BUILD + 0.7);
    if (puff > 0 && puff < 1) {
      const r = introRng(8);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, d = (40 + 50 * E.out(puff)) * u;
        c.fillStyle = `rgba(230,210,180,${0.6 * (1 - puff)})`;
        c.beginPath(); c.arc(plot.x + Math.cos(a) * d, plot.y + Math.sin(a) * d * 0.4 - 10 * u * puff, (10 + r() * 8) * u * (1 - puff * 0.5), 0, Math.PI * 2); c.fill();
      }
    }

    // the saucers glide down the road and bob
    const ufos = [0.0, -0.1].map((k0, i) => {
      const k = k0 + 0.16 * t;
      const p = along(k);
      return { p, k, i, bob: Math.sin(t * 5 + i * 2) * 5 * u, hit: SHOTS.find((s) => s.ufo === i)!.hit };
    });
    for (const f of ufos) {
      if (t >= f.hit || f.k < 0) continue;
      items.push({ y: f.p.y, draw: () => {
        c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(f.p.x, f.p.y + 6 * u, 32 * u, 11 * u, 0, 0, Math.PI * 2); c.fill();
        saucer(c, f.p.x, f.p.y - 50 * u + f.bob, 1.7 * u, t, f.i * 3);
      } });
    }
    items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());

    // the bolts: violet orbs lobbed from the tower's crystal, and the pops
    for (const s of SHOTS) {
      const f = ufos[s.ufo];
      const target = { x: f.p.x, y: f.p.y - 58 * u };
      const fly = seg(t, s.at, s.hit);
      if (fly > 0 && fly < 1) {
        const lift = 90 * u;
        for (let k = 6; k >= 0; k--) {
          const q = Math.max(0, fly - k * 0.04);
          const x = lerp(towerTop.x, target.x, q), y = lerp(towerTop.y, target.y, q) - Math.sin(Math.PI * q) * lift;
          c.fillStyle = k ? `rgba(197,140,255,${0.5 - k * 0.07})` : '#ffffff';
          c.beginPath(); c.arc(x, y, (k ? 16 - k * 1.4 : 11) * u, 0, Math.PI * 2); c.fill();
        }
      }
      const since = t - s.hit;
      if (since >= 0 && since < 1.4) {
        const fl = 1 - seg(since, 0, 0.3);
        if (fl > 0) {
          const g = c.createRadialGradient(target.x, target.y, 0, target.x, target.y, 120 * u);
          g.addColorStop(0, `rgba(255,240,255,${fl})`); g.addColorStop(0.4, `rgba(197,140,255,${0.6 * fl})`); g.addColorStop(1, 'rgba(197,140,255,0)');
          c.fillStyle = g; c.beginPath(); c.arc(target.x, target.y, 120 * u, 0, Math.PI * 2); c.fill();
        }
        const ring = seg(since, 0, 0.5);
        if (ring < 1) { c.strokeStyle = `rgba(230,200,255,${1 - ring})`; c.lineWidth = 4 * u; c.beginPath(); c.ellipse(target.x, target.y, 100 * u * E.out(ring), 48 * u * E.out(ring), 0, 0, Math.PI * 2); c.stroke(); }
        const r = introRng(31 + s.ufo);
        for (let i = 0; i < 14; i++) {
          const a = r() * Math.PI * 2, v = (70 + r() * 150) * u, life = 0.5 + r() * 0.5;
          if (since > life) continue;
          c.fillStyle = i % 2 ? '#ffffff' : '#e6c8ff';
          sparkle(c, target.x + Math.cos(a) * v * since, target.y + Math.sin(a) * v * since * 0.7, (10 + r() * 8) * u * (1 - since / life));
        }
        // gold coins hop out and spin
        for (let i = 0; i < 3; i++) {
          const life = 1.1;
          if (since > life) continue;
          const vx = (i - 1) * 50 * u, x = target.x + vx * since, y = target.y - (260 * since - 420 * since * since) * u;
          const spin = Math.abs(Math.cos(since * 12 + i));
          c.globalAlpha = 1 - seg(since, 0.8, life);
          c.fillStyle = '#b8860b'; c.beginPath(); c.ellipse(x, y, 14 * u * spin + 1, 14 * u, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffd27a'; c.beginPath(); c.ellipse(x, y, 10.5 * u * spin + 0.5, 10.5 * u, 0, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
        }
      }
    }
  },
});
