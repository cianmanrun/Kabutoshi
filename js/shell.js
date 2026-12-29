// The shell of a coin's beetle: SHA-256 of its name, read as a pattern. The same name has the same shell everywhere.
import { sha256, hex } from './dig/btc.js'; import { shellOf, houseShell, flatBug } from '../kit/bug.js';
export { houseShell };
export const nameHash = (name) => sha256(new TextEncoder().encode(name.trim()));
export const nameShell = (name) => shellOf(nameHash(name)); export const nameHex = (name) => hex(nameHash(name));
/** The beetle as flat squares, for places without WebGL. */
export function flat(canvas, shell = houseShell(), pad = .1) { const rows = flatBug(shell), n = rows.length, w = canvas.width, s = Math.floor(w * (1 - pad * 2) / n), o = Math.round((w - s * n) / 2), x = canvas.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === '.' ) return; x.fillStyle = ['#ff3048','#ffc210','#20b5f6','#f650a8','#4cd482'][c] || (c === 'k' ? '#111112' : c === 'o' ? '#f7931a' : '#fff'); x.fillRect(o + i * s, o + j * s, s, s); })); return canvas; }
