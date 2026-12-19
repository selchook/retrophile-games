// A game's own boot intro, in place of the Ayvago brand intro (src/core/intro.ts).
//
// The game paints its scene on a DOM canvas over the page while it preloads underneath, exactly
// where the brand intro plays; the core keeps the parts every game shares: the overlay (same
// element id, so the test harnesses find it), the clock, skipping by a tap, a key or a pad press,
// waiting for the fonts and the platform's language before the clock starts, a short fade into
// the menu, the Ayvago Games lockup, which the core always draws over the game's scene (the
// brand is never left out and never drawn as text), and the loading bar with its percentage under
// it. When the intro has played and the game is still loading, its last frame stays up with the
// bar until the game is ready.

import { currentGame, type GameDefinition } from './registry';
import { renderLogo, type LogoLayout } from './menu-theme';
import { getLang, loc } from './i18n';

/** What the core hands a game's intro painter. */
export interface IntroKit {
  /** The game's themed logo (the menu's, emblem included) at most `maxW` × `maxH` px, in the current language; null without a menu theme. Painted once per size. */
  logo(maxW: number, size?: number, maxH?: number): LogoLayout | null;
  /** The current language. */
  lang: 'tr' | 'en';
  /** Device pixels per CSS pixel of the canvas (for pre-rendering sharp layers). */
  dpr: number;
}

/** Where the core puts the Ayvago Games lockup in a frame: its centre, width and opacity. */
export interface BrandPlace { x: number; y: number; width: number; alpha: number }

export interface GameIntro {
  /** Length in seconds (about 4–5.5: the game preloads under it). */
  duration: number;
  /** The page colour behind the intro (and while it waits for the fonts). */
  background: string;
  /**
   * Paints the frame at `t` seconds into a `w` × `h` box in CSS pixels (the context is already
   * scaled for the device pixel ratio and cleared to `background`).
   */
  draw(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, kit: IntroKit): void;
  /**
   * Where and when the Ayvago Games lockup shows in this intro. Default: under the scene, centred
   * near the bottom, fading in from 0.2 s. The core draws it after the game's frame, so it is
   * always there.
   */
  brand?: (t: number, w: number, h: number) => BrandPlace;
  /**
   * The game's own loading bar (`p` 0..1, the percentage included), drawn after the lockup.
   * Default: `defaultProgressBar` under the lockup, in the menu theme's colours and face.
   */
  progress?: (ctx: CanvasRenderingContext2D, p: number, t: number, w: number, h: number, brand: BrandPlace, kit: IntroKit) => void;
}

// How far the game's loading has come (0..1): the Boot scene's loader, then 1 once the work it
// waits for (3D models being parsed) is done.
let loadProgress = 0;
/** Boot reports its loading here (src/core/scenes.ts); the intro's bar shows it. */
export function setIntroProgress(p: number): void {
  loadProgress = Math.max(loadProgress, Math.min(1, p));
}

/** The text of a percentage in the current language: "%42" in Turkish, "42%" in English. */
export const percentText = (p: number, lang: 'tr' | 'en'): string => {
  const n = Math.floor(Math.min(1, Math.max(0, p)) * 100);
  return lang === 'tr' ? `%${n}` : `${n}%`;
};

/**
 * The core's loading bar: a rounded track under the lockup filled in the theme's primary colour
 * with a gloss, and the percentage beside it in the theme's display face.
 */
export function defaultProgressBar(ctx: CanvasRenderingContext2D, p: number, _t: number, w: number, h: number, brand: BrandPlace, kit: IntroKit): void {
  const def = currentGame();
  const theme = def.menuTheme;
  const col = theme ? '#' + theme.palette.primary.toString(16).padStart(6, '0') : '#ec3013';
  const font = theme ? `"${theme.font}", ` : '';
  const bw = Math.max(120, brand.width * 0.74), bh = Math.max(7, Math.round(brand.width * 0.036));
  const fs = Math.max(14, Math.round(bh * 2.4));
  ctx.font = `${fs}px ${font}"Nunito", sans-serif`;
  const label = percentText(p, kit.lang);
  const tw = ctx.measureText(kit.lang === 'tr' ? '%100' : '100%').width;
  const gap = fs * 0.5;
  const x0 = w / 2 - (bw + gap + tw) / 2;
  const brandH = brand.width * 0.26;
  const y = Math.min(h - fs * 0.9, brand.y + brandH / 2 + fs * 0.75);
  ctx.save();
  ctx.globalAlpha = Math.min(1, brand.alpha);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.roundRect(x0 - 2, y - bh / 2 - 2, bw + 4, bh + 4, (bh + 4) / 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x0, y - bh / 2, bw, bh, bh / 2); ctx.fill();
  const fw = Math.max(bh, bw * p);
  if (p > 0) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(x0, y - bh / 2, fw, bh, bh / 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.roundRect(x0 + bh * 0.3, y - bh / 2 + 1, Math.max(0, fw - bh * 0.6), bh * 0.35, bh * 0.2); ctx.fill();
  }
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineWidth = Math.max(2, fs * 0.16);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineJoin = 'round';
  ctx.strokeText(label, x0 + bw + gap, y + 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x0 + bw + gap, y + 1);
  ctx.restore();
}

const FADE_OUT = 0.3;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** The part of [a, b] that `t` has covered, 0..1. */
export const introSeg = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
export const introEase = {
  out: (p: number) => 1 - Math.pow(1 - p, 3),
  inOut: (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  outBack: (p: number) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  },
};

