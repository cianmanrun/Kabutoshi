// The beetle of Kabutoshi, made of voxels. One unit = one voxel. x right, y forward (the head looks to +y), z up, z = 0 is the ground it stands on.
// Everything that moves is a part of its own; kit/stage.js moves the parts in the vertex shader, so a thousand beetles cost as little as one.
export const PART = { body: 0, elyL: 1, elyR: 2, wingL: 3, wingR: 4, antL: 5, antR: 6, leg: 8 }; // leg i (0..5) segment s (0..2): 8 + i * 3 + s
export const COL = { black: 0, white: 1, orange: 2, inner: 3, membrane: 4, vein: 5, shell: 6, belly: 7, eye: 8 };

// The body from above, right half, column 0 is the middle line. k black rim, w white, . nothing. First row = front.
const HORN = ['.32...01.', '3210.0123', '210432101', '.0432104.', '..32104..', '...104...', '...043...'];
const HEAD = ['kkkk', 'kkkkk', 'kkkkkk', 'kkkkkk', 'kkkkkkk'];
const THORAX = ['kkkkkkkkk', 'kkkkkkkkkk', 'wwwwwwwkkk', 'wwwwwwwwkk', 'wwwwwwwwkk', 'wwwwwwwwkk', 'kkkkkkkkkk'];
const SHELL = ['kkkkkkkkkkk', 'wwwwwwwwkkk', 'wwwwwwwwwkkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwwkk', 'wwwwwwwwwkkk', 'wwwwwwwwwkk', 'wwwwwwwwkkk', 'wwwwwwwkkk', 'wwwwwwkkk', 'wwwwkkkk', 'kkkkkkk', 'kkkk'];
export const SHELL_W = 21, SHELL_H = 20;            // the pattern of a shell: SHELL_W wide (middle column 10), SHELL_H rows, row 0 = front
const SHELL_Y = 0, THORAX_Y = SHELL_Y + THORAX.length, HEAD_Y = THORAX_Y + HEAD.length;  // y of the front edge of each block of rows
/** The sign on the shell of the house beetle. */
export const SIGN = ['..##.##....', '..##.##....', '########...', '#########..', '..##...###.', '..##...###.', '..##...##..', '..######...', '..#######..', '..##...###.', '..##....###', '..##...####', '##########.', '#########..', '..##.##....', '..##.##....'];
const SIGN_X = 5, SIGN_Y = 1;

const inside = (rows, x, y) => { const r = rows[y]; return r ? r[Math.abs(x)] || '.' : '.'; };
/** Height of the white dome: three steps at the rim, flat where the sign is. */
function dome(x, y) { let m = 9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { if (inside(SHELL, x + i, y + j) !== 'w') m = Math.min(m, Math.hypot(i, j)); } return m <= 1 ? 7 : m <= 2.3 ? 8 : 9; }

