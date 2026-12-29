// A worker that digs. One of them drives the graphics card, or a few of them share the processor. It gets two kinds of work: the blocks a beetle on the screen has just reached, which come first,
// and whole fields that nobody watches. It is told how much of its time it may use, and it keeps every step short, so the screen stays smooth next to it.
import { wgsl, wasm, inputsOf, maskOf, swap } from './ssa.js';
const jobs = new Map(); let hot = [], bulk = [], pace = .15, on = false, kind = '', looping = false, waits = []; const now = () => performance.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), say = (m, t) => postMessage(m, t || []), idle = () => new Promise((r) => waits.push(r)), stir = () => { const w = waits; waits = []; w.forEach((f) => f()); };
const MARK = 26, CELLS = 65536; // hashes with this many zeros are told one by one, everything below only as the best of its block

onmessage = async ({ data: m }) => {
  if (m.t === 'open') { try { kind = m.kind; if (kind === 'gpu') await openGpu(); else await openCpu(); say({ t: 'open', kind, name: kind === 'gpu' ? gpu.name : 'simd' }); } catch (e) { say({ t: 'fail', kind, why: String(e?.message || e) }); } }
  if (m.t === 'job') { jobs.set(m.gen, { gen: m.gen, in: inputsOf(m.job), mark: Math.min(m.job.k, MARK) }); if (m.bulk) bulk.push({ gen: m.gen, at: 0, asked: false }); stir(); }
  if (m.t === 'hot') { hot.push({ gen: m.gen, cells: m.cells, at: 0 }); stir(); } if (m.t === 'drop') { jobs.delete(m.gen); hot = hot.filter((h) => h.gen !== m.gen); bulk = bulk.filter((b) => b.gen !== m.gen); } if (m.t === 'pace') { pace = m.pace; stir(); }
  if (m.t === 'on') { on = m.on; stir(); if (on && !looping) { looping = true; (kind === 'gpu' ? loopGpu : loopCpu)().catch((e) => { looping = false; say({ t: 'fail', kind, why: String(e?.message || e) }); }); } }
};
/** The next blocks a beetle waits for, and the next ones of a whole field. Each is of one field: { job, cells, hot } or null. */
function takeHot(n) { let job = null; const out = []; while (hot.length && out.length < n) { const h = hot[0], j = jobs.get(h.gen); if (!j || h.at >= h.cells.length) { hot.shift(); continue; } if (job && job !== j) break; job = j; for (const c of h.cells.subarray(h.at, h.at + n - out.length)) out.push(c), h.at++; } return job ? { job, cells: Uint16Array.from(out), hot: true } : null; }
function takeBulk(n) { while (bulk.length) { const b = bulk[0], j = jobs.get(b.gen); if (!j || b.at >= CELLS) { bulk.shift(); continue; } const cells = new Uint16Array(Math.min(n, CELLS - b.at)); for (let i = 0; i < cells.length; i++) cells[i] = b.at++; if (!b.asked && CELLS - b.at < n * 8) { b.asked = true; say({ t: 'low' }); } return { job: j, cells, hot: false }; } return null; }
const tell = (w, zeros, hits) => say({ t: 'dug', gen: w.job.gen, hot: w.hot, cells: w.cells, zeros, hits }, [w.cells.buffer, zeros.buffer]);

