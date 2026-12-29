// Motion as a function of time. Everything that travels goes along a curve of the seventh degree: where it is, how fast, how hard it is pushed and how that push changes all run through without a jump,
// also when it is sent somewhere else halfway. The page asks for the time it is now, the film for any part of a frame.
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
/** 0 to 1 without a jolt at either end. */
export const ease = (x) => { x = clamp(x); return x * x * x * x * (35 + x * (-84 + x * (70 - 20 * x))); };
/** Quick to start, long to settle: for things that answer a click. */
export const out = (x) => { x = clamp(x); const y = 1 - x; return 1 - y * y * y * y; };
export const ramp = (t, a, b) => ease((t - a) / (b - a)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
/** The same numbers every time: rng(7)() */
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Eight numbers for one channel: from value, speed, push and change of push to a value at rest (or at speed v1) after T seconds. */
export function curve(p, v, a, j, p1, T, v1 = 0) { const c1 = v * T, c2 = a * T * T / 2, c3 = j * T * T * T / 6, D = p1 - (p + c1 + c2 + c3), E = v1 * T - (c1 + 2 * c2 + 3 * c3), F = -(2 * c2 + 6 * c3), G = -6 * c3; return [p, c1, c2, c3, 35 * D - 15 * E + 2.5 * F - G / 6, -84 * D + 39 * E - 7 * F + .5 * G, 70 * D - 34 * E + 6.5 * F - .5 * G, -20 * D + 10 * E - 2 * F + G / 6]; }
export const at0 = (c, u) => c[0] + u * (c[1] + u * (c[2] + u * (c[3] + u * (c[4] + u * (c[5] + u * (c[6] + u * c[7]))))));
export const at1 = (c, u) => c[1] + u * (2 * c[2] + u * (3 * c[3] + u * (4 * c[4] + u * (5 * c[5] + u * (6 * c[6] + u * 7 * c[7])))));
export const at2 = (c, u) => 2 * c[2] + u * (6 * c[3] + u * (12 * c[4] + u * (20 * c[5] + u * (30 * c[6] + u * 42 * c[7]))));
export const at3 = (c, u) => 6 * c[3] + u * (24 * c[4] + u * (60 * c[5] + u * (120 * c[6] + u * 210 * c[7])));

/** A set of numbers that glide together: const g = new Glide({ x: 0, zoom: 23 }); g.go(t, { x: 4 }, 1.6); g.at(t).x */
export class Glide {
  constructor(o) { this.v = { ...o }; this.k = Object.keys(o); this.c = null; this.t0 = 0; this.T = 1; }
  at(t) { if (!this.c) return this.v; const u = clamp((t - this.t0) / this.T), o = this.o ||= {}; for (const k of this.k) o[k] = at0(this.c[k], u); return o; }
  go(t, to, T = 1.2, delay = 0) { const c = {}, was = this.c, u = was ? clamp((t - this.t0) / this.T) : 1, live = was && u < 1, P = this.T; if (delay > 0 && live) delay = 0; for (const k of this.k) { const p = was ? at0(was[k], u) : this.v[k]; c[k] = curve(p, live ? at1(was[k], u) / P : 0, live ? at2(was[k], u) / P / P : 0, live ? at3(was[k], u) / P / P / P : 0, to[k] ?? (was ? at0(was[k], 1) : this.v[k]), T); } this.c = c; this.t0 = t + delay; this.T = T; return this; }
  set(o) { Object.assign(this.v, o); this.c = null; return this; } over(t) { return !this.c || t >= this.t0 + this.T; }
}
/** A spring that is worked out exactly, so it is the same at 60 and at 240 pictures a second. s = [value, speed]; w: how stiff. */
export const spring = (s, to, w, dt) => { const d = s[0] - to, e = Math.exp(-w * dt), b = s[1] + w * d; s[0] = to + (d + b * dt) * e; s[1] = (s[1] - w * b * dt) * e; return s[0]; };
