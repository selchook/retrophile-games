// Okey referee bench (protocol 2.10, platform ADR 0033): two Okey pages at one table with two
// bots, the way ayvago.com seats them, with the platform's part played in the host page and no
// Firebase. The referee is the platform's own engine: tools/okey-referee/referee.ts (a verbatim
// copy of selchook/retrophile packages/shared/src/okey/referee.ts) and the callable's pure step
// (tools/okey-referee/table.ts), bundled by esbuild into the host page. The page answers every
// GHA_REFEREE_ACT with GHA_REFEREE_RESULT after --latency ms (default 120; a `start` after 4 s
// at least, like a cold function) and sends
// GHA_REFEREE_STATE to every page after each change, the view first and the rack --rack-lag ms later
// (default 30; the platform's two database listeners, which on ayvago.com can be a few hundred ms
// apart); it also claims overdue turns like the table page.
//
// Checks, in order:
//   1. both pages wait ("Dealing the tiles…") until the host's game sends `start`; the guest's
//      `start` would be refused; after the deal both draw the same table, each its own rack;
//   2. a move out of turn is refused (`not-your-turn`) with a short word, the screen still the
//      referee's table;
//   3. a throw the referee refuses (a tile not in the rack) is shown at once and then taken back:
//      the tile returns to its slot;
//   4. the player's own arrangement of the rack survives every update (tiles keep their slots);
//   5. a player who stalls: the page claims the overdue turn, the referee plays it (`auto`), and
//      the stalled page shows that move;
//   6. a page reloads mid-hand: its menu sits straight down at the match and redraws it;
//   7. the hand ends on both pages with the same result; the guest's NEXT HAND deals hand 2;
//   8. the match ends (`done`, --hands, default 2) on both pages with the same scores;
//  10. the host's REMATCH deals a second match (`start` after `done`) and both pages draw it;
//   9. after every settle each page shows the referee's table: its rack, the discards, counts;
//      no old relay messages (act / next / hello / sync); no page errors.
//      Every refusal is one the bench asks for (`not-host`, `not-your-turn`, `not-in-rack`) or a
//      late timeout claim (`too-early`): a move sent twice (`wrong-phase`) fails it.
// Usage: node scripts/referee-harness.mjs [--dev] [--shots] [--latency 120] [--rack-lag 30] [--hands 2] [--lang tr|en]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { EMBED_NOISE } from './console-noise.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const esbuild = require('esbuild');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => (args.includes(name) ? args[args.indexOf(name) + 1] : dflt);
const dev = args.includes('--dev');
const shots = args.includes('--shots');
const latency = Number(opt('--latency', 120));
const hands = Number(opt('--hands', 2));
const rackLag = Number(opt('--rack-lag', 30));
const lang = opt('--lang', 'tr');
const slug = 'okey';
if (!existsSync(dev ? join(root, 'games', slug, 'index.html') : join(root, 'dist', 'games', slug, 'index.html'))) {
  console.error('okey is not built (run npm run build, or pass --dev)');
  process.exit(1);
}

const bundle = await esbuild.build({
  entryPoints: [join(root, 'tools', 'okey-referee', 'table.ts')],
  bundle: true, write: false, format: 'iife', globalName: 'OkeyReferee', target: 'es2022',
});
const refereeJs = bundle.outputFiles[0].text;

const GAME_PORT = 4600 + Math.floor(Math.random() * 90);
const HOST_PORT = 3000;   // an allowed platform origin in the adapter
const GAME_ORIGIN = `http://localhost:${GAME_PORT}`;
const W = 1280, H = 720;

const server = spawn('npx', dev ? ['vite', '--port', String(GAME_PORT), '--strictPort'] : ['vite', 'preview', '--port', String(GAME_PORT), '--strictPort'],
  { cwd: root, stdio: 'pipe', detached: true, env: { ...process.env, VITE_CACHE_DIR: join(tmpdir(), `ayvago-vite-${GAME_PORT}`) } });
await new Promise((r) => { server.stdout.on('data', (d) => String(d).includes('Local') && r()); setTimeout(r, 10000); });

