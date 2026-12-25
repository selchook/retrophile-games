// The boot screen: every Phaser game opens on its own menu scene (owner request 2026-12).
//
// While the game loads, a DOM overlay shows a still of the menu's live backdrop (the game's
// `menu-backdrop-<orientation>.webp`, captured by scripts/menu-backdrops.mjs) exactly where the
// canvas will be, with the Ayvago Games lockup in the middle and the loading bar and percentage
// under it. Once loaded, the Menu scene starts with only its backdrop moving (the still crossfades
// into the live scene, the lockup stays put), and the menu comes in on top: the lockup glides
// down into its plate on the bottom row while the game's logo drops in and the rows pop
// (MenuScene, src/core/scenes.ts). A tap, a key or a pad press brings the menu at once.
//
// Everything here is laid out in game units (1280×720 or 720×1280) on a stage the size and place
// of the FIT-scaled canvas, so the lockup the Menu scene draws lands on the same pixels.

import { currentGame, gameOrientation, gameSize } from './registry';
import { getLang, loc } from './i18n';
import { asset } from './assets';
import { menuScene, menuStill } from './menu-scene';

/** The lockup's width in game units while it stands in the middle (landscape, portrait). */
export const BOOT_LOCKUP_W = { landscape: 440, portrait: 500 };
/** Where its centre stands, as a share of the game's height. */
export const BOOT_LOCKUP_Y = { landscape: 0.46, portrait: 0.47 };
/** The shortest time the lockup holds the middle, counted from the first frame (seconds). */
export const BOOT_MIN_HOLD = 2.2;
/** How long the live backdrop plays on its own before the menu comes in (seconds). */
export const BOOT_LIVE_HOLD = 0.9;
const FADE = 0.45;

let overlay: HTMLDivElement | null = null;
let fill: HTMLDivElement | null = null;
let label: HTMLDivElement | null = null;
let shown = 0;
let target = 0;
let startedAt = 0;
let skipped = false;
let active = false;
let onSkip: (() => void) | null = null;
let fit: (() => void) | null = null;

/** The loader's progress (0..1); Boot reports it here (src/core/scenes.ts). */
export function setBootProgress(p: number): void {
  target = Math.max(target, Math.min(1, p));
}

/** True while the boot screen is up or the Menu scene still holds the lockup in the middle. */
export const bootScreenActive = (): boolean => active;
/** True once a tap, key or pad press asked for the menu. */
export const bootSkipped = (): boolean => skipped;
/** Seconds since the boot screen first showed. */
export const bootElapsed = (): number => (performance.now() - startedAt) / 1000;
/** The Menu scene's hook for a skip that comes while it holds. */
export function onBootSkip(fn: (() => void) | null): void {
  onSkip = fn;
}
/** The Menu scene ends the boot (the lockup reached its plate). */
export function endBoot(): void {
  active = false;
  onSkip = null;
  window.removeEventListener('keydown', skip);
}

function skip(): void {
  if (skipped) return;
  skipped = true;
  onSkip?.();
}

/** The text of a percentage in the current language: "%42" in Turkish, "42%" in English. */
export const percentText = (p: number, lang: 'tr' | 'en'): string => {
  const n = Math.floor(Math.min(1, Math.max(0, p)) * 100);
  return lang === 'tr' ? `%${n}` : `${n}%`;
};

const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');

