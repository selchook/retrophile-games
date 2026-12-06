// Skull Isle: the armoury, a scene of its own opened from the treasure map (R, or its plank), with
// three pages (new-game skill §7g):
//   - RANKS: Doubloons and Black Pearls buy three lasting ranks of each finisher and skill (the
//     Spinning Cutlass, the Keel Splitter, the Boarding Lunge, the pistol, the cannon barrage, the
//     powder keg). Rank I hits harder; ranks II and III change what the move does.
//   - COMBOS: the three combos, their inputs and what they do (they chain only in combat).
//   - BOONS: every boon of the draft with its rarity and what it does.
// Also here: the run's boons beside the pause card (`pauseBoons`). Like the treasure map it is an
// old chart (chart.ts) with the menu theme's planks; every word and plank is painted under the
// Ayvago intro (`prebakeArmoury`, from main.ts), so opening it only places images.
// The game is adaptive. Landscape: the tabs under the title, the list on the left, the picked
// item's plank on the right. Portrait: the list in the middle, the plank across the foot.
import Phaser from 'phaser';
import {
  t, isLandscape, playSfx, labelTexture, skinTexture, menuTheme, SKIN_PAD, bakeButton, bakePara, glyphAtlas, labelAt,
  fitWidth, GlyphText, Para, KitButton, themeCard, keyHelpShown, type LabelStyle,
} from '@core';
import { TRACK_IDS, MAX_RANK, RANK_COST, BOON_IDS, BOON_RARITY, type TrackId, type BoonId } from './upgrades';
import { loadMeta, saveMeta, rankState, buyRank, type Meta } from './meta';
import { trackArt, boonArt, DOUBLOON, PEARL, makeArt } from './art';
import { stepFocus, note, bakeNote, rarityStyle, RARITY_INK } from './shop';
import { chartTexture, compassRose, rhumbLines, scrollBanner, waves, shipDoodle, RED_INK } from './chart';
import type { Finisher } from './defs';

type Page = 'ranks' | 'combos' | 'boons';
const PAGES: Page[] = ['ranks', 'combos', 'boons'];
const PAGE_KEY: Record<Page, string> = { ranks: 'tabRanks', combos: 'tabCombos', boons: 'tabBoons' };
const COMBOS: { fin: Finisher; key: string }[] = [{ fin: 'cyclone', key: 'chain' }, { fin: 'cleave', key: 'heavy' }, { fin: 'lunge', key: 'dash' }];
const ROMAN = ['I', 'II', 'III'];

const INK = '#3a2210';
const GREEN = 0x3f7a3a, WOOD = 0x8a5a2e, RED = 0x8e1c22;
const PORT = (): boolean => !isLandscape();

