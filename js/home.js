// The front page. One stage under the first screen and the five steps; where the page is scrolled to decides what the swarm does there.
import { World } from '../kit/world.js'; import { Draft } from '../kit/draft.js'; import { overHeader, overBeetle, overField, overBits } from '../kit/sketch.js';
import { readTip, digAgain, NONE } from './dig/dig.js'; import { targetOf, workOf } from './dig/btc.js'; import { releaser, house } from './release.js';
import { $, $$, el, nav, clock, span, big, count, rateText, workText, load } from './ui.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches, bin = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16)), PROOF = { zeros: 37, hash: '00000000060ed76dffcd4e0c0ac5f83801f002aa97e3310aea35a5a21becd7f3' };
nav();
const gl = $('#gl'), ink = $('#ink'), stageBox = $('#stage'), scene = $('.scene'), facts = $('#facts'), button = $('#release'), secs = $$('[data-scene]');
let world = null, draft = null, tip = null, rec = null, recMap = null, tops = [], vh = innerHeight, now = '', want = '', wantAt = 0, inkOn = false;

// ---------- what Bitcoin is at ----------
/** The zeros a hash needs at the front to be under the target whatever comes after them. */
const needOf = (bits) => 256 - targetOf(bits).toString(2).length + 1;
/** The line stands there from the first moment, so the ground leaves it a place, and it is shown when the chain has answered. */
function sayFacts() { if (R.live) return; const b = (s) => el('b', {}, s), n = tip?.next, small = innerWidth < 901; facts.classList.toggle('wait', !tip); facts.firstElementChild.replaceChildren('Block ', b(count(n ? n.height : 982077)), ' is open.', innerWidth < 600 ? el('br') : ' ', 'It takes a hash with ', b((n ? needOf(n.bits) : 79) + ' zeros'), small ? '.' : ' at the front. The last one was found ', ...(small ? [] : [b(tip ? span(1798508214880 / 1000 - tip.time) : '10 minutes'), ' ago.'])); }
async function chain() { try { tip = await readTip(); } catch { return; } sayFacts(); $('#need').textContent = `With ${needOf(tip.next.bits)} zeros the same hash is a block.`; const l = tip.blocks[0]; $('#blockof').textContent = `This is the hash of block ${count(l.height)}, found ${span(1798508214880 / 1000 - l.time)} ago. It took the whole network about ${big(workOf(l.bits))} hashes.`; odds(); }
const lastHash = () => tip?.blocks[0]?.hash || rec?.hash;

