// The shared choreography of the games' own intros (src/core/game-intro.ts), so a game only paints
// its world. `sceneIntro()` plays, over the game's scene:
//
//   0.0–1.4 s  the Ayvago Games lockup large in the middle over a darkened scene, which comes up
//              as the lockup glides down to the foot of the screen (where it stays, with the
//              loading bar under it);
//   ~1.0–3.3 s the game's own story beat (the scene painter's job: a race start, a ship's first
//              shot, a ball rolling to the hole ...);
//   3.3 s →    the scene dims, the game's themed logo (the menu's, emblem included) slams in and
//              a shine runs across its letters; it holds to the end.
//
// The scene painter gets the time, the box in CSS pixels and `u`, a design unit (1 on a 1280×720
// landscape screen; on an upright phone the box is about 720 units wide), and draws a whole frame
// on a 2D canvas. It runs while the game preloads, so it draws with canvas calls only: no Phaser,
// no three.js, no loaded images (a few small sprites it paints itself and caches are fine).
import { introEase as E, introSeg as seg, type BrandPlace, type GameIntro, type IntroKit } from './game-intro';

/** The design unit of a `w` × `h` box: 1 on a 1280×720 landscape screen, ~1 per 720 px across an upright phone. */
export const introUnit = (w: number, h: number): number => Math.min(w / (w > h ? 1280 : 720), h / 720);

/**
 * A small seeded random generator (the same frame every time, so nothing flickers). Its first value is
 * about `seed × 7.8e-6`, so for a one-off pick per seed use a large seed or draw a value first.
 */
export function introRng(seed: number): () => number {
  let s = (seed >>> 0) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** The lockup in the middle from the start, gliding down to the foot of the screen between `settle` and `settle + 0.5` s. */
export function openingBrand(settle = 0.95): (t: number, w: number, h: number) => BrandPlace {
  return (t, w, h) => {
    const u = introUnit(w, h);
    const big = Math.min(w * 0.62, 560 * u), small = Math.min(w * 0.3, 250 * u);
    const m = E.inOut(seg(t, settle, settle + 0.5));
    return {
      x: w / 2,
      y: lerp(h * 0.48, h - small * 0.26 - 26 * u, m),
      width: lerp(big, small, m),
      alpha: E.out(seg(t, 0.1, 0.5)),
    };
  };
}

let shineCanvas: HTMLCanvasElement | null = null;

export interface LogoSlam {
  /** When the logo starts to land (s). */
  at: number;
  /** Its centre (CSS px). */
  x: number;
  y: number;
  /** Its largest size (CSS px) and the font size it is set at. */
  maxW: number;
  maxH: number;
  size: number;
  /** The scale it lands from (default 1.7). */
  from?: number;
  /** When the shine runs (default `at + 0.55`); null for none. */
  shineAt?: number | null;
}

/** The game's themed logo landing at `o.at` with an overshoot, then a shine across its letters. */
export function drawLogoSlam(c: CanvasRenderingContext2D, t: number, kit: IntroKit, o: LogoSlam): void {
  const p = seg(t, o.at, o.at + 0.45);
  if (p <= 0) return;
  const L = kit.logo(o.maxW * kit.dpr, o.size * kit.dpr, o.maxH * kit.dpr);
  if (!L) return;
  const k = lerp(o.from ?? 1.7, 1, E.outBack(p)) / kit.dpr;
  const lw = L.canvas.width * k, lh = L.canvas.height * k;
  c.save();
  c.globalAlpha = Math.min(1, p * 2.5);
  c.drawImage(L.canvas, o.x - lw / 2, o.y - lh / 2, lw, lh);
  const s0 = o.shineAt === undefined ? o.at + 0.55 : o.shineAt;
  const sh = s0 === null ? 0 : seg(t, s0, s0 + 0.5);
  if (sh > 0 && sh < 1) {
    shineCanvas ??= document.createElement('canvas');
    const s = shineCanvas;
    s.width = L.letters.width; s.height = L.letters.height;
    const sc = s.getContext('2d')!;
    sc.drawImage(L.letters, 0, 0);
    sc.globalCompositeOperation = 'source-in';
    const bx = lerp(-0.3, 1.3, E.inOut(sh)) * s.width;
    const band = sc.createLinearGradient(bx - s.width * 0.12, 0, bx + s.width * 0.12, s.height);
    band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.5, 'rgba(255,255,255,0.85)'); band.addColorStop(1, 'rgba(255,255,255,0)');
    sc.fillStyle = band; sc.fillRect(0, 0, s.width, s.height);
    c.drawImage(s, o.x - lw / 2, o.y - lh / 2, lw, lh);
  }
  c.restore();
}