/** The default place of the lockup: centred near the bottom, fading in from 0.2 s. */
export function defaultBrandPlace(t: number, w: number, h: number): BrandPlace {
  const width = Math.min(w * 0.24, h * 0.42, 300);
  return { x: w / 2, y: h - width * 0.26 - Math.min(h * 0.05, 36), width, alpha: introEase.out(introSeg(t, 0.2, 0.75)) };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

/**
 * Plays `def.intro` over the page. `ready` resolves when the fonts and the platform's language are
 * in (the clock starts then, or after 2.5 s at most). Resolves when it ends or is skipped.
 */
export async function playGameIntro(def: GameDefinition = currentGame(), ready: Promise<unknown> = Promise.resolve()): Promise<void> {
  const intro = def.intro!;
  const overlay = document.createElement('div');
  overlay.id = 'ayvago-boot';
  overlay.setAttribute('aria-label', `${loc(def.meta.title)} · Ayvago Games`);
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: '2147483000', background: intro.background,
    touchAction: 'none', userSelect: 'none', cursor: 'pointer', transition: `opacity ${FADE_OUT}s ease-out`,
  } as CSSStyleDeclaration);
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' });
  overlay.appendChild(canvas);
  document.body.appendChild(overlay);
  const ctx = canvas.getContext('2d')!;

  let done = false;
  let resolveIntro!: () => void;
  const finished = new Promise<void>((r) => (resolveIntro = r));
  const finish = (): void => {
    if (done) return;
    done = true;
    overlay.removeEventListener('pointerdown', finish);
    window.removeEventListener('keydown', finish);
    resolveIntro();
    // the menu starts under a short fade; taps already go through to it
    overlay.style.pointerEvents = 'none';
    overlay.style.opacity = '0';
    setTimeout(() => overlay.remove(), FADE_OUT * 1000 + 60);
  };
  overlay.addEventListener('pointerdown', finish);
  window.addEventListener('keydown', finish);

  let brand: HTMLImageElement | null = null;
  const brandImg = loadImage(new URL('../../assets/ayvago/menu-logo.png', document.baseURI).href).then((img) => (brand = img));
  await Promise.race([Promise.all([ready, brandImg]), new Promise((r) => setTimeout(r, 2500))]);
  if (done) return finished;

  const logos = new Map<string, LogoLayout>();
  const kit: IntroKit = {
    lang: getLang(),
    dpr: 1,
    logo(maxW, size, maxH) {
      const theme = def.menuTheme;
      if (!theme) return null;
      const key = `${kit.lang}|${Math.round(maxW)}|${size ?? ''}|${Math.round(maxH ?? 0)}`;
      const cached = logos.get(key);
      if (cached) return cached;
      const layout = renderLogo(theme, def.meta.title[kit.lang], maxW, size, maxH);
      // kept only once its face is in (a slow font must not leave a fallback logo for good)
      if (document.fonts.check(`64px "${theme.font}"`)) logos.set(key, layout);
      return layout;
    },
  };

  let t = 0;
  let shown = 0;
  let last = performance.now();
  const render = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = overlay.clientWidth, h = overlay.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    kit.dpr = dpr;
    kit.lang = getLang();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = intro.background;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    try {
      intro.draw(ctx, t, w, h, kit);
    } catch (e) {
      console.error('[ayvago] the game intro failed to draw:', e);
      finish();
      return;
    }
    ctx.restore();
    const img = brand as HTMLImageElement | null;
    const place = (intro.brand ?? defaultBrandPlace)(t, w, h);
    if (img) {
      const p = place;
      if (p.alpha > 0) {
        const bh = p.width * (img.naturalHeight / img.naturalWidth);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = clamp01(p.alpha);
        ctx.drawImage(img, p.x - p.width / 2, p.y - bh / 2, p.width, bh);
        ctx.globalAlpha = 1;
      }
    }
    // the loading bar eases toward the real progress, so it never jumps
    shown += (loadProgress - shown) * Math.min(1, 0.25 + (loadProgress >= 1 ? 0.5 : 0));
    if (loadProgress >= 1 && shown > 0.995) shown = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    (intro.progress ?? defaultProgressBar)(ctx, shown, t, w, h, place, kit);
  };
  let held = 0;
  // ?introhold (tests, scripts/intro-frames.mjs): the clock stands still and the intro stays up;
  // window.__ayvagoIntro.seek(t) paints the frame at t
  const hold = new URLSearchParams(location.search).has('introhold');
  if (hold) {
    (window as unknown as { __ayvagoIntro?: unknown }).__ayvagoIntro = {
      duration: intro.duration,
      seek: (at: number) => { t = Math.max(0, Math.min(intro.duration, at)); shown = loadProgress; render(); },
      progress: () => loadProgress,
    };
  }
  const frame = (now: number): void => {
    if (done) return;
    // never backwards: a frame's timestamp can be a little before the performance.now() that started the clock
    const dt = hold ? 0 : Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (hold) { requestAnimationFrame(frame); return; }
    // played through but the game still loading: the last frame stays, with the bar (30 s at most)
    if (t >= intro.duration) held += dt;
    t = Math.min(intro.duration, t + dt);
    render();
    if (t >= intro.duration && ((loadProgress >= 1 && shown >= 1) || held > 30)) finish();
    else requestAnimationFrame(frame);
  };
  last = performance.now();
  requestAnimationFrame(frame);
  return finished;
}
