// Headless tuning runs of the physics (no Phaser, no three.js): npx tsx games/winter-cup/tune.ts
// Prints what a good bot run gives on every hill, chute, course and the halfpipe, so the rivals'
// marks (scoring.ts RIVAL_FORM), the cup records and the points curves can be set against them.
import {
  HILLS, JUMP_TUNE, takeOff, flyStep, TRACKS, BOB_TUNE, bobStep, PUSH_ZONE, G, COURSES, SLALOM_TUNE, skiStep, botSteer,
  PIPE_TUNE, PIPE_LEN, PIPE_P, rideStep, airHeight, timeToLand, hitScore, judgeRun, type Sled, type Skier, type Rider, type Hit,
} from './physics';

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

/** A pipe run by a bot of a given skill: pumps (0..1 of each wall held), trick ambition. */
function pipeRun(pump: number, greed: number, seed0: number): { score: number; hits: Hit[]; time: number } {
  const tn = PIPE_TUNE.normal, r: Rider = { x: 0, vx: 4, p: PIPE_P, w: -6.4, air: false, h: 0, vy: 0 };
  let seed = seed0;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dt = 1 / 60, seen = new Set<string>(), hits: Hit[] = [];
  let t = 0, spin = 0, spinning = false, target = 0, grab = 0, h = 0, n = 0;
  const plan = [540, 720, 360, 900, 720, 540, 1080];
  while (r.x < PIPE_LEN && t < 60) {
    const side = Math.sign(r.p) || 1;
    const up = !r.air && Math.abs(r.p) > 4.5 && Math.sign(r.w) === side;
    const ev = rideStep(r, tn, up && rand() < pump ? side : 0, dt);
    if (ev === 'lip') { spin = 0; spinning = true; target = Math.round(plan[n % plan.length] * greed / 180) * 180; grab = 0; h = 0; }
    if (r.air) {
      h = Math.max(h, r.h);
      const left = timeToLand(r);
      const need = (target - spin) / (360 * tn.spin);
      if (spinning && (spin >= target - 90 || left < need + 0.12)) spinning = false;
      if (spinning || spin % 180 > 1) spin = Math.min(Math.ceil((spin + 0.001) / 180) * 180, spin + 360 * tn.spin * dt);
      if (!spinning && left > 0.25) grab += dt;
    }
    if (ev === 'land') {
      const rest = (Math.ceil(spin / 180) * 180 - spin);
      const landing = rest > 45 ? 'fall' : rest > tn.slack ? 'sketchy' : 'clean';
      const hit = hitScore({ height: h, spin: Math.floor((spin + tn.slack) / 180) * 180, grab: Math.min(grab, 0.9), landing }, seen);
      seen.add(hit.key);
      hits.push(hit);
      n++;
    }
    t += dt;
  }
  const j = judgeRun(hits, hits.some((x) => x.landing === 'fall'), rand);
  return { score: j.score, hits, time: t };
}
for (const [pump, greed] of [[1, 1], [0.8, 0.8], [0.6, 0.6], [0.3, 0.4], [0, 0]]) {
  const runs = [1, 2, 3].map((s) => pipeRun(pump, greed, s * 7919));
  const r = runs[0];
  console.log(`pipe pump ${pump} greed ${greed}: scores ${runs.map((x) => x.score).join(' / ')}, ${r.hits.length} hits in ${r2(r.time)} s, heights ${r.hits.map((x) => r2(x.height)).join(' ')}, spins ${r.hits.map((x) => x.spin + x.landing[0]).join(' ')}`);
}
void airHeight;
