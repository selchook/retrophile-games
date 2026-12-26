// Istanbul Drive: the play HUD, painted ahead in Boot, every readout in smoked glass and chrome, on a cream dial or on
// an enamel sign: the job in hand (who, where to, the mood, the time), the clock and the day's money, the sign with the
// next turn, the round map with the street's name and its limit, the speedometer with the revs, the gear and what is
// bent; then, when they matter, the offer one stands by, what the passenger says, fines and tips, hints and shouts.
import Phaser from 'phaser';
import { bake, bakePara, fitWidth, getLang, glyphAtlas, GlyphText, labelAt, labelTexture, labelWidth, loc, Para, t, type LabelStyle } from '@core';
import { pin, type Atlas, type Mark, type View } from './atlas';
import type { CarSpec } from './cars';
import type { CarView } from './carview';
import { WALKS, type Day, type Kind, type Offer } from './day';
import type { Guide, TurnKind } from './guide';
import { AMBER, GREEN, INK, KIND_COLOR, PAPER, PETROL, RED, SIGN, bezel, box, chromeFill, css, icon, plaque, signplate, type Icon } from './paint';
import type { Name } from './places';
import { WHO } from './strings';

export const DEPTH = 9000;
/** Letters of every name in the city. */
export const ABC = "©ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZabcçdefgğhıijklmnoöpqrsştuüvwxyzâîûÂÎ0123456789 .,:;!?'’-−+/()&%₺×→";
const flat = (size: number, color: string, body = false): LabelStyle => ({ size, color, stroke: null, shadow: false, body });
export const S_NUM = flat(27, PAPER), S_CAP = flat(16, '#e9b872', true), S_NAME = flat(22, PAPER, true), S_TEXT = flat(18, '#e4d3b4', true), S_SMALL = flat(15, '#d8c3a2', true), S_SIGN = flat(23, '#ffffff', true), S_FAR = flat(30, '#ffffff'), S_WORD = flat(20, '#2b170c', true);
const S_KMH = flat(38, '#2b170c'), S_GEAR = flat(23, '#ffffff'), S_RED = flat(38, '#b3271f'), S_VAL = flat(24, '#ffd97a'), S_LATE = flat(24, '#ff8a70'), S_EARLY = flat(24, '#8fdc9a');
export const S_SHOUT: LabelStyle = { size: 58, fill: ['#ffffff', '#ffe9b8', '#f2a93b'], stroke: INK, strokeWidth: 11 };
export const S_WRONG: LabelStyle = { size: 32, color: '#ffffff', stroke: '#5c0d08', strokeWidth: 6 };
const PAD = 12, T = Math.PI * 2;

// ------------------------------------------------------------------ painted ahead

