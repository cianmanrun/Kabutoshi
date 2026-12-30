// The beetles as actors. A beetle flies from where it is to where it is wanted along one smooth curve (move.js), leans into it, opens its shell before it leaves the ground and folds it after it has landed.
// On the ground it walks by itself and digs the blocks in front of it.
import { turn, BUG } from './stage.js'; import { clamp, mix, ease, smooth, wrap, curve, at0, at1, at2, at3, spring, TAU } from './move.js';
const hump = (u) => { const q = u * (1 - u); return 256 * q * q * q * q; }, hump1 = (u) => { const q = u * (1 - u); return 1024 * q * q * q * (1 - 2 * u); }, hump2 = (u) => { const q = u * (1 - u), r = 1 - 2 * u; return 1024 * q * q * (3 * r * r - 2 * q); };
export const LEAD = .16; // seconds a beetle needs to open its shell

export class Beetle {
  constructor({ x = 0, y = 0, z = 0, yaw = 0, scale = .125, shell = 0, seed = 0, air = 0, fade = 0 } = {}) { Object.assign(this, { x, y, z, yaw, scale, shell, seed, air, fade, pitch: 0, roll: 0, open: air, wings: air, tuck: air, gait: seed, stride: 0, up: 0, spread: 0, lift: 0, plan: null, vx: 0, vy: 0, vz: 0, walkV: 0 }); this.hz = 12.5 + 2.5 * Math.sin(seed * 91); }
  /** Fly to a place. to: x, y, z, yaw (where it looks when it is there), ground (it lands). o: T seconds, hop: how high it arcs, side: how far it swings out, lead */
  fly(t, to, o = {}) {
    const was = this.plan, h = .004, st = this.state(t), a = st, live = st.air > .02 || !!was && t < was.t1; let jx = 0, jy = 0, jz = 0; if (live && was) { const b = this.state(t - h); jx = (a.ax - b.ax) / h; jy = (a.ay - b.ay) / h; jz = (a.az - b.az) / h; const lim = 400; jx = clamp(jx, -lim, lim); jy = clamp(jy, -lim, lim); jz = clamp(jz, -lim, lim); }
    const dx = to.x - st.x, dy = to.y - st.y, dz = to.z - st.z, d = Math.hypot(dx, dy, dz), T = o.T || clamp(.7 + .16 * Math.sqrt(d) * 1.35, .8, 3.4), lead = o.lead ?? (st.air < .5 ? LEAD : 0), dir = d > .4 ? Math.atan2(-dx, dy) : st.yaw;
    const w0 = live && was ? (st.yaw - this.state(t - h).yaw) / h : 0, turnTo = st.yaw + wrap(dir - st.yaw), last = to.yaw == null ? turnTo : turnTo + wrap(to.yaw - turnTo), side = (o.side ?? 0) * d, hop = 0;
    this.plan = { t0: t, ts: t + lead, T, t1: t + lead + T, cx: curve(st.x, live ? st.vx : 0, live ? st.ax : 0, jx, to.x, T), cy: curve(st.y, live ? st.vy : 0, live ? st.ay : 0, jy, to.y, T), cz: curve(st.z, live ? st.vz : 0, live ? st.az : 0, jz, to.z, T), bx: d > .4 ? -dy / d * side : 0, by: d > .4 ? dx / d * side : 0, bz: hop, y0: st.yaw, dir: turnTo, last, cw: curve(st.yaw, w0, 0, 0, turnTo, T * .42), far: d > .4,
      open: st.open, wings: st.wings, tuck: st.tuck, pitch: st.pitch, roll: st.roll, ground: !!to.ground, was: st.air, gait: this.gait, stride: st.stride }; this.walkV = 0; return this.plan.t1;
  }
  /** Put somewhere in the air, without a way there. */
  put(o) { this.plan = null; Object.assign(this, { pitch: .13, roll: 0, open: 1, wings: 1, tuck: 1, air: 1, vx: 0, vy: 0, stride: 0 }, o); return this; }
  get busy() { return !!this.plan; }
  /** Everything about it at time t. */
  state(t) {
    const p = this.plan, o = this.s ||= {}; if (!p) { Object.assign(o, { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch, roll: this.roll, open: this.open, wings: this.wings, tuck: this.tuck, vx: this.vx, vy: this.vy, vz: 0, ax: 0, ay: 0, az: 0, air: this.air, stride: this.stride, gait: this.gait }); return { ...o }; }
    const T = p.T, u = clamp((t - p.ts) / T), s = {}, B = hump(u), B1 = hump1(u) / T, B2 = hump2(u) / T / T; for (const [k, c, b] of [['x', p.cx, p.bx], ['y', p.cy, p.by], ['z', p.cz, p.bz]]) { s[k] = at0(c, u) + b * B; s['v' + k] = u > 0 && u < 1 ? at1(c, u) / T + b * B1 : 0; s['a' + k] = u > 0 && u < 1 ? at2(c, u) / T / T + b * B2 : 0; } if (u <= 0) { s.vx = at1(p.cx, 0) / T; s.vy = at1(p.cy, 0) / T; s.vz = at1(p.cz, 0) / T; s.ax = at2(p.cx, 0) / T / T; s.ay = at2(p.cy, 0) / T / T; s.az = at2(p.cz, 0) / T / T; }
    // it looks where it goes, and at the end where it is told to
    const speed = Math.hypot(s.vx, s.vy), w = smooth((speed - .6) / 3.4) * ease(u / .4) * (1 - ease((u - .72) / .28)), bend = p.far && speed > .3 ? wrap(Math.atan2(-s.vx, s.vy) - p.dir) * w : 0; s.yaw = (u < .42 ? at0(p.cw, u / .42) : p.dir) + clamp(bend, -1.5, 1.5) + (p.last - p.dir) * ease((u - .58) / .42);
    const up = p.was + (1 - p.was) * ease((t - p.t0) / .3), down = p.ground ? 1 - ease((t - p.t1 + .22) / .3) : 1, close = p.ground ? 1 - ease((t - p.t1 - .1) / .36) : 1, fold = p.ground ? 1 - ease((t - p.t1 - .02) / .22) : 1;
    s.open = (p.open + (1 - p.open) * ease((t - p.t0) / .24)) * close; s.wings = (p.wings + (1 - p.wings) * ease((t - p.t0 - .05) / .22)) * fold; s.tuck = (p.tuck + (1 - p.tuck) * ease((t - p.ts - .02) / .4)) * down; s.air = up * down;
    // nose down to speed up, nose up to brake, and over to the side in a bend
    const fx = -Math.sin(s.yaw), fy = Math.cos(s.yaw), af = s.ax * fx + s.ay * fy, al = s.ax * fy - s.ay * fx, k = ease((t - p.t0) / .5); s.pitch = mix(p.pitch, clamp(.13 - Math.atan(af / 34) * .5 + Math.atan(s.vz * .05) * .3, -.22, .42), k) * mix(1, down, p.ground ? 1 : 0); s.roll = mix(p.roll, clamp(Math.atan(al / 30) * .8, -.46, .46), k) * down; s.stride = p.stride * (1 - ease((t - p.t0) / .2)); s.gait = p.gait; return s;
  }
  /** Writes it for the stage at time t, float number i of the list. */
  write(a, i, t, { up = 0, spread = 0, fade = null } = {}) {
    const s=this.state(t), o=i*BUG;
    // Advance the feet with travel, not wall time. Settle to standing when idle.
    const k=this.walkPose ||= {x:s.x,y:s.y,t,phase:this.seed,face:0,run:0};
    const dt=Math.min(.1,Math.max(0,t-k.t)), dx=s.x-k.x, dist=Math.hypot(dx,s.y-k.y);
    if(dt>0){
      const follow=1-Math.exp(-dt*10);
      k.run+=(Math.min(1,dist/dt/2.4)-k.run)*follow;
      k.phase=(k.phase+Math.min(dt*2.25,dist/(this.scale*18)))%1;
      k.face+=((dist>.0001?dx/dist:0)-k.face)*follow;
      k.x=s.x; k.y=s.y; k.t=t;
    }
    const hero=this.scene==='hero';
    a[o]=s.x; a[o+1]=s.y; a[o+2]=hero ? .025:s.z; a[o+3]=this.scale;
    a[o+4]=a[o+5]=a[o+6]=0; a[o+7]=1;
    a[o+8]=this.inspect?ease(clamp((t-this.inspect)/.72)):this.scene==='portrait'&&!this.plan?s.open:0;
    a[o+9]=hero?(this.busyDig||0):(this.working||0);
    a[o+10]=+hero; a[o+11]=k.phase; a[o+12]=k.run; a[o+13]=k.face;
    a[o+14]=this.shell; a[o+15]=this.up+up; a[o+16]=this.spread+spread;
    a[o+17]=fade??this.fade; a[o+18]=clamp(((this.waveUntil||0)-t)*3); a[o+19]=this.seed;
    return s;
  }
  /** The flight is over: it stands where it landed and can walk again. */
  settle(t) { if (!this.plan || !this.plan.ground || t < this.plan.t1 + .5) return !this.plan; const s = this.state(t); Object.assign(this, { x: s.x, y: s.y, z: s.z, yaw: wrap(s.yaw), pitch: 0, roll: 0, open: 0, wings: 0, tuck: 0, air: 0, stride: 0, vx: 0, vy: 0, plan: null }); return true; }
}