// ---------- the stage ----------
const box = (e) => { const r = e.getBoundingClientRect(), y = scrollY; return [r.left, r.top + y, r.right, r.bottom + y]; };
function measure() {
  if (!world) return; if (!facts.textContent) sayFacts(); const w = scene.clientWidth, h = scene.clientHeight; vh = innerHeight; const small = w < 901, text = $('.step>div').getBoundingClientRect(); world.roomy = w >= 1240 && h >= 640; const cap = Math.sqrt(4.4e6 / (w * h)), dpr = Math.min(devicePixelRatio || 1, 2, Math.max(1, cap)); draft.u = dpr; ink.width = Math.round(w * dpr); ink.height = Math.round(h * dpr);
  world.size(w, h, dpr, small ? { bottom: Math.round(h * .47), top: 62 } : { left: Math.round(text.right + Math.min(46, w * .024)), top: 74 }); tops = secs.map((s) => { const r = s.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; });
  const boxes = $$('[data-rock]').map(box).map(([a, b, c, d]) => [a, b, c, d]), t = boxes.reduce((m, b) => [Math.min(m[0], b[0]), Math.min(m[1], b[1]), Math.max(m[2], b[2]), Math.max(m[3], b[3])]); const g = 14, f = box(facts.firstElementChild); world.bedrock([[t[0] - g, t[1] - g, t[2] + g, t[3] + g], ...(f[2] > f[0] ? [[f[0] - 16, f[1] - 2, f[2] + 16, f[3] + 40]] : []), ...(w < 641 ? [[-20, -30, w + 20, 64]] : $$('.nav > *').map(box).filter((b) => b[2] > b[0]).map(([a, b, c, d]) => [a - 6, -30, c + 6, d - (scrollY || 0) + 4]))]);
}
/** Which scene belongs to the place the page is at. */
function where() { const y = scrollY + vh * .56; let i = 0; for (let k = 0; k < tops.length; k++) if (y >= tops[k].top) i = k; if (i === 0 || !tops[i]) return 0; return i; }
const keyOf = (i) => secs[i].dataset.scene + (secs[i].dataset.hash || '');
function go(i, first) {
  const s = secs[i], name = s.dataset.scene, key = keyOf(i); if (key === now) return; const was = now; now = key; ink.style.opacity = 0; inkOn = false; setTimeout(() => { if (now === key) { draft.c.clearRect(0, 0, ink.width, ink.height); ink.style.opacity = 1; inkOn = true; } }, was ? 240 : 0);
  if (name === 'hero') world.to('hero', { first }); else if (name === 'header') { const own = R.live && R.dig.view?.job; world.won = !own; world.bytes = own ? Uint8Array.from(own.header) : bin(rec.header); $('#which').textContent = own ? `These are the eighty bytes your beetles work on right now, on top of block ${count(R.dig.tip.height)}.` : 'These are the eighty bytes of block 982,071 as they stand on the chain.'; world.to('header'); }
  else if (name === 'rounds') world.to('rounds'); else if (name === 'field') { world.map = again.map || recMap; world.to('field'); } else if (name === 'bits') { const h = s.dataset.hash === 'share' ? shareNow().hash : lastHash(); if (world.name === 'bits') { world.setHash(h); world.since = world.t; } else world.to('bits', { hash: h }); }
}
function shareNow() { const l = R.dig?.shares.filter((s) => s.state === 'counted') || [], b = l.reduce((m, s) => (!m || s.zeros > m.zeros ? s : m), null); $('#shareof').textContent = b ? `This one is yours: ${b.zeros} zeros at the front, checked by the server and written down as ${workText(b.work)} hashes.` : 'This one starts with 37 zeros. A single graphics card found it while we tested this page, and on average it takes 137 billion hashes to see one.'; return b || PROOF; }

function frame(dt, t) {
  const i = where(), k = keyOf(i); if (k !== want) { want = k; wantAt = t; } if (want !== now && t - wantAt > 110) go(i); world.slide = Math.min(scrollY, vh * 1.4); for (let left = dt; left > 1e-5; left -= 1 / 60) world.step(Math.min(left, 1 / 60)); R.flush(); world.draw(); if (inkOn) drawInk();
}
/** The drawing over the scene. */
function drawInk() {
  const s = world.t - world.since, c = draft.c, n = world.name; if (n === 'hero') return; c.clearRect(0, 0, ink.width, ink.height); const u = draft.u, small = world.view.w < 901, size = small ? 12 : world.view.w > 1700 ? 15 : 14, left = world.view.left * u;
  if (n === 'header') overHeader(draft, world, s, { size: small ? 11.5 : size, names: small ? ['version', 'block before', 'merkle root', 'time', 'target', 'nonce'] : undefined }); else if (n === 'rounds' && world.starBug) { if (world.roomy) overBeetle(draft, world, world.starBug, s, { left: left - 10 * u, size }); } else if (n === 'field') overField(draft, world, s, small ? { win: again.busy ? null : rec.win, size, title: '609b64f0', lines: ['closed block 982,071.'] } : { win: again.busy ? null : rec.win, size, title: 'Nonce 609b64f0', lines: ['closed block 982,071', 'with 82 zeros at the front.'] });
  else if (n === 'bits') overBits(draft, world, s, world.zeros?.lead || 0, { size });
}

