// The Ayvago Winter Cup's boot intro (src/core/intro-kit.ts `sceneIntro`): the ski jump on a
// winter evening under floodlights, snow drifting over pine trees and navy peaks. The jumper in the
// red suit tucks down the in-run, springs off the lip in a puff of snow, sails the V over the hill
// and lands a telemark in a spray of snow while the crowd's flags wave; then the Cup's logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const RED = '#e8453c', NAVY = '#10284f', ICE = '#2f8fd8', FROST = '#9fdcff', GOLD = '#ffc233';
const PUSH = 0.9, LIP = 1.72, TOUCH = 2.78;

interface P { x: number; y: number }

function pine(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = '#5a3a20'; c.fillRect(x - 4 * s, y - 12 * s, 8 * s, 12 * s);
  for (let i = 0; i < 3; i++) {
    const w = (40 - i * 10) * s, top = y - 12 * s - (i + 1) * 26 * s;
    c.fillStyle = '#1f5a46';
    c.beginPath(); c.moveTo(x - w, top + 34 * s); c.lineTo(x, top); c.lineTo(x + w, top + 34 * s); c.closePath(); c.fill();
    c.fillStyle = '#f4fbff';
    c.beginPath(); c.moveTo(x - w * 0.45, top + 15 * s); c.lineTo(x, top); c.lineTo(x + w * 0.45, top + 15 * s); c.quadraticCurveTo(x, top + 10 * s, x - w * 0.45, top + 15 * s); c.fill();
  }
}

/**
 * The jumper side on, facing right, feet at (0, 0) on skis along the x axis; `pose` 0 tuck,
 * 1 flight (body flat over the skis, arms back), 2 telemark (upright, arms out).
 */
function jumper(c: CanvasRenderingContext2D, s: number, pose: number): void {
  c.lineCap = 'round'; c.lineJoin = 'round';
  // the skis: a V in flight (two skis seen spread), one pair otherwise
  c.strokeStyle = NAVY; c.lineWidth = 5 * s;
  if (pose === 1) {
    c.beginPath(); c.moveTo(-26 * s, 4 * s); c.lineTo(60 * s, -6 * s); c.stroke();
    c.strokeStyle = ICE; c.beginPath(); c.moveTo(-26 * s, 2 * s); c.lineTo(58 * s, 12 * s); c.stroke();
  } else {
    c.beginPath(); c.moveTo(-40 * s, 0); c.lineTo(46 * s, 0); c.quadraticCurveTo(54 * s, 0, 56 * s, -6 * s); c.stroke();
  }
  // legs, torso, arms and head by pose
  const limb = (pts: number[], col: string, wd: number): void => {
    c.strokeStyle = col; c.lineWidth = wd * s;
    c.beginPath(); c.moveTo(pts[0] * s, pts[1] * s);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] * s, pts[i + 1] * s);
    c.stroke();
  };
  let head: [number, number];
  if (pose === 0) {
    limb([-4, -2, 10, -16, -6, -24], RED, 11);            // folded legs
    limb([-6, -24, 18, -30], RED, 14);                     // the torso, low over the knees
    limb([4, -27, -18, -22], RED, 7);                      // arms tucked back
    head = [26, -32];
  } else if (pose === 1) {
    limb([0, 0, 18, -10], RED, 11);                        // legs straight, leaning out
    limb([18, -10, 50, -24], RED, 14);                     // body almost flat over the skis
    limb([32, -18, 6, -8], RED, 6);                        // arms along the sides
    head = [58, -28];
  } else {
    limb([-10, 0, -4, -16, 4, -30], RED, 11);              // the back leg bent
    limb([14, 0, 12, -16, 4, -30], RED, 11);               // the front leg
    limb([4, -30, 6, -56], RED, 14);                       // upright torso
    limb([6, -50, -22, -60], RED, 6); limb([6, -50, 34, -60], RED, 6); // arms out
    head = [8, -66];
  }
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(head[0] * s, head[1] * s, 8 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = NAVY; c.beginPath(); c.arc(head[0] * s, head[1] * s, 9 * s, Math.PI * 0.95, Math.PI * 2.1); c.fill();
  c.fillStyle = GOLD; c.fillRect(head[0] * s + 1 * s, head[1] * s - 2 * s, 8 * s, 4 * s);
}