/** The ground of a scene: a field of the stage, where every block has a height it is on its way to. */
export class Ground {
  constructor(stage, { w, h, x = -w / 2, y = -h / 2, floor = -1, seam = .09, bottom = -3, seed = 1 }) { this.w = w; this.h = h; this.floor = floor; this.f = stage.addField({ w, h, x, y, bottom, seam }); this.x = x; this.y = y; this.n = w * h; this.to = new Float32Array(this.n); this.v = new Float32Array(this.n); this.stiff = new Float32Array(this.n).fill(13); this.oreTo = new Float32Array(this.n); this.live = new Set(); this.state = new Uint8Array(this.n); /* 0 whole, 1 asked for, 2 dug, 3 ore, 9 never */ this.press = new Float32Array(this.n); let s = seed; const d = this.f.data; for (let i = 0; i < this.n; i++) { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; d[i * 4] = 0; d[i * 4 + 1] = 0; d[i * 4 + 2] = ((s >>> 8) & 1023) / 1023; d[i * 4 + 3] = 1; } this.whole = this.n; this.f.dirty = true; }
  at(px, py) { const cx = Math.floor(px - this.x), cy = Math.floor(py - this.y); return cx < 0 || cy < 0 || cx >= this.w || cy >= this.h ? -1 : cy * this.w + cx; }
  height(px, py) { const i = this.at(px, py); return i < 0 ? 0 : this.f.data[i * 4]; }
  move(i, to, stiff = 13) { this.to[i] = to; this.stiff[i] = stiff; this.live.add(i); }
  set(i, h, ore = 0) { this.f.data[i * 4] = this.to[i] = h; this.f.data[i * 4 + 1] = this.oreTo[i] = ore; this.v[i] = 0; this.f.dirty = true; }
  /** The answer for a block is there: it goes, or it stays as ore. */
  open(i, ore, now = false) { if (this.state[i] >= 2) return; if (this.state[i] < 2) this.whole--; this.state[i] = ore ? 3 : 2; this.oreTo[i] = ore ? 1 : 0; if (now) this.set(i, ore ? 0 : this.floor, ore ? 1 : 0); else { if (ore) { this.v[i] = 5; this.move(i, 0, 11); } else this.move(i, this.floor, 15); } }
  step(dt) { if (!this.live.size) return; const d = this.f.data, s = [0, 0]; for (const i of this.live) { s[0] = d[i * 4]; s[1] = this.v[i]; const to = this.to[i] + this.press[i]; spring(s, to, this.stiff[i], dt); d[i * 4] = s[0]; this.v[i] = s[1]; const o = d[i * 4 + 1]; d[i * 4 + 1] = o + (this.oreTo[i] - o) * (1 - Math.exp(-dt * 9)); if (Math.abs(s[0] - to) < .002 && Math.abs(s[1]) < .01 && Math.abs(o - this.oreTo[i]) < .004) { d[i * 4] = to; d[i * 4 + 1] = this.oreTo[i]; this.v[i] = 0; this.live.delete(i); } } this.f.dirty = true; }
}

