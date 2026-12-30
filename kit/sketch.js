// What is drawn over the scenes: outlines, rulers, measures and notes that show how a thing is made and what it is for. The page and the film use the same drawings.
// d: a Draft on a canvas of the same size as the stage. w: the World. s: seconds since the scene began. All of it follows the thing it is drawn around.
import { INK, GREY, PALE, ORANGE, DEEP } from './draft.js'; import { clamp, ease, ramp, mix } from './move.js'; import { DUMP, byteAt, bitAt } from './world.js';
const at = (w, p) => w.stage.project(...p);

/** A closed line through points of the canvas that draws itself. */
export function outline(d, pts, p, { col = INK, wide = 1.5, alpha = 1, dash = null } = {}) {
  if (p <= 0) return; const c = d.c, L = pts.map((q, i) => { const n = pts[(i + 1) % pts.length]; return Math.hypot(n[0] - q[0], n[1] - q[1]); }); let left = L.reduce((a, b) => a + b, 0) * clamp(p); c.globalAlpha = alpha; c.strokeStyle = col; c.lineWidth = wide * d.u; c.lineJoin = 'miter'; c.setLineDash(dash ? dash.map((q) => q * d.u) : []); c.beginPath(); c.moveTo(...pts[0]);
  for (let i = 0; i < pts.length && left > 0; i++) { const q = pts[i], n = pts[(i + 1) % pts.length], k = Math.min(1, left / L[i]); c.lineTo(mix(q[0], n[0], k), mix(q[1], n[1], k)); left -= L[i]; } if (p >= 1) c.closePath(); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
}
/** The rim of a run of cells in a grid that is read line by line: from cell a to cell b, `cols` in a line. place(col, row) gives the corner of a cell on the canvas. */
export function rim(a, b, cols, place) {
  const ra = Math.floor(a / cols), rb = Math.floor(b / cols), ca = a % cols, cb = b % cols + 1; if (ra === rb) return [[place(ca, ra), place(cb, ra), place(cb, ra + 1), place(ca, ra + 1)]];
  if (rb === ra + 1 && cb <= ca) return [[place(ca, ra), place(cols, ra), place(cols, ra + 1), place(ca, ra + 1)], [place(0, rb), place(cb, rb), place(cb, rb + 1), place(0, rb + 1)]];
  const p = [place(ca, ra), place(cols, ra), place(cols, rb)]; if (cb < cols) p.push(place(cb, rb), place(cb, rb + 1)); else p.push(place(cols, rb + 1)); p.push(place(0, rb + 1), place(0, ra + 1)); if (ca) p.push(place(ca, ra + 1)); return [p];
}

/** The eighty bytes: which of them are what. */
export function overHeader(d, w, s, { size = 14, t0 = 3.3, names = ['version', 'the block before', 'merkle root', 'time', 'target', 'nonce'] } = {}) {
  const u = d.u, G = DUMP.gap, z = 2.2, place = (c, r) => at(w, [(c - 8) * G, (2.5 - r) * G, z]), parts = [[0, 3], [4, 35], [36, 67], [68, 71], [72, 75], [76, 79]];
  parts.forEach(([a, b], i) => { const p = ramp(s, t0 + i * .16, t0 + .85 + i * .16), q = ramp(s, t0 + .4 + i * .16, t0 + 1 + i * .16), last = i === (w.inspectField??5); if (p <= 0) return; for (const l of rim(a, b, 16, place)) outline(d, l, p, { col: last ? DEEP : INK, wide: last ? 2 : 1.25 });
    const ra = Math.floor(a / 16), n = `${b - a + 1} bytes`, up = (1 - q) * 6 * u; if (i < 2) { const [x, y] = place(a % 16, 0); d.text(names[i], x + 2 * u, y - 26 * u + up, { size, weight: 600, alpha: q }); d.text(n, x + 2 * u, y - 9 * u + up, { size: size - 1.5, col: '#5d616b', alpha: q }); } else { const [x] = place(a % 16 && ra === 4 ? a % 16 : 0, 5), y = at(w, [0, -2.5 * G, 0])[1]; const X = i === 2 ? place(0, 4)[0] : x; d.text(names[i], X + 2 * u, y + 28 * u - up, { size, weight: 600, col: last ? '#a85a00' : INK, alpha: q }); d.text(n, X + 2 * u, y + 45 * u - up, { size: size - 1.5, col: '#5d616b', alpha: q }); } });
}