const page = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#111;display:flex;gap:8px" id="b">
<script>${refereeJs}</script>
<script>
  const SEATS = [
    { name: 'Ada', character: 'zombie', bot: false },
    { name: 'Bora', character: 'rookie', bot: false },
    { name: 'Ayşe', bot: true },
    { name: 'Mehmet', bot: true },
  ];
  const HUMANS = [0, 1];
  const SETTINGS = { hands: ${hands}, turnSeconds: 15, bots: true };
  const LATENCY = ${latency};
  window.hostSeat = 0;
  window.frames_ = [null, null];
  window.started = [false, false];
  window.table = OkeyReferee.createTable({ bots: SEATS.map((s) => s.bot), hands: SETTINGS.hands, turnSeconds: SETTINGS.turnSeconds, hostSeat: 0 });
  window.acts = [];      // every GHA_REFEREE_ACT: { seat, act, move, hand, ok, reason, rev, at }
  window.relayed = [];   // every GHA_MOVE_OUT payload type
  window.ends = [];
  window.claims = [];
  window.send = (i, m) => { const f = frames_[i]; if (f) f.contentWindow.postMessage(m, '${GAME_ORIGIN}'); };
  const present = () => [0, 1, 2, 3].map((s) => !!frames_[s]);
  // the platform's two listeners: the view and this seat's rack arrive one after the other
  let shown = [{ view: null, viewRev: 0, rack: null, rackRev: 0 }, { view: null, viewRev: 0, rack: null, rackRev: 0 }];
  const stateOf = (i) => ({ type: 'GHA_REFEREE_STATE', ...shown[i], seat: i });
  window.publish = () => {
    const rev = table.rev, view = table.view();
    for (const i of HUMANS) {
      shown[i] = { ...shown[i], view, viewRev: rev };
      if (started[i]) send(i, stateOf(i));
      setTimeout(() => {
        shown[i] = { ...shown[i], rack: table.rack(i), rackRev: rev };
        if (started[i]) send(i, stateOf(i));
      }, ${rackLag} + i * 15);
    }
  };
  window.act = (seat, m) => {
    const r = table.act(seat, m, present(), Date.now());
    acts.push({ seat, act: m.act, move: m.move, hand: m.hand, ok: r.ok, reason: r.reason, rev: r.rev, at: Date.now() });
    if (r.changed) publish();
    return r;
  };
  window.sit = (i) => {
    const f = document.createElement('iframe');
    f.id = 'f' + i;
    f.src = '${GAME_ORIGIN}/games/${slug}/?nointro&lang=${lang}';
    f.style.cssText = 'width:${W}px;height:${H}px;border:0;order:' + i;
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock allow-forms');
    f.setAttribute('referrerpolicy', 'origin');
    frames_[i] = f;
    started[i] = false;
    document.getElementById('b').appendChild(f);
  };
  window.leave = (i) => {
    frames_[i].remove();
    frames_[i] = null;
    started[i] = false;
    for (const k of HUMANS) if (k !== i) send(k, { type: 'GHA_PEER_LEAVE', seat: i });
  };
  window.join = (i) => {
    sit(i);
    for (const k of HUMANS) if (k !== i) send(k, { type: 'GHA_PEER_JOIN', seat: i, name: SEATS[i].name });
  };
  addEventListener('message', (e) => {
    const i = frames_.findIndex((f) => f && f.contentWindow === e.source);
    if (i < 0 || e.origin !== '${GAME_ORIGIN}') return;
    const m = e.data || {};
    if (m.type === 'GHA_END') ends.push({ i, ...m });
    if (m.type === 'GHA_READY') {
      send(i, { type: 'GHA_START', config: {
        mode: 'multiplayer', isHost: i === hostSeat, playerIndex: i, playerCount: 4, peerName: '', protocol: 2,
        character: SEATS[i].character, seats: SEATS, table: { settings: SETTINGS, hostSeat, referee: 'okey' },
        theme: 'cartoon', colorMode: 'dark', tokens: {}, locale: '${lang}', adsEnabled: false } });
      started[i] = true;
      // the page subscribes once the game runs: the current state (view null before a match)
      shown[i] = { view: table.view(), viewRev: table.rev, rack: table.rack(i), rackRev: table.rev };
      setTimeout(() => send(i, stateOf(i)), 50);
    }
    if (m.type === 'GHA_MOVE_OUT') {
      relayed.push(m.data && m.data.t);
      for (const k of HUMANS) if (k !== i) setTimeout(() => send(k, { type: 'GHA_MOVE_IN', data: m.data, from: i }), 60);
    }
    if (m.type === 'GHA_REFEREE_ACT') {
      const { id, act: a, move, hand } = m;
      const input = { act: a };
      if (a === 'move') input.move = move;
      if (a === 'next') input.hand = hand;
      setTimeout(() => {
        const r = act(i, input);
        const res = { type: 'GHA_REFEREE_RESULT', id, ok: r.ok, rev: r.rev };
        if (!r.ok) res.reason = r.reason;
        send(i, res);
      }, a === 'start' ? Math.max(LATENCY, 4000) : LATENCY);   // a cold function deals slowly
    }
  });
  // the table page claims overdue turns: past the clock, the grace (5 s) and 0.5 s, the seat after
  // the one on turn first (bots and the pages of absent seats never claim)
  setInterval(() => {
    const v = table.view();
    if (!v || (v.phase !== 'draw' && v.phase !== 'discard')) return;
    if (Date.now() < v.turnStartedAt + v.turnMs + 5500) return;
    if (claims.some((c) => c.at === v.turnStartedAt)) return;
    for (let k = 1; k < 4; k++) {
      const seat = (v.turn + k) % 4;
      if (!frames_[seat]) continue;
      claims.push({ at: v.turnStartedAt, by: seat, turn: v.turn });
      const r = act(seat, { act: 'timeout' });
      claims[claims.length - 1].ok = r.ok;
      return;
    }
  }, 250);
  for (const i of HUMANS) sit(i);