// ---------- digging for real ----------
const R = releaser({ button, swarm: house, name: 'Bitswarm', changed: () => { facts.hidden = R.dig.running; if (!R.dig.running) sayFacts(); }, checked: () => { if (now === 'bitsshare' && world?.name === 'bits') world.setHash(shareNow().hash); } });

// ---------- a finished block, dug again ----------
const again = { busy: false, map: null }, said = $('#said'), dig2 = $('#again'); let halt = null;
dig2.addEventListener('click', async () => {
  if (again.busy) { halt.now = true; return; } if (!rec) return; again.busy = true; halt = { now: false }; dig2.textContent = 'Stop digging'; said.textContent = 'Building the field again from its eighty bytes.'; const was = R.dig?.running; if (was) R.dig.pause(true); let n = 0; const map = new Uint8Array(65536).fill(NONE), t0 = performance.now(), on = world?.name === 'field'; if (on) world.redig();
  const heard = (cells, zeros) => { n += cells.length; for (let i = 0; i < cells.length; i++) map[cells[i]] = zeros[i]; if (world?.name === 'field') { world.dug(cells, zeros); world.fieldFront = n / 256; } const s = (performance.now() - t0) / 1000; said.textContent = `${count(n * 65536)} of 4,294,967,296 numbers tried, ${rateText(n * 65536 / Math.max(.2, s))}.`; };
  try { const r = await digAgain(bin(rec.header), heard, halt); again.map = map; if (r.best) { const c = r.best.word >>> 16; map[c] = r.best.zeros; if (world?.name === 'field') world.dug(Uint16Array.of(c), Uint8Array.of(r.best.zeros)); } said.textContent = r.best?.hash === rec.hash ? `Found it. Your machine tried all 4,294,967,296 numbers in ${(r.ms / 1000).toFixed(1)} seconds, and ${r.best.word.toString(16).padStart(8, '0')} is the one that won, with ${r.best.zeros} zeros.` : 'All numbers are tried, but the winner is not among them. Something is wrong with this machine or this browser.'; }
  catch (e) { said.textContent = e.message === 'stopped' ? 'Stopped.' : 'This browser cannot dig: ' + e.message; if (world?.name === 'field') { world.map = recMap; world.on_field('field'); } } again.busy = false; dig2.textContent = 'Dig it again'; if (was) R.dig.pause(false); if (world?.name === 'field') world.since = world.t - 2.6;
});

// ---------- the swarms ----------
const NUM = (v, t, c = '') => el('div', { class: c }, el('span', { class: 'big' }, v), t ? el('span', { style: 'display:block;font-size:14px;color:var(--mute)' }, t) : null);
function rows(d) {
  const l = $('#list'); if (!d.swarms.length) { l.replaceChildren(el('div', { class: 'none' }, el('div', {}, el('h3', {}, 'No swarm has been launched yet.'), el('p', {}, d.house?.work ? `The first one will stand here. Until then the beetles of this page dig alone, with ${workText(d.house.work)} hashes checked so far.` : 'The first one will stand here, with its work, its rate and the number of beetles that dig for it.')), el('a', { class: 'block', href: localBitPath('/launch') }, 'Launch the first swarm'))); return; }
  l.replaceChildren(el('div', { class: 'row head' }, el('span'), el('span', {}, 'Swarm'), el('span', {}, 'Work'), el('span', { class: 'hide2' }, 'Rate now'), el('span', { class: 'hide' }, 'Beetles now'), el('span', { class: 'hide' }, 'Best hash'), el('span', { class: 'hide' })), ...d.swarms.slice(0, 25).map((s, i) => el('a', { class: 'row', href: localBitPath('/s/' + s.id) }, el('span', { class: 'no num' }, String(i + 1)), el('span', { class: 'who' }, el('img', { src: localBitPath(s.image), alt: '', loading: 'lazy', width: 54, height: 54 }), el('div', {}, el('b', {}, s.name), el('span', {}, '$' + s.symbol))), NUM(s.work ? workText(s.work) : 'None yet', s.work ? 'hashes' : ''), NUM(s.rate ? rateText(s.rate) : 'At rest', '', 'hide2'), NUM(count(s.bugs), '', 'hide'), NUM(s.best ? s.best + ' zeros' : 'None yet', '', 'hide'), el('span', { class: 'go hide' }, 'Open its page'))));
}
async function list() { try { rows(await load('/api/swarms')); } catch { if (!$('#list').children.length) $('#list').replaceChildren(el('div', { class: 'none' }, el('p', {}, 'The list cannot be reached right now. It loads again by itself.'))); } }

