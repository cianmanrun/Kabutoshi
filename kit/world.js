// The scenes of Kabutoshi: one stage, one swarm, and five workstations. The page and the film both use this; the page tells it the time from the clock, the film picture by picture.
import { createStage, hexLabels, BUG, CUBE, turn } from './stage.js'; import { Glide, clamp, mix, ease, out, ramp, smooth, wrap, rng, spring, TAU } from './move.js'; import { Beetle, Ground, forage, duck } from './flock.js';
const LN = Math.log;
/** A loose cube with a byte on it. */
class Cube { constructor(o) { this.g = new Glide({ x: 0, y: 0, z: 0, s: 1, yaw: 0, pitch: 0, roll: 0, tone: 0, fade: 1, ...o }); this.label = o.label ?? -1; this.shade = o.shade ?? 0; this.hold = null; this.h = 1; }
  write(a, i, t) { const o = i * CUBE, v = this.g.at(t); let { x, y, z } = v, yaw = v.yaw; if (this.hold) { const s = this.hold.state(t), sc = this.hold.scale * 8; const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), ox = this.ox || 0; x = s.x + sy * .2 + cy * ox; y = s.y - cy * .2 + sy * ox; z = s.z - (this.gap ?? 1.05) * sc; yaw = s.yaw; } a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = v.tone; turn(yaw, v.pitch, v.roll, a, o + 4); a[o + 8] = v.s; a[o + 9] = v.s; a[o + 10] = v.s * this.h; a[o + 11] = this.label; a[o + 12] = clamp(v.fade); a[o + 13] = this.shade; a[o + 14] = this.seams ?? 0; a[o + 15] = this.front ? 0 : 1; } }

export const DUMP = { cols: 16, gap: 2.62, size: 2.2 };
/** The place of byte i of the header, 16 in a row like a hex dump. */
export const byteAt = (i, z = 1.1) => ({ x: ((i % 16) - 7.5) * DUMP.gap, y: (2 - Math.floor(i / 16)) * DUMP.gap, z });
export const PARTS = [['version', 0, 4], ['previous block', 4, 32], ['merkle root', 36, 32], ['time', 68, 4], ['target', 72, 4], ['nonce', 76, 4]];
export const bitAt = (i, z = .5) => ({ x: ((i % 32) - 15.5) * 1.18, y: (3.5 - Math.floor(i / 32)) * 1.18, z });

export class World {
  constructor(canvas, { film = false, swarm = 80, seed = 5, mono = '600 64px "Paper Mono"', ground = [128, 92], alpha = false } = {}) { this.winner=0; this.stage = createStage(canvas, { film, alpha }); this.ok = !!this.stage; if (!this.ok) return; this.rnd = rng(seed); this.N = swarm; this.bugs = []; this.cubes = []; this.events = []; this.t = 0; this.name = ''; this.mono = mono; this.gsize = ground; this.film = film; this.engine = -1; this.view = { w: 1920, h: 1080, dpr: 1, left: 0, bottom: 0, top: 0 }; this.cam = new Glide({ x: 0, y: 0, z: 0, zoom: LN(23), tilt: 1.02, yaw: 0, roll: 0, sx: 0, sy: 0, lens: 0 }); this.look = new Glide({ seam: .05, rough: 1, r: 1, big: 0 }); this.hold = new Glide({ k: 1 }); this.field = null; this.bugB = new Float32Array((swarm + 8) * BUG); this.cubeB = new Float32Array(400 * CUBE); }
  async init() { await this.stage.wait(); this.stage.labels(hexLabels(this.mono)); const [w, h] = this.gsize; this.ground = new Ground(this.stage, { w, h, seed: 11 }); for (let i = 0; i < this.N; i++) { const b = new Beetle({ x: 0, y: 0, z: 40, seed: this.rnd(), air: 1, scale: .125 }); b.i = i; b.off = -1; this.bugs.push(b); } return this; }
  /** What the canvas looks like: size in CSS pixels, how sharp, and how much room text takes on the left or at the bottom. */
  size(w, h, dpr, { left = 0, bottom = 0, top = 0 } = {}) { this.view = { w, h, dpr, left, bottom, top }; this.stage.resize(w * dpr, h * dpr); if (this.name) this.aim(this.t, this.name, 0); }
  after(sec, f) { this.events.push({ t: this.t + sec, f }); } clearEvents() { this.events.length = 0; }
  rand(a, b) { return a + (b - a) * this.rnd(); }

  // ---------- where the camera stands ----------
  spot(name) { const { w, h, left, bottom, top } = this.view, W = w - left, H = h - bottom - top, sx = left / 2, sy = (bottom - top) / 2, fit = (bw, bh, k = 1) => Math.min(W / bw, H / bh) * k, o = { x: 0, y: 0, z: 0, tilt: 1.02, yaw: 0, roll: 0, sx, sy, lens: 0 };
    if (name === 'hero') return { ...o, sx: 0, sy: 0, zoom: LN(this.heroZoom || clamp(w / 84, 17.5, 30)) }; if (name === 'header') return { ...o, y: this.view.w<901 ? -4.6 : -2.7, z: 1, zoom: LN(fit(46, 34, .94)), tilt: .98 };
    if (name === 'rounds') return { ...o, x: this.star?.x ?? 0, y: this.star?.y ?? 0, z: this.star?.z ?? 4, zoom: LN(this.roomy ? fit(15, 9.8, .98) : fit(9.6, 8, .92)), tilt: 1.2, yaw: 0 }; if (name === 'portrait') return { ...o, y: this.roomy ? -.25 : .72, z: .5, zoom: LN(this.roomy ? fit(9.6, 8.6, .98) : fit(6.6, 8.25, .95)), tilt: 1.36 }; if (name === 'born') return { ...o, z: 3, y: 1, zoom: LN(fit(24, 23, .98)), tilt: 1.25 }; if (name === 'field') return { ...o, zoom: LN(this.view.w<901?fit(350,338,.94):fit(278,262,.97)), tilt: 1.13, y: -4 }; if (name === 'bits') return { ...o, zoom: LN(fit(42, 25, .95)), tilt: 1.0, y:-1, z: .5 }; return o; }
  aim(t, name, T = 1.9) { const c = this.spot(name); if (T > 0) this.cam.go(t, c, T); else { this.cam.set(c); } }