// the styles (shared with the prebake, so the painted keys match)
const TITLE: LabelStyle = { size: 50, color: '#7a1e12', stroke: null, shadow: false };
const SUB: LabelStyle = { size: 18, color: INK, stroke: null, shadow: false, body: true };
const PURSE: LabelStyle = { size: 28, color: '#ffe68a', stroke: '#2a1206', strokeWidth: 5 };
const TAB: LabelStyle = { size: 28 };
const NAME: LabelStyle = { size: 25, color: INK, stroke: null, shadow: false };
const SMALL: LabelStyle = { size: 20, color: INK, stroke: null, shadow: false };
const PIP: LabelStyle = { size: 20, color: INK, stroke: null, shadow: false };
const INFO_NAME: LabelStyle = { size: 30, color: '#ffe68a', stroke: '#2a1206', strokeWidth: 5 };
const INFO_LINE: LabelStyle = { size: 20, color: '#f4e8d0', stroke: '#2a1206', strokeWidth: 3, body: true };
const INFO_OWN: LabelStyle = { size: 20, color: '#9aff9a', stroke: '#2a1206', strokeWidth: 3, body: true };
const COST: LabelStyle = { size: 28, color: '#fff6d8', stroke: '#2a1206', strokeWidth: 5 };
const BUY_STATE: LabelStyle = { size: 28, color: '#fff6d8', stroke: '#2a1206', strokeWidth: 5 };
const BACK: LabelStyle = { size: 30 };
const KEYS: LabelStyle = { size: 15, color: INK, stroke: null, shadow: false, body: true };
const C_NAME: LabelStyle = { size: 30, color: '#7a1e12', stroke: null, shadow: false };
const C_INPUT: LabelStyle = { size: 22, color: '#1f5a8a', stroke: null, shadow: false };
const C_DESC: LabelStyle = { size: 19, color: INK, stroke: null, shadow: false, body: true };
/** The rarities' words on the dark plank. */
const RAR_LIGHT: Record<'common' | 'rare' | 'epic' | 'legendary', LabelStyle> = {
  common: { size: 20, color: '#e8d8c0', stroke: '#2a1206', strokeWidth: 3 }, rare: { size: 20, color: '#8ac4ff', stroke: '#2a1206', strokeWidth: 3 },
  epic: { size: 20, color: '#d89aff', stroke: '#2a1206', strokeWidth: 3 }, legendary: { size: 20, color: '#ffc83a', stroke: '#2a1206', strokeWidth: 3 },
};
const B_NAME: LabelStyle = { size: 19, color: INK, stroke: null, shadow: false, body: true };
// the pause card's
const P_HEAD: LabelStyle = { size: 22, color: '#8a1c24', stroke: null, shadow: false };
const P_NAME: LabelStyle = { size: 17, color: '#2a1e14', stroke: null, shadow: false, body: true };
const P_BODY: LabelStyle = { size: 17, color: '#3a2a1a', stroke: null, shadow: false, body: true };

/** Sizes per orientation. */
interface Lay {
  title: [number, number]; sub: [number, number, number]; tabs: [number, number]; tabW: number;
  purse: [number, number]; pearls: [number, number];
  /** The list: ranks' rows, the boons' grid, the combo cards. */
  rankX: number; rankY: number; rankH: number; rankW: number;
  boonX: number; boonY: number; boonCols: number; boonDX: number; boonDY: number;
  combo: (i: number) => [number, number]; comboW: number; comboH: number; comboText: number; note: [number, number, number];
  /** The picked item's plank (centre and size), its text width; BACK; the keys. */
  info: [number, number]; infoW: number; infoH: number; infoText: number;
  back: [number, number]; keys: [number, number];
}
const LAND: Lay = {
  title: [470, 66], sub: [470, 118, 620], tabs: [470, 166], tabW: 200,
  purse: [1060, 64], pearls: [1060, 124],
  rankX: 96, rankY: 236, rankH: 72, rankW: 720,
  boonX: 96, boonY: 222, boonCols: 3, boonDX: 250, boonDY: 46,
  combo: (i) => [228 + i * 410, 410], comboW: 380, comboH: 360, comboText: 330, note: [640, 630, 1100],
  info: [1060, 404], infoW: 380, infoH: 410, infoText: 330,
  back: [1060, 662], keys: [470, 676],
};
const PORTL: Lay = {
  title: [360, 84], sub: [360, 132, 460], tabs: [360, 274], tabW: 214,
  purse: [230, 196], pearls: [490, 196],
  rankX: 60, rankY: 368, rankH: 92, rankW: 600,
  boonX: 52, boonY: 352, boonCols: 2, boonDX: 316, boonDY: 46,
  combo: (i) => [360, 444 + i * 262], comboW: 660, comboH: 246, comboText: 430, note: [360, 1146, 640],
  info: [360, 1048], infoW: 660, infoH: 200, infoText: 420,
  back: [360, 1222], keys: [360, 1176],
};
const LAY = (): Lay => (PORT() ? PORTL : LAND);

const rankLines = (id: TrackId): string[] => [t('rk_1'), t(`rk_${id}_2`), t(`rk_${id}_3`)];
const comboInput = (k: string): string => t('cin_' + k);