</script></body></html>`;
const host = createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(page);
}).listen(HOST_PORT);

const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const tab = await browser.newPage({ viewport: { width: W * 2 + 8, height: H } });
const errors = [];
tab.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
tab.on('console', (m) => { if (m.type() === 'error' && !EMBED_NOISE.test(m.text()) && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
const shotDir = join(root, 'reports', 'referee');
if (shots) mkdirSync(shotDir, { recursive: true });
const shotPaths = [];
const shot = async (name, seats = [0, 1]) => {
  if (!shots) return;
  for (const i of seats) {
    const el = await tab.$(`#f${i}`);
    if (!el) continue;
    const path = join(shotDir, `${slug}-${name}-seat${i}.png`);
    await el.screenshot({ path }).catch(() => {});
    shotPaths.push(path);
  }
};

const frameOf = async (i) => (await tab.$(`#f${i}`))?.contentFrame() ?? null;
/** Runs fn(scene) inside seat i's Play scene; null when it is not running. */
async function inPlay(i, fn, arg) {
  const f = await frameOf(i);
  if (!f) return null;
  return f.evaluate(([src, a]) => {
    const s = window.__ayvago?.game.scene.getScene('Play');
    if (!s || !s.scene.isActive()) return null;
    return new Function('s', 'a', `return (${src})(s, a)`)(s, a);
  }, [fn.toString(), arg]).catch((e) => { errors.push('eval: ' + String(e.message).split('\n')[0]); return null; });
}
const sceneOf = async (i) => {
  const f = await frameOf(i);
  return f ? f.evaluate(() => window.__ayvago?.game.scene.getScenes(true).map((x) => x.scene.key).join('+') ?? '').catch(() => '?') : 'gone';
};
const screen = (i) => inPlay(i, (s) => ({
  ref: s.ref, dealt: s.refDealt, live: s.refLive, hand: s.hand, phase: s.phase, turn: s.turn, over: s.isOver, n: s.log.length,
  hint: s.hint.text, hud: s.handText.text, panel: s.panelOpen, scores: [...s.scores],
  rack: [...s.rack], mine: [...s.hands[s.me]].sort((a, b) => a - b), counts: s.hands.map((h) => h.length), pile: s.pile.length,
  discards: JSON.stringify(s.discards), log: JSON.stringify(s.log.map((e) => [e.s, e.a, e.id ?? -1])),
  autos: s.log.filter((e) => e.auto).map((e) => e.s),
}));
const referee = () => tab.evaluate(() => ({ view: table.view(), racks: [0, 1].map((i) => table.rack(i)), rev: table.rev }));
const until = async (what, cond, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await cond()) return true;
    await tab.waitForTimeout(150);
  }
  throw new Error('timed out: ' + what);
};
/** The page shows the referee's table exactly (when it is settled on the latest view). */
async function matches(i) {
  const [x, r] = [await screen(i), await referee()];
  if (!x || !r.view || !x.live) return null;
  const v = r.view;
  if (x.hand !== v.hand || x.n !== v.log.length) return null;
  const want = [...r.racks[i].rack].sort((a, b) => a - b);
  const problems = [];
  if (JSON.stringify(x.mine) !== JSON.stringify(want)) problems.push(`rack ${x.mine} vs ${want}`);
  if (JSON.stringify(x.rack.filter((id) => id !== null).sort((a, b) => a - b)) !== JSON.stringify(want)) problems.push('rack slots');
  if (x.discards !== JSON.stringify(v.discards)) problems.push('discards');
  if (x.pile !== v.pile) problems.push(`pile ${x.pile} vs ${v.pile}`);
  if (JSON.stringify(x.counts.filter((_, s) => s !== i)) !== JSON.stringify(v.racks.filter((_, s) => s !== i))) problems.push('counts');
  if (x.turn !== v.turn || x.phase !== v.phase) problems.push(`turn ${x.turn}/${x.phase} vs ${v.turn}/${v.phase}`);
  if (JSON.stringify(x.scores) !== JSON.stringify(v.scores)) problems.push('scores');
  return problems;
}