/** One beetle, drawn like a part in a workshop. left: canvas pixels on the left that belong to somebody else. */
export function overBeetle(d, w, b, s, { left = 0, t0 = 1.25, size = 14, notes = true, words = BEETLE } = {}) {
  const u = d.u, W = d.c.canvas.width, H = d.c.canvas.height, t = w.t, P = (x, y, z) => w.part(b, t, [x, y, z]), tips = [P(-20, -11, 8), P(20, -11, 8), P(10, 30.1, 11), P(-6, 17, 7), P(6, 17, 7), P(-16, -21, 1), P(16, -21, 1), P(0, -24, 5)], x0 = Math.min(...tips.map((p) => p[0])), x1 = Math.max(...tips.map((p) => p[0])), y0 = Math.min(...tips.map((p) => p[1])), y1 = Math.max(...tips.map((p) => p[1])), mid = P(0, -4, 6), one = Math.hypot(P(1, 0, 6)[0] - P(0, 0, 6)[0], P(1, 0, 6)[1] - P(0, 0, 6)[1]);
  const top = 86 * u, R = (a, e) => ramp(s, t0 + a, t0 + e), g = { col: ORANGE, w: 1, snap: false, alpha: .85 };
  d.ruler('x', left, W, top, { zero: mid[0], step: one * 2, every: 5, p: R(0, .9), size: 11, name: (n) => Math.abs(n * 2) }); d.ruler('y', top + 26 * u, H, left, { zero: mid[1], step: one * 2, every: 5, p: R(.1, 1), size: 11, name: (n) => Math.abs(n * 2) });
  for (const [i, y] of [y0, y1].entries()) d.line([left, y], [W, y], R(.25 + i * .1, 1.05 + i * .1), { ...g, mid: true }); for (const [i, x] of [x0, x1].entries()) d.line([x, top], [x, H], R(.35 + i * .1, 1.15 + i * .1), { ...g, mid: true });
  d.circle(mid[0], mid[1], one * 15.5, R(.7, 1.6), { col: GREY, dash: [5, 5] }); for (const [a, e] of [[[x0, y0], [x1, y1]], [[x1, y0], [x0, y1]]]) d.line(a, e, R(.8, 1.7), { col: PALE, dash: [5, 6], mid: true, snap: false }); d.corners(x0, y0, x1, y1, clamp((s - t0 - .55) / .35), { s: 9 });
  d.measure([x0, y1], [x1, y1], 34, '40 voxels', clamp((s - t0 - 1.1) / .9), { size: 12.5 }); d.measure([x1, y1], [x1, y0], 14, '54', clamp((s - t0 - 1.25) / .9), { size: 12.5 });
  if (!notes) return; const room = Math.min(x0 - left, W - x1) / u, nw = clamp(room - 34, 150, 232), L = x0 - 22 * u, Q = x1 + (room > 250 ? 40 : 30) * u; if (room < 176) return;
  const spots = [[P(-12, -9, 12), [L, mix(top, y0, .72)], -1], [P(11.6, 16.3, 8), [Q, mix(top, y0, .72)], 1], [P(-5, -13, 6), [L, mix(y1, H, .3)], -1], [P(8, 3, 8), [Q, mix(y0, y1, .68)], 1]];
  words.forEach((n, i) => { const [from, to, dir] = spots[i]; d.note(from, to, dir, n[0], n.slice(1), clamp((s - t0 - 1.5 - i * .32) / 1.05), { size, width: nw }); });
}
export const BEETLE = [['Model badge', 'The mark identifies', 'the swarm scheduler.'], ['Feelers', 'One tile represents', '65,536 nonces.'], ['64 cells', 'Each light marks a round', 'of compression.'], ['Worker ID', 'Eight bytes identify', 'the beetle.']];

