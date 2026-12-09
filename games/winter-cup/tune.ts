// Headless tuning runs of the physics (no Phaser, no three.js): npx tsx games/winter-cup/tune.ts
// Prints what a good bot run gives on every hill, chute, course and the biathlon, so the rivals'
// marks (scoring.ts RIVAL_FORM), the cup records and the points curves can be set against them.
import {
  HILLS, JUMP_TUNE, takeOff, flyStep, TRACKS, BOB_TUNE, bobStep, PUSH_ZONE, G, COURSES, SLALOM_TUNE, skiStep, botSteer,
  type Sled, type Skier,
} from './physics';
import { XC_TUNE, newXc, xcPush, xcStep, hrRest, glideFor, sway, discHit, legPath, DISC_X, PLAYER_LANE, type LegKind } from './biathlon';

const r2 = (v: number) => Math.round(v * 100) / 100;

function jump(h: number, q: number, v: number): number {
  const hill = HILLS[h], f = takeOff(hill, v, q);
  let t = 0;
  while (f.y > hill.y(f.x) && t < 10) { flyStep(f, 0, 1 / 120); t += 1 / 120; }
  return Math.round(hill.s(f.x) * 2) / 2;
}

function inrunSpeed(h: number, crouch: number): number {
  const hill = HILLS[h];
  let d = 0, v = 0;
  const lim = crouch * hill.speedK;
  while (d < hill.lip) {
    const slope = d < hill.spec.inrunLen ? hill.inrunAngle : -hill.tableAngle;
    v += (G * Math.sin(slope) * (1 - Math.pow(v / lim, 3)) - 0.05) / 60;
    d += v / 60;
  }
  return v;
}

for (let h = 0; h < HILLS.length; h++) {
  const tn = JUMP_TUNE.normal, v = inrunSpeed(h, tn.vCrouch), vs = inrunSpeed(h, tn.vStand);
  console.log(`hill ${h} K${HILLS[h].K}: lip speed ${r2(v * 3.6)} km/h, perfect ${jump(h, 1, v)} m, good ${jump(h, 0.8, v)} m, ok ${jump(h, 0.55, v)} m, poor ${jump(h, 0.2, v)} m, standing ${jump(h, 0.8, vs)} m; end ${HILLS[h].s(HILLS[h].end)}`);
}

function bobRun(i: number): number {
  const tr = TRACKS[i], tn = BOB_TUNE.normal, b: Sled = { s: 0, v: 0, u: 0, uv: 0 };
  let t = 0, hits = 0, seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dt = 1 / 60;
  while (b.s < tr.len && t < 150) {
    if (b.s < 34) {
      b.v += (Math.max(0, tn.pushTop - b.v) * 1.7 + G * Math.sin(tr.at(b.s).slope) - 0.3) * dt;
      b.s += b.v * dt;
    } else {
      const line = tr.line(b.s + b.v * 0.25);
      const st = (line - b.u) * 2.2 - b.uv * 0.6;
      if (bobStep(b, tr, tn, Math.abs(st) > 0.25 ? Math.sign(st) : 0, dt, (rand() - 0.5) * 2.5)) hits++;
    }
    t += dt;
  }
  // self-crossing check: the closest approach of two parts of the chute more than 40 m apart
  let close = Infinity;
  for (let a = 0; a < tr.pts.length; a += 3) for (let c = a + 40; c < tr.pts.length; c += 3) {
    const d = Math.hypot(tr.pts[a].x - tr.pts[c].x, tr.pts[a].z - tr.pts[c].z);
    if (d < close) close = d;
  }
  const maxV = Math.max(...Array.from({ length: Math.floor(tr.len) }, (_, k) => tr.refSpeed(k)));
  console.log(`chute ${i}: ${tr.len} m (+${tr.total - tr.len} run-out), bot ${r2(t)} s, ${hits} wall hits, top ${r2(maxV * 3.6)} km/h, drop ${r2(-tr.at(tr.len).y)} m, closest crossing ${r2(close)} m`);
  return t;
}
const bobT = [bobRun(0), bobRun(1)];
console.log(`bob total ${r2(bobT[0] + bobT[1])}, share run 1 ${r2(bobT[0] / (bobT[0] + bobT[1]))}`);

function slalomRun(i: number): number {
  const c = COURSES[i], tn = SLALOM_TUNE.normal, k: Skier = { x: 0, z: c.center(0), h: 0, hv: 0, v: 3 };
  let t = 0, gate = 0, missed = 0, nets = 0;
  const dt = 1 / 60;
  while (k.x < c.len && t < 150) {
    const b = botSteer(k, c, gate);
    if (skiStep(k, c, tn, b.steer, b.tuck, dt)) nets++;
    while (gate < c.gates.length && k.x >= c.gates[gate].x) { if (Math.abs(k.z - c.gates[gate].z) > 2.6) missed++; gate++; }
    t += dt;
  }
  console.log(`course ${i}: ${c.gates.length} gates, ${r2(c.len)} m, drop ${r2(-c.y(c.len))} m, bot ${r2(t)} s, missed ${missed}, nets ${nets}`);
  return t;
}
const slT = [slalomRun(0), slalomRun(1)];
console.log(`slalom total ${r2(slT[0] + slT[1])}, share run 1 ${r2(slT[0] / (slT[0] + slT[1]))}`);

