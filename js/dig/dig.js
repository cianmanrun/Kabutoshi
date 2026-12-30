// The dig of this page: what Bitcoin is at, the headers to work on, the workers, and every share that is found.
//   const dig = createDig(); dig.on('share', f); await dig.start('light'); dig.stop()
//   dig.ask(cells) digs blocks of the field that is on the screen (dig.view), as soon as a beetle reaches them. Everything the machine has left goes into other fields.
// Nothing here starts by itself.
import { jobOf, scriptOf, NOBODY, sha256d, zerosOf, show, hex, unhex, rev, headerOf, compress, IV, blockOf, targetOf, numberOf, difficultyOf, workOf, subsidyOf } from './btc.js';
export const CELLS = 65536, PER = 65536, PACE = { light: .15, steady: .5, full: 1 }, NONE = 255;
const rand = (n) => crypto.getRandomValues(new Uint8Array(n)), json = async (u, ms = 6000) => { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };

let tipNow = null, asking = null;
/** The top of the chain from our own server, or straight from two public explorers when it is not there. */
export async function readTip(force) {
  if (tipNow && !force && Date.now() - tipNow.got < 9000) return tipNow; asking ||= (async () => { let t = null; try { t = await json('/api/tip'); if (!t.next || !t.relay) t = null; } catch {}
    if (!t) for (const u of ['https://mempool.space/api/blocks', 'https://blockstream.info/api/blocks']) try { const b = await json(u), a = b[0], height = a.height + 1; if (height % 2016 === 0) continue; t = { height: a.height, hash: a.id, time: a.timestamp, txs: a.tx_count, next: { height, bits: a.bits, difficulty: difficultyOf(a.bits), work: workOf(a.bits), reward: Number(subsidyOf(height)) / 1e8 }, blocks: b.slice(0, 10).map((x) => ({ height: x.height, hash: x.id, time: x.timestamp, bits: x.bits, txs: x.tx_count, version: x.version, prev: x.previousblockhash, root: x.merkle_root, nonce: x.nonce })), direct: true }; break; } catch {}
    if (t) { t.got = Date.now(); tipNow = t; } })().finally(() => { asking = null; }); await asking; if (!tipNow || Date.now()-tipNow.got>45000) throw new Error('Bitcoin could not be reached.'); return tipNow;
}
/** The eight bytes this browser signs its beetles with. They stand in every block it digs, and in the list of the swarm. */
export function bugId() { let v = ''; try { v = localStorage.getItem('kabutoshi.bug') || ''; } catch {} if (!/^[0-9a-f]{16}$/.test(v)) { v = hex(rand(8)); try { localStorage.setItem('kabutoshi.bug', v); } catch {} } return v; }

/** The eighty bytes of a block that is on the chain, from what an explorer says about it. null when they do not hash to its name. */
export function headerFrom(b) { try { const h = headerOf({ version: b.version, prev: b.prev, root: rev(unhex(b.root)), time: b.time, bits: b.bits, nonce: b.nonce }); return show(sha256d(h)) === b.hash ? h : null; } catch { return null; } }
/** Digs through all 4,294,967,296 numbers of a finished header. heard(cells, zeros) is told as it goes. -> { ms, best: { word, zeros, hash }, kind }. stop.now = true ends it. */
export async function digAgain(header, heard, stop = {}) {
  const v = new DataView(header.buffer, header.byteOffset), job = { mid: compress(IV, Array.from({ length: 16 }, (_, i) => v.getUint32(i * 4))), tail: [64, 68, 72].map((i) => v.getUint32(i)), k: 26 }, open = (kind) => new Promise((ok, no) => { const w = new Worker(new URL('./digger.js', import.meta.url), { type: 'module' }); w.onerror = () => no(new Error('no worker')); w.onmessage = ({ data: m }) => (m.t === 'open' ? ok(w) : no(new Error(m.why))); w.postMessage({ t: 'open', kind }); });
  let ws = [], kind = 'gpu'; try { if (!navigator.gpu || new URLSearchParams(location.search).has('cpu')) throw new Error('no WebGPU'); ws = [await open('gpu').catch(() => new Promise((q) => setTimeout(q, 700)).then(() => open('gpu')))]; } catch { kind = 'cpu'; ws = await Promise.all(Array.from({ length: Math.max(1, Math.min(16, (navigator.hardwareConcurrency || 4) - 1)) }, () => open('cpu'))); }
  let left = CELLS, best = null; const t = performance.now(); try { await new Promise((ok, no) => { const tick = setInterval(() => { if (stop.now) { clearInterval(tick); no(new Error('stopped')); } }, 100); ws.forEach((w, i) => { w.onmessage = ({ data: m }) => { if (m.t === 'fail') { clearInterval(tick); no(new Error(m.why)); } if (m.t !== 'dug') return; left -= m.cells.length; for (const x of m.hits) { const h = Uint8Array.from(header); new DataView(h.buffer).setUint32(76, x >>> 0); const d = sha256d(h), z = zerosOf(d); if (!best || z > best.zeros) best = { word: x >>> 0, zeros: z, hash: show(d) }; } heard(m.cells, m.zeros); if (left <= 0) { clearInterval(tick); ok(); } }; w.postMessage({ t: 'pace', pace: 1 });
      if (kind === 'gpu') w.postMessage({ t: 'job', gen: 1, bulk: true, job }); else { w.postMessage({ t: 'job', gen: 1, job }); const mine = []; for (let c = i; c < CELLS; c += ws.length) mine.push(c); w.postMessage({ t: 'hot', gen: 1, cells: Uint16Array.from(mine) }); } w.postMessage({ t: 'on', on: true }); }); }); } finally { ws.forEach((w) => w.terminate()); }
  return { ms: performance.now() - t, best, kind };
}