/** The armoury's chart: aged parchment with a compass, rhumb lines, a ship and the title's scroll. */
function armouryChart(scene: Phaser.Scene): string {
  const { width, height } = scene.scale;
  const ox = 14, oy = 10, L = LAY();
  return chartTexture(scene, 'si-chart-armoury', width - ox * 2, height - oy * 2, 9127, (g, r) => {
    const at = (x: number, y: number): [number, number] => [x - ox, y - oy];
    if (PORT()) {
      rhumbLines(g, ...at(620, 120), 1300, 0.12);
      compassRose(g, ...at(640, 118), 40);
      shipDoodle(g, ...at(84, 120), 0.55, 1);
      waves(g, ...at(360, 1100), 4, r);
    } else {
      rhumbLines(g, ...at(1180, 600), 1500, 0.12);
      compassRose(g, ...at(80, 92), 40);
      waves(g, ...at(200, 640), 3, r); waves(g, ...at(760, 640), 3, r);
      shipDoodle(g, ...at(880, 96), 0.5, -1);
    }
    scrollBanner(g, ...at(L.title[0], L.title[1]), 430, 62);
  });
}

/** Paints the armoury's chart, planks and words and the pause card's (Boot, under the Ayvago intro). */
export function prebakeArmoury(scene: Phaser.Scene): void {
  const P = menuTheme()!.palette;
  const L = LAY();
  armouryChart(scene);
  labelTexture(scene, t('armoury'), TITLE);
  bakePara(scene, t('armourySub'), SUB, L.sub[2]);
  for (const o of [PURSE, COST]) glyphAtlas(scene, o);
  bakeButton(scene, 'plate', 200, 54, P.board);
  for (const pg of PAGES) labelTexture(scene, t(PAGE_KEY[pg]), TAB);
  bakeButton(scene, 'button', L.tabW, 56, WOOD, false, true);
  for (const id of TRACK_IDS) {
    labelTexture(scene, t('tr_' + id), NAME);
    labelTexture(scene, t('tr_' + id), INFO_NAME);
    for (const line of rankLines(id)) { bakePara(scene, line, INFO_LINE, L.infoText); bakePara(scene, line, INFO_OWN, L.infoText); }
  }
  for (const n of ROMAN) labelTexture(scene, n, PIP);
  labelTexture(scene, t('maxed'), BUY_STATE);
  skinTexture(scene, 'board', L.infoW, L.infoH);
  bakeButton(scene, 'button', 220, 70, GREEN, true);
  // the combos
  bakeNote(scene, L.comboW, L.comboH);
  for (const c of COMBOS) {
    labelTexture(scene, t('fin_' + c.fin), C_NAME);
    labelTexture(scene, comboInput(c.key), C_INPUT);
    bakePara(scene, t('combo_' + c.key), C_DESC, L.comboText);
  }
  for (const k of ['combosNote', 'combosKeys', 'combosTouch']) bakePara(scene, t(k), SUB, L.note[2]);
  // the boons
  for (const id of BOON_IDS) {
    labelTexture(scene, t('bn_' + id), B_NAME);
    labelTexture(scene, t('bn_' + id), INFO_NAME);
    bakePara(scene, t('bd_' + id), INFO_LINE, L.infoText);
  }
  for (const r of ['common', 'rare', 'epic', 'legendary'] as const) { labelTexture(scene, t('rar_' + r), rarityStyle(r)); labelTexture(scene, t('rar_' + r), RAR_LIGHT[r]); }
  bakePara(scene, t('boonsNote'), INFO_LINE, L.infoText);
  labelTexture(scene, t('mapBack'), BACK);
  bakeButton(scene, 'button', 240, 64, WOOD);
  labelTexture(scene, t('armouryKeys'), KEYS);
  // the pause card
  if (PORT()) themeCard(scene, 0, 0, 680, 236).destroy();
  else themeCard(scene, 0, 0, PCARD_W, PCARD_H).destroy();
  labelTexture(scene, t('pauseBoons'), P_HEAD);
  bakePara(scene, t('noBoons'), P_BODY, (PORT() ? 680 : PCARD_W) - 60);
  for (const id of BOON_IDS) labelTexture(scene, t('bn_' + id), P_NAME);
}

