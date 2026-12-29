// Double SHA-256 of a Bitcoin header, written out as one straight line of steps with everything known beforehand already worked out, then put down twice:
// as a WebGPU shader and as WebAssembly for four lanes. No binary in the repository: the page writes its own machine code when it starts to dig.
import { K, IV } from './btc.js';

/** The steps. in: mid 0..7 (the state after round 3 of the second block), 8..15 the first state, w16, w17, tail2, nonce word. out: the last word of the hash. */
export function program() {
  const ops = [], memo = new Map(), isC = (x) => typeof x === 'number', op = (k, ...a) => { const key = k + ':' + a.map((q) => (isC(q) ? q : 'v' + q.id)).join(); if (memo.has(key)) return memo.get(key); const o = { id: ops.length, k, a, uses: 0 }; ops.push(o); memo.set(key, o); return o; }, input = (n) => op('in', n);
  const rr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0, F = { S0: (x) => (rr(x, 2) ^ rr(x, 13) ^ rr(x, 22)) >>> 0, S1: (x) => (rr(x, 6) ^ rr(x, 11) ^ rr(x, 25)) >>> 0, s0: (x) => (rr(x, 7) ^ rr(x, 18) ^ (x >>> 3)) >>> 0, s1: (x) => (rr(x, 17) ^ rr(x, 19) ^ (x >>> 10)) >>> 0 };
  const f = (k, x) => (isC(x) ? F[k](x) : op(k, x)), add = (...a) => { let c = 0; const v = []; for (const x of a) isC(x) ? (c = (c + x) >>> 0) : v.push(x); if (!v.length) return c; let s = v[0]; for (const x of v.slice(1)) s = op('add', s, x); return c ? op('add', s, c) : s; };
  const ch = (e, g, h) => (isC(e) && isC(g) && isC(h) ? ((e & g) ^ (~e & h)) >>> 0 : op('ch', e, g, h)), maj = (a, b, c) => (isC(a) && isC(b) && isC(c) ? ((a & b) ^ (a & c) ^ (b & c)) >>> 0 : op('maj', a, b, c));
  const run = (s, w, from, to) => { let [a, b, c, d, e, g, h, k] = s; for (let i = from; i < to; i++) { const t = add(k, f('S1', e), ch(e, g, h), add(K[i], w[i])); k = h; h = g; g = e; e = add(d, t); d = c; const m = maj(a, b, c), z = f('S0', a); c = b; b = a; a = add(t, z, m); } return [a, b, c, d, e, g, h, k]; };
  const expand = (w, have = 16) => { for (let i = have; i < 64; i++) w[i] = add(w[i - 16], f('s0', w[i - 15]), w[i - 7], f('s1', w[i - 2])); return w; };
  const mid3 = Array.from({ length: 8 }, (_, i) => input(i)), mid = Array.from({ length: 8 }, (_, i) => input(8 + i)), w = [0, 0, input(18), input(19), 0x80000000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 640]; w[16] = input(16); w[17] = input(17); expand(w, 18);
  const h1 = run(mid3, w, 3, 64).map((x, i) => add(x, mid[i])), w2 = expand([...h1, 0x80000000, 0, 0, 0, 0, 0, 0, 256]), end = run([...IV], w2, 0, 61), out = add(end[4], IV[7]);
  // only what the last word needs
  const need = new Set(), walk = [out]; while (walk.length) { const o = walk.pop(); if (isC(o) || need.has(o)) continue; need.add(o); o.a.forEach((x) => { if (!isC(x) && o.k !== 'in') { x.uses++; walk.push(x); } }); } return { ops: ops.filter((o) => need.has(o)), out };
}
/** The twenty words of a job for this program: state after three rounds, the state before, w16, w17, w2, (nonce). */
export function inputsOf(job) {
  const rr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0, [w0, w1, w2] = job.tail; let [a, b, c, d, e, f, g, h] = job.mid; for (let i = 0; i < 3; i++) { const t1 = (h + ((rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) >>> 0) + (((e & f) ^ (~e & g)) >>> 0) + K[i] + job.tail[i]) >>> 0, t2 = (((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) >>> 0) + (((a & b) ^ (a & c) ^ (b & c)) >>> 0)) >>> 0; h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0; }
  const s0 = (x) => (rr(x, 7) ^ rr(x, 18) ^ (x >>> 3)) >>> 0, s1 = (x) => (rr(x, 17) ^ rr(x, 19) ^ (x >>> 10)) >>> 0; return new Uint32Array([a, b, c, d, e, f, g, h, ...job.mid, (w0 + s0(w1)) >>> 0, (w1 + s0(w2) + s1(640)) >>> 0, w2, 0]);
}