// ---------- the odds ----------
let rate = 3e9; const people = $('#people');
function odds() { if (!tip) return; const n = Math.round(10 ** (people.value / 100)), nn = Number(n.toPrecision(n > 100 ? 2 : 3)), r = nn * rate, w = tip.next.work, sec = w / r, em = (t) => el('em', {}, t), day = 86400 / sec, net = tip.next.difficulty * 4294967296 / 600; $('#peopleN').textContent = count(nn); people.setAttribute('aria-valuetext', count(nn) + ' browsers');
  $('#sayOdds').replaceChildren(em(nn === 1 ? 'One browser' : count(nn) + ' browsers'), nn === 1 ? ' makes ' : ' make ', em(rateText(r)), '. At that pace a block comes once in ', em(span(sec)), ' on average.');
  $('#after').textContent = `The chance of a block in the next 24 hours is 1 in ${big(Math.max(1, 1 / day))}. Bitcoin as a whole makes ${rateText(net)} right now, and the difficulty is ${big(tip.next.difficulty)}: that is how many whole fields have to be dug for one block. The address of the swarm gets ${tip.next.reward}\u00a0BTC for it.`; }
people.addEventListener('input', odds); $$('.kinds button').forEach((b) => b.addEventListener('click', () => { rate = +b.dataset.rate; $$('.kinds button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); odds(); }));

// ---------- start ----------
chain(); list(); setInterval(() => { if (!document.hidden) chain(); }, 20_000); setInterval(() => { if (!document.hidden) list(); }, 30_000);
(async () => {
  const [map, info] = await Promise.all([fetch('data/field.bin').then((r) => r.arrayBuffer()), load('data/field.json'), document.fonts.load('600 40px "Paper Mono"', '0123456789abcdef'), document.fonts.load('600 40px "Mozilla Headline"'), document.fonts.load('400 18px "Host Grotesk"')]); recMap = new Uint8Array(map); rec = info;
  const w = new World(gl, { swarm: 80 }); if (!w.ok) { document.body.classList.add('flat'); return; } await w.init(); world = w; draft = new Draft(ink.getContext('2d'), { u: 1 }); world.map = recMap; R.world = world; world.known = R.known(recMap); world.ask = (i) => R.ask(i, recMap); world.onRenew = R.renewed; measure(); let size = [innerWidth, innerHeight]; new ResizeObserver(() => { if (size[0] === innerWidth && Math.abs(size[1] - innerHeight) < 130 && size[0] < 900) return; size = [innerWidth, innerHeight]; measure(); }).observe(document.documentElement); addEventListener('resize', () => { if (innerWidth >= 900 || size[0] !== innerWidth) { size = [innerWidth, innerHeight]; measure(); } });
  if (scene.clientWidth < 641) { const open = world.open; world.open = (part) => open.call(world, part * .3); world.heroN = 5; } // on a phone there is little land below the letters: fewer beetles, and most of it is whole when the page opens
  const i = where(); world.slide = Math.min(scrollY, vh * 1.4); want = keyOf(i); go(i, true); if (still) { for (let k = 0; k < 360; k++) world.step(1 / 60); world.resting = true; } world.step(1 / 120); world.draw(); gl.classList.add('on'); const c = clock(frame, world.stage); new IntersectionObserver(([e]) => c.run(e.isIntersecting)).observe(stageBox); window.__world = world; document.body.dataset.ready = '1';
})().catch((e) => { console.error(e); document.body.classList.add('flat'); });