interface Item { x: number; y: number; box: Phaser.GameObjects.Container; ring: Phaser.GameObjects.Graphics; track?: TrackId; boon?: BoonId; pips?: Phaser.GameObjects.Graphics }

export class ArmouryScene extends Phaser.Scene {
  private meta!: Meta;
  private page: Page = 'ranks';
  private tabs: KitButton[] = [];
  private layer!: Phaser.GameObjects.Container;
  private items: Item[] = [];
  private focus = 0;
  private purse!: GlyphText;
  private pearls!: GlyphText;
  private info!: Phaser.GameObjects.Container;
  private infoBody: Phaser.GameObjects.GameObject[] = [];
  private buyBtn!: KitButton;
  private buyCost!: GlyphText;
  private buyCoin!: Phaser.GameObjects.Image;
  private buyPearl!: Phaser.GameObjects.Image;
  private buyPearls!: GlyphText;
  private buyMax!: Phaser.GameObjects.Image;
  private closed = false;
  private from = 'Board';

  constructor() { super('Armoury'); }

  create(data: { from?: string }): void {
    makeArt(this);
    this.from = data?.from ?? 'Board';
    this.meta = loadMeta();
    this.closed = false;
    this.items = [];
    this.tabs = [];
    this.page = 'ranks';
    const { width, height } = this.scale;
    const L = LAY(), P = menuTheme()!.palette;
    this.add.rectangle(0, 0, width, height, 0x04080c, 0.85).setOrigin(0).setInteractive();
    this.add.image(width / 2, height / 2, armouryChart(this));
    fitWidth(labelAt(this, L.title[0], L.title[1], t('armoury'), TITLE), 400);
    new Para(this, L.sub[0], L.sub[1] - 10, t('armourySub'), SUB, L.sub[2], 0.5, 21);
    // the purse: doubloons and Black Pearls
    const plate = (x: number, y: number, icon: string): GlyphText => {
      const chip = this.add.container(x, y);
      chip.add(this.add.image(0, SKIN_PAD / 2, skinTexture(this, 'plate', 200, 54, 'up', P.board)));
      chip.add(this.add.image(-62, 0, icon).setDisplaySize(40, 40));
      const g = new GlyphText(this, 12, 0, '', PURSE);
      chip.add(g);
      return g;
    };
    this.purse = plate(L.purse[0], L.purse[1], DOUBLOON);
    this.pearls = plate(L.pearls[0], L.pearls[1], PEARL);
    PAGES.forEach((pg, i) => {
      const b = new KitButton(this, L.tabs[0] + (i - 1) * (L.tabW + 14), L.tabs[1], { w: L.tabW, h: 56, color: WOOD, label: t(PAGE_KEY[pg]), style: TAB, on: pg === this.page }, () => this.show(pg));
      this.tabs.push(b);
    });
    this.layer = this.add.container(0, 0);
    // the picked item's plank: its name, its lines and the buy button (ranks)
    const info = this.add.container(L.info[0], L.info[1]);
    info.add(this.add.image(0, SKIN_PAD / 2, skinTexture(this, 'board', L.infoW, L.infoH)));
    this.info = info;
    const port = PORT();
    this.buyBtn = new KitButton(this, port ? L.infoW / 2 - 130 : 0, port ? 0 : L.infoH / 2 - 60, { w: 220, h: 70, color: GREEN, sfx: null, tapWhenOff: true }, () => this.buy());
    this.buyCoin = this.add.image(0, 0, DOUBLOON).setDisplaySize(30, 30);
    this.buyCost = new GlyphText(this, 0, 0, '', COST);
    this.buyPearl = this.add.image(0, 0, PEARL).setDisplaySize(30, 30);
    this.buyPearls = new GlyphText(this, 0, 0, '', COST);
    this.buyBtn.addContent(this.buyCoin, this.buyCost, this.buyPearl, this.buyPearls);
    this.buyMax = labelAt(this, this.buyBtn.x, this.buyBtn.y, t('maxed'), BUY_STATE);
    info.add([this.buyBtn, this.buyMax]);
    new KitButton(this, L.back[0], L.back[1], { w: 240, h: 64, color: WOOD, label: t('mapBack'), style: BACK }, () => this.close());
    if (!this.sys.game.device.input.touch) labelAt(this, L.keys[0], L.keys[1], t('armouryKeys'), KEYS);

    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (this.closed) return;
      if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyR') { this.close(); return; }
      if (e.code === 'Tab') { e.preventDefault(); this.show(PAGES[(PAGES.indexOf(this.page) + 1) % PAGES.length]); return; }
      if (e.code === 'Enter' || e.code === 'Space') { this.buy(); return; }
      const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] } as Record<string, number[]>)[e.code];
      if (dir) this.move(dir[0], dir[1]);
    });
    this.show('ranks', true);
    this.cameras.main.setAlpha(0);
    this.tweens.add({ targets: this.cameras.main, alpha: 1, duration: 200 });
  }

  /** Opens a page: its list, and the plank of its first item (the combos have no plank). */
  private show(pg: Page, first = false): void {
    if (!first && pg === this.page) return;
    if (!first) playSfx(this, 'move', { volume: 0.35 });
    this.page = pg;
    this.tabs.forEach((b, i) => b.setSelected(PAGES[i] === pg));
    this.layer.removeAll(true);
    this.items = [];
    const L = LAY();
    if (pg === 'ranks') {
      TRACK_IDS.forEach((id, i) => {
        const y = L.rankY + i * L.rankH, x = L.rankX;
        const box = this.add.container(0, 0);
        const ring = this.add.graphics();
        const pips = this.add.graphics();
        box.add([ring, this.add.image(x + 30, y, trackArt(id)).setDisplaySize(56, 56), fitWidth(labelAt(this, x + 70, y, t('tr_' + id), NAME, 0), PORT() ? 260 : 300), pips]);
        const px0 = x + L.rankW - 170;
        ROMAN.forEach((n, k) => box.add(labelAt(this, px0 + k * 58, y, n, PIP)));
        const hit = this.add.zone(x + L.rankW / 2 - 10, y, L.rankW, L.rankH - 6).setInteractive({ useHandCursor: true });
        const idx = this.items.length;
        hit.on('pointerup', () => { if (this.focus === idx) this.buy(); else { this.focus = idx; playSfx(this, 'move', { volume: 0.3 }); this.refresh(); } });
        box.add(hit);
        this.layer.add(box);
        this.items.push({ x: x + L.rankW / 2, y, box, ring, track: id, pips });
      });
    } else if (pg === 'combos') {
      COMBOS.forEach((c, i) => {
        const [x, y] = L.combo(i);
        const box = this.add.container(x, y);
        box.add(note(this, 0, 0, L.comboW, L.comboH));
        if (PORT()) {
          box.add(this.add.image(-L.comboW / 2 + 80, -40, trackArt(c.fin)).setDisplaySize(96, 96));
          box.add(fitWidth(labelAt(this, -L.comboW / 2 + 80, 40, ROMAN[i], C_NAME), 80));
          box.add(fitWidth(labelAt(this, -L.comboW / 2 + 160, -84, t('fin_' + c.fin), C_NAME, 0), L.comboText));
          box.add(fitWidth(labelAt(this, -L.comboW / 2 + 160, -50, comboInput(c.key), C_INPUT, 0), L.comboText));
          box.add(new Para(this, -L.comboW / 2 + 160, -30, t('combo_' + c.key), C_DESC, L.comboText, 0, 22));
        } else {
          box.add(this.add.image(0, -L.comboH / 2 + 74, trackArt(c.fin)).setDisplaySize(96, 96));
          box.add(fitWidth(labelAt(this, 0, -L.comboH / 2 + 146, t('fin_' + c.fin), C_NAME), L.comboText));
          box.add(fitWidth(labelAt(this, 0, -L.comboH / 2 + 182, comboInput(c.key), C_INPUT), L.comboText));
          box.add(new Para(this, 0, -L.comboH / 2 + 204, t('combo_' + c.key), C_DESC, L.comboText, 0.5, 22));
        }
        this.layer.add(box);
      });
      const touch = this.sys.game.device.input.touch;
      const n1 = new Para(this, L.note[0], L.note[1] - 24, t('combosNote'), SUB, L.note[2], 0.5, 21);
      const n2 = new Para(this, L.note[0], L.note[1] - 24 + n1.textHeight, t(touch ? 'combosTouch' : 'combosKeys'), SUB, L.note[2], 0.5, 21);
      this.layer.add([n1, n2]);
    } else {
      BOON_IDS.forEach((id, i) => {
        const col = i % L.boonCols, row = Math.floor(i / L.boonCols);
        const x = L.boonX + col * L.boonDX, y = L.boonY + row * L.boonDY;
        const box = this.add.container(0, 0);
        const ring = this.add.graphics();
        box.add([ring, this.add.image(x + 18, y, boonArt(id)).setDisplaySize(40, 40), fitWidth(labelAt(this, x + 44, y, t('bn_' + id), B_NAME, 0), L.boonDX - 60)]);
        const hit = this.add.zone(x + L.boonDX / 2 - 10, y, L.boonDX - 8, L.boonDY - 4).setInteractive({ useHandCursor: true });
        const idx = this.items.length;
        hit.on('pointerup', () => { this.focus = idx; playSfx(this, 'move', { volume: 0.3 }); this.refresh(); });
        box.add(hit);
        this.layer.add(box);
        this.items.push({ x: x + L.boonDX / 2, y, box, ring, boon: id });
      });
    }
    this.focus = 0;
    if (pg === 'ranks') this.focus = Math.max(0, this.items.findIndex((it) => rankState(this.meta, it.track!) === 'open'));
    this.info.setVisible(pg !== 'combos');
    this.refresh();
  }

  private refresh(): void {
    this.purse.setText(String(this.meta.doubloons));
    this.pearls.setText(String(this.meta.pearls));
    const L = LAY();
    this.items.forEach((it, i) => {
      const on = i === this.focus;
      const g = it.ring.clear();
      if (it.track) {
        const st = rankState(this.meta, it.track), r = this.meta.ranks[it.track] ?? 0;
        const x0 = L.rankX - 12, w = L.rankW, h = L.rankH - 10;
        g.fillStyle(0x3a2210, 0.14).fillRoundedRect(x0 + 3, it.y - h / 2 + 5, w, h, 16);
        g.fillStyle(st === 'max' ? 0xdfe8c0 : 0xf6e8c4, 0.95).fillRoundedRect(x0, it.y - h / 2, w, h, 16);
        g.lineStyle(on ? 5 : 2, on ? RED_INK : 0x6a4a2a, on ? 1 : 0.7).strokeRoundedRect(x0, it.y - h / 2, w, h, 16);
        // the three ranks: an inked ring each, filled gold when owned, the next one red when affordable
        const pg = it.pips!.clear();
        const px0 = L.rankX + L.rankW - 170;
        for (let k = 0; k < MAX_RANK; k++) {
          const own = k < r, next = k === r && st === 'open';
          pg.fillStyle(own ? 0xffc83a : 0xf6e8c4, 1).fillCircle(px0 + k * 58, it.y, 23);
          pg.lineStyle(own ? 4 : 2.5, own ? 0x8a5a10 : next ? RED_INK : 0x8a7a6a, 1).strokeCircle(px0 + k * 58, it.y, 23);
        }
      } else if (it.boon) {
        const rar = BOON_RARITY[it.boon];
        g.fillStyle(RARITY_INK[rar], on ? 0.3 : 0.12).fillRoundedRect(it.x - L.boonDX / 2 + 2, it.y - L.boonDY / 2 + 3, L.boonDX - 12, L.boonDY - 6, 12);
        if (on) g.lineStyle(4, RED_INK, 1).strokeRoundedRect(it.x - L.boonDX / 2 + 2, it.y - L.boonDY / 2 + 3, L.boonDX - 12, L.boonDY - 6, 12);
      }
    });
    // the plank
    for (const o of this.infoBody) o.destroy();
    this.infoBody = [];
    const it = this.items[this.focus];
    if (!it || this.page === 'combos') return;
    const port = PORT();
    const tx = port ? -L.infoW / 2 + 30 : -L.infoText / 2;
    let y = port ? -L.infoH / 2 + 34 : -L.infoH / 2 + 40;
    const add = (o: Phaser.GameObjects.GameObject) => { this.info.add(o); this.infoBody.push(o); };
    const width = port ? L.infoText : L.infoText;
    if (it.track) {
      const id = it.track, r = this.meta.ranks[id] ?? 0, st = rankState(this.meta, id);
      add(fitWidth(labelAt(this, tx, y, t('tr_' + id), INFO_NAME, 0), width));
      y += port ? 24 : 32;
      rankLines(id).forEach((line, k) => {
        const p = new Para(this, tx, y, line, k < r ? INFO_OWN : INFO_LINE, width, 0, 23);
        add(p);
        y += p.textHeight + 4;
      });
      this.buyBtn.setVisible(st !== 'max');
      this.buyMax.setVisible(st === 'max');
      if (st !== 'max') {
        const c = RANK_COST[r];
        this.buyCost.setText(String(c.doubloons));
        this.buyPearls.setText(String(c.pearls));
        const pearls = c.pearls > 0;
        this.buyPearl.setVisible(pearls); this.buyPearls.setVisible(pearls);
        const w = 30 + 4 + this.buyCost.textWidth + (pearls ? 16 + 30 + 4 + this.buyPearls.textWidth : 0);
        let x = -w / 2;
        this.buyCoin.setX(x + 15); x += 34;
        this.buyCost.setX(x + this.buyCost.textWidth / 2); x += this.buyCost.textWidth + 16;
        this.buyPearl.setX(x + 15); x += 34;
        this.buyPearls.setX(x + this.buyPearls.textWidth / 2);
        this.buyBtn.setEnabled(st === 'open');
      }
    } else if (it.boon) {
      const id = it.boon, rar = BOON_RARITY[id];
      this.buyBtn.setVisible(false); this.buyMax.setVisible(false);
      add(fitWidth(labelAt(this, tx, y, t('bn_' + id), INFO_NAME, 0), width));
      y += port ? 26 : 34;
      add(labelAt(this, tx, y, t('rar_' + rar), RAR_LIGHT[rar], 0));
      y += 18;
      const p = new Para(this, tx, y, t('bd_' + id), INFO_LINE, width, 0, 23);
      add(p);
      y += p.textHeight + 12;
      add(new Para(this, tx, y, t('boonsNote'), INFO_LINE, width, 0, 23));
    }
  }

  private move(dx: number, dy: number): void {
    if (!this.items.length) return;
    const best = stepFocus(this.items, this.focus, dx, dy);
    if (best >= 0) { this.focus = best; playSfx(this, 'move', { volume: 0.3 }); this.refresh(); }
  }

  private buy(): void {
    const it = this.items[this.focus];
    if (this.page !== 'ranks' || !it?.track) return;
    if (!buyRank(this.meta, it.track)) {
      playSfx(this, 'error', { volume: 0.4 });
      this.tweens.add({ targets: it.box, x: { from: -8, to: 0 }, duration: 260, ease: 'Elastic.easeOut' });
      return;
    }
    saveMeta(this.meta);
    playSfx(this, 'buy', { volume: 0.6 });
    const sp = this.add.particles(it.x + LAY().rankW / 2 - 170, it.y, PEARL, { speed: { min: 100, max: 220 }, scale: { start: 0.25, end: 0 }, lifespan: 480, quantity: 10, emitting: false });
    sp.explode(10);
    this.time.delayedCall(600, () => sp.destroy());
    this.refresh();
  }

  /** Test hook: gives doubloons and pearls and refreshes. */
  testGive(d: number, p: number): void { this.meta.doubloons += d; this.meta.pearls += p; saveMeta(this.meta); this.refresh(); }
  /** Test hook: opens a page. */
  testPage(pg: Page): void { this.show(pg); }

  private close(): void {
    if (this.closed) return;
    this.closed = true;
    playSfx(this, 'move', { volume: 0.35 });
    const from = this.scene.get(this.from);
    this.scene.stop();
    this.scene.resume(this.from);
    from.events.emit('armoury-closed');
  }
}

