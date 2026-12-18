// A game's own boot intro, in place of the Ayvago brand intro (src/core/intro.ts).
//
// The game paints its scene on a DOM canvas over the page while it preloads underneath, exactly
// where the brand intro plays; the core keeps the parts every game shares: the overlay (same
// element id, so the test harnesses find it), the clock, skipping by a tap, a key or a pad press,
// waiting for the fonts and the platform's language before the clock starts, a short fade into
// the menu, and the Ayvago Games lockup, which the core always draws over the game's scene (the
// brand is never left out and never drawn as text).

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
    if (img) {
      const p = (intro.brand ?? defaultBrandPlace)(t, w, h);
      if (p.alpha > 0) {
        const bh = p.width * (img.naturalHeight / img.naturalWidth);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = clamp01(p.alpha);
        ctx.drawImage(img, p.x - p.width / 2, p.y - bh / 2, p.width, bh);
        ctx.globalAlpha = 1;
      }
    }
  };
  const frame = (now: number): void => {
    if (done) return;
    t += Math.min(0.1, (now - last) / 1000);
    last = now;
    render();
    if (t >= intro.duration) finish();
    else requestAnimationFrame(frame);
  };
  last = performance.now();
  requestAnimationFrame(frame);
  return finished;
}