// The bench plays the people on their turns: draw (seat 1 takes the left discard when it can),
// then throw the last tile (or finish). Seats in `frozen` are left alone.
const frozen = new Set();
/** Seats whose player draws but holds the throw. */
const holdThrow = new Set();
let driving = false;
const slotBreaks = [];
const drift = [];
let lastRack0 = null;
let loops = 0;
async function drive() {
  while (driving) {
    // 9. every few rounds: a page settled on the referee's latest log shows exactly its table
    if (++loops % 6 === 0) for (const i of [0, 1]) {
      const p = await matches(i);
      if (p?.length) drift.push(`seat ${i}: ${p.join(', ')}`);
    }
    for (const i of [0, 1]) {
      if (frozen.has(i)) continue;
      const snap = await inPlay(i, (s, [seat, hold]) => {
        s.time.timeScale = 3;   // the log plays out faster; the turn clock is the server's
        const rack = [...s.rack, 'h' + s.hand];
        if (s.isOver || s.phase === 'over' || !s.myTurn() || s.refBusy || s.time.now - s.turnStarted < 200) return { rack, live: s.refLive };
        if (s.phase === 'draw') s.humanDraw(seat === 1 && s.discards[s.prev(s.me)].length && Math.random() < 0.3 ? 'take' : 'draw');
        else if (hold) return { rack, live: s.refLive };
        else if (s.myFinish()) s.humanFinish();
        else { const ids = s.rack.filter((x) => x !== null); s.select(ids[ids.length - 1]); s.humanDiscard(); }
        return { rack, live: s.refLive };
      }, [i, holdThrow.has(i)]);
      // 4. the arrangement: a tile still in the rack keeps its slot (page 0)
      if (i === 0 && snap?.live) {
        // a new hand is dealt sorted (the same tile ids come back in other places)
        if (lastRack0 && lastRack0.at(-1) !== snap.rack.at(-1)) lastRack0 = null;
        if (lastRack0) for (let k = 0; k < snap.rack.length - 1; k++) {
          const id = snap.rack[k];
          if (id === null) continue;
          const before = lastRack0.indexOf(id);
          if (before >= 0 && before !== k) slotBreaks.push(`${id}: ${before} -> ${k}`);
        }
        lastRack0 = snap.rack;
      }
    }
    await tab.waitForTimeout(120);
  }
}