/** One workgroup digs one block of the field: 256 threads, 256 numbers each, 65,536 in all. */
export function wgsl() {
  const { ops, out } = program(), v = (x) => (typeof x === 'number' ? '0x' + x.toString(16) + 'u' : 'v' + x.id), E = { in: (o) => (o.a[0] === 19 ? 'nonce' : `J[${o.a[0] >> 2}][${o.a[0] & 3}]`), add: (o) => `${v(o.a[0])} + ${v(o.a[1])}`, S0: (o) => `S0(${v(o.a[0])})`, S1: (o) => `S1(${v(o.a[0])})`, s0: (o) => `s0(${v(o.a[0])})`, s1: (o) => `s1(${v(o.a[0])})`, ch: (o) => { const [e, f, g] = o.a.map(v); return `((${f} ^ ${g}) & ${e}) ^ ${g}`; }, maj: (o) => { const [a, b, c] = o.a.map(v); return `(${a} & ${b}) | (${c} & (${a} | ${b}))`; } };
  const once = ops.filter((o) => o.k === 'in' && o.a[0] !== 19), rest = ops.filter((o) => !once.includes(o));
  return `struct Out { hits: atomic<u32>, pad: u32, nonces: array<u32, 126>, best: array<atomic<u32>> }
@group(0) @binding(0) var<uniform> J: array<vec4<u32>, 6>; @group(0) @binding(1) var<storage, read> cells: array<u32>; @group(0) @binding(2) var<storage, read_write> O: Out;
fn S0(x: u32) -> u32 { return ((x >> 2u) | (x << 30u)) ^ ((x >> 13u) | (x << 19u)) ^ ((x >> 22u) | (x << 10u)); } fn S1(x: u32) -> u32 { return ((x >> 6u) | (x << 26u)) ^ ((x >> 11u) | (x << 21u)) ^ ((x >> 25u) | (x << 7u)); }
fn s0(x: u32) -> u32 { return ((x >> 7u) | (x << 25u)) ^ ((x >> 18u) | (x << 14u)) ^ (x >> 3u); } fn s1(x: u32) -> u32 { return ((x >> 17u) | (x << 15u)) ^ ((x >> 19u) | (x << 13u)) ^ (x >> 10u); }
@compute @workgroup_size(256) fn dig(@builtin(workgroup_id) wg: vec3<u32>, @builtin(local_invocation_index) li: u32) {
  let cell = cells[wg.x]; let base = (cell << 16u) | li; var best = 0u; ${once.map((o) => `let v${o.id} = ${E.in(o)};`).join(' ')}
  for (var i = 0u; i < 65536u; i += 256u) { let nonce = base | i; ${rest.map((o) => `let v${o.id} = ${E[o.k](o)};`).join('\n')}
    let x = ${v(out)}; let y = ((x & 0xffu) << 24u) | ((x & 0xff00u) << 8u) | ((x >> 8u) & 0xff00u) | (x >> 24u); let z = countLeadingZeros(y); best = max(best, z); if (z >= J[5].x) { let n = atomicAdd(&O.hits, 1u); if (n < 126u) { O.nonces[n] = nonce; } } }
  atomicMax(&O.best[wg.x], best); }`;
}