export const WINTER_INTRO = sceneIntro({
  background: '#0a1a36',
  dimColor: '6,14,32',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2, k = land ? 1 : 1.2;
    // the evening sky and the navy peaks with snow caps
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0a1a36'); sky.addColorStop(0.55, '#1c4a86'); sky.addColorStop(1, '#5fa8e0');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    const rs = introRng(8);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) { const x = rs() * w, y = rs() * h * 0.35; c.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 2 + i)); c.fillRect(x, y, 2 * u, 2 * u); }
    c.globalAlpha = 1;
    const peaks = land ? [[0.05, 0.36], [0.22, 0.2], [0.42, 0.32], [0.62, 0.16], [0.82, 0.3], [1.02, 0.22]] : [[-0.1, 0.26], [0.2, 0.15], [0.5, 0.24], [0.8, 0.12], [1.1, 0.22]];
    const baseY = h * (land ? 0.55 : 0.45);
    // two ranges of peaks, the far one paler, with snow caps
    ([[peaks, '#3c6aa6', 0], [peaks.map(([px, py]) => [px + 0.11, py + 0.1]), '#28508c', 1]] as const).forEach(([list, col, near]) => {
      c.fillStyle = col;
      c.beginPath(); c.moveTo(-20, baseY + 10 * u);
      for (const [px, py] of list) c.lineTo(w * px, h * py);
      c.lineTo(w + 20, baseY + 10 * u); c.closePath(); c.fill();
      c.fillStyle = near ? 'rgba(230,244,255,0.85)' : 'rgba(244,251,255,0.95)';
      for (const [px, py] of list) {
        const x = w * px, y = h * py, d = 40 * u * k;
        c.beginPath(); c.moveTo(x - d, y + d * 0.8); c.lineTo(x, y); c.lineTo(x + d, y + d * 0.8); c.lineTo(x + d * 0.4, y + d * 0.6); c.lineTo(x, y + d * 0.85); c.lineTo(x - d * 0.4, y + d * 0.6); c.closePath(); c.fill();
      }
    });
    // the valley's snowfield under them
    const field = c.createLinearGradient(0, baseY, 0, h);
    field.addColorStop(0, '#a9cdee'); field.addColorStop(1, '#dcefff');
    c.fillStyle = field; c.fillRect(-20, baseY, w + 40, h - baseY + 20);
    // floodlight towers and their glow
    for (const fx of land ? [0.1, 0.9] : [0.12, 0.88]) {
      const x = w * fx, y = h * (land ? 0.12 : 0.1);
      const g = c.createRadialGradient(x, y, 0, x, y, 220 * u * k);
      g.addColorStop(0, 'rgba(255,250,220,0.55)'); g.addColorStop(1, 'rgba(255,250,220,0)');
      c.fillStyle = g; c.fillRect(x - 220 * u * k, y - 220 * u * k, 440 * u * k, 440 * u * k);
      c.fillStyle = '#c0c8d8'; c.fillRect(x - 3 * u, y, 6 * u, baseY - y);
      c.fillStyle = '#fffbe0'; c.fillRect(x - 22 * u * k, y - 8 * u * k, 44 * u * k, 16 * u * k);
    }

    // the jump: the in-run from the top left to the lip, the landing hill curving down to the right
    const top: P = land ? { x: cx - 600 * u, y: h * 0.08 } : { x: -30 * u, y: h * 0.17 };
    const lip: P = land ? { x: cx - 250 * u, y: h * 0.42 } : { x: w * 0.36, y: h * 0.36 };
    const landAt: P = land ? { x: cx + 250 * u, y: h * 0.67 } : { x: w * 0.74, y: h * 0.56 };
    const end: P = { x: w + 40 * u, y: landAt.y + (land ? 40 : 60) * u };
    const hill0: P = { x: lip.x - 10 * u, y: lip.y + 36 * u * k };
    // the hill as a curve: from under the lip, steep, then easing out past the landing
    const hillY = (x: number): number => {
      const q = Math.min(1, Math.max(0, (x - hill0.x) / (end.x - hill0.x)));
      const e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
      return lerp(hill0.y, end.y, Math.sin(e * Math.PI / 2) ** 0.8);
    };
    c.fillStyle = '#eaf6ff';
    c.beginPath(); c.moveTo(-20, h + 20); c.lineTo(-20, hill0.y + 40 * u);
    c.lineTo(hill0.x, hill0.y);
    for (let x = hill0.x; x <= end.x; x += 12 * u) c.lineTo(x, hillY(x));
    c.lineTo(w + 20, h + 20); c.closePath(); c.fill();
    const shade = c.createLinearGradient(0, hill0.y, 0, h);
    shade.addColorStop(0, 'rgba(159,220,255,0)'); shade.addColorStop(1, 'rgba(47,143,216,0.35)');
    c.fillStyle = shade; c.fill();
    // the K line and distance marks on the hill
    for (let i = 0; i < 7; i++) {
      const x = lerp(lip.x + 120 * u * k, end.x - 60 * u, i / 6), y = hillY(x);
      c.fillStyle = i === 4 ? RED : 'rgba(47,143,216,0.6)';
      c.fillRect(x - 2 * u, y - 2 * u, 4 * u, 18 * u * k);
    }
    // pines along the foot and the side
    const pr = introRng(14);
    for (let i = 0; i < (land ? 9 : 6); i++) {
      const x = (i + 0.3 * pr()) / (land ? 9 : 6) * w, y = h * (land ? 0.56 : 0.47) + pr() * 10 * u;
      if (Math.abs(x - lip.x) < 80 * u) continue;
      pine(c, x, y, (0.9 + pr() * 0.5) * u * k);
    }
    // the in-run tower: struts down to the snow, the track with blue rails
    c.strokeStyle = '#6c7a90'; c.lineWidth = 5 * u;
    for (let i = 1; i < 5; i++) {
      const p = i / 5, x = lerp(top.x, lip.x, p), y = lerp(top.y, lip.y, p);
      c.beginPath(); c.moveTo(x, y + 6 * u); c.lineTo(x, Math.max(y + 6 * u, hill0.y + 40 * u)); c.stroke();
    }
    c.lineCap = 'round';
    c.strokeStyle = '#c0c8d8'; c.lineWidth = 16 * u * k;
    c.beginPath(); c.moveTo(top.x, top.y); c.lineTo(lip.x, lip.y); c.stroke();
    c.strokeStyle = '#ffffff'; c.lineWidth = 10 * u * k;
    c.beginPath(); c.moveTo(top.x, top.y - 2 * u); c.lineTo(lip.x, lip.y - 2 * u); c.stroke();
    c.strokeStyle = ICE; c.lineWidth = 3 * u;
    c.beginPath(); c.moveTo(top.x, top.y - 8 * u * k); c.lineTo(lip.x, lip.y - 8 * u * k); c.stroke();
    // the crowd at the foot with flags that wave after the landing
    const crowdY = land ? h * 0.8 : h * 0.68;
    const cr = introRng(9), cheer = seg(t, TOUCH, TOUCH + 0.3);
    for (let i = 0; i < (land ? 40 : 22); i++) {
      const x = landAt.x - (land ? 380 : 330) * u + i * 23 * u * k, y = Math.max(crowdY, hillY(x) + 40 * u * k);
      if (x > w + 10) break;
      const hop = cheer > 0 ? Math.abs(Math.sin(t * 9 + i)) * 6 * u : 0;
      c.fillStyle = ['#e8453c', '#2f8fd8', '#ffc233', '#10284f', '#5dcf7a'][Math.floor(cr() * 5)];
      c.beginPath(); c.arc(x, y - hop, 9 * u * k, 0, Math.PI * 2); c.fill();
      if (i % 5 === 2) {
        const fl = Math.sin(t * 8 + i) * (cheer > 0 ? 1 : 0.2);
        c.strokeStyle = '#ffffff'; c.lineWidth = 2 * u;
        c.beginPath(); c.moveTo(x, y - hop); c.lineTo(x, y - hop - 34 * u * k); c.stroke();
        c.fillStyle = i % 2 ? RED : GOLD;
        c.beginPath(); c.moveTo(x, y - hop - 34 * u * k); c.quadraticCurveTo(x + 12 * u * k, y - hop - 34 * u * k + fl * 6 * u, x + 22 * u * k, y - hop - 28 * u * k); c.lineTo(x, y - hop - 22 * u * k); c.closePath(); c.fill();
      }
    }

    // the jumper: tuck down the in-run, take off, the V, the telemark and a short glide
    const js = (land ? 1.5 : 1.7) * u * k;
    const ang = Math.atan2(lip.y - top.y, lip.x - top.x);
    let jx: number, jy: number, rot: number, pose: number;
    if (t < LIP) {
      const p = seg(t, PUSH, LIP), e = p * p;
      const start = { x: lerp(top.x, lip.x, 0.08), y: lerp(top.y, lip.y, 0.08) };
      jx = lerp(start.x, lip.x, e); jy = lerp(start.y, lip.y, e) - 8 * u; rot = ang; pose = 0;
    } else if (t < TOUCH) {
      const p = seg(t, LIP, TOUCH);
      jx = lerp(lip.x, landAt.x, p);
      const ground = hillY(jx);
      const air = Math.sin(Math.PI * p) * (land ? 70 : 90) * u * k;
      jy = lerp(lip.y - 8 * u, ground - 4 * u, p) - air * (1 - p * 0.3);
      rot = lerp(ang * 0.5, Math.atan2(hillY(jx + 10) - hillY(jx), 10) * 0.8, p) - 0.18 * Math.sin(Math.PI * p);
      pose = p < 0.08 ? 0 : 1;
    } else {
      const g = seg(t, TOUCH, TOUCH + 1.6), e = E.out(g);
      jx = lerp(landAt.x, landAt.x + (land ? 220 : 50) * u, e);
      jy = hillY(jx) - 4 * u; rot = Math.atan2(hillY(jx + 10) - hillY(jx), 10) * 0.5; pose = 2;
    }
    // the speed streaks while tucking, the glitter trail in flight
    if (t > PUSH + 0.3 && t < TOUCH) {
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3 * u; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const back = (40 + i * 26) * js;
        c.beginPath(); c.moveTo(jx - Math.cos(rot) * back, jy - Math.sin(rot) * back - (10 + i * 10) * js);
        c.lineTo(jx - Math.cos(rot) * (back + 50 * js), jy - Math.sin(rot) * (back + 50 * js) - (10 + i * 10) * js); c.stroke();
      }
    }
    c.save(); c.translate(jx, jy); c.rotate(rot);
    jumper(c, js, pose);
    c.restore();
    // the take-off puff and the landing spray
    const puff = seg(t, LIP, LIP + 0.5);
    if (puff > 0 && puff < 1) {
      c.fillStyle = `rgba(255,255,255,${0.8 * (1 - puff)})`;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(lip.x - i * 10 * u, lip.y + 4 * u - puff * 20 * u, (8 + puff * 20) * u * k * (1 - i * 0.12), 0, Math.PI * 2); c.fill(); }
    }
    const s = t - TOUCH;
    if (s > 0) {
      const r = introRng(33);
      for (let i = 0; i < 30; i++) {
        const a = -Math.PI * (0.55 + 0.4 * r()), v = (150 + r() * 330) * u * k, life = 0.5 + r() * 0.6;
        if (s > life) continue;
        c.globalAlpha = 1 - s / life;
        c.fillStyle = i % 3 ? '#ffffff' : FROST;
        c.beginPath(); c.arc(landAt.x + Math.cos(a) * v * s, landAt.y + Math.sin(a) * v * s + 500 * u * s * s, (3 + (i % 4)) * u * k, 0, Math.PI * 2); c.fill();
      }
      // a gold star bursting over the landing
      const st = seg(t, TOUCH + 0.1, TOUCH + 0.6);
      if (st < 1) {
        c.globalAlpha = 1 - st;
        c.strokeStyle = GOLD; c.lineWidth = 5 * u * (1 - st) + 1;
        c.beginPath(); c.arc(landAt.x, landAt.y - 40 * u, 140 * u * k * E.out(st), 0, Math.PI * 2); c.stroke();
        c.fillStyle = GOLD;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2, d = 140 * u * k * E.out(st);
          c.beginPath(); c.arc(landAt.x + Math.cos(a) * d, landAt.y - 40 * u + Math.sin(a) * d, 5 * u * k, 0, Math.PI * 2); c.fill();
        }
      }
      c.globalAlpha = 1;
    }
    // snow falling over everything
    const fr = introRng(51);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const sp = (30 + fr() * 50) * u, x0 = fr() * w, y = (fr() * h + t * sp) % h, x = x0 + Math.sin(t * 1.3 + i) * 14 * u, r = (1.5 + fr() * 2.5) * u;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  },
});