// ---------- voxels -> quads ----------
/** cells: Map 'x,y,z' -> colour. Faces that touch another voxel of the same part are left out; equal neighbours without any shade are merged. */
function meshOf(cells, part, out, { skipBottom = false, ox = 0, oy = 0, oz = 0 } = {}) {
  const has = (x, y, z) => cells.has(x + ',' + y + ',' + z), F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  for (const [n, u, v] of F) {
    if (skipBottom && n[2] < 0) continue; const planes = new Map();
    for (const [k, c] of cells) {
      const [x, y, z] = k.split(',').map(Number); if (has(x + n[0], y + n[1], z + n[2])) continue;
      const at = (a, b) => (has(x + n[0] + a * u[0] + b * v[0], y + n[1] + a * u[1] + b * v[1], z + n[2] + a * u[2] + b * v[2]) ? 1 : 0), ao = (a, b) => { const s1 = at(a, 0), s2 = at(0, b); return s1 && s2 ? 0 : 3 - s1 - s2 - at(a, b); };
      const A = [ao(-1, -1), ao(1, -1), ao(1, 1), ao(-1, 1)], d = x * n[0] + y * n[1] + z * n[2], pu = x * u[0] + y * u[1] + z * u[2], pv = x * v[0] + y * v[1] + z * v[2];
      if (!planes.has(d)) planes.set(d, new Map()); planes.get(d).set(pu + ',' + pv, { pu, pv, c, A, key: A.every((q) => q === A[0]) ? c + ':' + A[0] : '' });
    }
    for (const [d, m] of planes) {
      const used = new Set(), list = [...m.values()].sort((a, b) => a.pv - b.pv || a.pu - b.pu);
      for (const f of list) {
        if (used.has(f)) continue; let w = 1, h = 1; const get = (i, j) => m.get((f.pu + i) + ',' + (f.pv + j)), same = (g) => g && !used.has(g) && g.key === f.key;
        if (f.key) { while (same(get(w, 0))) w++; grow: for (;;) { for (let i = 0; i < w; i++) if (!same(get(i, h))) break grow; h++; } }
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used.add(get(i, j));
        const base = (n[0] + n[1] + n[2] > 0 ? d + 1 : -d), p = (a, b) => [0, 1, 2].map((q) => Math.abs(n[q]) * base + u[q] * (f.pu + a) + v[q] * (f.pv + b));
        const P = [p(0, 0), p(w, 0), p(w, h), p(0, h)], flip = f.A[0] + f.A[2] < f.A[1] + f.A[3], b0 = out.v.length / 9;
        P.forEach((q, i) => out.v.push(q[0] + ox, q[1] + oy, q[2] + oz, n[0], n[1], n[2], part, f.c, f.A[i] / 3)); out.i.push(...(flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]).map((q) => q + b0));
      }
    }
  }
}
const put = (m, x, y, z, c) => m.set(x + ',' + y + ',' + z, c);

