// Bitcoin, the parts a miner needs: SHA-256, addresses, the coinbase, the header, the target. Runs in the page, in the workers, on the server and in the tests: one source for all of them.
export const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
export const IV = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
const W = new Uint32Array(64), rr = (x, n) => (x >>> n) | (x << (32 - n));
/** One round of compression over 16 words. trace(round, [a..h], word) is told every step, for the drawings. */
export function compress(h, w, trace) {
  for (let i = 0; i < 16; i++) W[i] = w[i]; for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = (W[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + W[i - 7] + (rr(b, 17) ^ rr(b, 19) ^ (b >>> 10))) | 0; }
  let [a, b, c, d, e, f, g, k] = h; for (let i = 0; i < 64; i++) { const t1 = (k + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; if (trace) trace(i, [a >>> 0, b >>> 0, c >>> 0, d >>> 0, e >>> 0, f >>> 0, g >>> 0, k >>> 0], W[i] >>> 0); }
  const o = new Uint32Array(8); [a, b, c, d, e, f, g, k].forEach((v, i) => { o[i] = h[i] + v; }); return o;
}
export function sha256(bytes, trace) { const n = bytes.length, m = new Uint8Array(((n + 72) >> 6) << 6); m.set(bytes); m[n] = 0x80; const v = new DataView(m.buffer); v.setUint32(m.length - 8, Math.floor(n / 0x20000000)); v.setUint32(m.length - 4, (n << 3) >>> 0); let h = IV; for (let o = 0; o < m.length; o += 64) { const w = new Uint32Array(16); for (let i = 0; i < 16; i++) w[i] = v.getUint32(o + i * 4); h = compress(h, w, trace && ((i, s, x) => trace(o >> 6, i, s, x))); } const r = new Uint8Array(32), d = new DataView(r.buffer); h.forEach((x, i) => d.setUint32(i * 4, x)); return r; }
export const sha256d = (b) => sha256(sha256(b));

// ---------- bytes ----------
export const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''), unhex = (s) => new Uint8Array((String(s).match(/../g) || []).map((x) => parseInt(x, 16))), rev = (b) => Uint8Array.from(b).reverse();
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
export const le = (n, bytes) => { const o = new Uint8Array(bytes); let v = BigInt(n); for (let i = 0; i < bytes; i++) { o[i] = Number(v & 255n); v >>= 8n; } return o; };
const varint = (n) => (n < 0xfd ? le(n, 1) : n <= 0xffff ? cat([0xfd], le(n, 2)) : cat([0xfe], le(n, 4)));

// ---------- addresses: the script a found block pays to ----------
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', B32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function base58(s) { let n = 0n; for (const c of s) { const i = B58.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); } const o = []; while (n > 0n) { o.push(Number(n & 255n)); n >>= 8n; } for (const c of s) { if (c !== '1') break; o.push(0); } const b = Uint8Array.from(o.reverse()); if (b.length !== 25) return null; return hex(sha256d(b.slice(0, 21))).slice(0, 8) === hex(b.slice(21)) ? b.slice(0, 21) : null; }
const polymod = (v) => { let c = 1; for (const x of v) { const t = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ x; [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3].forEach((g, i) => { if ((t >>> i) & 1) c ^= g; }); } return c >>> 0; };
function bech32(s) { if (s !== s.toLowerCase() && s !== s.toUpperCase()) return null; s = s.toLowerCase(); if (!s.startsWith('bc1') || s.length < 14 || s.length > 74) return null; const d = [...s.slice(3)].map((c) => B32.indexOf(c)); if (d.includes(-1)) return null; const chk = polymod([3, 3, 0, 2, 3, ...d]), ver = d[0]; if (chk !== (ver === 0 ? 1 : 0x2bc830a3) || ver > 16) return null;
  let acc = 0, bits = 0; const o = []; for (const x of d.slice(1, -6)) { acc = (acc << 5) | x; bits += 5; while (bits >= 8) { bits -= 8; o.push((acc >> bits) & 255); } acc &= (1 << bits) - 1; } if (bits >= 5 || acc) return null; if (o.length < 2 || o.length > 40 || (ver === 0 && o.length !== 20 && o.length !== 32) || (ver === 1 && o.length !== 32)) return null; return { ver, prog: Uint8Array.from(o) }; }
/** What an address stands for, or null when it is not one of Bitcoin's main chain. */
export function scriptOf(address) {
  const s = String(address || '').trim(); if (/^bc1/i.test(s)) { const w = bech32(s); return w ? { kind: w.ver === 0 ? (w.prog.length === 20 ? 'P2WPKH' : 'P2WSH') : w.ver === 1 ? 'P2TR' : 'SegWit v' + w.ver, script: cat([w.ver ? 0x50 + w.ver : 0, w.prog.length], w.prog), address: s.toLowerCase() } : null; }
  if (!/^[13][1-9A-HJ-NP-Za-km-z]{24,34}$/.test(s)) return null; const b = base58(s); if (!b) return null; if (b[0] === 0) return { kind: 'P2PKH', script: cat([0x76, 0xa9, 20], b.slice(1), [0x88, 0xac]), address: s }; if (b[0] === 5) return { kind: 'P2SH', script: cat([0xa9, 20], b.slice(1), [0x87]), address: s }; return null;
}