const plate = (s: Phaser.Scene, w: number, h: number, r = 14): string => bake(s, `ist-pl-${w}x${h}`, w + PAD * 2, h + PAD * 2, (c) => plaque(c, PAD, PAD, w, h, r));
const sign = (s: Phaser.Scene, w: number, h: number, col = SIGN): string => bake(s, `ist-sg-${w}x${h}-${col}`, w + PAD * 2, h + PAD * 2, (c) => signplate(c, PAD, PAD, w, h, col));
export const pinKey = (s: Phaser.Scene, k: Icon, col: number, r = 25): string => bake(s, `ist-pin-${k}-${col}-${r}`, r * 2 + 12, r * 2 + 12, (c) => pin(c, r + 6, r + 5, r, k, col));
export const iconKey = (s: Phaser.Scene, k: Icon, size: number, col = PAPER, back = INK): string => bake(s, `ist-ic-${k}-${size}-${col}`, size, size, (c) => icon(c, k, size / 2, size / 2, size, col, back));
export const PIN_OF: Record<Kind, Icon> = { ride: 'ride', parcel: 'parcel', rally: 'rally', photo: 'photo', order: 'order', errand: 'errand', guest: 'guest' };
const TURNS: Record<TurnKind, Icon> = { left: 'left', right: 'right', round: 'round', ahead: 'ahead', arrive: 'arrive' };
const LIMITS = [10, 20, 30, 40, 50, 60, 70, 80, 82, 90, 100, 110, 120];
const limitKey = (s: Phaser.Scene, v: number): string => bake(s, 'ist-lim-' + v, 66, 66, (c) => { c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 5; c.shadowOffsetY = 2; c.fillStyle = '#c8201a'; c.beginPath(); c.arc(33, 32, 28, 0, T); c.fill(); c.restore(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(33, 32, 21, 0, T); c.fill(); c.fillStyle = '#17120f'; c.font = `800 ${v > 99 ? 21 : 26}px Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(v), 33, 34); });
const TONES = { good: GREEN, bad: RED, info: PETROL, gold: AMBER } as const;
export type Tone = keyof typeof TONES;
const TOAST_W = [270, 370, 480, 620], TOAST_H = 46;
const toastKey = (s: Phaser.Scene, w: number, tone: Tone): string => bake(s, `ist-to-${w}-${tone}`, w + PAD * 2, TOAST_H + PAD * 2, (c) => { plaque(c, PAD, PAD, w, TOAST_H, 12); c.fillStyle = css(TONES[tone]); c.fill(box(PAD + 7, PAD + 8, 8, TOAST_H - 16, 4)); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(box(PAD + 8, PAD + 9, 3, TOAST_H - 18, 2)); });
const bubbleKey = (s: Phaser.Scene, w: number, h: number): string => bake(s, `ist-bub-${w}x${h}`, w + PAD * 2, h + PAD * 2 + 10, (c) => { const p = box(PAD, PAD + 10, w, h, 15); p.moveTo(PAD + 26, PAD + 12); p.lineTo(PAD + 38, PAD - 3); p.lineTo(PAD + 52, PAD + 12); p.closePath(); c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 8; c.shadowOffsetY = 3; c.fillStyle = '#fbf3e0'; c.fill(p); c.restore(); c.strokeStyle = '#8a6a45'; c.lineWidth = 2; c.stroke(box(PAD + 1, PAD + 11, w - 2, h - 2, 14)); c.fillStyle = '#fbf3e0'; c.beginPath(); c.moveTo(PAD + 28, PAD + 14); c.lineTo(PAD + 38, PAD); c.lineTo(PAD + 50, PAD + 14); c.fill(); });
const BAR_W = 196;
const barKey = (s: Phaser.Scene, w: number, h: number, kind: 'back' | 'fill'): string => bake(s, `ist-bar-${w}x${h}-${kind}`, w, h, (c) => { if (kind === 'back') { c.fillStyle = 'rgba(8,4,2,.75)'; c.fill(box(0, 0, w, h, h / 2)); c.lineWidth = 1.5; c.strokeStyle = 'rgba(220,226,230,.55)'; c.stroke(box(0.75, 0.75, w - 1.5, h - 1.5, h / 2)); } else { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#d9d9d9'); g.addColorStop(1, '#a8a8a8'); c.fillStyle = g; c.fill(box(2, 2, w - 4, h - 4, h / 2)); } });
/** The car from above; four parts that take a colour of their own. */
const partKey = (s: Phaser.Scene, i: number): string => bake(s, 'ist-part-' + i, 44, 84, (c) => { const p = box(5, 3, 34, 78, 13); c.save(); c.beginPath(); if (i === 0) c.rect(0, 0, 44, 26); else if (i === 1) c.rect(0, 58, 44, 26); else c.rect(i === 2 ? 0 : 22, 26, 22, 32); c.clip(); c.fillStyle = '#ffffff'; c.fill(p); c.restore(); });
const planKey = (s: Phaser.Scene): string => bake(s, 'ist-plan', 44, 84, (c) => { c.fillStyle = 'rgba(20,10,5,.78)'; c.fill(box(10, 24, 24, 11, 4)); c.fill(box(11, 58, 22, 8, 3)); c.fill(box(9, 37, 4, 19, 2)); c.fill(box(31, 37, 4, 19, 2)); c.lineWidth = 2; c.strokeStyle = 'rgba(20,10,5,.85)'; c.stroke(box(5, 3, 34, 78, 13)); c.fillStyle = 'rgba(20,10,5,.85)'; for (const [x, y] of [[2, 13], [38, 13], [2, 58], [38, 58]]) c.fill(box(x, y, 5, 14, 2)); });

const A0 = 0.625, A1 = 1.375, ANG = (k: number): number => (A0 + k * (A1 - A0)) * T - T / 4;
/** The cream dial, up to `max` km/h. */
export function dialKey(s: Phaser.Scene, r: number, max: number): string {
  return bake(s, `ist-dial-${r}-${max}`, r * 2 + 16, r * 2 + 16, (c) => {
    const x = r + 8, y = r + 7, R = r - 13; c.fillStyle = '#f5ead0'; c.beginPath(); c.arc(x, y, r - 5, 0, T); c.fill(); const g = c.createRadialGradient(x, y - R * 0.4, R * 0.1, x, y, R); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.75, '#f3e6c8'); g.addColorStop(1, '#cfb98d'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r - 5, 0, T); c.fill();
    const big = max > 200 ? 40 : 20, small = big / 4; for (let v = 0; v <= max; v += small) { const a = ANG(v / max), m = v % big === 0, l = m ? 0.15 : v % (big / 2) === 0 ? 0.1 : 0.06; c.strokeStyle = m ? '#2b170c' : '#7a6146'; c.lineWidth = m ? 3 : 1.6; c.beginPath(); c.moveTo(x + Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.86); c.lineTo(x + Math.cos(a) * R * (0.86 - l), y + Math.sin(a) * R * (0.86 - l)); c.stroke(); if (m) { c.fillStyle = '#2b170c'; c.font = `900 ${Math.round(r * 0.145)}px "Sansita Swashed", Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(v), x + Math.cos(a) * R * 0.56, y + Math.sin(a) * R * 0.56); } }
    c.fillStyle = '#7a6146'; c.font = `800 ${Math.round(r * 0.12)}px Nunito, sans-serif`; c.textAlign = 'center'; c.fillText(getLang() === 'tr' ? 'km/sa' : 'km/h', x, y + R * 0.74); c.lineWidth = r * 0.065; c.strokeStyle = 'rgba(60,34,16,.2)'; c.beginPath(); c.arc(x, y, R * 0.95, ANG(0), ANG(1)); c.stroke(); bezel(c, x, y, r + 2, r * 0.1);
  });
}
const needleKey = (s: Phaser.Scene, r: number): string => bake(s, 'ist-needle-' + r, r * 2, 26, (c) => { c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 4; c.shadowOffsetY = 2; c.fillStyle = '#c22c1e'; c.beginPath(); c.moveTo(r * 0.74, 9.5); c.lineTo(r * 1.72, 12); c.lineTo(r * 1.72, 14); c.lineTo(r * 0.74, 16.5); c.closePath(); c.fill(); c.fillStyle = chromeFill(c, 2, 22); c.beginPath(); c.arc(r, 13, 10.5, 0, T); c.fill(); c.restore(); c.fillStyle = '#4a1510'; c.beginPath(); c.arc(r, 13, 4.5, 0, T); c.fill(); });
const gearKey = (s: Phaser.Scene): string => bake(s, 'ist-gear', 44, 34, (c) => { c.fillStyle = '#241710'; c.fill(box(1, 1, 42, 32, 8)); c.lineWidth = 2; c.strokeStyle = chromeFill(c, 0, 34); c.stroke(box(1, 1, 42, 32, 8)); });
const capKey = (s: Phaser.Scene): string => bake(s, 'ist-cap', 38, 38, (c) => { c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 3; c.shadowOffsetY = 2; c.fillStyle = '#d9c7a4'; c.fill(box(2, 2, 34, 33, 8)); c.restore(); c.fillStyle = '#fbf3e0'; c.fill(box(4, 3, 30, 27, 6)); });
const arrowKey = (s: Phaser.Scene): string => bake(s, 'ist-blink', 30, 24, (c) => { c.fillStyle = '#35c24a'; c.strokeStyle = '#0f5a1d'; c.lineWidth = 2; c.beginPath(); c.moveTo(2, 12); c.lineTo(15, 2); c.lineTo(15, 8); c.lineTo(28, 8); c.lineTo(28, 16); c.lineTo(15, 16); c.lineTo(15, 22); c.closePath(); c.fill(); c.stroke(); });
const rimKey = (s: Phaser.Scene, r: number): string => bake(s, 'ist-rim-' + r, r * 2 + 24, r * 2 + 24, (c) => { const m = r + 12; const g = c.createRadialGradient(m, m, r * 0.74, m, m, r); g.addColorStop(0, 'rgba(40,18,6,0)'); g.addColorStop(1, 'rgba(40,18,6,.5)'); c.fillStyle = g; c.beginPath(); c.arc(m, m, r, 0, T); c.fill(); bezel(c, m, m, r + 7, 13); });