/** The whole beetle: { v: Float32Array (x y z, nx ny nz, part, colour, shade), i: Uint32Array, wing: { v, i } }. */
export function buildBug() {
  const out = { v: [], i: [] }, wing = { v: [], i: [] }, body = new Map(), L = new Map(), R = new Map();
  // the black body: a rim around the shell and the thorax, the belly under the wings
  for (let y = 0; y < SHELL.length; y++) for (let x = -12; x <= 12; x++) { const c = inside(SHELL, x, y); if (c === '.') continue; const edge = c === 'k', Y = SHELL_Y - 1 - y;
    for (let z = 3; z < (edge ? 6 : 5); z++) put(body, x, Y, z, COL.black); if (!edge) put(body, x, Y, 5, COL.black);
    if (y === 0) put(body, x, Y, 6, COL.black);
    if (!edge && y > 0) { const h = dome(x, y), side = x < 0 ? L : x > 0 ? R : null, sides = side ? [side] : [R]; for (const s of sides) { put(s, x, Y, h - 1, COL.shell); if (h - 2 >= 6) put(s, x, Y, h - 2, COL.shell); } 
    if (y <= 15 && Math.abs(x) <= 7 && x % 2 !== 0 && y % 2 === 1) put(body, x, Y, 5, COL.belly); } }
  for (let y = 0; y < THORAX.length; y++) for (let x = -10; x <= 10; x++) { const c = inside(THORAX, x, y); if (c === '.') continue; const Y = THORAX_Y - 1 - y; for (let z = 3; z < 7; z++) put(body, x, Y, z, COL.black);
    if (c === 'w') { put(body, x, Y, 7, COL.white); const deep = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inside(THORAX, x + a, y + b) === 'w'); if (deep) put(body, x, Y, 8, COL.white); } }
  for (let y = 0; y < HEAD.length; y++) for (let x = -7; x <= 7; x++) { const c = inside(HEAD, x, y); if (c === '.') continue; const Y = HEAD_Y - 1 - y; for (let z = 3; z < 6 + (y > 0 && Math.abs(x) < 6 ? 1 : 0); z++) put(body, x, Y, z, COL.black); }
  // Twin branching tips. The same rows also paint the flat portrait.
  HORN.forEach((line, row) => {
    [...line].forEach((value, col) => {
      if (value === '.') return;
      const y = HEAD_Y + 4 - row;
      for (let z = 6; z < 9; z++) put(body, col - 4, y, z, 9 + Number(value));
    });
  });
  for (const x of [-3, 3]) put(body, x, HEAD_Y - 3, 7, COL.eye);
  meshOf(body, PART.body, out, { ox: -.5 });
  // the two halves of the shell turn around their front inner corner
  meshOf(L, PART.elyL, out, { ox: -.5 }); meshOf(R, PART.elyR, out, { ox: -.5 });
  // feelers with the head of a pickaxe: x along the shaft
  for (const s of [0, 1]) { const a = new Map(), sx = s ? 1 : -1; for (let i = 0; i < 6; i++) put(a, 0, i, 0, COL.black); for (const [x, y] of [[-3, 5], [-2, 6], [-1, 6], [0, 6], [1, 6], [2, 5], [3, 4], [-1, 5], [1, 5]]) put(a, x * sx, y, 0, COL.black); meshOf(a, PART.antL + s, out, { ox: -.5, oz: -.5 }); }
  // legs: boxes, x along the segment from 0 to 1, stretched between the joints
  const box = (part, y0, y1, z0, z1) => { const b0 = () => out.v.length / 9, q = (P, n) => { const b = b0(); P.forEach((p) => out.v.push(...p, ...n, part, COL.black, 1)); out.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    q([[0, y0, z1], [1, y0, z1], [1, y1, z1], [0, y1, z1]], [0, 0, 1]); q([[0, y1, z0], [1, y1, z0], [1, y0, z0], [0, y0, z0]], [0, 0, -1]); q([[0, y0, z0], [1, y0, z0], [1, y0, z1], [0, y0, z1]], [0, -1, 0]); q([[1, y1, z0], [0, y1, z0], [0, y1, z1], [1, y1, z1]], [0, 1, 0]); q([[1, y0, z0], [1, y1, z0], [1, y1, z1], [1, y0, z1]], [1, 0, 0]); q([[0, y1, z0], [0, y0, z0], [0, y0, z1], [0, y1, z1]], [-1, 0, 0]); };
  for (let i = 0; i < 6; i++) { box(PART.leg + i * 3, -1.1, 1.1, -1.1, 1.1); box(PART.leg + i * 3 + 1, -.85, .85, -.85, .85); box(PART.leg + i * 3 + 2, -.75, .75, -.5, .6); }
  // the flying wings: one voxel thick, x outwards from the hinge, y forward
  const W = ['......vvvvvvvvvvvvvvvvvvvv......', '...vvvmmmmmmmmmmmmmmmmmmmmvvv...', '.vvmmmmvmmmmmmvmmmmmmmvmmmmmmvv.', 'vvmmmmmmvmmmmmmvmmmmmmmvmmmmmmmv', 'vmmmmmmmmvvvvvvvvvvvvvvvvvmmmmmv', 'vvvmmmmmmmmvmmmmmvmmmmmmvmmmmvv.', '...vvvmmmmmmvmmmmmvmmmmmvmmvv...', '......vvvvmmmvmmmmvmmmvvvvv.....', '..........vvvvvvvvvvvvv.........'];
  for (const s of [0, 1]) { const a = new Map(); W.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') put(a, s ? i : -i - 1, 2 - j, 0, c === 'v' ? COL.vein : COL.membrane); })); meshOf(a, PART.wingL + s, wing, {}); }
  const pack = (o) => ({ v: new Float32Array(o.v), i: new Uint32Array(o.i) }); return { ...pack(out), wing: pack(wing) };
}

// ---------- shells ----------
/** A shell is SHELL_W x SHELL_H colour numbers (COL.white / black / orange). The house beetle carries the Bitcoin sign. */
export function houseShell() { const a = new Uint8Array(SHELL_W * SHELL_H).fill(COL.white); SIGN.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') a[(j + SIGN_Y) * SHELL_W + i + SIGN_X] = COL.orange; })); a[10] = COL.black; for (let y = SIGN_Y + SIGN.length; y < SHELL_H; y++) a[y * SHELL_W + 10] = COL.black; return a; }
/** The shell of a coin: read off the 32 bytes of SHA-256(name). Mirrored like a real beetle, black and orange on white, with the seam in the middle. */
export function shellOf(hash) {
  const a = new Uint8Array(SHELL_W * SHELL_H).fill(COL.white), bit = (n) => (hash[(n >> 3) & 31] >> (7 - (n & 7))) & 1; let n = 8; const kind = hash[0] % 4, R = 9, C = 5, m = Array.from({ length: R }, () => new Uint8Array(C));
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const v = bit(n++) * 2 + bit(n++); m[y][x] = v === 3 ? 2 : v === 2 ? 1 : 0; }
  // four families of markings, chosen by the first byte: spots, bands, stripes, blocks
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { let v = m[y][x]; if (kind === 1) v = m[y][x >> 2]; if (kind === 2) v = m[y >> 2][x]; if (kind === 0 && (x + y) % 2) v = 0; if (!v) continue;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = 1 + x * 2 + i, Y = 1 + y * 2 + j; if (X > 9 || Y >= SHELL_H) continue; for (const s of [-1, 1]) a[Y * SHELL_W + 10 + s * X] = v === 2 ? COL.orange : COL.black; } }
  for (let y = 0; y < SHELL_H; y++) a[y * SHELL_W + 10] = COL.black; return a;
}

