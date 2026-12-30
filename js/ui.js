// What all pages share: the bar behind the links, the bar that says what the beetles of this browser do, and numbers as people say them.
import { rateText, workText, count } from './dig/dig.js';
export { rateText, workText, count };
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'on') for (const [n, f] of Object.entries(v)) e.addEventListener(n, f); else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter((x) => x != null)); return e; };
/** Seconds as a length of time: 40 seconds, 7 minutes, 3 hours, 5 days. */
export const span = (s) => { s = Math.max(0, s); const [n, w] = s < 90 ? [s, 'second'] : s < 5400 ? [s / 60, 'minute'] : s < 129600 ? [s / 3600, 'hour'] : s < 86400 * 730 ? [s / 86400, 'day'] : [s / 31557600, 'year']; const v = w === 'year' && n < 10 ? Math.round(n * 10) / 10 : Math.round(n); return `${v % 1 ? v : big(v)} ${w}${v === 1 ? '' : 's'}`; };
/** A large number with two or three digits that matter. */
export const big = (n) => { if (n < 10000) return count(n); const u = [[1e21, 'sextillion'], [1e18, 'quintillion'], [1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']].find(([x]) => n >= x); if (!u) return count(Number(n.toPrecision(3))); const v = n / u[0]; return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)}\u00a0${u[1]}`; };
export const load = async (u, ms = 9000) => { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
export const beetle = (id) => 'Beetle ' + String(id).slice(0, 6);
/** The page has moved: the links get a white bar behind them. */
export function nav() { const n = $('.nav'); if (!n) return; const mark = el('i', { style: 'position:absolute;top:0;left:0;width:1px;height:12px;pointer-events:none' }); document.body.prepend(mark); new IntersectionObserver(([e]) => n.classList.toggle('on', !e.isIntersecting)).observe(mark); }

/** The bar at the bottom. It is there from the moment the beetles are released until they are stopped. */
export function dock(dig, { name = 'Kabutoshi', onStop = null } = {}) {
  const dd = (v) => el('dd', {}, v), rate = dd('Waking up'), fields = dd('0'), best = dd('0'), shares = dd('0'), said = el('p', { class: 'grow num', role: 'status' }), chip = el('dt', {}, 'hashes a second'), line = (k, v, c) => el('dl', { class: c || '' }, typeof k === 'string' ? el('dt', {}, k) : k, v), MODES = [['light', 'Light'], ['steady', 'Steady'], ['full', 'Full']];
  const pace = MODES.map(([m, t]) => el('button', { type: 'button', 'aria-pressed': String(dig.mode === m), 'data-m': m, on: { click: () => dig.setMode(m) } }, t)), stop = el('button', { type: 'button', class: 'block white small stop', on: { click: () => { dig.stop(); onStop?.(); } } }, 'Stop');
  const box = el('section', { class: 'dock', 'aria-label': 'Your beetles' }, line(chip, rate, 'rate'), line('fields dug', fields, 'more'), line('zeros, best hash', best), line('shares counted', shares, 'more'), said, el('div', { class: 'pace', role: 'group', 'aria-label': 'How hard they dig' }, pace), stop); document.body.append(box);
  const set = (e, v) => { if (e.textContent !== v) e.textContent = v; }; let counted = 0, keep = 0; const say = (t, hold = 0) => { if (performance.now() < keep && !hold) return; keep = performance.now() + hold; set(said, t); }, plain = () => (dig.kind !== 'cpu' || /[?&]cpu\b/.test(location.search) ? `Digging for ${name}` : navigator.gpu ? 'The graphics card does not answer, so the processor digs.' : 'This browser has no WebGPU, so the processor digs.');
  // a phone has no room for the line of text, so there it stands only when it says something that matters
  const tell = (v) => box.classList.toggle('tell', v), usual = () => { const t = plain(); if (performance.now() < keep) return; say(t); tell(!t.startsWith('Digging for')); };
  const show = (on) => { box.classList.toggle('on', on); document.body.classList.toggle('digs', on); };
  dig.on('rate', (r) => { if (dig.running) { set(rate, r ? rateText(r) : 'Starting'); set(fields, count(dig.fields)); } }); dig.on('best', (b) => set(best, String(b.zeros)));
  dig.on('share', (s) => say(`A hash with ${s.zeros} zeros. The server is checking it.`, 2500)); dig.on('checked', (s) => { if (s.block && s.verdict) {tell(true);say('Block candidate: '+s.verdict,60000);} else if (s.state === 'counted') { set(shares, count(++counted)); say(`${s.zeros} zeros, checked. It counts as ${workText(s.work)} hashes.`, 5000); } else if (s.state === 'late') say('A new block came first, so this share does not count.', 5000); else if (s.state === 'waits') tell(true), say('The server does not answer. The shares wait until it does.', 8000); });
  dig.on('chain', (t) => say(`Block ${count(t.height)} was found. The headers are new now.`, 7000)); dig.on('block', () => { tell(true); say('Block candidate found. Waiting for Bitcoin Core.', 60000); }); setInterval(() => { if (dig.running) usual(); }, 1000);
  dig.on('state', () => { set(chip, dig.kind === 'gpu' ? 'on the graphics card' : dig.kind === 'cpu' ? 'on the processor' : 'hashes a second'); pace.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === dig.mode))); if (!dig.running) show(false); });
  return { waking() { set(rate, 'Waking up'); usual(); show(true); }, failed(t) { tell(true); say(t, 12000); set(rate, 'Not digging'); setTimeout(() => { if (!dig.running) show(false); }, 9000); }, box };
}

/** requestAnimationFrame that draws at 60 to 120 pictures a second on any screen, and only while it is wanted. f(dt, now): seconds since the last picture.
 *  stage: what it draws on. When the pictures come too late for two seconds, they get fewer points. If that does not make them faster, the screen is the slow part, and they stay sharp. */
export function clock(f, stage = null) {
  let raf = 0, last = 0, drawn = 0, n = 0, every = 1, wants = false, late = 0, from = 0, was = 1, since = 0; const gaps = [], took = [], mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  const judge = (m) => { if (from && m > from * .85) { stage.fine(was); stage = null; return; } from = 0; const k = stage.fine(); if (m < 21 || k < .5) { late = 0; return; } if (++late < 2) return; late = 0; from = m; was = k; stage.fine(k > .9 ? .6 : .4); };
  const tick = (now) => {
    raf = requestAnimationFrame(tick); const g = now - last; last = now; if (g > 0 && g < 60) { gaps.push(g); if (gaps.length === 50) { every = Math.max(1, Math.round(1000 / mid(gaps) / 120)); gaps.length = 0; } }
    if (++n % every) return; const gap = now - drawn, dt = drawn ? Math.min(.1, gap / 1000) : 1 / 120;
    if (stage && drawn && gap < 1500) { if (!took.length) since = drawn; took.push(gap); if (took.length >= 6 && now - since > 1000) { const m = mid(took); took.length = 0; judge(m); } } drawn = now; f(dt, now);
  };
  const set = () => { const go = wants && !document.hidden; if (go && !raf) { drawn = 0; took.length = 0; last = performance.now(); raf = requestAnimationFrame(tick); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } }; document.addEventListener('visibilitychange', set);
  return { run(v) { wants = v; set(); }, get every() { return every; } };
}