const HINTS = ['h_seek', 'h_nav', 'h_rules', 'h_map', 'h_shop'], HINTS2 = ['h_walk', 'h_free', 'h_feet'], NAMED: Kind[] = ['ride', 'parcel', 'order', 'errand', 'guest'], WAY: Icon[] = ['order', 'errand', 'guest', 'car'];
export const wordsOf = (k: string): string[] => { const l: string[] = []; for (let i = 0; t(`${k}_${i}`) !== `${k}_${i}`; i++) l.push(`${k}_${i}`); return l; };
interface Geo { job: [number, number]; top: [number, number]; nav: [number, number]; map: [number, number, number]; street: [number, number]; limit: [number, number]; dial: [number, number, number]; plan: [number, number]; toast: number; card: [number, number]; hint: [number, number, number] }
const DESK: Geo = { job: [190, 62], top: [640, 42], nav: [640, 112], map: [122, 590, 98], street: [338, 684], limit: [252, 634], dial: [1140, 588, 116], plan: [990, 654], toast: 176, card: [640, 140], hint: [712, 672, 436] };
const TOUCH: Geo = { job: [190, 62], top: [640, 42], nav: [640, 112], map: [102, 214, 82], street: [640, 694], limit: [512, 632], dial: [640, 598, 84], plan: [764, 640], toast: 176, card: [640, 140], hint: [640, 224, 520] };
const JW = 348, JH = 96, CARD_W = 470, CARD_H = 108;

export function prebakeHud(s: Phaser.Scene): void {
  for (const [w, h] of [[JW, JH], [396, 58], [236, 58], [CARD_W, CARD_H], [58, 98], [250, 40], [DESK.hint[2] + 52, 76], [TOUCH.hint[2] + 52, 76]]) plate(s, w, h); sign(s, 400, 62); sign(s, 330, 60, RED);
  for (const k of Object.keys(PIN_OF) as Kind[]) pinKey(s, PIN_OF[k], KIND_COLOR[k]); pinKey(s, 'pin', RED); pinKey(s, 'shop', PETROL); for (const k of Object.values(TURNS)) iconKey(s, k, 46, '#ffffff', '#1d4f9e'); for (const k of ['sun', 'moon', 'rain', 'dawn', 'dusk'] as Icon[]) iconKey(s, k, 32, '#ffd97a'); iconKey(s, 'coin', 30, '#ffcf6b'); iconKey(s, 'star', 26, '#ffcf6b'); iconKey(s, 'star', 26, 'rgba(255,240,215,.2)');
  for (const v of LIMITS) limitKey(s, v); for (const w of TOAST_W) for (const k of Object.keys(TONES) as Tone[]) toastKey(s, w, k); bubbleKey(s, JW, 52); for (const w of [BAR_W, 340]) for (const k of ['back', 'fill'] as const) barKey(s, w, 12, k); for (let i = 0; i < 4; i++) partKey(s, i); planKey(s); gearKey(s); arrowKey(s); capKey(s); labelTexture(s, 'F', S_WORD); for (const r of [98, 82]) rimKey(s, r); for (const r of [116, 84]) needleKey(s, r);
  for (const st of [S_NAME, S_TEXT, S_SMALL, S_SIGN, S_WORD]) glyphAtlas(s, st, ABC); for (const st of [S_NUM, S_FAR, S_KMH, S_RED, S_GEAR, S_VAL, S_LATE, S_EARLY]) glyphAtlas(s, st, NUM); for (const k of ['goalHit', 'dayOver']) labelTexture(s, t(k), S_SHOUT); labelTexture(s, t('wrongWay'), S_WRONG); for (const k of WAY) iconKey(s, k, 46, '#ffffff', '#1d4f9e'); for (const k of ['k_ride', 'k_parcel', 'k_rally', 'k_photo', 'k_order', 'k_errand', 'k_guest', 'jSeek', 'jHere', 'shopHere']) labelTexture(s, t(k), S_CAP); for (const k of HINTS) for (const g of [DESK, TOUCH]) bakePara(s, t(k), S_TEXT, g.hint[2]); for (const k of HINTS2) { bakePara(s, t(k), S_TEXT, DESK.hint[2]); bakePara(s, t(k + '_t'), S_TEXT, TOUCH.hint[2]); }
}
const NUM = '0123456789 .,:+-−/₺%DNRkms';