/** The beetle of a coin from above, with what its two most important parts are made of. words: { hash, name, pays, to } */
export function overPortrait(d, w, b, s, { left = 0, right = 0, top = 86, t0 = 1.5, size = 14, words = {} } = {}) {
  const u = d.u, W = d.c.canvas.width - right, H = d.c.canvas.height, t = w.t, P = (x, y, z) => w.part(b, t, [x, y, z]), tips = [P(-16, 0, 1), P(16, 0, 1), P(10, 30.1, 11), P(0, -24, 5), P(-11, -17, 1), P(11, -17, 1)], x0 = Math.min(...tips.map((p) => p[0])), x1 = Math.max(...tips.map((p) => p[0])), y0 = Math.min(...tips.map((p) => p[1])), y1 = Math.max(...tips.map((p) => p[1])), mid = P(0, 3.5, 6), one = Math.hypot(P(1, 0, 6)[0] - P(0, 0, 6)[0], P(1, 0, 6)[1] - P(0, 0, 6)[1]), T = top * u, R = (a, e) => ramp(s, t0 + a, t0 + e), g = { col: ORANGE, w: 1, snap: false, alpha: .85 };
  // the label of the shell stands next to the ruler. Where there is little room all labels get smaller, and the numbers behind that one stay away
  const room = Math.min(x0 - left, W - x1) / u, notes = room >= 165, nw = clamp(room - 40, 125, 220), L = x0 - 20 * u, Q = x1 + 28 * u, Y = Math.max(T+46*u,mix(T, y0, .5)), wide = (l, px) => { d.c.font = `400 ${px * u}px ${d.font}`; d.c.letterSpacing = '0px'; return d.c.measureText(l).width / u; }, px = clamp(size * nw / wide('Read off the SHA-256', size), 12, size);
  const trim = (l) => { for (let i = 0; i < 40 && wide(l, px) > nw; i++) l = l.replace(/.…?(?=”)|.…$/, '…'); return l; }, away = (n) => { const y = mid[1] + n * one; return notes && words.hash && L - nw * u < left + 38 * u && y > Y - 30 * u && y < Y + 66 * u; };
  d.ruler('x', left, W, T, { zero: mid[0], step: one, every: 5, p: R(0, .9), size: 11, name: (n) => Math.abs(n) }); d.ruler('y', T + 26 * u, H, left, { zero: mid[1], step: one, every: 5, p: R(.1, 1), size: 11, name: (n) => (away(n) ? '' : Math.abs(n)) }); for (const [i, y] of [y0, y1].entries()) d.line([left, y], [W, y], R(.2 + i * .1, 1 + i * .1), { ...g, mid: true }); for (const [i, x] of [x0, x1].entries()) d.line([x, T], [x, H], R(.3 + i * .1, 1.1 + i * .1), { ...g, mid: true });
  d.circle(mid[0], mid[1], one * 28.6, R(.6, 1.6), { col: GREY, dash: [5, 5] }); d.corners(x0, y0, x1, y1, clamp((s - t0 - .5) / .35), { s: 9 }); if (!notes) return;
  if (words.hash) d.note(P(-6, -5, 9), [L, Y], -1, 'Shell', words.hash.map(trim), clamp((s - t0 - 1.1) / 1), { size: px, width: nw }); if (words.pays) d.note(P(7, 3.6, 9), [Q, mix(y0, y1, .16)], 1, 'Coinbase', words.pays, clamp((s - (words.paysAt ?? t0) - 1.3) / 1), { size: px, width: nw }); if (words.bits) d.note(P(5, -15, 9), [Q, mix(y1, H, .28)], 1, 'Target', words.bits, clamp((s - t0 - 1.5) / 1), { size: px, width: nw });
}