  // ---------- the ground under the hero ----------
  /** Keep these places (boxes in CSS pixels) as they are: the letters stand on them. */
  bedrock(boxes) { const g = this.ground, s = this.stage; this.heroCam(); const d = this.view.dpr; for (let i = 0; i < g.n; i++) if (g.state[i] === 9) g.state[i] = 0; this.rock = boxes.map(([x0, y0, x1, y1]) => { const a = s.ground(x0 * d, y1 * d), b = s.ground(x1 * d, y0 * d); return [a[0], a[1], b[0], b[1]]; }); const n2 = (x, y) => Math.sin(x * .33 + Math.sin(y * .27) * 1.7) * .55 + Math.sin(y * .41 + x * .13 + 2) * .45 + Math.sin(x * .83 + y * .71) * .25; for (const [x0, y0, x1, y1] of this.rock) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rx = (x1 - x0) / 2 + 1.4, ry = (y1 - y0) / 2 + 1.4; for (let y = Math.floor(y0 - g.y - 3); y <= Math.floor(y1 - g.y + 3); y++) for (let x = Math.floor(x0 - g.x - 3); x <= Math.floor(x1 - g.x + 3); x++) { if (x < 0 || y < 0 || x >= g.w || y >= g.h || g.state[y * g.w + x] !== 0) continue; const X = x + .5 + g.x - mx, Y = y + .5 + g.y - my, q = Math.pow(Math.pow(Math.abs(X) / rx, 5) + Math.pow(Math.abs(Y) / ry, 5), .2); const out = rx > ry * 3 ? Math.hypot(Math.max(0, Math.abs(X) - rx + ry), Y) - ry : (q - 1) * Math.min(rx, ry); if (out < n2(X, Y) * 1.3) g.state[y * g.w + x] = 9; } } this.pen(); }
  /** What of the ground can be seen, a little more than the canvas. */
  heroCam() { const c = this.spot('hero'); Object.assign(this.stage.cam, c, { zoom: Math.exp(c.zoom) * this.view.dpr }); }
  pen() { this.heroCam(); const s = this.stage, d = this.view.dpr, W = this.view.w * d, H = this.view.h * d, a = s.ground(0, H), b = s.ground(W, 0); this.seen = [a[0] - 2, a[1] - 2, b[0] + 2, b[1] + 3]; }
  inRock(x, y, m = 0) { return (this.rock || []).some(([a, b, c, d]) => x > a - m && x < c + m && y > b - m && y < d + m); }
  /** Answers for blocks of the ground come from here: zeros per block, 255 = not known yet. */
  answer(i, zeros) { this.ground.open(i, zeros >= 22, false); }
  cellOf(i) { const g = this.ground, x = i % g.w, y = Math.floor(i / g.w); return (((y + 128 - (g.h >> 1)) & 255) << 8) | ((x + 128 - (g.w >> 1)) & 255); }
  groundOf(cell) { const g = this.ground, x = (cell & 255) - 128 + (g.w >> 1), y = (cell >> 8) - 128 + (g.h >> 1); return x < 0 || y < 0 || x >= g.w || y >= g.h ? -1 : y * g.w + x; }

  /** A place on the rim of what can be seen, or far outside of it. */
  offstage(k = 1.25) { const z = Math.exp(this.cam.at(this.t).zoom), rx = this.view.w / z / 2, ry = this.view.h / z / 2, a = this.rnd() * TAU; return { x: this.cam.at(this.t).x + Math.cos(a) * (rx * k + 5), y: this.cam.at(this.t).y + Math.sin(a) * (ry * k * 1.15 + 5), z: this.rand(5, 11), a }; }
  /** Is the ground flat here as far as a beetle reaches? One that lands half on the floor would stand with its head in the wall. */
  even(x, y) { const g = this.ground, low = (i) => i >= 0 && g.state[i] >= 2 && g.state[i] !== 9, a = low(g.at(x, y)); for (let k = 0; k < 8; k++) for (const r of [1.3, 2.6]) { const i = g.at(x + Math.cos(k * TAU / 8) * r, y + Math.sin(k * TAU / 8) * r); if (i >= 0 && low(i) !== a) return false; } return true; }
  /** Free places on the ground, one for each beetle, never two too close. */
  places(n, near = 5.4) { const [x0, y0, x1, y1] = this.seen, l = []; for (let k = 0; k < 4000 && l.length < n; k++) { const x = this.rand(x0 + 3, x1 - 3), y = this.rand(y0 + 2, y1 - 3), m = near * (k > 2600 ? .75 : 1); if (this.inRock(x, y, 2.6) || l.some((q) => Math.hypot(q.x - x, q.y - y) < m) || k < 3200 && !this.even(x, y)) continue; const e = Math.max(Math.abs(x - (x0 + x1) / 2) / (x1 - x0), Math.abs(y - (y0 + y1) / 2) / (y1 - y0)); if (k < 1500 && e < .3 && !this.rock?.length) continue; l.push({ x, y }); } return l; }

  // ---------- the scenes ----------
  to(name, opt = {}) { const was = this.name; this.clearEvents(); this.name = name; this.since = this.t; this.leave(was, name); this['on_' + name](was, opt); return this; }
  leave(was, name) { const t = this.t; if (was === 'field' && name !== 'field') this.fieldAway(); if (name !== 'rounds') this.engine = -1; if (name !== 'portrait') this.shellNext = undefined; if (name !== 'header' && name !== 'bits') this.dropCubes(); if (was === 'header' && name === 'bits' || was === 'bits' && name === 'header') this.dropCubes();
    // away from the first screen the land closes and turns into a plain sheet
    this.hold.go(t, { k: name === 'hero' ? 1 : 0 }, name === 'hero' ? 1.6 : 1.5); if (name !== 'hero') { this.renewing = this.waiting = false; this.look.go(t, { seam: 0, rough: 0 }, .9); if (was === 'hero' || !was) this.flat(true); } else { this.look.go(t, { seam: .05, rough: 1 }, 1.1); } }
  /** The dug land closes in a ring that runs outwards. */
  flat(wave) { const g = this.ground; for (let i = 0; i < g.n; i++) { const st = g.state[i]; if (st === 9) continue; if (st !== 0 || g.f.data[i * 4] !== 0) { g.oreTo[i] = 0; if (wave) { const x = i % g.w - g.w / 2, y = Math.floor(i / g.w) - g.h / 2, d = Math.hypot(x, y); this.closing ||= []; this.closing.push([this.t + .3 + d * .011, i]); } else g.set(i, 0, 0); g.press[i] = 0; } g.state[i] = 0; } g.whole = g.n; g.ducked = new Set(); this.closing?.sort((a, b) => b[0] - a[0]); }
  dropCubes() { for (const c of this.cubes) { if (c.gone) continue; c.gone = this.t + .6; if (c.hold) { const o = new Float32Array(CUBE); c.write(o, 0, this.t); c.hold = null; c.g.set({ x: o[0], y: o[1], z: o[2] }); } c.g.go(this.t, { s: .001, z: c.g.at(this.t).z - .8, fade: 1 }, .45 + this.rnd() * .12); } }

  on_hero(was, { first = false, quick = false } = {}) { const t = this.t, g = this.ground; this.aim(t, 'hero', first ? 0 : 1.9); this.digging = false; const n = this.heroN || Math.round(clamp(this.view.w * this.view.h / 86000, 7, 26)); if (first) this.open(quick ? .4 : .34); this.pen(); const P = this.places(n);
    this.bugs.forEach((b, i) => { const p = P[i]; b.scale = this.view.w < 641 ? .099 : .125; if (!p) { if (b.off) return; const o = this.offstage(1.3); b.fly(t + this.rnd() * .5, { x: o.x, y: o.y, z: o.z }, { T: 1.7 }); b.off = t + 2.3; return; } b.hidden = b.off && b.off <= t; b.more = null; if (b.hidden && !first) { const o = this.offstage(1.2); b.put({ ...o, yaw: o.a + Math.PI / 2 }); } b.off = 0; if (first) { const a = Math.atan2(p.y, p.x) + this.rand(-.35, .35), R = Math.hypot(this.seen[2], this.seen[3]) + 6; b.plan = null; Object.assign(b, { x: Math.cos(a) * R, y: Math.sin(a) * R, z: this.rand(7, 12), yaw: Math.atan2(-(p.x - Math.cos(a) * R), p.y - Math.sin(a) * R), air: 1, open: 1, wings: 1, tuck: 1, pitch: 0, roll: 0 }); }
      const wait = first ? .12 + i * .045 + this.rnd() * .2 : this.rnd() * .45, yaw = Math.atan2(-(p.x * -.3 + this.rand(-1, 1) * 9), -p.y * .3 + this.rand(-1, 1) * 9); this.after(wait, () => { const st = g.state[g.at(p.x, p.y)], zt = st >= 2 && st !== 9 ? g.floor : 0; b.fly(this.t, { x: p.x, y: p.y, z: zt, yaw, ground: true }, { T: first ? this.rand(1.5, 2.1) : undefined, side: this.rand(-.22, .22), hop: first ? 1.5 : undefined }); }); }); this.after(first ? 1.6 : 1.2, () => { this.digging = true; }); }
  /** Some of the land is dug already when the page opens: everything outside of a ragged ring around the letters. */
  open(part) { const g = this.ground, [x0, y0, x1, y1] = this.seen || [-42, -28, 42, 28], n2 = (x, y) => Math.sin(x * .21 + Math.sin(y * .17) * 1.7) * .5 + Math.sin(y * .23 + x * .09 + 2) * .4 + Math.sin(x * .57 + y * .49) * .2; for (let i = 0; i < g.n; i++) { if (g.state[i] !== 0) continue; const x = i % g.w + g.x + .5, y = Math.floor(i / g.w) + g.y + .5, e = Math.max(Math.abs(x) / (x1 - x0) * 2, Math.abs(y - .5) / (y1 - y0) * 2.05) + n2(x, y) * .09; if (e > 1 - part) { const z = this.known ? this.known(this.cellOf(i)) : 0; g.open(i, z >= 22 && z !== 255, true); } } }
  /** All of the visible land is dug: the swarm rises, the land grows back from the middle, and the swarm comes down again. wait: it stays in the air until land() is called. */
  renew({ wait = false } = {}) { if (wait) this.waiting = true; if (this.renewing) return; this.renewing = true; this.risen = false; const t = this.t; this.digging = false; this.bugs.forEach((b) => { if (b.off || b.plan && !b.plan.ground) return; b.fly(t + this.rnd() * .35, { x: b.x + this.rand(-3, 3), y: b.y + this.rand(-2, 3), z: this.rand(3.4, 6.5), yaw: b.yaw + this.rand(-.8, .8) }, { T: this.rand(.95, 1.3), hop: .4 }); }); this.after(.75, () => this.flat(true)); this.after(1.7, () => { this.risen = true; if (!this.waiting) this.land(); }); }
  land() { this.waiting = false; if (!this.renewing || !this.risen || this.name !== 'hero') return; this.risen = false; this.onRenew?.(); const P = this.places(this.bugs.filter((b) => !b.off).length); let k = 0; this.bugs.forEach((b) => { if (b.off) return; const p = P[k++]; if (!p) return; this.after(this.rnd() * .5, () => b.fly(this.t, { x: p.x, y: p.y, z: 0, yaw: this.rand(-3, 3), ground: true }, { side: this.rand(-.25, .25) })); }); this.after(1.5, () => { this.digging = true; this.renewing = false; }); }

  // Five four-word shifts. Each miner sets down one word, then the
  // foreman checks a complete field at a time against the source bytes.
  on_header(){
    const t=this.t;
    this.aim(t,'header',1.25);
    this.bytes ||= new Uint8Array(80);
    this.inspectField=5; this.nonceBug=null;
    const crew=this.crew(20);
    this.bugs.forEach(b=>{b.off=-1});
    crew.forEach((b,i)=>{
      const row=i>>2, x=(i%4-1.5)*4*DUMP.gap, at=row*.29+.1*(i%4);
      b.put({x:x-3,y:-11,z:1,scale:.062});
      this.after(at,()=>{
        b.off=0;
        b.fly(this.t,{x,y:(2-row)*DUMP.gap-1.4,z:1},{T:.92});
        this.after(.89,()=>{
          for(let k=0;k<4;k++){
            const byte=i*4+k, p=byteAt(byte);
            const c=new Cube({...p,z:3,s:.01,tone:byte>=76?1:0,fade:0,label:this.bytes[byte]});
            c.byte=byte;
            this.cubes.push(c);
            c.g.go(this.t+k*.063,{z:p.z,s:DUMP.size},.39);
          }
          this.after(.35,()=>{
            if(i===19){this.nonceBug=b;this.selectField(this.inspectField);return}
            b.fly(this.t,{x:x+2,y:-17,z:.15},{T:.85});
            b.off=this.t+.85;
          });
        });
      });
    });
  }
  selectField(index){
    this.inspectField=index;
    const [,start,len]=PARTS[index];
    for(const c of this.cubes){
      if(c.gone||c.byte==null)continue;
      const selected=c.byte>=start&&c.byte<start+len;
      c.g.go(this.t,{tone:selected?1:0,z:selected?1.57:1.1,s:DUMP.size},.3);
    }
    const b=this.nonceBug;
    if(!b||b.off)return;
    b.scale=this.view.w<901 ? .11:.083;
    const x=byteAt(start).x;
    b.fly(this.t,{x:Math.max(-18,Math.min(18,x)),y:this.view.w<901?-19:-14.8,z:0,yaw:0,ground:true},{T:.87});
  }
  /** A place outside of the picture on the sides where no text stands: over the top, on the right, below. */
  outside(i = 0, name = this.name) { const c = this.spot(name), z = Math.exp(c.zoom), v = this.view, x1 = c.x + (v.w / 2 - c.sx) / z, up = c.y + (v.h / 2 - c.sy) / z / Math.sin(c.tilt), low = c.y - (v.h / 2 + c.sy) / z / Math.sin(c.tilt), x0 = v.left ? c.x - (v.w / 2 + c.sx - v.left) / z + 6 : c.x - (v.w / 2 + c.sx) / z, k = (i * .618034 + .07) % 1, z0 = this.rand(4, 8); return k < .5 || v.bottom ? { x: mix(x0, x1, (k * 2) % 1), y: up + this.rand(7, 11), z: z0 } : k < .8 ? { x: x1 + this.rand(7, 11), y: mix(low, up, .3 + (k - .5) * 2.2), z: z0 } : { x: mix(x0, x1, .4 + (k - .8) * 3), y: low - this.rand(8, 12), z: z0 }; }
  /** n beetles for a scene: the ones that can be seen first. hid says whether it comes from outside. */
  crew(n) { const seen = (b) => !b.off || b.off > this.t; const l = [...this.bugs].sort((a, b) => seen(b) - seen(a)).slice(0, n); l.forEach((b) => { b.hid = !seen(b) || b.scale !== .125; b.more = null; b.rail = null; b.scale = .125; }); return l; }
  /** Away with it, over the rim that is nearest. */
  shoo(b, T = 0) { if (b.off && b.off <= this.t) return; T ||= this.rand(1.2, 1.8); const s = b.state(this.t), l = [0, 1, 2, 3, 4, 5].map((k) => this.outside(k * 3 + b.i)).sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y)); b.fly(this.t + this.rnd() * .2, l[0], { T, side: this.rand(-.1, .1) }); b.off = this.t + T + .5; }

  /** One beetle, close. Its shell is open and the 64 cells under it run through the rounds. */
  on_rounds(was) { const t = this.t, b = this.nonceBug || this.crew(1)[0]; const hid = b.off && b.off <= t; this.starBug = b; this.star = { x: 0, y: 0, z: 5 }; this.aim(t, 'rounds', 1.9); if (hid) b.put({ x: 7, y: -15, z: 6, yaw: .4 }); b.off = 0; b.scale = .125; b.more = { bob: .45 }; b.fly(t, { x: 0, y: -.35, z: 4.4, yaw: 0 }, { T: 1.75, side: .1, hop: .8 }); this.engineAt = t + 1.35;this.closed=false;this.fold=1;this.roundTime=0;this.frozen=false; for (const q of this.bugs) if (q !== b) this.shoo(q, 1.1); }

  /** One beetle from above, sitting on white. Its shell is what the page is about: reshell() gives it another one. */
  on_portrait(was) { const t = this.t, b = this.crew(1)[0]; this.starBug = b; this.star = { x: 0, y: 0, z: .6 }; this.aim(t, 'portrait', was ? 1.7 : 0); if (!was) { this.look.set({ seam: 0, rough: 0 }); this.flat(false); } if (b.hid) b.put({ x: 1.5, y: 15, z: 8, yaw: Math.PI * .92 }); b.off = 0; b.more = { bob: 1 }; b.fly(t + .05, { x: 0, y: 0, z: 0, yaw: 0, ground: true }, { T: 1.75, side: .16, hop: 1.4 }); this.peek = [0, 0]; for (const q of this.bugs) if (q !== b) this.shoo(q); }
  /** The shell opens, stays open for as long as it is told, and closes with another pattern. */
  reshell(a, hold = .42) { this.shellNext = a; this.shellUntil = this.t + hold; }
  /** A small swarm with the same shell: they rise and stand in the air around the first one. */
  on_born(was) { const t = this.t; this.aim(t, 'born', 2); const l = this.crew(8); l.forEach((b, i) => { const a = i / 7 * TAU + .3, p = i ? { x: Math.cos(a) * 7.4, y: Math.sin(a) * 6.6 - .4 } : { x: 0, y: 0 }; if (b !== this.starBug && b.hid) { const o = this.outside(i * 3); b.put({ ...o, yaw: Math.atan2(o.x - p.x, p.y - o.y) }); } b.off = 0; b.shell = this.starBug.shell; b.fly(t + (b === this.starBug ? 0 : .5 + i * .12), { ...p, z: 4 + (i % 3) * .8, yaw: this.rand(-.12, .12) }, { T: b === this.starBug ? 1.3 : 1.8, side: this.rand(-.12, .12) }); }); for (const q of this.bugs) if (!l.includes(q)) this.shoo(q); }

  /** The whole field of one header, 256 blocks a side. */
  on_field(was) { const t = this.t; this.aim(t, 'field', 1.5);this.markCell=null; this.fieldIn(); this.starBug = null; this.engine = -1; this.sweep(t + .75, 150); this.after(3,()=>{if(!this.fieldLive)this.inspectCell(this.markCell??this.winner??0)}); }
  /** The swarm flies over the field in a loose line, and the line is as far as the digging. speed: rows a second, or 0 when somebody else tells how far it is (fieldFront). */
  sweep(t0, speed) { const n = Math.min(this.N,14), S = this.fieldBug || .306; this.front = { t0, speed, y: -30, out: 0 }; this.bugs.forEach((b, i) => { if(i>=n){b.off=-1;return} const k = (i * 37) % n; b.put({ x: ((k + .5) / n * 252 - 126) * 1.03, y: -190, z: 14, yaw: 0, scale: S, more: { wingHz: 9 } }); b.rail = [-190, 0]; b.deep = ((i * 7) % 5) * 5 + this.rnd() * 3; b.sway = this.rnd() * 6; b.off = 0; }); }
  rails(t, dt) { const f = this.front; if (!f) return; const y = f.speed ? (t - f.t0) * f.speed : this.fieldFront; f.y = y; let left = 0; for (const b of this.bugs) { if (!b.rail) continue; const to = y >= 255 ? 420 : y - 128 + 14 - b.deep; if (f.speed || y >= 255) { b.rail[1] += ((f.speed || 170) - b.rail[1]) * (1 - Math.exp(-dt * 5)); b.rail[0] = f.speed ? Math.min(b.rail[0] + b.rail[1] * dt, to) : b.rail[0] + b.rail[1] * dt; if (f.speed) b.rail[0] += (to - b.rail[0]) * (1 - Math.exp(-dt * 6)); } else spring(b.rail, to, 5, dt); b.y = b.rail[0]; b.x += Math.cos(t * 1.1 + b.sway) * dt * 1.6; b.yaw = Math.sin(t * 1.1 + b.sway) * .05; b.roll = Math.cos(t * 1.1 + b.sway) * .06; b.pitch = -.05; if (b.y > 185) { b.off = -1; b.rail = null; } else left++; } if (!left) this.front = null; }
  /** The field empties, and from now on dug(cells, zeros) says what is there. */
  redig() { const f = this.field, d = f.data; this.markCell=null; this.fieldLive = true; this.rising = []; for (let i = 0; i < 65536; i++) { d[i * 4] = -1; d[i * 4 + 1] = 0; d[i * 4 + 3] = 0; } f.dirty = true; this.fieldFront = -60; this.sweep(this.t, 0); }
  dug(cells, zeros) { if (!this.fieldLive || !this.rising) return; this.rising.push([this.t, cells, zeros]); this.count = (this.count || 0) + cells.length; }
  fieldIn() { if (!this.field) { this.field = this.stage.addField({ w: 256, h: 256, x: -128, y: -128, bottom: -5, seam: 0, rough: .6 }); this.field.t = -1; } this.field.hide = false; this.fieldT = this.t; this.fieldGone = 0; this.stage.state.fields.forEach((f) => { if (f === this.ground.f) f.sink = true; }); }
  fieldAway() { this.fieldGone = this.t; this.fieldLive = false; this.front = null; for (const b of this.bugs) if (b.rail) { b.rail = null; const x = b.x, y = b.y; b.fly(this.t, { x: x * 1.4, y: 230, z: 14, yaw: 0 }, { T: 1, hop: 0 }); b.off = this.t + 1; } }

  /** A hash, bit by bit: 256 cubes. What is zero at the front is orange, the first one that is not ends the row. */
  on_bits(was, { hash = null } = {}) { const t = this.t; this.aim(t, 'bits', 1.35); this.hash = hash || this.hash || '00'.repeat(32); const Z = this.zeros = bitsOf(this.hash); for (let i = 0; i < 256; i++) { const p = bitAt(i), c = new Cube({ ...p, z: 5 + this.rnd() * 3, s: .001, tone: 0, fade: 0, pitch: -1.6 }); c.bit = i; this.cubes.push(c); this.after(.62 + (i % 32) * .024 + Math.floor(i / 32) * .03, () => { c.g.go(this.t, { ...p, z: Z.list[i] ? .5 : .28, s: 1, tone: i < Z.lead ? 1 : Z.list[i] ? 2 : 0, pitch: 0 }, .7); }); }
    for (const b of this.bugs) this.shoo(b); this.pass(.25); }
  // One inspector counts a share. A second joins for the block check.
  pass(wait=0){
    const block=this.blockView, lead=this.zeros.lead, start=this.t+wait;
    const crew=this.crew(block?2:1);
    this.bugs.forEach(b=>{b.off=-1});
    crew.forEach((b,i)=>{
      const x=i?16.2:(block?-16.2:bitAt(Math.min(lead,255)).x);
      b.put({x:i?23:-23,y:-7.6,z:0,scale:.086,off:0});
      if(block){
        b.fly(this.t+wait,{x,y:-8.2,z:.1,yaw:0,ground:true},{T:1.35});
      }else{
        // Follow the zero prefix row by row instead of teleporting to its end.
        const last=Math.min(255,lead);
        const rows=(last>>5)+1;
        for(let r=0;r<rows;r++){
          const end=bitAt(Math.min(last,32*r+31));
          this.after(wait+r*2/rows,()=>{
            if(this.checkAt!==start)return;
            b.put({x:-19.7,y:-8.2,z:.1});
            b.fly(this.t,{x:end.x,y:-8.2,z:.1,yaw:0,ground:true},{T:2/rows});
          });
        }
      }
    });
    this.checkAt=this.t+wait;
  }
  inspectCell(cell){
    this.markCell=cell;
    const x=(cell&255)-127.5,y=(cell>>>8)-127.5;
    const b=this.bugs[0];
    b.rail=null;
    if(b.off)b.put({x:x>0?128:-128,y,z:6});
    b.off=0;b.scale=.62;
    b.fly(this.t,{x:x+(x>0?-16:16),y:y+(y>85?-16:0),z:5,yaw:x>0?-1.57:1.57,ground:true},{T:.88});
  }
  /** The same 256 cubes show another hash: a wave from the left turns them. */
  setHash(hash) { if (this.name !== 'bits' || hash === this.hash) { this.hash = hash; return; } this.hash = hash; this.pass(0); const Z = this.zeros = bitsOf(hash); for (const c of this.cubes) if (c.bit != null && !c.gone) { const i = c.bit, p = bitAt(i), to = { ...p, z: Z.list[i] ? .5 : .28, s: 1, tone: i < Z.lead ? 1 : Z.list[i] ? 2 : 0, fade: 0 }; this.after(.5 + (i % 32) * .024 + Math.floor(i / 32) * .03, () => { c.turns = (c.turns || 0) + 1; c.g.go(this.t, { ...to, pitch: -Math.PI * c.turns }, .75); this.after(0, () => {}); }); } }

  // ---------- one step in time ----------
  step(dt) {
    this.t += dt; const t = this.t; if (this.events.length) { const now = this.events.filter((e) => e.t <= t); if (now.length) { this.events = this.events.filter((e) => e.t > t); now.sort((a, b) => a.t - b.t).forEach((e) => e.f()); } }
    const g = this.ground; if (this.closing?.length) { const l = this.closing; const low = []; for (const b of this.bugs) { if (b.off && b.off <= t) continue; const s = b.state(t); if (s.z < .35) low.push(s); } const wait = []; while (l.length && l[l.length - 1][0] <= t) { const i = l.pop()[1]; if (g.state[i] !== 0) continue; const x = i % g.w + g.x + .5, y = Math.floor(i / g.w) + g.y + .5; if (low.some((s) => Math.abs(s.x - x) < 2.6 && Math.abs(s.y - y) < 2.6)) wait.push([t + .1, i]); else g.move(i, 0, 10); } if (wait.length) l.push(...wait); }
    if (this.name === 'hero') { const down = this.bugs.filter((b) => !b.off && b.settle(t)); if (this.resting) for (const b of down) if (!b.plan) { b.stride *= Math.exp(-dt * 8); b.walkV = 0; b.up += ((Math.sin(t * .7 + b.seed * 50) > .93 ? .3 * Math.sin(t * 14) : 0) - b.up) * (1 - Math.exp(-dt * 9)); b.spread *= Math.exp(-dt * 5); } if (this.digging && !this.resting) { const come = this.bugs.filter((b) => !b.off && b.plan?.ground), all = come.length ? [...down, ...come.map((b) => ({ x: at1x(b.plan), y: at1y(b.plan) }))] : down; for (const b of down) forage(b, g, dt, (i) => this.ask?.(i), all, this.rnd); this.giveWay(come, down); this.left = (this.left || 0) - dt; if (this.left <= 0) { this.left = .5; const q = this.dugOut(); if (q > (this.most || 0) + .006) { this.most = q; this.still = 0; } else this.still = (this.still || 0) + .5; if (!this.renewing && (q > .95 || q > .7 && this.still > 3.5)) { this.most = this.still = 0; this.renew(); } } } for (const b of down) if (!b.plan && this.digging && !this.resting) { this.keepIn(b); if (this.rock) this.offRock(b, dt); } duck(g, this.bugs, t); if (this.waiting && this.risen) for (const b of this.bugs) if (!b.off && b.plan && t > b.plan.t1 - .2) b.fly(t, { x: b.state(t).x + this.rand(-3.4, 3.4), y: b.state(t).y + this.rand(-2.6, 2.6), z: this.rand(3.4, 6.5) }, { T: this.rand(1.5, 2.3), hop: 0 }); } else for (const b of this.bugs) if (b.plan) b.settle(t);
    g.step(dt); if (this.name === 'rounds' && t > this.engineAt) { this.fold+=((this.closed?0:1)-this.fold)*(1-Math.exp(-12*dt));
      if(!this.frozen&&!this.closed)this.roundTime+=dt;
      this.engine=Math.min(66,(this.roundTime%3.1)*24);
    }
    if (this.shellNext !== undefined && this.starBug) { const b = this.starBug, open = this.shellNext && t < this.shellUntil; if (!b.plan) { b.open = clamp(spring(this.peek, open ? 1 : this.shellNext ? .98 : 0, open || this.shellNext ? 17 : 12, dt)); this.engine = b.open > .02 ? ((t * 60) % 72) : -1; if (this.shellNext && t >= this.shellUntil && b.open > .9) { this.stage.shell(1, this.shellNext); b.shell = 1; this.shellNext = null; } } else if (this.shellNext && b.state(t).open > .9) { this.stage.shell(1, this.shellNext); b.shell = 1; this.shellNext = null; } }
    if (this.field && !this.field.hide) this.fieldStep(t, dt); this.rails(t, dt); if (this.cubes.length) this.cubes = this.cubes.filter((c) => !c.gone || t < c.gone);
  }
  dugOut() { const g = this.ground, [x0, y0, x1, y1] = this.seen; let all = 0, dug = 0; for (let y = Math.max(0, Math.ceil(y0 - g.y)); y < Math.min(g.h, y1 - g.y); y++) for (let x = Math.max(0, Math.ceil(x0 - g.x)); x < Math.min(g.w, x1 - g.x); x++) { const s = g.state[y * g.w + x]; if (s === 9) continue; all++; if (s >= 2) dug++; } return all ? dug / all : 0; }
  /** A beetle in the dug land does not stand half inside of the land that stays: it goes out of it to the side, about as fast as it walks. */
  offRock(b, dt) { const g = this.ground; if (b.z > g.floor * .3) return; const fx = -Math.sin(b.yaw), fy = Math.cos(b.yaw); let X = 0, Y = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const k = g.at(b.x + i, b.y + j); if (k < 0 || g.state[k] !== 9) continue; const cx = Math.floor(b.x + i - g.x) + .5 + g.x - b.x, cy = Math.floor(b.y + j - g.y) + .5 + g.y - b.y, f = cx * fx + cy * fy, l = cx * fy - cy * fx, in1 = 1 - Math.hypot(f / 2.9, l / 2.1); if (in1 > 0) { const d = Math.hypot(cx, cy) || 1; X -= cx / d * in1; Y -= cy / d * in1; } } const n = Math.hypot(X, Y); if (n) { const s = Math.min(2.4, n * 3.2) * dt / n; b.x += X * s; b.y += Y * s; } }
  keepIn(b) { const [x0, y0, x1, y1] = this.seen; if (b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) { const a = Math.atan2(-((x0 + x1) / 2 - b.x), (y0 + y1) / 2 - b.y); b.near && (b.near.a = a, b.near.t = .5); }
    // all dug around it, or a while in one place: it takes off and lands where there is still something to do
    if (!this.renewing && (b.tired > .7 || b.shift > 13 + b.seed * 14)) { b.tired = 0; b.shift = this.rnd() * 5; const p = this.fresh(); if (p) b.fly(this.t, { ...p, z: 0, ground: true, yaw: this.rand(-3, 3) }, { side: this.rand(-.2, .2) }); } }
  /** Somebody walked to the place where this one is about to come down: it takes another one while it is still in the air. */
  giveWay(come, down) { const g = this.ground, t = this.t; for (const b of come) { const left = b.plan.t1 - t; if (left < .4 || left > 1.1) continue; const x = at1x(b.plan), y = at1y(b.plan); if (!down.some((q) => !q.plan && Math.hypot(q.x - x, q.y - y) < 3.3)) continue; let p = null, best = 1e9; for (let k = 0; k < 60; k++) { const a = this.rnd() * TAU, r = this.rand(2.5, 12), X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, [x0, y0, x1, y1] = this.seen; if (X < x0 + 2 || X > x1 - 2 || Y < y0 + 2 || Y > y1 - 2 || this.inRock(X, Y, 2.4) || !this.even(X, Y)) continue; const room = this.bugs.reduce((m, q) => (q === b || q.off ? m : Math.min(m, Math.hypot((q.plan ? at1x(q.plan) : q.x) - X, (q.plan ? at1y(q.plan) : q.y) - Y))), 9), cost = r + Math.max(0, 5 - room) * 9; if (cost < best) { best = cost; p = { x: X, y: Y }; } } if (p) { const st = g.state[g.at(p.x, p.y)]; b.fly(t, { ...p, z: st >= 2 && st !== 9 ? g.floor : 0, ground: true, yaw: this.rand(-3, 3) }, { hop: .35, T: this.rand(1, 1.3) }); } } }
  fresh() { const g = this.ground, [x0, y0, x1, y1] = this.seen; for (let k = 0; k < 90; k++) { const x = this.rand(x0 + 3, x1 - 3), y = this.rand(y0 + 3, y1 - 3), i = g.at(x, y); if (i < 0 || g.state[i] !== 0 || this.inRock(x, y, 2.4)) continue; if (this.bugs.some((b) => !b.off && Math.hypot((b.plan ? at1x(b.plan) : b.x) - x, (b.plan ? at1y(b.plan) : b.y) - y) < 4.6)) continue; return { x, y }; } return null; }
  /** The big field: rows appear as the swarm passes over them. zerosAt(cell) gives 255 for blocks nobody has dug yet. */
  fieldStep(t) { const f = this.field, d = f.data, T = t - this.fieldT; if (this.fieldGone) { const q = (t - this.fieldGone) / .7; f.fade = { x: 0, y: 0, rx: 190, ry: 190, from: Math.max(0, 1 - q * 1.2) - .02, to: Math.max(.02, 1.25 - q * 1.25) }; if (q >= 1) f.hide = true; return; }
    if (this.fieldLive) { const l = this.rising || []; let any = false; for (const r of l) { const p = clamp((t - r[0]) / .45); for (let k = 0; k < r[1].length; k++) this.paint(d, r[1][k] * 4, r[2][k], out(p)); any = true; if (p >= 1) r.done = true; } if (any) f.dirty = true; this.rising = l.filter((r) => !r.done); return; } const front = (t - this.fieldT - .75) * 150; if (f.done === this.fieldT && f.at > 300) return; if (f.done !== this.fieldT) { f.done = this.fieldT; f.at = -1; for (let i = 0; i < 65536; i++) { d[i * 4] = -1; d[i * 4 + 1] = 0; d[i * 4 + 2] = ((i * 2654435761) >>> 24) / 255; d[i * 4 + 3] = 0; } f.fade = { x: 0, y: 0, rx: 190, ry: 190, from: .98, to: 1.25 }; }
    const y0 = Math.max(0, Math.floor(f.at) - 10), y1 = Math.min(255, Math.floor(front)); for (let y = y0; y <= y1; y++) for (let x = 0; x < 256; x++) { const i = y * 256 + x, z = this.map ? this.map[i] : 0, p = clamp((front - y) / 10), o = i * 4; this.paint(d, o, z, out(p)); } if (y1 >= 0) f.dirty = true; f.at = front; }
  /** How a block of the big field looks: the more zeros its best hash has, the higher it stands. */
  paint(d, o, z, p) { const h = z >= 40 ? 30 : z >= 28 ? 7 : z >= 26 ? 2.4 : z >= 22 ? .5 : 0; d[o] = h * p - (1 - p) * 1.2; d[o + 1] = z >= 40 ? 2 * p : z >= 22 ? p : 0; d[o + 3] = p > .02 ? Math.min(1, p * 1.5) : 0; }

  // ---------- one picture ----------
  /** Puts everything into the stage as it is at time t. */
  pose(t) { const s = this.stage, c = this.cam.at(t), d = this.view.dpr, l = this.look.at(t); Object.assign(s.cam, { x: c.x, y: c.y, z: c.z, tilt: c.tilt, yaw: c.yaw, roll: c.roll, lens: c.lens, zoom: Math.exp(c.zoom) * d, sx: c.sx * d, sy: (c.sy + (this.slide || 0) * this.hold.at(t).k) * d }); const vis = Math.hypot(this.view.w, this.view.h) / Math.exp(c.zoom) / 2; s.light.r = clamp(vis * 1.12, 6, 200); s.light.up = clamp(vis * .4, 12, 40);
    const G = this.ground.f, big = this.field && !this.field.hide && !this.fieldGone; G.seam = l.seam; G.rough = l.rough; const z = Math.exp(c.zoom), rx = this.view.w / z / 2, ry = this.view.h / z / 2 / Math.sin(c.tilt); G.fade = { x: c.x, y: c.y, rx: Math.max(rx, 8), ry: Math.max(ry, 8), from: .93, to: 1.32 }; G.hide = big && t - this.fieldT > 1.1; if (big) { const q = ease((t - this.fieldT) / 1.1); G.fade = { ...G.fade, rx: 64, ry: 46, from: mix(.93, 0, q), to: mix(1.2, .05, q) }; }
    const [gx0, gy0, gx1, gy1] = [c.x - rx * 1.5 - 3, c.y - ry * 1.5 - 3, c.x + rx * 1.5 + 3, c.y + ry * 1.5 + 6].map(Math.floor), g = this.ground, X0 = clamp(gx0 - g.x, 0, g.w), Y0 = clamp(gy0 - g.y, 0, g.h), X1 = clamp(gx1 - g.x, 0, g.w), Y1 = clamp(gy1 - g.y, 0, g.h); G.rect = [X0, Y0, X1 - X0, Y1 - Y0];
    let n = 0; for (const b of this.bugs) { if (b.off && t > b.off) continue; const offset=n*BUG;
      b.write(this.bugB, n++, t, b.more || undefined);
      // Tapping a beetle flutters its wings without changing its digging route.
      if(this.name==='hero' && b.flutterUntil>t){
        const lift=Math.sin(Math.PI*clamp((b.flutterUntil-t)/1.1));
        this.bugB[offset+2]+=lift*.72;
        for(const channel of [8,10,13])this.bugB[offset+channel]=Math.max(this.bugB[offset+channel],lift);
      }
      if(this.name==='rounds'&&b===this.starBug){
        const factor=this.fold??1;
        this.bugB[offset+8]*=factor;
        this.bugB[offset+10]*=factor;
      }
     }
    s.state.bugs = this.bugB; s.state.nBugs = n; if (this.cubes.length * CUBE > this.cubeB.length) this.cubeB = new Float32Array(this.cubes.length * CUBE * 2); let m = 0; for (const q of this.cubes) q.write(this.cubeB, m++, t); s.state.cubes = this.cubeB; s.state.nCubes = m; }
  draw(t = this.t) { this.pose(t); return this.stage.draw(t, 0, 1, this.engine); }
  /** A square picture of one beetle from above with this shell, as a data URL. The canvas on the page is as before when it returns. */
  snap(n, shell, type = 'image/jpeg', q = .92) { const s = this.stage, v = this.view, keep = this.name, b = new Beetle({ seed: .3, scale: .125 }); s.shell(2, shell); b.shell = 2; const buf = new Float32Array(BUG); b.write(buf, 0, 0); const few = s.fine(); s.fine(1); s.resize(n, n); const hide = s.state.fields.map((f) => [f, f.hide, f.fade, f.rect, f.seam, f.rough]); Object.assign(s.cam, { x: 0, y: .59, z: .6, tilt: 1.36, yaw: 0, roll: 0, lens: 0, zoom: n / 7.5, sx: 0, sy: 0 }); s.light.r = 8; s.light.up = 12; const G = this.ground.f; for (const f of s.state.fields) f.hide = f !== G; Object.assign(G, { seam: 0, rough: 0, rect: [0, 0, G.w, G.h], fade: { x: 0, y: 0, rx: 1e6, ry: 1e6, from: .5, to: 1 } }); s.state.bugs = buf; s.state.nBugs = 1; s.state.nCubes = 0; s.draw(0, 0, 1, -1); const u = s.gl.canvas.toDataURL(type, q); hide.forEach(([f, h, fa, r, se, ro]) => Object.assign(f, { hide: h, fade: fa, rect: r, seam: se, rough: ro })); s.fine(few); s.resize(v.w * v.dpr, v.h * v.dpr); if (keep) this.draw(); return u; }
  /** Canvas pixels of a point of a beetle, given in its voxels. */
  part(b, t, p) { const s = b.state(t), q = turn(s.yaw, s.pitch, s.roll), v = p.map((x) => x * b.scale), c = [q[1] * v[2] - q[2] * v[1], q[2] * v[0] - q[0] * v[2], q[0] * v[1] - q[1] * v[0]].map((x, i) => x + q[3] * v[i]), r = [q[1] * c[2] - q[2] * c[1], q[2] * c[0] - q[0] * c[2], q[0] * c[1] - q[1] * c[0]]; return this.stage.project(s.x + v[0] + 2 * r[0], s.y + v[1] + 2 * r[1], s.z + v[2] + 2 * r[2]); }
}
const at1x = (p) => p.cx.reduce((a, v) => a + v, 0), at1y = (p) => p.cy.reduce((a, v) => a + v, 0);
/** The 256 bits of a hash as people write it, and how many zeros it starts with. */
export function bitsOf(hash) { const list = [...hash].flatMap((c) => { const v = parseInt(c, 16); return [v >> 3 & 1, v >> 2 & 1, v >> 1 & 1, v & 1]; }); const f = list.indexOf(1); return { list, lead: f < 0 ? 256 : f }; }