export function createDig(swarm = { id: 'house', name: 'Kabutoshi', btc: null }) {
  const ears = {}, emit = (t, d) => (ears[t] || []).forEach((f) => { try { f(d); } catch (e) { console.error(e); } }), fields = new Map(), bug = bugId(), bugBytes = Uint8Array.from(bug.match(/../g), (x) => parseInt(x, 16));
  let workers = [], kind = '', dead = false, lost = [], asks = 0, later = 0, gen = 0, roll = new DataView(rand(4).buffer).getUint32(0), k = 0, tipTimer = 0, starting = null, since = 0, ring = [], sending = 0, queue = [];
  const D = { on(t, f) { (ears[t] ||= []).push(f); return () => { ears[t] = ears[t].filter((x) => x !== f); }; }, bug, swarm, running: false, mode: 'light', kind: '', chip: '', rate: 0, hashes: 0, fields: 0, best: null, shares: [], work: 0, view: null, tip: null, k: 0, error: '' };
  const make = (forView) => { const t = D.tip, s = scriptOf(D.swarm.btc), job = jobOf({ height: t.next.height, prev: t.hash, time: Math.max(t.mintime||0,Math.floor(Date.now() / 1000)), bits: t.next.bits, script: s ? s.script : NOBODY, swarm: D.swarm.id, k, bug: bugBytes, roll: roll = (roll + 1) >>> 0 }); job.k = k; job.roll = roll; const f = { gen: ++gen, job, k, roll, height: t.next.height, prev: t.hash, zeros: forView ? new Uint8Array(CELLS).fill(NONE) : null, dug: 0, best: 0, view: forView }; fields.set(f.gen, f); return f; };
  const plain = (f) => ({ mid: f.job.mid, tail: f.job.tail, k: f.k }), all = (m) => workers.forEach((w) => w.postMessage(m));
  /** A new field for the screen: one number in the coinbase changes, and with it everything. */
  D.nextView = () => { if (D.view) { all({ t: 'drop', gen: D.view.gen }); fields.delete(D.view.gen); } D.view = make(true); all({ t: 'job', gen: D.view.gen, job: plain(D.view) }); emit('field', D.view); return D.view; };
  /** Every worker has whole fields of its own, and gets the next one before the last is dug through. */
  const nextBulk = (w) => { const f = make(false); w.postMessage({ t: 'job', gen: f.gen, job: plain(f), bulk: true }); };
  let turn = 0; D.ask = (cells) => { if (!D.running || !D.view || !cells.length || !workers.length) return; const m = Uint16Array.from(cells); if (workers.length === 1) workers[0].postMessage({ t: 'hot', gen: D.view.gen, cells: m }, [m.buffer]); else for (const c of m) workers[turn++ % lanes()].postMessage({ t: 'hot', gen: D.view.gen, cells: Uint16Array.of(c) }); };
  const wanted = () => { const secs = D.shares.length < 2 ? 10 : 40; return Math.max(26, Math.min(64, Math.floor(Math.log2(Math.max(1e6, D.rate || (kind === 'gpu' ? 3e8 : 8e6)) * secs)))); };
  function hit(f, word) {
    const h = Uint8Array.from(f.job.header); new DataView(h.buffer).setUint32(76, word >>> 0); const d = sha256d(h), z = zerosOf(d), at = { zeros: z, hash: show(d), cell: word >>> 16, view: f.view, gen: f.gen, height: f.height }; if (!D.best || z > D.best.zeros) { D.best = at; emit('best', at); } emit('hit', at);
    if (z < f.k || f.prev !== D.tip.hash) return; const share = { ...at, owner:D.swarm.id, k: f.k, work: 2 ** f.k, state: 'sent', at: Date.now(), header: hex(h), prev: f.prev, roll: f.roll, coinbase: hex(f.job.coinbase) }; if (numberOf(d) <= targetOf(D.tip.next.bits)) { share.block = hex(blockOf(h, f.job.coinbase)); emit('block', share); } D.shares.push(share); if (D.shares.length > 200) D.shares.shift(); queue.push(share); send(); emit('share', share);
  }
  /** One after another. The server works the hash out again and writes the work down. When it does not answer or has too much to do, the shares wait; they are worth something until the next block. */
  async function send() { if (sending) return; sending = 1; try { while (queue.length) { const s = queue[0]; let r = null, j = null; try { r = await fetch('/api/shares', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ swarm: s.owner, bug, k: s.k, roll: s.roll, header: s.header }), signal: AbortSignal.timeout(9000) }); j = await r.json(); } catch {}
      if (j?.ok) { s.state = 'counted'; if(s.owner===D.swarm.id){D.work = j.work; D.counted = j;} s.verdict = j.state; } else if (j?.error && r.status !== 429 && r.status < 500) { s.state = j.stale ? 'late' : 'refused'; s.why = j.error; if (j.stale) refresh(true).catch(() => {}); } else { s.tries = (s.tries || 0) + 1; if (s.tries === 3 && r?.status !== 429) { s.state = 'waits'; emit('checked', s); } await new Promise((q) => setTimeout(q, r?.status === 429 ? 12_000 : Math.min(30_000, 1500 * s.tries))); if (s.prev === D.tip.hash) continue; s.state = 'late'; } queue.shift(); emit('checked', s); } } finally { sending = 0; } }
  /** A new block on the chain: everything on the way is worth nothing now, all workers get new headers. */
  function restart() { fields.forEach((f) => all({ t: 'drop', gen: f.gen })); fields.clear(); D.k = k = wanted(); D.view = null; D.nextView(); workers.forEach(nextBulk); }
  /** How many zeros a share needs follows the speed. When the machine turns out to be much faster than it was taken for, the fields nobody watches begin again, or the server would drown in small shares. */
  function retune() { const n = wanted(); if (n < k + 2) return; D.k = k = n; fields.forEach((f, g) => { if (!f.view) { all({ t: 'drop', gen: g }); fields.delete(g); } }); workers.forEach(nextBulk); }
  async function refresh(force) { const was = D.tip?.hash, t = await readTip(force); if(!t.relay||t.direct||!scriptOf(D.swarm.btc)) throw Error('Bitcoin relay unavailable'); D.tip = t; emit('tip', t); if (was && was !== t.hash) { emit('chain', t); if (D.running) restart(); } return t; }
  D.refresh = refresh;
  const heard = (w) => ({ data: m }) => {
    if (m.t === 'low') { const n = wanted(); if (Math.abs(n - k) > 0) D.k = k = n; nextBulk(w); return; } if (m.t === 'fail') { D.error = m.why; if (kind === 'gpu' && workers.includes(w)) { closeAll(); lost = [...lost.filter((t) => performance.now() - t < 120e3), performance.now()]; if (lost.length > 3) dead = true; if (D.running) wake().then(() => { begin(); emit('state', D); }, () => D.stop()); } return; } if (m.t !== 'dug') return;
    const f = fields.get(m.gen), n = m.cells.length * PER; D.hashes += n; ring.push([performance.now(), n]); if (!f) return; f.dug += m.cells.length; if (f.dug >= CELLS && !f.view) { D.fields++; fields.delete(f.gen); all({ t: 'drop', gen: f.gen }); } if (f.zeros) for (let i = 0; i < m.cells.length; i++) f.zeros[m.cells[i]] = m.zeros[i]; for (const x of m.hits) hit(f, x); emit('dug', { field: f, cells: m.cells, zeros: m.zeros, hot: m.hot });
  };
  const closeAll = () => { workers.forEach((w) => w.terminate()); workers = []; };
  const one = (want) => new Promise((yes, no) => { const w = new Worker(new URL('./digger.js', import.meta.url), { type: 'module' }), not = (why) => { clearTimeout(t); w.terminate(); no(new Error(why)); }, t = setTimeout(() => not('no answer'), 20_000); w.onerror = (e) => not(e.message || 'the worker did not start'); w.onmessage = ({ data: m }) => { if (m.t !== 'open') return not(m.why); clearTimeout(t); w.onmessage = heard(w); w.onerror = null; D.chip = m.name; yes(w); }; w.postMessage({ t: 'open', kind: want }); });
  const able = () => !dead && !!navigator.gpu && !new URLSearchParams(location.search).has('cpu');
  /** The graphics card, or the processor when it does not answer. The card is asked again while the processor digs: right after a crash or a sleep a browser says for a while that there is none. */
  async function wake() {
    clearTimeout(later); asks = 0; if (!navigator.gpu) D.error = 'no WebGPU'; if (able()) try { workers = [await one('gpu')]; kind = D.kind = 'gpu'; D.error = ''; return; } catch (e) { refused(e); }
    workers = await Promise.all(Array.from({ length: Math.max(1, Math.min(16, (navigator.hardwareConcurrency || 4) - 1)) }, () => one('cpu'))); kind = D.kind = 'cpu'; askAgain();
  }
  const refused = (e) => { D.error = String(e.message || e); if (/software|too small/.test(D.error)) dead = true; };
  function askAgain() { clearTimeout(later); if (!able() || kind !== 'cpu') return; later = setTimeout(async () => { if (!D.running || kind !== 'cpu') return; const w = await one('gpu').catch((e) => (refused(e), null)); if (!w) return askAgain(); if (!D.running || kind !== 'cpu') return w.terminate(); closeAll(); workers = [w]; kind = D.kind = 'gpu'; D.error = ''; begin(); emit('state', D); }, Math.min(300e3, 1500 * 3 ** asks++)); }
  const lanes = () => (kind === 'gpu' ? 1 : Math.max(1, Math.round(workers.length * (D.mode === 'light' ? .25 : D.mode === 'steady' ? .55 : 1)))), setPace = () => { const n = lanes(), p = kind === 'gpu' ? PACE[D.mode] : D.mode === 'light' ? .6 : 1; workers.forEach((w, i) => { w.postMessage({ t: 'pace', pace: p }); w.postMessage({ t: 'on', on: D.running && i < n }); }); };
  const begin = () => { if (!D.running) return; since = performance.now(); ring = []; D.rate = 0; restart(); setPace(); };
  let clock = 0; const measure = () => { const t = performance.now(); ring = ring.filter((x) => t - x[0] < 4000); const span = Math.min(4000, t - since); D.rate = span > 300 ? ring.reduce((a, x) => a + x[1], 0) / (span / 1000) : 0; if (t - since > 5000) retune(); emit('rate', D.rate); };
  D.start = (mode = D.mode) => starting ||= (async () => { D.mode = mode; D.error = ''; try { await refresh(); if (!workers.length) await wake(); D.running = true; if (kind === 'cpu') { asks = 0; askAgain(); } begin(); clearInterval(clock); clock = setInterval(measure, 500); clearInterval(tipTimer); tipTimer = setInterval(() => refresh().catch(() => {D.stop();emit("offline")}), 12_000); emit('state', D); return D; } finally { starting = null; } })();
  D.stop = () => { D.running = false; workers.forEach((w) => w.postMessage({ t: 'on', on: false })); clearInterval(clock); clearInterval(tipTimer); clearTimeout(later); D.rate = 0; emit('rate', 0); emit('state', D); };
  /** Stands still for a moment and goes on where it was. */
  D.pause = (v) => { if (!D.running) return; if (v) workers.forEach((w) => w.postMessage({ t: 'on', on: false })); else setPace(); };
  D.setMode = (m) => { D.mode = m; if (D.running) setPace(); emit('state', D); }; D.setSwarm = (s) => { D.swarm = s; D.shares = []; D.work = 0; D.best = null; if (D.running) restart(); emit('state', D); };
  return D;
}

// ---------- numbers, as a person says them ----------
const UNIT = [[1e21, 'ZH'], [1e18, 'EH'], [1e15, 'PH'], [1e12, 'TH'], [1e9, 'GH'], [1e6, 'MH'], [1e3, 'kH'], [1, 'H']];
export const rateText = (r) => { if (!r) return '0 H/s'; const [u, n] = UNIT.find(([x]) => r >= x) || [1, 'H'], v = r / u; return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)}\u00a0${n}/s`; };
export const workText = (w) => { if (!w) return '0'; const [u, n] = [[1e24, 'septillion'], [1e21, 'sextillion'], [1e18, 'quintillion'], [1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand'], [1, '']].find(([x]) => w >= x) || [1, '']; const v = w / u; return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)}${n ? '\u00a0' + n : ''}`; };
export const count = (n) => Math.round(n).toLocaleString('en-US');