// ------------------------------------------------------------------ pieces

/** A line of any words, shrunk to its room. */
export class Line { readonly g: GlyphText; private was = ''; constructor(s: Phaser.Scene, to: Phaser.GameObjects.Container, x: number, y: number, st: LabelStyle, private room: number, ax: 0 | 0.5 | 1 = 0, chars = ABC) { this.g = new GlyphText(s, x, y, '', st, ax, chars); to.add(this.g); } set(v: string): this { if (v === this.was) return this; this.was = v; this.g.setText(v).setScale(1); if (this.g.textWidth > this.room) this.g.setScale(this.room / this.g.textWidth); return this; } }
export const clock = (h: number): string => { const m = Math.floor((((h % 24) + 24) % 24) * 12) * 5; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const mins = (v: number): string => { const s = Math.max(0, Math.ceil(v)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const far = (m: number): string => (m < 995 ? t('jM', { n: m < 30 ? Math.round(m) : Math.round(m / 10) * 10 }) : t('jKm', { n: (m / 1000).toFixed(1).replace('.', getLang() === 'tr' ? ',' : '.') }));
export const cash = (n: number): string => (n < 0 ? '−' : '') + '₺' + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+$)/g, getLang() === 'tr' ? '.' : ',');
export const named = (n: Name): string => (n.tr === 'Ara Sokak' ? t('side') : loc(n));
/** The sky's sign for an hour. */
export const skyIcon = (h: number, rain: number): Icon => (rain > 0.3 ? 'rain' : h < 8.2 ? 'dawn' : h < 17.2 ? 'sun' : h < 19.4 ? 'dusk' : 'moon');

export interface Look { /** The player walks. */ foot: boolean; /** On foot: where to now, how far. */ go: { far: number; text: string; icon: Icon } | null; /** What to do now, when it is not driving. */ task: string; x: number; z: number; yaw: number; kmh: number; rpm: number; gear: string; harm: number[]; ind: number; on: boolean; helped: boolean; street: string; limit: number; wrong: boolean; marks: Mark[] }

export class PlayHud {
  readonly root: Phaser.GameObjects.Container; readonly g: Geo; private job: Phaser.GameObjects.Container; private jobPin: Phaser.GameObjects.Image; private jobCap: Line; private jobTo: Line; private jobSub: Line; private jobVal: GlyphText; private jobVal2: GlyphText; private jobVal3: GlyphText; private care: Phaser.GameObjects.Image; private careBack: Phaser.GameObjects.Image;
  private hour: GlyphText; private sky: Phaser.GameObjects.Image; private money: GlyphText | null = null; private goal: Phaser.GameObjects.Image | null = null; private nav: Phaser.GameObjects.Container; private navPic: Phaser.GameObjects.Image; private navFar: GlyphText; private navTo: Line;
  private map: Phaser.GameObjects.Image; private canvas: Phaser.Textures.CanvasTexture; private mapT = 9; private drawn = 0; private street: Line; private limit: Phaser.GameObjects.Image; private limitV = 0; private needle: Phaser.GameObjects.Image; private revs: Phaser.GameObjects.Graphics; private kmh: GlyphText; private kmhRed: GlyphText; private gear: GlyphText; private parts: Phaser.GameObjects.Image[] = []; private blink: Phaser.GameObjects.Image[] = []; private angle = 0; private revK = 0; private max: number;
  private toasts: { c: Phaser.GameObjects.Container; y: number }[] = []; private card: Phaser.GameObjects.Container | null = null; private cardId = ''; private cardBar: Phaser.GameObjects.Image | null = null; private said: Phaser.GameObjects.Container | null = null; private wrong: Phaser.GameObjects.Container; private hinted: Phaser.GameObjects.Container | null = null; private shown = 0; readonly tap: Phaser.GameObjects.Zone;
  constructor(readonly s: Phaser.Scene, readonly atlas: Atlas, readonly spec: CarSpec, readonly day: Day, touch: boolean, private free: boolean) {
    const g = (this.g = touch ? TOUCH : DESK), root = (this.root = s.add.container(0, 0).setDepth(DEPTH).setScrollFactor(0)), img = (to: Phaser.GameObjects.Container, x: number, y: number, k: string): Phaser.GameObjects.Image => { const i = s.add.image(x, y, k); to.add(i); return i; };
    // the job
    const j = (this.job = s.add.container(g.job[0], g.job[1])); root.add(j); img(j, 0, 0, plate(s, JW, JH)); this.jobPin = img(j, -JW / 2 + 40, 0, pinKey(s, 'pin', RED)); const x0 = -JW / 2 + 78; this.jobCap = new Line(s, j, x0, -30, S_CAP, 180, 0, ABC); this.jobTo = new Line(s, j, x0, -4, S_NAME, JW - 92); this.jobSub = new Line(s, j, x0, 27, S_SMALL, JW - 92); this.careBack = img(j, x0 + BAR_W / 2, 27, barKey(s, BAR_W, 12, 'back')); this.care = img(j, x0, 27, barKey(s, BAR_W, 12, 'fill')).setOrigin(0, 0.5);
    this.jobVal = new GlyphText(s, JW / 2 - 16, -30, '', S_VAL, 1, NUM); this.jobVal2 = new GlyphText(s, JW / 2 - 16, -30, '', S_LATE, 1, NUM); this.jobVal3 = new GlyphText(s, JW / 2 - 16, -30, '', S_EARLY, 1, NUM); j.add([this.jobVal, this.jobVal2, this.jobVal3]);
    // the clock and the money
    const top = s.add.container(g.top[0], g.top[1]); root.add(top); const w = free ? 236 : 396; img(top, 0, 0, plate(s, w, 58)); this.sky = img(top, -w / 2 + 32, free ? 0 : -5, iconKey(s, 'sun', 32, '#ffd97a')); this.hour = new GlyphText(s, -w / 2 + 56, free ? 0 : -5, '', S_NUM, 0, NUM); top.add(this.hour);
    if (free) new Line(s, top, w / 2 - 18, 0, S_CAP, 90, 1).set(t('free')); else { img(top, -30, -5, iconKey(s, 'coin', 30, '#ffcf6b')); this.money = new GlyphText(s, -10, -5, '', S_NUM, 0, NUM); top.add(this.money); img(top, 0, 18, barKey(s, 340, 12, 'back')).setScale(1.06, 0.62); this.goal = img(top, -340 * 0.53, 18, barKey(s, 340, 12, 'fill')).setOrigin(0, 0.5); }
    // the sign with the next turn
    const n = (this.nav = s.add.container(g.nav[0], g.nav[1])); root.add(n); img(n, 0, 0, sign(s, 400, 62)); this.navPic = img(n, -168, 0, iconKey(s, 'ahead', 46, '#ffffff', '#1d4f9e')); this.navFar = new GlyphText(s, -138, 1, '', S_FAR, 0, NUM); n.add(this.navFar); this.navTo = new Line(s, n, 184, 0, S_SIGN, 200, 1); n.setAlpha(0);
    // the round map
    const group = (from: number): Phaser.GameObjects.Container => { const l = root.list.slice(from), c = s.add.container(0, 0); root.add(c); c.add(l); return c; }, m0 = root.length;
    const [mx, my, mr] = g.map; this.canvas = (s.textures.exists('ist-mini') ? s.textures.get('ist-mini') : s.textures.createCanvas('ist-mini', 200, 200)) as Phaser.Textures.CanvasTexture; this.map = img(root as Phaser.GameObjects.Container, mx, my, 'ist-mini').setDisplaySize(mr * 2, mr * 2); img(root, mx, my, rimKey(s, mr)); this.mapBox = group(m0); this.tap = s.add.zone(mx, my, mr * 2, mr * 2).setInteractive({ useHandCursor: true }).setDepth(DEPTH + 1); this.street = ((): Line => { img(root, g.street[0], g.street[1], plate(s, 250, 40)); return new Line(s, root, g.street[0], g.street[1], S_TEXT, 226, 0.5); })(); this.limit = img(root, g.limit[0], g.limit[1], limitKey(s, 50));
    // the dial
    const d0 = root.length, [dx, dy, r] = g.dial; this.max = spec.top <= 180 ? 180 : spec.top <= 200 ? 160 : 260; img(root, dx, dy, dialKey(s, r, this.max)); this.revs = s.add.graphics(); root.add(this.revs); const q = r / 116; img(root, dx, dy - r * 0.27, gearKey(s)).setScale(q); this.gear = new GlyphText(s, dx, dy - r * 0.27, '', S_GEAR, 0.5, NUM).setScale(q); this.kmh = new GlyphText(s, dx, dy + r * 0.4, '', S_KMH, 0.5, NUM).setScale(q); this.kmhRed = new GlyphText(s, dx, dy + r * 0.4, '', S_RED, 0.5, NUM).setScale(q); root.add([this.gear, this.kmh, this.kmhRed]); this.needle = img(root, dx, dy, needleKey(s, r)); for (const k of [-1, 1]) this.blink.push(img(root, dx + k * r * 0.42, dy - r * 0.27, arrowKey(s)).setFlipX(k > 0).setScale(q).setVisible(false)); this.dialBox = group(d0); const p0 = root.length;
    img(root, g.plan[0], g.plan[1], plate(s, 58, 98)); for (let i = 0; i < 4; i++) this.parts.push(img(root, g.plan[0], g.plan[1], partKey(s, i))); img(root, g.plan[0], g.plan[1], planKey(s)); this.planBox = group(p0);
    const wr = (this.wrong = s.add.container(640, g.toast + 6)); root.add(wr); img(wr, 0, 0, sign(s, 330, 60, RED)); wr.add(fitWidth(labelAt(s, 0, 0, t('wrongWay'), S_WRONG, 0.5), 296)); wr.setVisible(false);
  }
  private mapBox: Phaser.GameObjects.Container; private dialBox: Phaser.GameObjects.Container; private planBox: Phaser.GameObjects.Container; private afoot = false; private prompt: Phaser.GameObjects.Container | null = null; private promptKey = '';
  /** On foot the car's clocks and the limit go. */
  walk(on: boolean): void { this.afoot = on; this.dialBox.setVisible(!on); this.planBox.setVisible(!on); this.limit.setVisible(!on); if (on) this.mapBox.setVisible(true); }
  /** A key and what it does now, low in the middle (nothing on touch: the button itself comes up). */
  tell(cap: string, text: string): void {
    const id = cap ? (this.g !== TOUCH ? cap + text : '') : text; if (id === this.promptKey) return; this.promptKey = id; const s = this.s, old = this.prompt; this.prompt = null; if (old) s.tweens.add({ targets: old, alpha: 0, duration: 110, onComplete: () => old.destroy() }); if (!id) return;
    const c = (this.prompt = s.add.container(640, 566)), room = (cap ? 82 : 32) + labelWidthOf(text) + 34, w = TOAST_W.find((q) => q >= room) ?? 480; c.add(s.add.image(0, 0, toastKey(s, w, 'info'))); if (cap) { const x0 = -(room - 34) / 2 + 26; c.add(s.add.image(x0, 0, capKey(s))); c.add(labelAt(s, x0, 0, cap, S_WORD, 0.5)); new Line(s, c, x0 + 30, 0, S_NAME, w - 90).set(text); } else new Line(s, c, 6, 0, S_NAME, w - 48, 0.5).set(text); this.root.add(c); c.setAlpha(0).setY(576); s.tweens.add({ targets: c, alpha: 1, y: 566, duration: 150 });
  }
  /** From the driver's seat the car's own clocks do the work, and the map on its screen (touch keeps the round one: a tap on it opens the map). */
  seat(on: boolean, screen: boolean): void { if (this.afoot) return; this.dialBox.setVisible(!on); this.mapBox.setVisible(!on || !screen || this.g === TOUCH); }
  destroy(): void { this.root.destroy(); this.tap.destroy(); }
  show(on: boolean): void { this.root.setVisible(on); this.tap.setVisible(on).setActive(on); if (this.tap.input) this.tap.input.enabled = on; }

  /** Once a frame. */
  update(dt: number, l: Look, health: number): void {
    const d = this.day, s = this.s; this.hour.setText(clock(d.hour)); this.sky.setTexture(iconKey(s, skyIcon(d.hour % 24, d.rainAt(d.hour)), 32, '#ffd97a')); if (this.money && this.goal) { this.shown += (d.earned - this.shown) * Math.min(1, dt * 6); if (Math.abs(this.shown - d.earned) < 1) this.shown = d.earned; this.money.setText(`${cash(this.shown)} / ${cash(d.goal)}`); this.goal.setScale(Math.max(0.001, Math.min(1, this.shown / d.goal)) * 1.06, 0.62).setTint(d.earned >= d.goal ? 0x8fe08a : 0xffc24a); }
    this.jobs(l); this.guide(l.foot ? null : d.guide, dt, l.go); if (!l.foot) this.dial(dt, l, health); this.mini(dt, l); this.street.set(l.street || t('side')); if (l.limit !== this.limitV) { this.limitV = l.limit; this.limit.setTexture(limitKey(s, l.limit)); } const over = l.kmh > l.limit + 4; this.limit.setScale(over ? 1.06 + 0.08 * Math.sin(s.time.now * 0.012) : 1); this.wrong.setVisible(l.wrong && s.time.now % 700 < 480);
  }
  private jobs(l: Look): void {
    const d = this.day, j = d.job, s = this.s; let cap = '', to = '', sub = '', val = '', tone = 0, bar = -1, key = '';
    if (j) { const at = j.stops[j.i]; key = pinKey(s, PIN_OF[j.kind], KIND_COLOR[j.kind]); cap = NAMED.includes(j.kind) ? `${t('k_' + j.kind)}: ${WHO[j.who % WHO.length]}` : t('k_' + j.kind); to = at ? named(at.name) : ''; if (j.kind === 'rally') { const q = d.drift; val = (q >= 0 ? '+' : '−') + Math.abs(q).toFixed(1); tone = Math.abs(q) < 2 ? 0 : q > 0 ? 1 : 2; sub = `${t('gate')} ${j.i + 1}/${j.stops.length} · ${t('jHow_rally', { n: Math.round(d.steady) })}`.replace('·', '-'); } else { bar = j.care; if (j.kind !== 'ride' && j.kind !== 'guest') { const left = j.limit - j.t; val = left >= 0 ? mins(left) : t('late'); tone = left < 15 ? 1 : 0; if (j.stops.length > 1) cap += ` ${j.i + 1}/${j.stops.length}`; } if (l.task) { bar = -1; sub = l.task; } } }
    else if (this.free) { const g = d.guide.to; if (g) { key = pinKey(s, 'pin', RED); cap = t('to'); to = named(g.name); sub = far(d.guide.left); } }
    else { const o = d.near(l.x, l.z); if (o) { key = pinKey(s, PIN_OF[o.o.kind], KIND_COLOR[o.o.kind]); cap = t('jSeek'); to = t('k_' + o.o.kind); sub = far(o.d); val = cash(o.o.pay); } else { key = pinKey(s, 'pin', PETROL); cap = t('jSeek'); to = t('jNone'); } }
    this.job.setVisible(!!key); if (!key) return; this.jobPin.setTexture(key); this.jobCap.set(cap); this.jobTo.set(to); this.jobSub.set(bar < 0 ? sub : ''); [this.jobVal, this.jobVal2, this.jobVal3].forEach((v, i) => v.setText(i === tone ? val : '')); this.careBack.setVisible(bar >= 0); this.care.setVisible(bar > 0.01); if (bar > 0) this.care.setScale(bar, 1).setTint(bar > 0.72 ? 0x7fd17f : bar > 0.45 ? 0xffc24a : 0xff6a4d);
  }
  private guide(g: Guide | null, dt: number, go: Look['go']): void { const u = g?.turn, on = (!!u && !!g?.way) || !!go; this.nav.setAlpha(Phaser.Math.Clamp(this.nav.alpha + (on ? dt : -dt) * 5, 0, 1)); if (go) { this.navPic.setTexture(iconKey(this.s, go.icon, 46, '#ffffff', '#1d4f9e')); this.navFar.setText(far(go.far)); this.navTo.set(go.text); return; } if (!u || !on || !g) return; this.navPic.setTexture(iconKey(this.s, TURNS[u.kind], 46, '#ffffff', '#1d4f9e')); this.navFar.setText(far(u.dist)); this.navTo.set(u.kind === 'arrive' || u.kind === 'ahead' ? named(g.to!.name) : u.name || t('side')); }
  private dial(dt: number, l: Look, health: number): void {
    const [x, y, r] = this.g.dial, k = Math.min(1.03, l.kmh / this.max); this.angle += (k - this.angle) * Math.min(1, dt * 14); this.needle.setRotation(ANG(this.angle)); const over = l.kmh > l.limit + 9, v = String(Math.round(l.kmh)); this.kmh.setText(over ? '' : v); this.kmhRed.setText(over ? v : ''); this.gear.setText(l.gear); this.revK += (Math.min(1, l.rpm / (this.spec.red * 1.05)) - this.revK) * Math.min(1, dt * 18); const g = this.revs, R = (r - 13) * 0.95; g.clear(); g.lineStyle(r * 0.065, this.revK > 0.9 ? 0xd2301f : this.revK > 0.72 ? 0xe79a2b : 0x2f8f86, 1); g.beginPath(); g.arc(x, y, R, ANG(0), ANG(Math.max(0.01, this.revK))); g.strokePath();
    this.blink[0].setVisible(l.ind < 0 && l.on); this.blink[1].setVisible(l.ind > 0 && l.on); l.harm.forEach((h, i) => this.parts[i].setTint(h < 0.04 ? 0xdfe6ea : h < 0.25 ? 0xf3d06a : h < 0.6 ? 0xf0913c : 0xe0412e));
  }
  private mini(dt: number, l: Look): void {
    this.mapT += dt; const size = 200, turn = (): number => l.yaw + Math.PI; if (this.mapT < 0.085) { this.map.setRotation(turn() - this.drawn); return; } this.mapT = 0; const c = this.canvas.getContext(), k = l.foot ? 1.25 : 0.62 - Math.min(0.2, l.kmh * 0.0018), ahead = 26 / k, v: View = { x: l.x + Math.sin(l.yaw) * ahead * 0.5, z: l.z + Math.cos(l.yaw) * ahead * 0.5, k, up: l.yaw, w: size, h: size };
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, size, size); c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 1, 0, T); c.clip(); this.atlas.draw(c, v); const g = this.day.guide; if (g.way && !l.foot) this.atlas.way(c, v, g.pts, l);
    const R = size / 2 - 17; for (const m of l.marks) { let [px, py] = this.atlas.at(v, m.x, m.z); const dx = px - size / 2, dy = py - size / 2, q = Math.hypot(dx, dy); if (q > R) { if (!m.far) continue; px = size / 2 + (dx / q) * R; py = size / 2 + (dy / q) * R; } pin(c, px, py, m.big ? 15 : 11.5, m.kind, m.color); }
    const [ax, ay] = this.atlas.at(v, l.x, l.z); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 4; icon(c, 'me', ax, ay, 34, '#c22c1e', '#ffffff'); c.restore(); this.canvas.refresh(); this.drawn = turn(); this.map.setRotation(0); this.fresh = true;
  }
  private fresh = false;
  /** The same map on the screen of the dashboard. */
  onScreen(s: NonNullable<CarView['screen']>, time: string, night: number): void {
    if (!this.fresh) return; this.fresh = false; const { c, map } = s, W = c.canvas.width, H = c.canvas.height, w = 172, h = (w * H) / W, src = this.canvas.getSourceImage() as HTMLCanvasElement; c.save(); c.fillStyle = '#10161b'; c.fillRect(0, 0, W, H); c.globalAlpha = 1 - night * 0.45; c.drawImage(src, 100 - w / 2, 100 - h / 2, w, h, 0, 0, W, H); c.globalAlpha = 1; c.fillStyle = 'rgba(12,18,24,.78)'; c.fillRect(0, 0, W, 20); c.fillStyle = '#e8eef2'; c.font = '800 14px Nunito, sans-serif'; c.textBaseline = 'middle'; c.fillText(time, 9, 11); c.restore(); map.needsUpdate = true;
  }

  // ---------------------------------------------------------------- what comes and goes

  toast(tone: Tone, text: string, value = ''): void {
    const s = this.s, st = tone === 'bad' ? S_LATE : S_VAL, c = s.add.container(640, 0), room = labelWidthOf(text) + (value ? 26 + value.length * 13 : 0) + 52, w = TOAST_W.find((q) => q >= room) ?? TOAST_W[TOAST_W.length - 1]; c.add(s.add.image(0, 0, toastKey(s, w, tone))); new Line(s, c, -w / 2 + 28, 0, S_NAME, w - 46 - (value ? 20 + value.length * 13 : 0)).set(text); if (value) c.add(new GlyphText(s, w / 2 - 16, 0, value, st, 1, NUM)); this.root.add(c);
    while (this.toasts.length > 2) this.drop(this.toasts[0].c); this.toasts.push({ c, y: 0 }); this.stack(); c.setAlpha(0).setY(this.g.toast + (this.toasts.length - 1) * 54 - 16); s.tweens.add({ targets: c, alpha: 1, duration: 160 }); s.time.delayedCall(2700, () => this.drop(c));
  }
  private stack(): void { this.toasts.forEach((q, i) => { this.s.tweens.add({ targets: q.c, y: this.g.toast + i * 54, duration: 180, ease: 'Cubic.easeOut' }); }); }
  private drop(c: Phaser.GameObjects.Container): void { const i = this.toasts.findIndex((q) => q.c === c); if (i < 0) return; this.toasts.splice(i, 1); this.s.tweens.killTweensOf(c); this.s.tweens.add({ targets: c, alpha: 0, x: 610, duration: 200, onComplete: () => c.destroy() }); this.stack(); }
  /** What the passenger (or the customer) says. */
  say(text: string): void { const s = this.s; this.said?.destroy(); const [x, y] = this.g.job, c = (this.said = s.add.container(x, y + JH / 2 + 34)); c.add(s.add.image(0, 0, bubbleKey(s, JW, 52))); new Line(s, c, -JW / 2 + 18, 5, S_WORD, JW - 36).set(text); this.root.add(c); if (this.g === TOUCH) c.setX(x + 90); c.setAlpha(0).setScale(0.92); s.tweens.add({ targets: c, alpha: 1, scale: 1, duration: 170, ease: 'Back.easeOut' }); s.time.delayedCall(3600, () => { if (this.said === c) { this.said = null; s.tweens.add({ targets: c, alpha: 0, duration: 250, onComplete: () => c.destroy() }); } }); }
  shout(key: string): void { const l = fitWidth(labelAt(this.s, 640, 268, t(key), S_SHOUT, 0.5), 900), k = l.scale; this.root.add(l); l.setScale(k * 0.5).setAlpha(0); this.s.tweens.add({ targets: l, scale: k, alpha: 1, duration: 260, ease: 'Back.easeOut' }); this.s.tweens.add({ targets: l, alpha: 0, y: 240, delay: 2100, duration: 380, onComplete: () => l.destroy() }); }
  hint(key: string): void { const s = this.s, [x, y, w] = this.g.hint; this.hinted?.destroy(); const c = (this.hinted = s.add.container(x, y)); c.add(s.add.image(0, 0, plate(s, w + 52, 76))); const p = new Para(s, 0, 0, t(key), S_TEXT, w, 0.5); p.y = -p.textHeight / 2 - 1; c.add(p); this.root.add(c); c.setAlpha(0); s.tweens.add({ targets: c, alpha: 1, duration: 260 }); s.time.delayedCall(6800, () => this.unhint(c)); }
  /** No room for a hint now (on touch the offer's card stands there). */
  get busy(): boolean { return this.g === TOUCH && !!this.cardId; }
  private unhint(c: Phaser.GameObjects.Container | null = this.hinted): void { if (this.hinted === c) this.hinted = null; if (c?.scene) this.s.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: () => c.destroy() }); }
  /** The card of the offer (or the workshop) one stands by; `hold` fills its bar. */
  offer(o: Offer | null, hold: number, shop?: { cost: number }): void {
    const id = o ? 'o' + o.id : shop ? 'w' + shop.cost : ''; if (id !== this.cardId) {
      this.cardId = id; const old = this.card; if (old) this.s.tweens.add({ targets: old, alpha: 0, duration: 120, onComplete: () => old.destroy() }); this.card = null; this.cardBar = null; if (!id) return; if (this.g === TOUCH) this.unhint();
      const s = this.s, c = (this.card = s.add.container(this.g.card[0], this.g.card[1])), x0 = -CARD_W / 2 + 84; this.root.add(c); c.add(s.add.image(0, 0, plate(s, CARD_W, CARD_H))); c.add(s.add.image(-CARD_W / 2 + 44, -6, o ? pinKey(s, PIN_OF[o.kind], KIND_COLOR[o.kind]) : pinKey(s, 'shop', PETROL)));
      if (o) { const n = WHO[o.who % WHO.length], last = o.stops[o.stops.length - 1]; new Line(s, c, x0, -34, S_CAP, 240).set(NAMED.includes(o.kind) ? `${t('k_' + o.kind)}: ${n}` : t('k_' + o.kind)); new Line(s, c, x0, -8, S_NAME, 270).set(o.kind === 'photo' || WALKS.includes(o.kind) ? named(o.at.name) : o.kind === 'rally' ? `${t('gate')}: ${o.stops.length}` : named(last.name)); new Line(s, c, x0, 18, S_SMALL, 300).set(o.kind === 'photo' ? t('jHow_photo') : WALKS.includes(o.kind) ? `→ ${named(last.name)}, ${far(o.len)}` : `${far(o.len)}${o.stops.length > 1 && o.kind === 'parcel' ? ', ' + t('jStops', { n: o.stops.length }) : ''}. ${t('jHow_' + o.kind, { n: Math.round((o.gates.length ? o.gates[o.gates.length - 1].d / o.gates[o.gates.length - 1].t : 0) * 3.6) })}`); c.add(new GlyphText(s, CARD_W / 2 - 22, -26, cash(o.pay), S_VAL, 1, NUM)); }
      else { new Line(s, c, x0, -32, S_CAP, 300).set(t('shopHere')); new Line(s, c, x0, -4, S_NAME, 360).set(shop!.cost ? t('shopFix', { n: shop!.cost }) : t('shopOk')); }
      c.add(s.add.image(x0 + 170, 38, barKey(s, 340, 12, 'back'))); this.cardBar = s.add.image(x0, 38, barKey(s, 340, 12, 'fill')).setOrigin(0, 0.5).setTint(0x8fe08a); c.add(this.cardBar); c.setAlpha(0); s.tweens.add({ targets: c, alpha: 1, duration: 160 });
    }
    this.cardBar?.setScale(Math.max(0.001, hold), 1);
  }
}
const labelWidthOf = (text: string): number => labelWidth(text, S_NAME);
