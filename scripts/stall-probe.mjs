// Stall diagnostics for the browser tests. A step that times out on a loaded CI runner says only
// that a scene did not come in time ("Timeout 10000ms exceeded | active=Play"). The probe runs in
// the page from its first script on and records, with wall-clock times (Date.now(), the same clock
// as the test's), every animation frame, every long task the browser reports and every change of
// the game's active scenes. When a step fails, stallReport() reads it back and says whether the
// page stopped drawing (and for how long), whether long tasks blocked it, and when the scene the
// test waited for did come. It changes no step and no timeout: a run passes or fails as before.

/** Installed with context.addInitScript(): runs before the game's own scripts on every page. */
export function stallProbe() {
  const MAX_FRAMES = 2000, MAX_TASKS = 200, MAX_SCENES = 100;
  const s = { frames: [], tasks: [], scenes: [], last: '' };
  window.__stall = s;
  const push = (a, v, max) => { a.push(v); if (a.length > max) a.splice(0, a.length - max); };
  const frame = () => {
    const now = Date.now();
    push(s.frames, now, MAX_FRAMES);
    const sc = window.__ayvago?.game?.scene;
    if (sc) {
      const keys = sc.getScenes(true).map((x) => x.scene.key).join('+');
      if (keys !== s.last) { s.last = keys; push(s.scenes, [now, keys], MAX_SCENES); }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) push(s.tasks, [Math.round(performance.timeOrigin + e.startTime), Math.round(e.duration)], MAX_TASKS);
    }).observe({ type: 'longtask', buffered: true });
  } catch { /* no long-task timing in this browser */ }
}

/**
 * After a failed step: waits up to `waitMs` for the page to answer and for one of `want` scenes to
 * become active (so the report can say how late it came), then summarises the window from
 * `since` (a Date.now() before the failing step's action) as one line.
 */
export async function stallReport(page, since, { want = [], waitMs = 15000 } = {}) {
  const asked = Date.now();
  if (want.length) {
    await page.waitForFunction((w) => {
      const sc = window.__ayvago?.game?.scene;
      return !!sc && w.some((k) => sc.isActive(k));
    }, want, { timeout: waitMs }).catch(() => {});
  }
  const data = await Promise.race([
    page.evaluate(() => window.__stall && { frames: window.__stall.frames, tasks: window.__stall.tasks, scenes: window.__stall.scenes }),
    new Promise((r) => setTimeout(() => r('silent'), waitMs)),
  ]).catch((e) => 'error ' + String(e.message).split('\n')[0]);
  const answered = Date.now();
  if (typeof data === 'string' || !data) return `stall: the page did not answer (${data ?? 'no probe'}) within ${((answered - asked) / 1000).toFixed(1)} s`;
  const at = (t) => `+${((t - since) / 1000).toFixed(1)}s`;
  const frames = data.frames.filter((t) => t >= since);
  // gaps between frames, including from the action to the first frame after it
  const gaps = [];
  let prev = since;
  for (const t of frames) { gaps.push([prev, t - prev]); prev = t; }
  const long = gaps.filter(([, g]) => g >= 500).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const tasks = data.tasks.filter(([t, d]) => t + d >= since);
  const taskMs = tasks.reduce((n, [, d]) => n + d, 0);
  const scenes = data.scenes.filter(([t]) => t >= since).map(([t, k]) => `${at(t)} ${k || '(none)'}`);
  const span = ((answered - since) / 1000).toFixed(1);
  return 'stall: ' + [
    `${frames.length} frames in ${span} s`,
    `longest gaps ${long.length ? long.map(([t, g]) => `${(g / 1000).toFixed(1)}s at ${at(t)}`).join(', ') : 'none over 0.5 s'}`,
    `long tasks ${tasks.length} (${(taskMs / 1000).toFixed(1)} s${tasks.length ? ', longest ' + (Math.max(...tasks.map(([, d]) => d)) / 1000).toFixed(1) + ' s' : ''})`,
    `scenes ${scenes.length ? scenes.join(' → ') : 'unchanged'}`,
    want.length ? `waited for ${want.join('|')} until +${((answered - since) / 1000).toFixed(1)}s` : '',
  ].filter(Boolean).join('; ');
}