/** The field of a header: rulers with the first two bytes of the nonce, and the way to the number that won. */
export function overField(d, w, s, { win = null, t0 = 2.9, size = 14, title = '', lines = [], count = '' } = {}) {
  const u = d.u, c = d.c, A = at(w, [-128, -128, 0]), B = at(w, [128, 128, 0]), px = (x) => mix(A[0], B[0], x / 256), py = (y) => mix(A[1], B[1], y / 256), hex = (n) => n.toString(16).padStart(2, '0'), p = ramp(s, t0, t0 + 1); if (p <= 0) return; const small = size - 3;
  c.strokeStyle = GREY; c.lineWidth = u; for (let n = 0; n <= 256; n += 8) { const q = ease(clamp(p * 1.8 - n / 256 * .8)), long = n % 32 === 0, l = (long ? 10 : 5) * u * q; if (q <= 0) continue; const X = Math.round(px(n) - .5) + .5, Y = Math.round(py(n) - .5) + .5; c.globalAlpha = long ? 1 : .55; c.beginPath(); c.moveTo(X, A[1] + 12 * u); c.lineTo(X, A[1] + 12 * u + l); c.moveTo(A[0] - 7 * u, Y); c.lineTo(A[0] - 7 * u - l, Y); c.stroke(); c.globalAlpha = 1; if (long && n < 256) { d.text(hex(n), X, A[1] + 37 * u, { size: small, mono: true, col: '#6a6e78', align: 'center', alpha: q }); d.text(hex(n), A[0] - 23 * u, Y + 4 * u, { size: small, mono: true, col: '#6a6e78', align: 'right', alpha: q }); } }
  if (!win) return; const x = (win >>> 16) & 255, y = win >>> 24, foot = at(w, [x - 127.5, y - 127.5, 0]), head = at(w, [x - 127.5, y - 127.5, 30]), r = ramp(s, t0 + .5, t0 + 1.2), q = ramp(s, t0 + .9, t0 + 1.4); d.line(foot, [foot[0], A[1] + 12 * u], r, { col: ORANGE, w: 1.5, snap: false }); d.line(foot, [A[0] - 7 * u, foot[1]], r, { col: ORANGE, w: 1.5, snap: false });
  const tag = (v, X, Y) => { c.globalAlpha = q; c.fillStyle = ORANGE; c.fillRect(X - 13 * u, Y - 10 * u, 26 * u, 20 * u); c.globalAlpha = 1; d.text(v, X, Y + 4.5 * u, { size: small + 1.5, mono: true, align: 'center', alpha: q }); }; tag(hex(x), foot[0], A[1] + 33 * u); tag(hex(y), A[0] - 31 * u, foot[1]);
  const right = foot[0] < mix(A[0], B[0], size<14 ? .5 : .62), to = [head[0] + (right ? 46 : -46) * u, head[1] - 40 * u], n = clamp((s - t0 - 1.1) / 1); if (n > .3) { c.globalAlpha = ease((n - .3) / .4) * .9; c.fillStyle = '#fff'; const ww = 228 * u, X = right ? to[0] - 2 * u : to[0] - ww + 2 * u; c.fillRect(X, to[1] - 27 * u, ww, (38 + lines.length * size * 1.42) * u); c.globalAlpha = 1; } d.note(head, to, right ? 1 : -1, title, lines, n, { size, width: size<14 ? 123 : 216 }); void count;
}

/** The zeros at the front of a hash. */
export function overBits(d, w, s, lead, { t0 = 2.1, size = 15, label = `${lead} zeros`, sub = '' } = {}) {
  if (!lead) return; const u = d.u, g = 1.18, place = (c, r) => at(w, [(c - 16) * g, (4 - r) * g, 1]), p = ramp(s, t0, t0 + .9), q = ramp(s, t0 + .5, t0 + 1.1); for (const l of rim(0, lead - 1, 32, place)) outline(d, l, p, { col: INK, wide: 1.5 }); const [x, y] = place(0, 0); d.text(label, x + 1 * u, y - 16 * u + (1 - q) * 6 * u, { size: size + 2, weight: 650, alpha: q }); if (sub) d.text(sub, place(32, 0)[0], y - 16 * u + (1 - q) * 6 * u, { size: size - 1, col: '#5d616b', align: 'right', alpha: q });
}
export { bitAt, byteAt };