/** Shows the boot screen over the page. Call before the game starts loading. */
export function showBootScreen(): void {
  const def = currentGame();
  const { width: W, height: H } = gameSize(def);
  const orient = gameOrientation();
  const theme = def.menuTheme;
  const bg = def.background ?? '#0e0d12';
  startedAt = performance.now();
  active = true;

  overlay = document.createElement('div');
  overlay.id = 'ayvago-boot';
  overlay.setAttribute('aria-label', `${loc(def.meta.title)} · Ayvago Games`);
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: '2147483000', background: bg, overflow: 'hidden',
    touchAction: 'none', userSelect: 'none', cursor: 'pointer', transition: `opacity ${FADE}s ease-out`,
  } as CSSStyleDeclaration);
  // the stage: W × H game units, scaled and centred like the FIT canvas
  const stage = document.createElement('div');
  Object.assign(stage.style, { position: 'absolute', left: '0', top: '0', width: `${W}px`, height: `${H}px`, transformOrigin: '0 0' } as CSSStyleDeclaration);
  overlay.appendChild(stage);
  fit = (): void => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const k = Math.min(vw / W, vh / H);
    stage.style.transform = `translate(${(vw - W * k) / 2}px, ${(vh - H * k) / 2}px) scale(${k})`;
  };
  fit();
  window.addEventListener('resize', fit);

  // the still of the menu's backdrop, faded in once it has loaded
  const still = document.createElement('img');
  still.alt = '';
  still.decoding = 'async';
  Object.assign(still.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', opacity: '0', transition: 'opacity 0.3s ease-out' } as CSSStyleDeclaration);
  still.onload = () => (still.style.opacity = '1');
  still.src = `./${menuStill(orient, menuScene())}`;
  stage.appendChild(still);

  // a soft dark pool behind the lockup, so the white art holds on any scene
  const lw = BOOT_LOCKUP_W[orient], ly = H * BOOT_LOCKUP_Y[orient];
  const pool = document.createElement('div');
  Object.assign(pool.style, {
    position: 'absolute', left: `${W / 2 - lw * 0.95}px`, top: `${ly - lw * 0.42}px`, width: `${lw * 1.9}px`, height: `${lw * 0.84}px`,
    background: 'radial-gradient(closest-side, rgba(0,0,0,0.62), rgba(0,0,0,0.38) 55%, rgba(0,0,0,0) 100%)',
  } as CSSStyleDeclaration);
  stage.appendChild(pool);

  const logo = document.createElement('img');
  logo.alt = 'Ayvago Games';
  logo.src = asset('ayvago/menu-logo.png');
  Object.assign(logo.style, {
    position: 'absolute', left: `${W / 2 - lw / 2}px`, top: `${ly - (lw * 124) / 480 / 2}px`, width: `${lw}px`,
    opacity: '0', transform: 'scale(0.9)', transition: 'opacity 0.45s ease-out, transform 0.6s cubic-bezier(0.2, 1.4, 0.4, 1)',
  } as CSSStyleDeclaration);
  stage.appendChild(logo);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    logo.style.opacity = '1';
    logo.style.transform = 'scale(1)';
  }));

  // the loading bar and its percentage, in the menu theme's colour and face
  const col = theme ? hex(theme.palette.primary) : '#ec3013';
  const bw = lw * 0.62, bh = 12, by = ly + (lw * 124) / 480 / 2 + 34;
  const bar = document.createElement('div');
  Object.assign(bar.style, { position: 'absolute', left: `${W / 2 - bw / 2 - 40}px`, top: `${by - bh / 2}px`, width: `${bw}px`, height: `${bh}px`,
    borderRadius: `${bh}px`, background: 'rgba(255,255,255,0.18)', boxShadow: '0 0 0 2px rgba(0,0,0,0.45)', overflow: 'hidden' } as CSSStyleDeclaration);
  fill = document.createElement('div');
  Object.assign(fill.style, { height: '100%', width: '0%', borderRadius: `${bh}px`, background: `linear-gradient(${col}, ${col}) padding-box`,
    boxShadow: 'inset 0 3px 0 rgba(255,255,255,0.35)' } as CSSStyleDeclaration);
  bar.appendChild(fill);
  stage.appendChild(bar);
  label = document.createElement('div');
  Object.assign(label.style, {
    position: 'absolute', left: `${W / 2 + bw / 2 - 26}px`, top: `${by - 16}px`, width: '100px', height: '32px', lineHeight: '32px', textAlign: 'left',
    font: `26px ${theme ? `"${theme.font}", ` : ''}"Nunito", sans-serif`, color: '#fff',
    textShadow: '0 0 3px rgba(0,0,0,0.9), 0 2px 2px rgba(0,0,0,0.6)',
  } as CSSStyleDeclaration);
  label.textContent = percentText(0, getLang());
  stage.appendChild(label);

  document.body.appendChild(overlay);
  overlay.addEventListener('pointerdown', skip);
  window.addEventListener('keydown', skip);

  // the bar eases toward the real progress, so it never jumps
  const tick = (): void => {
    if (!overlay || !fill || !label) return;
    shown += (target - shown) * (target >= 1 ? 0.45 : 0.2);
    if (target >= 1 && shown > 0.995) shown = 1;
    fill.style.width = `${(shown * 100).toFixed(1)}%`;
    label.textContent = percentText(shown, getLang());
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * The live backdrop is up underneath: the overlay crossfades away (the Menu scene draws the
 * lockup on the same pixels, so only the still and the bar fade). Resolves when it is gone.
 */
export function handOverBoot(): Promise<void> {
  const el = overlay;
  if (!el) return Promise.resolve();
  overlay = null;
  fill = label = null;
  el.removeEventListener('pointerdown', skip);
  if (fit) window.removeEventListener('resize', fit);
  fit = null;
  el.style.pointerEvents = 'none';
  el.style.opacity = '0';
  return new Promise((r) => setTimeout(() => {
    el.remove();
    r();
  }, FADE * 1000 + 60));
}