// ------------------------------------------------------------------ beside the pause card

/** The pause card's size (landscape: left of the core's pause card). */
const PCARD_W = 300, PCARD_H = 440;

/**
 * Beside the pause card (added to the Pause scene as it opens): the run's boons, each with its
 * icon on a disc of its rarity's colour. Landscape: a card on the left; portrait: a strip of icons
 * along the bottom.
 */
export function pauseBoons(scene: Phaser.Scene, boons: readonly BoonId[]): void {
  const root = scene.add.container(0, 0).setDepth(5);
  const { width, height } = scene.scale;
  if (PORT()) {
    // along the bottom; with the core's key strip there (a desktop in portrait), a slimmer one on top
    const slim = keyHelpShown(scene);
    const W = 680, H = slim ? 136 : 236, y = slim ? 30 + H / 2 : height - 24 - H / 2, top = y - H / 2;
    const per = slim ? 15 : 9, gap = slim ? 42 : 70, r = slim ? 17 : 30, row = slim ? 36 : 72;
    root.add(themeCard(scene, width / 2, y, W, H));
    root.add(labelAt(scene, width / 2, top + 32, t('pauseBoons'), P_HEAD));
    if (!boons.length) root.add(new Para(scene, width / 2, top + (slim ? 58 : 64), t('noBoons'), P_BODY, W - 60, 0.5, 21));
    boons.slice(0, per * 2).forEach((id, i) => {
      const x = width / 2 + ((i % per) - (Math.min(per, boons.length) - 1) / 2) * gap, yy = top + (slim ? 70 : 104) + Math.floor(i / per) * row;
      const g = scene.add.graphics();
      g.fillStyle(RARITY_INK[BOON_RARITY[id]], 0.35).fillCircle(x, yy, r).lineStyle(3, RARITY_INK[BOON_RARITY[id]], 1).strokeCircle(x, yy, r);
      root.add(g);
      root.add(scene.add.image(x, yy, boonArt(id)).setDisplaySize(r * 1.5, r * 1.5));
    });
  } else {
    const x = 186, y = 330, top = y - PCARD_H / 2;
    root.add(themeCard(scene, x, y, PCARD_W, PCARD_H));
    root.add(labelAt(scene, x, top + 34, t('pauseBoons'), P_HEAD));
    if (!boons.length) root.add(new Para(scene, x, top + 64, t('noBoons'), P_BODY, PCARD_W - 60, 0.5, 21));
    // up to 12 by name; more as a grid of icons
    const named = boons.length <= 11;
    boons.slice(0, named ? 11 : 30).forEach((id, i) => {
      const xx = named ? x - PCARD_W / 2 + 46 : x - PCARD_W / 2 + 46 + (i % 5) * 52, yy = named ? top + 76 + i * 33 : top + 80 + Math.floor(i / 5) * 54;
      const g = scene.add.graphics();
      g.fillStyle(RARITY_INK[BOON_RARITY[id]], 0.35).fillCircle(xx, yy, named ? 15 : 22).lineStyle(2, RARITY_INK[BOON_RARITY[id]], 1).strokeCircle(xx, yy, named ? 15 : 22);
      root.add(g);
      root.add(scene.add.image(xx, yy, boonArt(id)).setDisplaySize(named ? 26 : 36, named ? 26 : 36));
      if (named) root.add(fitWidth(labelAt(scene, xx + 24, yy, t('bn_' + id), P_NAME, 0), PCARD_W - 90));
    });
  }
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 160 });
}