/** The same steps as a WebAssembly module: dig(cell) goes through the 65,536 numbers of a block, four at a time, and calls hit(number, last word) for each one that beats the best so far; hit gives back the next mask. */
export function wasm() {
  const { ops, out } = program(), u = (n) => { const o = []; do { let b = n & 127; n >>>= 7; if (n) b |= 128; o.push(b); } while (n); return o; }, s32 = (n) => { const o = []; n |= 0; for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && !(b & 64)) || (n === -1 && b & 64)) { o.push(b); return o; } o.push(b | 128); } };
  const V = (n) => [0xfd, ...u(n)], le = (x) => [x & 255, (x >>> 8) & 255, (x >>> 16) & 255, x >>> 24], konst = (x) => [...V(12), ...le(x), ...le(x), ...le(x), ...le(x)], i32 = (n) => [0x41, ...s32(n)], add = V(0xae), and = V(0x4e), or = V(0x50), xor = V(0x51), shl = (n) => [...i32(n), ...V(0xab)], shr = (n) => [...i32(n), ...V(0xad)], get = (n) => [0x20, ...u(n)], set = (n) => [0x21, ...u(n)], tee = (n) => [0x22, ...u(n)];
  // locals: 0 cell, 1 i, 2.. v128: nonce, step, mask, scratch, one for every value that is used more than once
  const NONCE = 3, MASK = 4, X = 5, T = 6; let next = 7; const at = new Map(), free = [], last = new Map(); ops.forEach((o, i) => { if (o.k !== 'in') o.a.forEach((x) => typeof x !== 'number' && last.set(x, i)); });
  const rot = (n) => [...tee(T), ...shr(n), ...get(T), ...shl(32 - n), ...or];
  const val = (x) => { if (typeof x === 'number') return konst(x); if (at.has(x)) return get(at.get(x)); return code(x); };
  const sig = (x, a, b, c, shift) => { const q = val(x), g = q.length < 4 && q[0] === 0x20 ? { first: q, again: q } : { first: [...q, ...tee(X)], again: get(X) }; const r = (n, src) => [...src, ...shr(n), ...g.again, ...shl(32 - n), ...or]; return [...r(a, g.first), ...r(b, g.again), ...xor, ...(shift ? [...g.again, ...shr(c)] : r(c, g.again)), ...xor]; };
  const code = (o) => { const a = o.a; switch (o.k) { case 'in': return a[0] === 19 ? get(NONCE) : [...i32(0), ...V(9), 2, ...u(a[0] * 4)]; case 'add': return [...val(a[0]), ...val(a[1]), ...add]; case 'S0': return sig(a[0], 2, 13, 22); case 'S1': return sig(a[0], 6, 11, 25); case 's0': return sig(a[0], 7, 18, 3, true); case 's1': return sig(a[0], 17, 19, 10, true); case 'ch': return [...val(a[1]), ...val(a[2]), ...val(a[0]), ...V(0x52)]; case 'maj': return [...val(a[2]), ...val(a[0]), ...val(a[0]), ...val(a[1]), ...xor, ...V(0x52)]; } };
  const pre = [], body = []; ops.forEach((o) => { if (o.k === 'in' && o.a[0] !== 19) { const n = next++; pre.push(...code(o), ...set(n)); at.set(o, n); } });
  // everything stays in the order it was thought up; a slot is taken again when its value is not needed any more
  const ends = new Map(); ops.forEach((o, i) => { if (at.has(o) || o.k === 'in') return; const c = code(o); for (const x of o.a) if (typeof x !== 'number' && last.get(x) === i && at.has(x) && x.k !== 'in') { free.push(at.get(x)); } const n = free.length ? free.pop() : next++; body.push(...c, ...set(n)); at.set(o, n); }); void ends;
  const N = at.get(out), test = [...get(N), ...get(MASK), ...and, ...konst(0), ...V(0x37), ...tee(T), ...V(0x53), 0x04, 0x40]; // if any lane has zeros under the mask
  for (let l = 0; l < 4; l++) test.push(...get(T), ...V(0x1b), l, 0x04, 0x40, ...get(NONCE), ...V(0x1b), l, ...get(N), ...V(0x1b), l, 0x10, 0, ...V(0x11), ...set(MASK), 0x0b); test.push(0x0b);
  const fn = [...get(0), ...i32(16), 0x74, ...V(0x11), ...V(12), ...le(0), ...le(1), ...le(2), ...le(3), ...add, ...set(NONCE), ...get(1), ...V(0x11), ...set(MASK), ...pre, ...i32(16384), ...set(2), 0x03, 0x40, ...body, ...test, ...get(NONCE), ...konst(4), ...add, ...set(NONCE), ...get(2), ...i32(1), 0x6b, ...tee(2), 0x0d, 0, 0x0b, 0x0b];
  // params: cell, first mask. locals: one i32, then the v128
  const sec = (id, b) => [id, ...u(b.length), ...b], str = (s) => [...u(s.length), ...new TextEncoder().encode(s)], vec = (a) => [...u(a.length), ...a.flat()], fb = [...vec([[1, 0x7f], [...u(next - 3), 0x7b]]), ...fn];
  return new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...sec(1, vec([[0x60, ...vec([[0x7f], [0x7f]]), ...vec([[0x7f]])], [0x60, ...vec([[0x7f], [0x7f]]), 0]])), ...sec(2, vec([[...str('e'), ...str('hit'), 0, 0], [...str('e'), ...str('mem'), 2, 0, 1]])), ...sec(3, vec([[1]])), ...sec(7, vec([[...str('dig'), 0, 1]])), ...sec(10, vec([[...u(fb.length), ...fb]]))]);
}
/** The word mask for "at least n zeros at the front", as the last word of a hash lies in memory. */
export const maskOf = (n) => { const m = n >= 32 ? 0xffffffff : n <= 0 ? 0 : (0xffffffff << (32 - n)) >>> 0; return (((m & 255) << 24) | ((m & 0xff00) << 8) | ((m >>> 8) & 0xff00) | (m >>> 24)) >>> 0; };
export const swap = (x) => (((x & 255) << 24) | ((x & 0xff00) << 8) | ((x >>> 8) & 0xff00) | (x >>> 24)) >>> 0;