// ---------- graphics card ----------
let gpu = null;
async function openGpu() {
  const ad = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!ad) throw new Error('no graphics card for this'); const info = ad.info || {}; if (info.isFallbackAdapter || ad.isFallbackAdapter || /swiftshader|basic render|llvmpipe/i.test((info.description || '') + (info.device || '') + (info.vendor || ''))) throw new Error('only a software graphics card'); if (ad.limits.maxComputeInvocationsPerWorkgroup < 256 || ad.limits.maxComputeWorkgroupSizeX < 256) throw new Error('groups are too small');
  const told = ad.features.has('timestamp-query'), dev = await ad.requestDevice(told ? { requiredFeatures: ['timestamp-query'] } : {}), mod = dev.createShaderModule({ code: wgsl() }), pipe = await dev.createComputePipelineAsync({ layout: 'auto', compute: { module: mod, entryPoint: 'dig' } }), MAX = 1024, size = 128 * 4 + MAX * 4, U = GPUBufferUsage;
  const part = () => { const uni = dev.createBuffer({ size: 96, usage: U.UNIFORM | U.COPY_DST }), cells = dev.createBuffer({ size: MAX * 4, usage: U.STORAGE | U.COPY_DST }), out = dev.createBuffer({ size, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST }); return { uni, cells, out, bind: dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [uni, cells, out].map((buffer, binding) => ({ binding, resource: { buffer } })) }) }; }, slots = Array.from({ length: 3 }, () => ({ parts: [part(), part()], back: dev.createBuffer({ size: size * 2 + 16, usage: U.MAP_READ | U.COPY_DST }), ...(told ? { q: dev.createQuerySet({ type: 'timestamp', count: 2 }), at: dev.createBuffer({ size: 16, usage: U.QUERY_RESOLVE | U.COPY_SRC }) } : {}) }));
  dev.lost.then((i) => { if (gpu && i.reason !== 'destroyed') { gpu = null; say({ t: 'fail', kind: 'gpu', why: 'the graphics card went away' }); } }); gpu = { dev, pipe, slots, MAX, size, perMs: 1, name: [info.vendor, info.architecture].filter(Boolean).join(' ') };
}
/** One step: up to two pieces of work in one go. -> { ms: there and back, card: what the card itself says it took, 0 when it does not tell } */
async function runGpu(slot, works) {
  const { dev, pipe, size } = gpu, e = dev.createCommandEncoder(); works.forEach((w, i) => { const s = slot.parts[i], u = new Uint32Array(24); u.set(w.job.in); u[20] = w.job.mark; dev.queue.writeBuffer(s.uni, 0, u); dev.queue.writeBuffer(s.cells, 0, Uint32Array.from(w.cells)); e.clearBuffer(s.out); });
  const p = e.beginComputePass(slot.q ? { timestampWrites: { querySet: slot.q, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } } : {}); p.setPipeline(pipe); works.forEach((w, i) => { p.setBindGroup(0, slot.parts[i].bind); p.dispatchWorkgroups(w.cells.length); }); p.end(); works.forEach((w, i) => e.copyBufferToBuffer(slot.parts[i].out, 0, slot.back, i * size, size)); if (slot.q) { e.resolveQuerySet(slot.q, 0, 2, slot.at, 0); e.copyBufferToBuffer(slot.at, 0, slot.back, size * 2, 16); } const t = now(); dev.queue.submit([e.finish()]);
  await slot.back.mapAsync(GPUMapMode.READ); const ms = now() - t, raw = slot.back.getMappedRange().slice(0), all = new Uint32Array(raw, 0, size * works.length / 4), q = slot.q ? new BigUint64Array(raw, size * 2, 2) : null, card = q && q[1] > q[0] ? Math.min(ms, Number(q[1] - q[0]) / 1e6) : 0; slot.back.unmap();
  works.forEach((w, i) => { const r = all.subarray(i * size / 4, (i + 1) * size / 4), zeros = new Uint8Array(w.cells.length); for (let j = 0; j < zeros.length; j++) zeros[j] = r[128 + j]; tell(w, zeros, Array.from(r.subarray(2, 2 + Math.min(126, r[0])))); }); return { ms, card };
}
async function loopGpu() {
  // How many blocks a millisecond digs. A card that tells the time is asked after every step; for the others it is the way there and back with one block, taken off a step that is long enough to tell, and that is done again now and then.
  // fill: so many blocks run side by side on this card, and fewer take just as long. A step is never smaller, also not when the card has slowed down because it has little to do.
  let way = 1e9, n = 1, tries = 0, known = false, top = 0, fill = 1, was = 0, big = 0, asked = 0, free = 0;
  const one = async (slot, first) => { while (gpu) {
      if (!on || (!first && (pace < 1 || !known))) { if (first) await idle(); else await sleep(100); continue; }
      const full = pace >= 1, look = known && !full && !slot.q && now() - asked > 20000, size = !known ? n : Math.min(gpu.MAX, Math.max(fill, Math.round(full ? big : gpu.perMs * (look ? 7 : pace > .3 ? 2 : 1.2)))), a = takeHot(size), b = takeBulk(Math.max(1, size - (a?.cells.length || 0))), works = [a, b].filter(Boolean); if (!works.length) { if (first) await idle(); else await sleep(20); continue; }
      const count = works.reduce((x, w) => x + w.cells.length, 0), t = now(), { ms, card } = await runGpu(slot, works); if (!gpu) return; way = Math.min(known ? way * 1.002 : way, ms); const took = card || Math.max(.25, ms - way), v = count / took;
      if (!known) { if (n === 1) { if (++tries > 3) { was = 1 / took; n = 4; } } else if (n < 512 && (card ? v > was * 1.35 && took < 25 : took < 5)) { if (card || ms < way * 1.3) fill = n; was = v; n *= 2; } else { gpu.perMs = top = card ? Math.max(v, was) : v; big = Math.max(fill, gpu.perMs * 3); known = true; asked = now(); } }
      else if (full) { if (ms > 30) big = Math.max(fill, big * .92); else if (ms < 8) big = Math.min(gpu.MAX, big * 1.02 + 1); }
      else if (card) gpu.perMs += (v - gpu.perMs) * .1; else if (look) { gpu.perMs = top = v; asked = now(); } else if (count > gpu.perMs * .5) gpu.perMs += (Math.min(v, top) - gpu.perMs) * .05;
      // it may use its part of the time and no more: a step that took one millisecond at a seventh is followed by six without any. One that took four times as long as it should have waited for somebody else
      if (!full) { free = Math.max(free, t - 6) + (known ? Math.min(card || 1e9, (card ? 4 : 1) * count / gpu.perMs) : took) / pace; const rest = free - now(); if (rest > .3) await sleep(rest); } } };
  await Promise.all(gpu.slots.map((s, i) => one(s, i === 0)));
}

// ---------- processor ----------
let cpu = null;
async function openCpu() { const mem = new WebAssembly.Memory({ initial: 1 }), c = { best: 0, hits: [], mark: MARK, mem }; const { exports } = await WebAssembly.instantiate(await WebAssembly.compile(wasm()), { e: { mem, hit: (n, w) => { const z = Math.clz32(swap(w >>> 0)); if (z > c.best) c.best = z; if (z >= c.mark) c.hits.push(n >>> 0); return maskOf(Math.min(c.best + 1, c.mark)) | 0; } } }); c.dig = exports.dig; cpu = c; }
async function loopCpu() {
  for (;;) { if (!on) { await idle(); continue; } const t = now(); let any = false; while (now() - t < 22) { const w = takeHot(1) || takeBulk(1); if (!w) break; any = true; new Uint32Array(cpu.mem.buffer).set(w.job.in); cpu.mark = w.job.mark; cpu.hits = []; cpu.best = 0; cpu.dig(w.cells[0], maskOf(1) | 0); tell(w, Uint8Array.of(cpu.best), cpu.hits); }
    if (!any) { await idle(); continue; } await sleep(pace >= 1 ? 0 : Math.max(1, (now() - t) * (1 / pace - 1))); }
}