/** The same beetle as flat pixels, for the logo: rows of k (black), w (white), o (orange), . (nothing). */
export function flatBug(shell = houseShell()) {
  const W = 19, rows = ['...KKKK', '......KK', '.....KKK', '....K..KK....KK', '...K....K...KK', '..KK........KK', 'KKKK.......KK', 'KKKKK......KK', 'KKKKK.....KKK', 'KKKKKK...KKK', 'KKKKKKKKKKK', 'KKKKKKKKKK', 'WWWWWWWKK', 'WWWWWWWWKK', 'WWWWWWWWKK', 'WWWWWWWWKK', 'KKKKKKKKKKK...KKK', 'KKKKKKKKKKKKKKKKK', 'WWWWWWWWKKKKKK', 'WWWWWWWWWKKK', 'WWWWWWWWWWKK', 'WWWWWWWWWWKK', 'WWWWWWWWWWKK', 'WWWWWWWWWWKK', 'WWWWWWWWWWKK', 'WWWWWWWWWWKKKK', 'WWWWWWWWWWKKKKK', 'WWWWWWWWWWKK.KKK', 'WWWWWWWWWWKK..KK', 'WWWWWWWWWKKK..KKK', 'WWWWWWWWWKK....KK', 'WWWWWWWWKKK....KK', 'WWWWWWWKKK.....KK', 'WWWWWWKKK', 'WWWWKKKK', 'KKKKKKK', 'KKKK'];
  return rows.map((r, y) => { const h = r.padEnd(W, '.').toLowerCase(); let s = [...h].slice(1).reverse().join('') + h; if (y >= 18) { const a = [...s]; for (let x = 0; x < SHELL_W; x++) { const i = W - 1 - 10 + x, v = shell[(y - 17) * SHELL_W + x]; if (a[i] === 'w' && y - 17 < SHELL_H) a[i] = v === COL.orange ? 'o' : v === COL.black ? 'k' : 'w'; } s = a.join(''); }
    if (y < HORN.length) {
      const a = [...s];
      [...HORN[y]].forEach((value, col) => { if (value !== '.') a[W - 5 + col] = value; });
      s = a.join('');
    }
    return s; });
}