/**
 * A biathlon skier of a given skill: pushes at `timing` of the ideal glide (1 = on the rhythm) with
 * a random error of `jitter` (share), the tuck on the descents when `tucks`. Returns each leg's time,
 * the speed and heart rate on arrival.
 */
function xcLeg(kind: LegKind, pens: number, timing: number, jitter: number, tucks: boolean, hr0: number, seed0: number, easy = false): { time: number; hr: number; len: number } {
  const tn = XC_TUNE[easy ? 'easy' : 'normal'], lg = legPath(kind, PLAYER_LANE, pens), path = lg.path, k = newXc(hr0);
  let seed = seed0;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dt = 1 / 60, end = kind === 'finish' ? lg.finish : path.len;
  let t = 0, side = -1, next = 0;
  while (k.s < end - 0.08 && t < 200) {
    const slope = path.slope(k.s);
    const tuck = tucks && slope < -0.045 && k.v > 6.5 && path.len - k.s > 20;
    if (!tuck && k.since >= next) {
      xcPush(k, tn, side, slope);
      side = -side;
      next = glideFor(tn, path.slope(k.s)) * timing * (1 + (rand() - 0.5) * 2 * jitter);
    }
    const cap = kind === 'finish' ? Infinity : Math.sqrt(2 * 4.5 * Math.max(0, path.len - k.s)) + 0.4;
    xcStep(k, tn, slope, tuck, dt, cap);
    t += dt;
  }
  return { time: t, hr: k.hr, len: end };
}

/** A shooter who centres the ring on each disc in `aimT` seconds, holds the breath and fires when steady. */
function bout(standing: boolean, hr0: number, aimT: number, seed0: number, easy = false): { time: number; hits: number } {
  const tn = XC_TUNE[easy ? 'easy' : 'normal'];
  let seed = seed0;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const k = newXc(hr0);
  let t = (standing ? 0.8 : 1.1) + 0.25, hits = 0, swayT = rand() * 10;
  const r = tn.hit[standing ? 1 : 0];
  for (let q = 0; q < 5; q++) {
    // moving the ring over, then breathing in and waiting for a steady moment
    for (let a = 0; a < aimT; a += 1 / 60) { hrRest(k, tn, 1 / 60); swayT += 1 / 60; t += 1 / 60; }
    let held = 0, waited = 0;
    for (;;) {
      held = Math.min(1, held + 2.5 / 60);
      swayT += 1 / 60; t += 1 / 60; waited += 1 / 60;
      hrRest(k, tn, 1 / 60);
      const w = sway(tn, standing, k.hr, swayT, held, 0, 3);
      const err = Math.hypot(w.x + (rand() - 0.5) * 0.01, w.y);
      if (held > 0.8 && (err < r * 0.6 || waited > 1.6)) { if (discHit(DISC_X[q] + w.x, w.y, r) === q) hits++; break; }
    }
    t += 0.3;
  }
  return { time: t + 0.6, hits };
}

for (const [name, timing, jitter, tucks] of [['perfect', 1, 0, true], ['good', 1.05, 0.12, true], ['ok', 1.2, 0.25, true], ['mash', 0.5, 0.2, false], ['slow', 1.6, 0.3, false]] as const) {
  const avg = (kind: LegKind, pens: number) => {
    const rs = [11, 13, 17, 19, 23].map((sd) => xcLeg(kind, pens, timing, jitter, tucks, 120, sd * 7919));
    return { time: rs.reduce((x, r) => x + r.time, 0) / rs.length, hr: rs.reduce((x, r) => x + r.hr, 0) / rs.length, len: rs[0].len };
  };
  const a = avg('start', 0), b = avg('middle', 0), c = avg('finish', 0), p1 = avg('middle', 1);
  console.log(`xc ${name}: legs ${r2(a.time)} / ${r2(b.time)} / ${r2(c.time)} s = ${r2(a.time + b.time + c.time)} (${r2(a.len)} / ${r2(b.len)} / ${r2(c.len)} m), hr in ${Math.round(a.hr)}, a penalty loop +${r2(p1.time - b.time)} s`);
}
for (const [hr, aimT] of [[150, 0.7], [170, 0.7], [130, 1.0], [185, 0.5]]) {
  const runs = [1, 2, 3, 4, 5, 6].map((sd) => [bout(false, hr, aimT, sd * 7919), bout(true, hr, aimT, sd * 104729)]);
  console.log(`bouts hr ${hr} aim ${aimT}s: prone ${runs.map((x) => x[0].hits).join('')} in ${r2(runs[0][0].time)} s, standing ${runs.map((x) => x[1].hits).join('')} in ${r2(runs[0][1].time)} s`);
}
