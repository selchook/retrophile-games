// Purple Sector: hear the engines without playing. Runs a race of the game's own simulation, driven by the pilot, at a
// steady 60 frames a second, lets the game's own engine code (games/purple-sector/engine.ts) follow it and writes what
// comes out as sound files. Needs ffmpeg for the .mp3.
//   node tools/purple-sector/listen.mjs <folder> [chase|cockpit|trackside|pit ...] [--sec 24] [--circuit pinewood]
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const sec = Number(opt('sec', 24)), circuit = opt('circuit', 'pinewood'), port = Number(opt('port', 5391)), dir = args.shift(), scenes = args.length ? args : ['chase', 'cockpit', 'trackside', 'pit'];
if (!dir) throw new Error('where to?');
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port, strictPort: true, hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch(), base = `http://localhost:${port}`;
const render = async (scene) => {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.error(scene, e.message));
  await page.route('**/listen.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>listen</title>' })); await page.goto(base + '/listen.html');
  const out = await page.evaluate(async ({ scene, sec, circuit }) => {
    const [{ ENGINE, Engines }, { Session }, { trackOf }, C, { TUNING }, { botInput }] = await Promise.all(['engine', 'race', 'track', 'circuits', 'defs', 'bot'].map((m) => import(`/games/purple-sector/${m}.ts`)));
    const R = 44100, ctx = new OfflineAudioContext(2, sec * R, R), file = await ctx.decodeAudioData(await (await fetch('/assets/ayvago/purple-sector/engine.ogg')).arrayBuffer());
    // the core's master bus (src/core/audio.ts)
    const master = ctx.createGain(), comp = ctx.createDynamicsCompressor(); master.gain.value = 0.9; comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2; master.connect(comp).connect(ctx.destination);
    const on = { on() {}, off() {}, once() {} }, E = new Engines({ sound: { context: ctx, destination: master }, cache: { audio: { get: () => file } }, events: on });
    const s = new Session({ track: trackOf(C.circuit(circuit)), kind: 'race', laps: 3, team: 'quince', tyre: 'medium', weather: 'dry', tune: TUNING.normal, seed: 7, brakeHelp: false, manual: false, playerName: 'You' }), dt = 1 / 60, tr = s.track;
    const go = () => s.update(dt, s.phase === 'run' ? { ...botInput(s, 0.94, true) } : { steer: 0, gas: s.toGo < 4 ? 0.9 : 0, brake: 0, boost: false }), cars = [];
    // where to listen from: the car; or a photographer's place just after a bend, where the cars pull away through the gears
    let spot = null; if (scene === 'trackside') { while (s.phase !== 'run' || s.time < 3) go(); let best = 0, at = 0; for (let q = 0; q < tr.len; q += 5) { const k = Math.abs(tr.read(tr.k, q)) - Math.abs(tr.read(tr.k, q + 90)) * 3 - Math.abs(tr.read(tr.k, q + 160)) * 3; if (k > best) { best = k; at = q + 60; } } const p = tr.point(tr.wrap(at), tr.hw + 5), h = tr.heading(at); spot = { x: p.x, z: p.z, rx: Math.sin(h), rz: Math.cos(h) }; while (tr.diff(s.me.s, at) > 160 || tr.diff(s.me.s, at) < 0) go(); }
    else if (scene === 'pit') { while (s.phase !== 'run' || s.time < 3) go(); s.me.pitCall = true; while (s.me.mode !== 'pit') go(); }
    else while (s.toGo > 5) go();
    const log = [];
    const frame = () => {
      go(); const c = s.me, away = 6, ear = spot ?? { x: c.x - Math.sin(c.dir) * away, z: c.z - Math.cos(c.dir) * away, rx: -Math.cos(c.dir), rz: Math.sin(c.dir) };
      E.hear(s, { ...ear, aboard: !spot, helmet: scene === 'cockpit', loud: ENGINE }, dt); log.push([c.rpm, c.gas, c.gear, c.v]);
    };
    const Q = 128 / R; let n = 0; const next = () => { const t = Math.ceil((++n * dt) / Q) * Q; if (t < sec) ctx.suspend(t).then(() => { frame(); next(); ctx.resume(); }); }; frame(); next();
    const buf = await ctx.startRendering(), L = buf.getChannelData(0), Rr = buf.getChannelData(1), pcm = new Int16Array(L.length * 2); let peak = 0, sum = 0;
    for (let i = 0; i < L.length; i++) { pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, Rr[i])) * 32767; peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i])); sum += L[i] * L[i]; }
    const u8 = new Uint8Array(pcm.buffer); let b = ''; for (let i = 0; i < u8.length; i += 32768) b += String.fromCharCode(...u8.subarray(i, i + 32768));
    return { pcm: btoa(b), peak, rms: 10 * Math.log10(sum / L.length), log };
  }, { scene, sec, circuit });
  const pcm = Buffer.from(out.pcm, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  const f = `${dir}/${scene}`; writeFileSync(f + '.wav', Buffer.concat([h, pcm])); writeFileSync(f + '.json', JSON.stringify(out.log)); spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f + '.wav', '-b:a', '160k', f + '.mp3']);
  console.log(`${scene}: peak ${out.peak.toFixed(2)}, loudness ${out.rms.toFixed(1)} dB`); await page.close();
};
await Promise.all(scenes.map((s) => render(s).catch((e) => { console.error(s, e.message); process.exitCode = 1; })));
await browser.close(); await server.close();