/** A soft darkening at the foot of the screen, under the Ayvago lockup and the loading bar. */
export function introFoot(c: CanvasRenderingContext2D, w: number, h: number, u: number, alpha = 0.7, color = '10,12,16'): void {
  const g = c.createLinearGradient(0, h - 160 * u, 0, h);
  g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(1, `rgba(${color},${alpha})`);
  c.fillStyle = g;
  c.fillRect(-20, h - 160 * u, w + 40, 160 * u + 20);
}

export interface SceneIntroOptions {
  /** The page colour behind the intro (also while it waits for the fonts). */
  background: string;
  /**
   * Paints the game's world and its story beat for time `t` (s) into the `w` × `h` box; `u` is
   * the design unit (`introUnit`). The core draws the opening dark, the dim, the logo, the Ayvago
   * lockup and the loading bar over it.
   */
  scene: (c: CanvasRenderingContext2D, t: number, w: number, h: number, u: number, kit: IntroKit) => void;
  /** Length (default 5.3 s). */
  duration?: number;
  /** When the logo lands (default 3.3 s). */
  logoAt?: number;
  /** The logo's centre height as a share of the screen (default 0.44) and its largest height (default 0.58). */
  logoY?: number;
  logoMaxH?: number;
  /** The darkening under the logo (default 0.45; 0 for none) and its colour as "r,g,b" (default near black). */
  dim?: number;
  dimColor?: string;
  /** The dark over the scene while the lockup opens in the middle (default 0.72). */
  openingDark?: number;
  /** When the lockup glides to the foot (default 0.95 s). */
  settle?: number;
  /** The foot gradient under the lockup (default 0.6; 0 for none). */
  foot?: number;
}

/** A game's intro from its scene painter: the opening lockup, the scene, the logo slam (see the file's header). */
export function sceneIntro(o: SceneIntroOptions): GameIntro {
  const logoAt = o.logoAt ?? 3.3, settle = o.settle ?? 0.95;
  const dimColor = o.dimColor ?? '8,9,12';
  return {
    duration: o.duration ?? 5.3,
    background: o.background,
    brand: openingBrand(settle),
    draw(c, t, w, h, kit) {
      const u = introUnit(w, h);
      c.save();
      o.scene(c, t, w, h, u, kit);
      c.restore();
      if ((o.foot ?? 0.6) > 0) introFoot(c, w, h, u, o.foot ?? 0.6);
      const dark = (o.openingDark ?? 0.72) * (1 - E.inOut(seg(t, settle - 0.05, settle + 0.45)));
      const dim = (o.dim ?? 0.45) * E.out(seg(t, logoAt - 0.1, logoAt + 0.4));
      const a = Math.min(0.88, dark + dim);
      if (a > 0) {
        c.fillStyle = `rgba(${dimColor},${a})`;
        c.fillRect(-20, -20, w + 40, h + 40);
      }
      drawLogoSlam(c, t, kit, {
        at: logoAt, x: w / 2, y: h * (o.logoY ?? 0.44),
        maxW: Math.min(w * 0.86, 900 * u), maxH: h * (o.logoMaxH ?? 0.58), size: 180 * u,
      });
    },
  };
}