// ---------- the target ----------
export const targetOf = (bits) => { const e = bits >>> 24, m = BigInt(bits & 0x7fffff); return e <= 3 ? m >> BigInt(8 * (3 - e)) : m << BigInt(8 * (e - 3)); };
export const bitsOf = (t) => { let n = Math.ceil(t.toString(2).length / 8), c = n <= 3 ? Number(t) << (8 * (3 - n)) : Number(t >> BigInt(8 * (n - 3))); if (c & 0x800000) { c >>= 8; n++; } return ((n << 24) | c) >>> 0; };
const DIFF1 = 0xffffn << 208n;
export const difficultyOf = (bits) => { const t = targetOf(bits); return Number((DIFF1 * 1000000n) / t) / 1e6; };
/** Hashes a block takes on average. */
export const workOf = (bits) => Number((1n << 256n) / (targetOf(bits) + 1n));
/** The bits after a period of 2016 blocks that took so many seconds. */
export function retarget(bits, seconds) { const T = 14 * 86400, s = BigInt(Math.min(T * 4, Math.max(T / 4, Math.trunc(seconds)))); let t = (targetOf(bits) * s) / BigInt(T); const max = 0xffffffn << 200n, lim = (1n << 224n) - 1n; if (t > lim) t = targetOf(0x1d00ffff); return bitsOf(t > max && t > lim ? lim : t); }
export const subsidyOf = (height) => { const h = Math.floor(height / 210000); return h >= 64 ? 0n : 5000000000n >> BigInt(h); };
/** Zeros at the front of a hash, as it is written: 32 bytes as SHA-256 gives them, read from the back. */
export function zerosOf(hash) { let n = 0; for (let i = 31; i >= 0; i--) { if (!hash[i]) { n += 8; continue; } return n + Math.clz32(hash[i]) - 24; } return 256; }
export const numberOf = (hash) => BigInt('0x' + hex(rev(hash)));

// ---------- the block a swarm works on ----------
// Only the coinbase in it: no other transactions, so nobody has to be trusted with a list of them. It pays the whole reward to the address the coin was launched with.
export const TAG = '/kabutoshi/', NOBODY = Uint8Array.of(0x6a); // 6a: OP_RETURN, for a swarm without an address
const num = (n) => { const o = []; let v = n; while (v > 0) { o.push(v & 255); v = Math.floor(v / 256); } if (o[o.length - 1] & 0x80) o.push(0); return Uint8Array.from(o); };
/** swarm: up to 14 letters. k: how many zeros a share needs, written into the block before anybody looks for them. bug: 8 bytes, whose work it is. roll: 4 bytes, a new number for every field of 2^32. */
export function coinbaseOf({ height, script, swarm = '', k, bug, roll }) {
  const h = num(height), tag = new TextEncoder().encode(TAG + swarm + '/' + k + '/'), sig = cat(height>=1 && height<=16 ? [0x50 + height] : [h.length,...h], [tag.length], tag, [12], bug, le(roll, 4)); if (sig.length > 100) throw new Error('the coinbase text is too long');
  // the lock time and the sequence follow BIP 54, which old nodes accept as well
  return cat(le(2, 4), [1], new Uint8Array(32), [255, 255, 255, 255], varint(sig.length), sig, [254, 255, 255, 255], [1], le(subsidyOf(height), 8), varint(script.length), script, le(height - 1, 4));
}
/** The 80 bytes everything is about. prev: the hash of the block before, as it is written. With one transaction in the block, its id is the merkle root. */
export function headerOf({ version = 0x20000000, prev, root, time, bits, nonce = 0 }) { return cat(le(version, 4), rev(unhex(prev)), root, le(time, 4), le(bits, 4), le(nonce, 4)); }
/** Everything a digger needs for one field: the 80 bytes, and SHA-256 after its first 64 of them. */
export function jobOf(o) { const coinbase = coinbaseOf(o), root = sha256d(coinbase), header = headerOf({ ...o, root }), v = new DataView(header.buffer), w = new Uint32Array(16); for (let i = 0; i < 16; i++) w[i] = v.getUint32(i * 4); return { ...o, coinbase, root, header, mid: compress(IV, w), tail: new Uint32Array([v.getUint32(64), v.getUint32(68), v.getUint32(72)]) }; }
/** The hash of a header with this nonce in it (a number as the chain counts it). */
export function hashAt(header, nonce) { const h = Uint8Array.from(header); h.set(le(nonce, 4), 76); return sha256d(h); }
export const blockOf = (header, coinbase) => cat(header, [1], coinbase);
/** Hash as people read it. */
export const show = (hash) => hex(rev(hash));