/** Walks and digs. ground: a Ground; ask(i): somebody digs this block and calls ground.open(i, ore) when it is done. others: all beetles on the ground. */
export function forage(b, g, dt, ask, others, rnd = Math.random) {
  if (b.plan) return; const near = (b.near ||= { t: 0, a: b.yaw, left: 0 }); near.t -= dt; let fx = -Math.sin(b.yaw), fy = Math.cos(b.yaw);
  if (near.t <= 0) { // where to next: the best of a few directions, by how much is left to dig there, how little it has to turn and how much room there is
    let best = -1e9, dir = b.yaw, gain = 0; for (let k = -7; k <= 7; k++) { const a = b.yaw + k * .27, dx = -Math.sin(a), dy = Math.cos(a); let s = -Math.abs(k) * .13 + (rnd() - .5) * .22, dug = 0; for (let r = 1.8; r < 12; r += 1.1) for (const l of [-1, 0, 1]) { const i = g.at(b.x + dx * r - dy * l * 1.2, b.y + dy * r + dx * l * 1.2); if (i < 0) { s -= .9 / r; continue; } const st = g.state[i]; if (st === 9) { s -= 4 / r; if (r < 3.6) s -= 2.2; } else if (st === 0) { s += .62 / (1 + r * .32); dug++; } }
      for (const q of others) if (q !== b) { const ox = q.x - b.x, oy = q.y - b.y, d = Math.hypot(ox, oy); if (d < 8) { const f = (ox * dx + oy * dy) / (d || 1); if (f > -.2) s -= (f + .2) * (8 - d) * .85; } } if (s > best) { best = s; dir = a; gain = dug; } }
    near.a = dir; near.t = .2 + rnd() * .22; near.left = gain; }
  const d = wrap(near.a - b.yaw); b.w = (b.w || 0) + (clamp(d * 3, -1.9, 1.9) - (b.w || 0)) * (1 - Math.exp(-dt * 6)); b.yaw = wrap(b.yaw + b.w * dt); fx = -Math.sin(b.yaw); fy = Math.cos(b.yaw); let hard = 0, wall = 0; const low = b.z < -.3;
  // a strip as wide as the beetle: in front of the head it digs, and what is left under it goes too
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const k = g.at(b.x + i, b.y + j); if (k < 0) continue; const st = g.state[k]; if (st >= 2 && st !== 9) continue; const cx = Math.floor(b.x + i - g.x) + .5 + g.x - b.x, cy = Math.floor(b.y + j - g.y) + .5 + g.y - b.y, f = cx * fx + cy * fy, l = Math.abs(cx * fy - cy * fx); if (l > 1.95 || f > 2.75 || f < -2) continue; if (st === 9) { if (f > .9) wall++; continue; } if (f > 1.1 || low) { if (st === 0) { g.state[k] = 1; ask(k); } if (f > 1.1) hard++; } }
  const crowd = others.some((q) => { if (q === b) return false; const ox = q.x - b.x, oy = q.y - b.y; return Math.hypot(ox - fx * 2.6, oy - fy * 2.6) < 2.1; }), want = crowd ? .12 : wall ? .25 : hard ? 1.05 : 2.3 - Math.min(1.2, Math.abs(d)); b.walkV += (want - b.walkV) * (1 - Math.exp(-dt * 4.5)); const s = b.walkV; b.x += fx * s * dt; b.y += fy * s * dt; b.vx = fx * s; b.vy = fy * s;
  // too close to somebody: a step aside
  for (const q of others) if (q !== b) { const ox = b.x - q.x, oy = b.y - q.y, e = Math.hypot(ox, oy); if (e > 4.25 || e < .01) continue; const k = (4.25 - e) * (1 - Math.exp(-dt * 2.4)) / e, x = b.x + ox * k, y = b.y + oy * k, c = g.at(x, y); if (c >= 0 && g.state[c] !== 9) { b.x = x; b.y = y; } }
  b.gait += (s + Math.abs(b.w) * .35) * dt / .62; b.stride += (clamp((s + Math.abs(b.w) * .4) * 3, 0, 4.6) - b.stride) * (1 - Math.exp(-dt * 8)); b.busyDig = (b.busyDig || 0) + ((hard ? 1 : 0) - (b.busyDig || 0)) * (1 - Math.exp(-dt * 7)); b.pick = (b.pick || 0) + dt * 2.6; b.up = b.busyDig * .42 * Math.max(-.35, Math.sin(b.pick * TAU + b.seed * 9)); b.spread = -b.busyDig * .14;
  const c = g.at(b.x + fx * .6, b.y + fy * .6), zt = c >= 0 && (g.state[c] === 0 || g.state[c] === 1 || g.state[c] === 9) ? 0 : g.floor; (b.zs ||= [b.z, 0])[0] = b.z; b.z = spring(b.zs, zt, 10, dt); b.pitch = clamp(b.zs[1] * .12, -.3, .3); b.tired = near.left < 5 ? (b.tired || 0) + dt : Math.max(0, (b.tired || 0) - dt); b.shift = (b.shift || 0) + dt;
}
/** Ore blocks give way under the feet that are above them and come up again behind. */
export function duck(g, bugs, t) { const now = g.ducked || new Set(), next = new Set(); for (const b of bugs) { const s = b.plan ? b.state(t) : b; if (s.z > g.floor + 1.3) continue; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const k = g.at(s.x + i, s.y + j); if (k < 0 || g.state[k] !== 3) continue; const cx = Math.floor(s.x + i - g.x) + .5 + g.x - s.x, cy = Math.floor(s.y + j - g.y) + .5 + g.y - s.y; if (Math.hypot(cx, cy) < 2.5) next.add(k); } } for (const k of next) if (!now.has(k)) { g.press[k] = g.floor + .06; g.stiff[k] = 16; g.live.add(k); } for (const k of now) if (!next.has(k)) { g.press[k] = 0; g.stiff[k] = 8; g.live.add(k); } g.ducked = next; }