const step = {};
const fail = (msg) => { throw new Error(msg); };
const L = lang === 'tr'
  ? { dealing: 'Taşlar dağıtılıyor…', notTurn: 'Sıra sende değil', hand2: `EL 2/${hands}` }
  : { dealing: 'Dealing the tiles…', notTurn: 'It is not your turn', hand2: `HAND 2/${hands}` };
let driver;
try {
  await tab.goto(`http://localhost:${HOST_PORT}/`);
  for (const i of [0, 1]) await until(`menu ${i}`, async () => (await sceneOf(i)).includes('Menu'), dev ? 60000 : 20000);
  // 1. the guest may not deal; the host's PLAY starts the round and its game deals
  const guestStart = await (await frameOf(1)).evaluate(() => new Promise((res) => {
    const id = 'probe';
    addEventListener('message', function on(e) { if (e.data?.type === 'GHA_REFEREE_RESULT' && e.data.id === id) { removeEventListener('message', on); res(e.data); } });
    parent.postMessage({ type: 'GHA_REFEREE_ACT', id, act: 'start' }, '*');
  }));
  step.guestStartRefused = guestStart.ok === false && guestStart.reason === 'not-host';
  if (!step.guestStartRefused) fail('the guest dealt: ' + JSON.stringify(guestStart));
  await (await frameOf(0)).evaluate(() => window.__ayvago.game.scene.getScene('Menu').startGame());
  for (const i of [0, 1]) await until(`play ${i}`, async () => !!(await screen(i)), 15000);
  await shot('0-dealing', [1]);
  const waiting = await screen(1);
  step.waitedForDeal = waiting.dealt === false && waiting.hint === L.dealing;
  await until('deal on both', async () => (await screen(0))?.live && (await screen(1))?.live, 20000);
  for (const i of [0, 1]) {
    const p = await matches(i);
    if (p?.length) fail(`seat ${i} differs after the deal: ${p.join(', ')}`);
  }
  const [r0, r1] = (await referee()).racks;
  step.racksApart = r0.rack.every((id) => !r1.rack.includes(id));
  if (!step.racksApart) fail('the two racks share a tile');
  await shot('1-deal');

  // 4. (setup) the player arranges the rack: swap the first two tiles and move one to the lower row
  await inPlay(0, (s) => {
    const a = s.rack.findIndex((x) => x !== null);
    const b = s.rack.findIndex((x, k) => k > a && x !== null);
    [s.rack[a], s.rack[b]] = [s.rack[b], s.rack[a]];
    const free = s.rack.lastIndexOf(null);
    const c = s.rack.findIndex((x, k) => k > b && x !== null);
    if (free > c) { s.rack[free] = s.rack[c]; s.rack[c] = null; }
    s.layoutRack();
  });
  lastRack0 = [...(await screen(0)).rack, 'h0'];

  driving = true;
  driver = drive();

  // 2. out of turn: refused with a word, nothing changes
  await until('seat 1 waits', async () => { const x = await screen(1); return x?.live && x.turn !== 1 && x.phase !== 'over'; }, 60000);
  await until('not-your-turn refusal', async () => {
    if ((await tab.evaluate(() => acts.filter((x) => x.seat === 1 && x.act === 'move' && x.reason === 'not-your-turn').length)) > 0) return true;
    await inPlay(1, (s) => { if (s.refLive && !s.refBusy && s.turn !== s.me && s.phase !== 'over') s.refMove({ s: s.me, a: 'draw', n: s.log.length }); });
    return false;
  }, 30000);
  await tab.waitForTimeout(400);
  const refusedWord = await inPlay(1, (s) => s.refToast);
  step.notYourTurn = refusedWord === L.notTurn || refusedWord;
  // the refusal changed nothing: the page settles on the referee's table as it is
  let still = null;
  await until('seat 1 settled after the refusal', async () => (still = await matches(1)) !== null, 20000).catch(() => {});
  step.notYourTurnUnchanged = Array.isArray(still) && still.length === 0;

  // 3. a throw the referee refuses (a tile not in the rack) is taken back
  holdThrow.add(0);
  await until('seat 0 to throw', async () => { const x = await screen(0); return x?.live && x.turn === 0 && x.phase === 'discard'; }, 90000);
  const slotsBefore = (await screen(0)).rack;
  const bad = await inPlay(0, (s) => {
    const all = s.discards.flat();
    const id = [...Array(106).keys()].find((k) => !s.hands[s.me].includes(k) && !all.includes(k));
    s.refMove({ s: s.me, a: 'discard', id, n: s.log.length });
    return { id, optimistic: s.discards[s.me].includes(id) };
  });
  await until('refused throw restored', async () => (await tab.evaluate(() => acts.some((x) => x.seat === 0 && x.reason === 'not-in-rack'))) && (await screen(0))?.live, 5000);
  await tab.waitForTimeout(300);
  const restored = await screen(0);
  step.refusedThrow = bad.optimistic && JSON.stringify(restored.rack) === JSON.stringify(slotsBefore) && !JSON.parse(restored.discards)[0].includes(bad.id);
  if (!step.refusedThrow) fail('the refused throw was not taken back');
  lastRack0 = [...restored.rack, 'h' + restored.hand];
  holdThrow.delete(0);
  await shot('2-midhand');

  // 5. seat 1 stalls: the page claims its overdue turn and the referee plays it
  frozen.add(1);
  await until('seat 1 on turn', async () => { const v = (await referee()).view; return v.turn === 1 && v.phase === 'draw' && v.log.length > 0; }, 120000).catch(() => null);
  await until('referee plays seat 1', async () => (await referee()).view?.log.some((e) => e.s === 1 && e.auto), 40000);
  const claim = await tab.evaluate(() => claims.filter((c) => c.ok && c.turn === 1));
  await until('seat 1 shows it', async () => (await screen(1))?.autos.includes(1) || (await screen(1))?.hand !== (await referee()).view.hand, 15000);
  step.timeoutClaimed = claim.length > 0 && claim[0].by !== 1;
  frozen.delete(1);
  await shot('3-timeout', [1]);

  // 6. seat 1 reloads mid-hand: the menu sits down at the match, the table is drawn again
  const handNow = (await referee()).view.hand;
  await tab.evaluate(() => leave(1));
  await tab.waitForTimeout(1200);
  await tab.evaluate(() => join(1));
  await until('seat 1 back at the table', async () => (await screen(1))?.live, dev ? 60000 : 25000);
  let back = null;
  await until('seat 1 settled', async () => (back = await matches(1)) !== null, 20000).catch(() => {});
  step.reload = back !== null && back.length === 0 ? true : back;
  step.reloadHand = (await screen(1)).hand === handNow || 'hand moved on';

  // 7. the hand ends on both pages; the guest deals the next one
  await until('hand over on both', async () => (await screen(0))?.panel && (await screen(1))?.panel, 300000);
  const [e0, e1] = [await screen(0), await screen(1)];
  step.handEnd = e0.log === e1.log && JSON.stringify(e0.scores) === JSON.stringify(e1.scores) && JSON.stringify(e0.scores) === JSON.stringify((await referee()).view.scores);
  if (!step.handEnd) fail('the pages differ at the end of the hand');
  await tab.waitForTimeout(600);
  await shot('4-handend');
  await inPlay(1, (s) => s.panelCtl.find((o) => typeof o.press === 'function')?.press());
  await until('hand 2 on both', async () => (await screen(0))?.hand === 1 && (await screen(1))?.hand === 1, 20000);
  step.nextHand = (await screen(0)).hud === L.hand2 && (await screen(1)).hud === L.hand2;
  await until('hand 2 dealt', async () => (await screen(0))?.live && (await screen(1))?.live, 20000);
  for (const i of [0, 1]) {
    const p = await matches(i);
    if (p?.length) fail(`seat ${i} differs after the second deal: ${p.join(', ')}`);
  }
  await shot('5-hand2');

  // 8. play the match to its end: the last hand's RESULTS ends it on both pages
  for (;;) {
    await until('a hand ends', async () => (await screen(0))?.panel || (await sceneOf(0)).includes('GameOver'), 300000);
    if ((await sceneOf(0)).includes('GameOver')) break;
    const v = (await referee()).view;
    if (v.phase === 'over') {
      await until('panel on seat 1', async () => (await screen(1))?.panel || (await sceneOf(1)).includes('GameOver'), 10000);
      await inPlay(v.hand % 2, (s) => s.panelCtl.find((o) => typeof o.press === 'function')?.press());
    }
    await until('next or done', async () => { const x = (await referee()).view; return x.phase === 'done' || x.hand > v.hand; }, 15000);
    if ((await referee()).view.phase === 'done') break;
  }
  await until('result screens', async () => (await sceneOf(0)).includes('GameOver') && (await sceneOf(1)).includes('GameOver'), 20000);
  const endsNow = await tab.evaluate(() => ends);
  step.matchEnd = endsNow.length === 2 && endsNow[0].score === (await referee()).view.scores[0] * 100 && endsNow[1].score === (await referee()).view.scores[1] * 100;
  if (!step.matchEnd) errors.push('match end: ' + JSON.stringify(endsNow) + ' scores ' + JSON.stringify((await referee()).view.scores));
  await tab.waitForTimeout(1200);
  await shot('6-result');

  // 10. the host's REMATCH: its game asks for the next match, both pages wait for it and draw it
  const before = (await referee()).rev;
  await (await frameOf(0)).evaluate(() => {
    const go = window.__ayvago.game.scene.getScene('GameOver');
    go.children.list.find((o) => typeof o.press === 'function')?.press();
  });
  await until('second match on both', async () => {
    const v = (await referee()).view;
    const [a, b] = [await screen(0), await screen(1)];
    return v && v.phase !== 'done' && a?.live && b?.live && a.hand === 0 && b.hand === 0;
  }, 30000);
  const [m0, m1] = [await screen(0), await screen(1)];
  step.rematch = (await referee()).rev > before && m0.scores.every((x) => x === 0) && m1.scores.every((x) => x === 0);
  for (const i of [0, 1]) {
    const p = await matches(i);
    if (p?.length) fail(`seat ${i} differs after the rematch: ${p.join(', ')}`);
  }
  await shot('7-rematch', [0]);
} catch (e) {
  const scenes = await Promise.all([0, 1].map(sceneOf));
  errors.push('flow: ' + String(e.message).split('\n')[0] + ` | scenes=${scenes.join(' / ')}`);
  await shot('fail');
}
driving = false;
await driver?.catch(() => {});
const relayed = await tab.evaluate(() => relayed).catch(() => []);
const old = relayed.filter((t) => ['act', 'next', 'hello', 'sync'].includes(t));
step.oldRelay = old.length;
if (old.length) errors.push('old relay messages: ' + old.join(','));
step.slotBreaks = slotBreaks.length;
step.drift = drift.length;
if (drift.length) errors.push('screen differs from the referee: ' + drift.slice(0, 5).join('; '));
if (slotBreaks.length) errors.push('rack arrangement broken: ' + slotBreaks.slice(0, 5).join('; '));
const actList = await tab.evaluate(() => acts).catch(() => []);
step.acts = actList.length;
step.refusals = [...new Set(actList.filter((a) => !a.ok).map((a) => a.reason))];
const unexpected = step.refusals.filter((r) => !['not-host', 'not-your-turn', 'not-in-rack', 'too-early'].includes(r));
if (unexpected.length) errors.push('unexpected refusals: ' + unexpected.join(', '));
await browser.close();
host.close();
try { process.kill(-server.pid); } catch { server.kill(); }
const ok = errors.length === 0 && step.guestStartRefused && step.waitedForDeal && step.refusedThrow && step.timeoutClaimed && step.reload === true && step.handEnd && step.nextHand && step.matchEnd && step.rematch && step.notYourTurnUnchanged && step.notYourTurn === true;
console.log(`${ok ? 'PASS' : 'FAIL'}  okey referee  ${JSON.stringify(step)}${errors.length ? '\n      ' + [...new Set(errors)].slice(0, 8).join('\n      ') : ''}`);
if (shotPaths.length) console.log('screenshots:\n  ' + [...new Set(shotPaths)].join('\n  '));
process.exit(ok ? 0 : 1);
