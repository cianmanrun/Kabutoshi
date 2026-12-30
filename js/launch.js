import { keys, families, tagged, icon as markURL, ready } from './models.js';
// The launch page: the form on the left, the beetle this coin will have on the right. Its shell is read off the hash of the name while it is typed. The launcher itself (live/launch.js: wallets, Solana, pump.fun) is loaded after the page has been drawn.
import { World } from '../kit/world.js'; import { Draft } from '../kit/draft.js'; import { overPortrait } from '../kit/sketch.js'; import { nameShell, nameHex, houseShell, flat } from './shell.js'; import { scriptOf, targetOf } from './dig/btc.js'; import { readTip } from './dig/dig.js'; import { $, $$, el as mk, nav, clock, count } from './ui.js';
const D = document, el = (k) => D.getElementById(k), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), short = (a, n = 4) => a.slice(0, n) + '…' + a.slice(-4), bytes = (s) => new TextEncoder().encode(s).length;
const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)), CALM = matchMedia('(prefers-reduced-motion: reduce)');
const form = el('form'), done = el('done'), say = el('say'), go = el('go'), dlg = el('pick'), home = say.parentNode;
const TEXT = ['name', 'tick', 'btc', 'desc', 'x', 'tg', 'web'], BUYS = [0, .1, .5, 1, 'own'], KEEP = 'kabutoshi.form', LAST = 'kabutoshi.last';
/* own = the picture is one the visitor gave, sum = the amount typed for a first buy */
const S = { model: 'claude', name: '', tick: '', btc: '', desc: '', x: '', tg: '', web: '', buy: 0, sum: '', img: '', own: false };
const shelf = (f) => { try { return f(); } catch { return { getItem: () => null, setItem() {}, removeItem() {} }; } }, SS = shelf(() => sessionStorage), LS = shelf(() => localStorage);
const store = (s, k, v) => { try { if (v === undefined) return JSON.parse(s.getItem(k) || 'null'); if (v === null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch { /* no storage: the page works, it only forgets */ } return null; };
let C = null, WA = null, cfg = { cost: .0031, costBuy: .0046, open: false }, busy = false, stage = '', unsure = null, ownImg = null, world = null, draft = null, tip = null, paysAt = null;
const nm = () => S.name.trim(), tk = () => S.tick.trim().replace(/^\$+/, '').toUpperCase(), buy = () => (S.buy === 'own' ? Number(String(S.sum).replace(',', '.')) || 0 : S.buy), btcOf = () => scriptOf(S.btc.trim()), shellNow = () => tagged((nm() ? nameShell(nm()) : houseShell()).slice(),S.model);
nav();

/* ---------- the beetle next to the form ---------- */
async function scene() {
  await D.fonts.load('600 40px "Paper Mono"', '0a'); const w = new World(el('gl'), { swarm: 10, ground: [64, 56] }); if (!w.ok) return; await w.init(); world = w; draft = new Draft(el('ink').getContext('2d')); w.stage.shell(1, shellNow()); w.bugs.forEach((b) => { b.shell = 1; }); fit(); w.to('portrait'); for (let step=0; step<74; step++) w.step(1/60); w.draw(); el('gl').classList.add('on'); picture();
  addEventListener('resize', fit); const c = clock((dt) => { for (let l = dt; l > 1e-5; l -= 1 / 60) w.step(Math.min(l, 1 / 60)); w.draw(); ink(); }, w.stage); new IntersectionObserver(([e]) => c.run(e.isIntersecting)).observe($('.view')); window.__world = w; if (CALM.matches) for (let i = 0; i < 300; i++) w.step(1 / 60);
}
function fit() { if (!world) return; const v = $('.view'), w = v.clientWidth, h = v.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(4.4e6 / (w * h)))), wide = innerWidth > 1100; draft.u = dpr; const c = el('ink'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); world.roomy = wide && w > 1240; world.size(w, h, dpr, wide ? { left: Math.round($('.side form').getBoundingClientRect().right || $('.side').getBoundingClientRect().right) + 40, top: 74 } : {}); }
function ink() {
  const w = world, c = draft.c, u = draft.u; c.clearRect(0, 0, c.canvas.width, c.canvas.height); if (w.name !== 'portrait' || !w.roomy) return; const name = nm() || 'Kabutoshi', h = nm() ? nameHex(name) : '', a = btcOf(), need = tip ? 256 - targetOf(tip.next.bits).toString(2).length + 1 : 0;
  overPortrait(draft, w, w.starBug, w.t - w.since, { left: w.view.left * u, size: w.view.w > 1700 ? 15 : 14, words: { hash: ['AI scheduler',families[S.model]+' swarm.'], pays: a ? [`Pays the ${tip?.next.reward ?? 3.125} BTC`, 'of every block to', short(a.address, 8)] : null, paysAt, bits: need ? [`Block ${count(tip.next.height)} needs`, `${need} zeros at the front.`] : null } });
}

/* ---------- the picture: the coin's own beetle from above, until the visitor gives one ---------- */
function drawn(n = 1000) { const c = mk('canvas'); if (world) return world.snap(n, shellNow()); c.width = c.height = n; return flat(c, shellNow()).toDataURL('image/png'); }
let picTimer = 0; function picture(wait = 0) { clearTimeout(picTimer); picTimer = setTimeout(async () => { const c = el('picArt'), x = c.getContext('2d'); let i = S.own ? ownImg : null; if (!i) try { i = await load(drawn(720)); } catch { return; } x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); }, wait); }
/* a picture as pump.fun wants it: square, at most 1000 pixels, small enough to travel. An animated GIF stays what it is */
const MAX = 1400000, size = (u) => Math.floor((u.length - u.indexOf(',') - 1) * .75), no = (m) => Object.assign(new Error(m), { code: 'input', f: 'img' });
const asUrl = (b) => new Promise((y, n) => { const r = new FileReader(); r.onload = () => y(r.result); r.onerror = () => n(no('This picture cannot be read. Try another file.')); r.readAsDataURL(b); }), load = (src) => new Promise((y, n) => { const i = new Image(); i.onload = () => y(i); i.onerror = () => n(no('This picture cannot be read. Try another file.')); i.src = src; });
async function shrink(file) {
  if (!file || (file.type && !/^image\//.test(file.type))) throw no('That is not a picture. Use a PNG, JPG, WebP or GIF.'); const raw = URL.createObjectURL(file);
  try {
    const img = await load(raw), w = img.naturalWidth || 800, h = img.naturalHeight || 800, s = Math.min(w, h); if (s < 64) throw no(`This picture is only ${w} by ${h} pixels. Use a bigger one.`);
    if (file.type === 'image/gif') { if (file.size > MAX) throw no('This GIF is bigger than 1.4 MB. Use a smaller one.'); const u = await asUrl(file); return { url: u, img: await load(u) }; }
    for (const n of [Math.min(1000, s), 720, 512]) { const v = mk('canvas'); v.width = v.height = Math.min(n, 1000); const x = v.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, v.width, v.height); const p = x.getImageData(0, 0, v.width, v.height).data; let clear = false; for (let i = 3; i < p.length; i += 28) if (p[i] < 250) { clear = true; break; } const u = clear ? v.toDataURL('image/png') : v.toDataURL('image/jpeg', .9); if (size(u) <= MAX) return { url: u, img: await load(u) }; }
    throw no('This picture is too big. Use a smaller one.');
  } finally { URL.revokeObjectURL(raw); }
}
async function take(f) { if (!f || busy || form.hidden) return; try { const p = await shrink(f); S.img = p.url; ownImg = p.img; S.own = true; note(''); paint(); picture(); keep(); } catch (e) { note(esc(e.message), 'img'); } }
el('pic').onchange = (e) => take(e.target.files[0]); const drop = el('drop'), files = (e) => [...((e.dataTransfer || {}).types || [])].includes('Files');
for (const t of ['dragenter', 'dragover']) addEventListener(t, (e) => { if (!files(e)) return; e.preventDefault(); drop.classList.add('over'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) drop.classList.remove('over'); }); addEventListener('drop', (e) => { if (!files(e)) return; e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); });
addEventListener('paste', (e) => { const f = [...((e.clipboardData || {}).files || [])].find((x) => /^image\//.test(x.type)); if (f) { e.preventDefault(); take(f); } });

/* ---------- the form ---------- */
el('buy').innerHTML = BUYS.map((v) => `<button type="button" role="radio" data-v="${v}">${v === 0 ? 'None' : v === 'own' ? 'Other' : v}</button>`).join('');
el('buy').onclick = (e) => { const b = e.target.closest('button'); if (!b || busy) return; S.buy = b.dataset.v === 'own' ? 'own' : +b.dataset.v; paint(); keep(); if (S.buy === 'own') el('buyOwn').focus(); };
el('buy').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || busy) return; e.preventDefault(); const i = BUYS.indexOf(S.buy); S.buy = BUYS[(i + d + BUYS.length) % BUYS.length]; paint(); keep(); $(`#buy [data-v="${S.buy}"]`).focus(); };
/* share of the supply a first buy gets on a new pump.fun curve: 30 SOL against 1.073 billion coins, 1.25% fee */
const share = (v) => { const y = v / 1.0125; return 107.3 * y / (30 + y); }, pct = (v) => (v < 10 ? +v.toFixed(v < 1 ? 2 : 1) : Math.round(v));
function paint() {
  $$('#buy button').forEach((b) => { const on = b.dataset.v === String(S.buy); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); el('own').hidden = S.buy !== 'own'; const v0 = buy(), v = v0 <= 50 ? v0 : 0; el('o-buy').textContent = v0 > 50 ? 'At most 50 SOL' : v > 0 ? `About ${pct(share(v))}% of the supply` : 'You can leave this out';
  el('cost').textContent = v > 0 ? `With this first buy it costs about ${+(v + cfg.costBuy).toFixed(4)} SOL, paid by your wallet.` : `A launch costs about ${+cfg.cost.toFixed(4)} SOL, paid by your wallet.`;
  const touch = matchMedia('(hover: none)').matches; el('picSay').innerHTML = S.own ? 'This is your own picture. <button type="button" class="link" id="noPic">Use the beetle instead</button>' : `This is the beetle of the coin. ${touch ? 'Tap it' : 'Click it or drop a file on it'} to use a picture of your own.`; if (S.own) el('noPic').onclick = () => { S.own = false; S.img = ''; ownImg = null; el('pic').value = ''; picture(); paint(); keep(); }; grow(); button();
}
const grow = () => { const t = el('desc'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
const ORDER = ['save', 'check', 'sign', 'send', 'confirm'], STEPS = { save: 'Saving the coin', check: 'Testing it on Solana', sign: () => `Sign it in ${WA ? WA.name : 'your wallet'}`, send: 'Sending it', confirm: 'Waiting for Solana' };
function button() {
  const s = STEPS[stage], at = ORDER.indexOf(stage); go.firstElementChild.textContent = busy ? (typeof s === 'function' ? s() : s) || 'One moment' : unsure ? 'Look again' : !WA ? 'Connect a wallet' : !cfg.open ? 'Launch unavailable' : nm() ? `Launch ${nm()}` : 'Launch it'; go.setAttribute('aria-busy', busy); $$('.steps i').forEach((b, i) => { b.className = i < at ? 'on' : i === at ? 'now' : ''; });
  go.disabled = busy || (!!WA && !cfg.open && !unsure);
  for (const e of $$('.f input, .f textarea, #pic, #buy button, #models button, #noPic, #fromPhantom', form)) e.disabled = busy;
}
/** says something where it belongs: under the field that has to change, or above the button. calm = nothing is wrong */
const note = (m, f = null, calm = false) => {
  $$('.bad', form).forEach((e) => e.classList.remove('bad')); const e = f && el({ buy: 'buyOwn', img: 'drop' }[f] || f), b = e && (e.closest('.idn') || e.closest('.three') || e.closest('.f') || e); if (b && form.contains(b)) b.after(say); else if (say.parentNode !== home) home.prepend(say);
  say.hidden = !m; say.classList.toggle('calm', calm); say.innerHTML = m || ''; if (!e) { if (m) { const r = say.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight) say.scrollIntoView({ block: 'center', behavior: CALM.matches ? 'auto' : 'smooth' }); } return; } e.closest('.f')?.classList.add('bad'); (e.matches('input, textarea') ? e : $('input', e))?.focus();
};
const keep = () => store(SS, KEEP, { ...S, img: S.own && S.img.length < 2e6 ? S.img : '' });
let was = ''; const reshell = () => { const n = nm()+':'+S.model; if (n === was) return; was = n; world?.reshell(shellNow()); if (!S.own) picture(650); };
for (const k of TEXT) el(k).oninput = (e) => { S[k] = e.target.value; e.target.closest('.f').classList.remove('bad'); if (!say.hidden && !unsure) note(''); if (k === 'name') reshell(); if (k === 'btc') pays(); if (k === 'desc') grow(); button(); keep(); };
const pays = () => { const ok = !!btcOf(); if (ok && paysAt === null) paysAt = world ? world.t - world.since : 0; if (!ok) paysAt = null; };
el('btc').onblur = () => { S.btc = S.btc.trim(); el('btc').value = S.btc; if (S.btc && !btcOf()) { say.hidden = false; say.classList.remove('calm'); say.textContent = 'This is not a Bitcoin address. Check it letter by letter.'; el('btcF').classList.add('bad'); el('btcF').after(say); } keep(); };
el('tick').onblur = () => { S.tick = tk(); el('tick').value = S.tick; keep(); }; el('buyOwn').oninput = (e) => { S.sum = e.target.value.replace(/[^0-9.,]/g, ''); e.target.value = S.sum; e.target.closest('.f').classList.remove('bad'); if (!say.hidden && !unsure) note(''); paint(); keep(); };
{ const next = { name: 'tick', tick: 'btc' }; for (const k of ['name', 'tick', 'btc', 'x', 'tg', 'web', 'buyOwn']) el(k).onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); next[k] ? el(next[k]).focus() : e.target.blur(); }; }
/** puts a saved form back */
async function fill(d) {
  if (!d || typeof d !== 'object') return; if(keys.includes(d.model)) S.model=d.model; for (const k of TEXT) if (typeof d[k] === 'string') { S[k] = d[k].slice(0, el(k).maxLength > 0 ? el(k).maxLength : 600); el(k).value = S[k]; } if (BUYS.includes(d.buy)) S.buy = d.buy; if (typeof d.sum === 'string') { S.sum = d.sum.slice(0, 7); el('buyOwn').value = S.sum; }
  if (d.own && /^data:image\//.test(d.img || '')) try { ownImg = await load(d.img); S.img = d.img; S.own = true; } catch { /* the drawn one stays */ } reshell(); pays(); picture(); paint();
}
/* the Bitcoin address Phantom keeps next to the Solana one */
const lookBtc = () => { el('fromPhantom').hidden = !window.phantom?.bitcoin?.requestAccounts; }; el('fromPhantom').onclick = async () => { try { const l = await window.phantom.bitcoin.requestAccounts(), a = l.find((x) => x.purpose === 'payment') || l[0]; if (!a || !scriptOf(a.address)) throw 0; S.btc = a.address; el('btc').value = a.address; note(''); pays(); keep(); } catch { note('Phantom gave no Bitcoin address. Paste one instead.', 'btc'); } };

/* ---------- the wallet ---------- */
let loading = null, watchAccount = null; const lib = async () => C || (C = await (loading = loading || import('../live/launch.js').catch((e) => { loading = null; throw e; })));
const icon = (w) => (/^data:image\//.test(w.icon || '') ? `<img src="${esc(w.icon)}" alt="">` : ''), head = () => { el('who').innerHTML = WA ? `${icon(WA)}<span>${esc(short(WA.address))}</span>` : '<span>Connect wallet</span>'; button(); lookBtc(); };
const shut = () => { if (dlg.open) dlg.close(); }; $('.shut', dlg).onclick = shut; dlg.onclick = (e) => { if (e.target === dlg) shut(); };
const open = (h, p, html) => { $('h2', dlg).textContent = h; $('p', dlg).textContent = p; $('.ws', dlg).innerHTML = html; if (!dlg.open) dlg.showModal(); $('h2', dlg).focus({ preventScroll: true }); };
const copy = async (a) => { try { await navigator.clipboard.writeText(a); return true; } catch { const on = D.activeElement, t = mk('textarea'); t.value = a; t.readOnly = true; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; (dlg.open ? dlg : D.body).append(t); t.select(); t.setSelectionRange(0, a.length); let ok = false; try { ok = D.execCommand('copy'); } catch { /* stays false */ } t.remove(); if (on && on.focus) on.focus({ preventScroll: true }); return ok; } };
async function connect(name) { shut(); try { WA = await C.connect(name); head(); note(''); } catch (e) { note(esc(e.message), null, e.code === 'rejected'); } }
async function choose() {
  try { await lib(); if (!watchAccount) watchAccount = C.onAccount(a => { WA = a; head(); if (dlg.open) shut(); }); } catch { return note('The launcher could not be loaded. Check your connection and reload the page.'); } const L = C.wallets(), ws = $('.ws', dlg);
  if (WA) { const w = WA; open('Your wallet', w.address, '<button type="button" data-a="copy">Copy the address</button><button type="button" data-a="off">Disconnect</button>'); ws.onclick = async (e) => { const b = e.target.closest('button'), a = b && b.dataset.a; if (a === 'copy' && await copy(w.address)) b.textContent = 'Copied'; if (a === 'off') { shut(); await C.disconnect(); } }; C.balance().then((b) => { if (b != null && dlg.open && WA === w) $('h2', dlg).textContent = `${+b.toFixed(3)} SOL`; }).catch(() => {}); return; }
  if (L.length === 1) return connect(L[0].name);
  if (L.length) { open('Choose a wallet', '', L.map((w) => `<button type="button" data-w="${esc(w.name)}">${icon(w)}${esc(w.name)}</button>`).join('')); ws.onclick = (e) => { const b = e.target.closest('button'); if (b) connect(b.dataset.w); }; return; }
  ws.onclick = null;
  if (phone) {
    const url = encodeURIComponent(location.origin + location.pathname);
    const ref = encodeURIComponent(location.origin);
    open('Open in a wallet', 'Open this page in a wallet browser. Your local form stays here.',
       '<a href="https://phantom.app/ul/browse/' + url + '?ref=' + ref + '">Phantom</a>' +
       '<a href="https://solflare.com/ul/v1/browse/' + url + '?ref=' + ref + '">Solflare</a>');
    return;
  }
  open('No wallet in this browser', 'This browser has no Solana wallet. Add one and reload the page. What you typed stays filled in.', '<a href="https://phantom.com/download" target="_blank" rel="noopener">Get Phantom</a><a href="https://solflare.com/download" target="_blank" rel="noopener">Get Solflare</a>');
}
el('who').onclick = choose;

/* ---------- the launch ---------- */
const link = (t, h) => `<a href="${esc(h)}" target="_blank" rel="noopener">${t}</a>`, pump = (m) => 'https://pump.fun/coin/' + m, scan = (s) => 'https://solscan.io/tx/' + s;
function live(r, name, tick, btc) {
  const ticket={mint:r.mint,id:r.id,sig:r.sig,name,tick,btc,at:r.at||Date.now(),open:true};
  store(LS,LAST,ticket);form.hidden=true;done.hidden=false;
  el('doneH').textContent='Checking '+name;
  for(const id of ['share','again','toSwarm','open'])el(id).hidden=true;
  $('#ca b').textContent = r.mint; $('#ca i').textContent = 'Copy'; const page = `${location.origin}/s/${r.id}`;
  const track=async()=>{
    for(let i=0;i<60;i++){
      if(done.hidden || $('#ca b').textContent!==r.mint)return;
      try{
        const res=await fetch('/api/coins/'+r.id,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sig:r.sig})});
        const record=await res.json();
        if(done.hidden||$('#ca b').textContent!==r.mint)return;
        if(res.status===400||res.status===404){
          el('doneH').textContent='Receipt not verified';
          el('doneSay').textContent='Check the transaction on Solscan before making another launch. '+(record.error||'');
          el('again').hidden=false;store(LS,LAST,null);return;
        }
        if(res.ok && record.sig===r.sig && record.mint===r.mint){
          store(LS,LAST,{...ticket,open:false});store(SS,KEEP,null);
          el('doneH').textContent=name+' is live.';
          for(const id of ['share','again','open'])el(id).hidden=false;
          el('doneSay').textContent='Finalized on Solana. Your swarm is listed on Kabutoshi.';
          el('toSwarm').hidden=false;return;
        }
      }catch{}
      await new Promise(resolve=>setTimeout(resolve,5000));
    }
    el('doneSay').textContent='Listing still pending. Reload this page to check again. Do not create the coin again.';
  };
  el('doneSay').textContent='Waiting for a finalized launch receipt before listing the swarm.';
  el('toSwarm').hidden=true;
  if(r.sig)track();
  el('ca').onclick = async () => { if (!(await copy(r.mint))) return; $('#ca i').textContent = 'Copied'; setTimeout(() => { $('#ca i').textContent = 'Copy'; }, 1600); }; el('toSwarm').href = '/s/' + r.id; el('open').href = pump(r.mint); el('tx').href = scan(r.sig); el('tx').hidden = !r.sig;
  el('share').href = 'https://x.com/intent/post?text=' + encodeURIComponent(`${name} ($${tick}) is live on pump.fun. Explore its Bitcoin swarm.\n\n${page}`); scrollTo({ top: 0, behavior: 'auto' }); el('doneH').focus({ preventScroll: true }); if (world) { world.to('born'); }
}
el('again').onclick = () => { done.hidden = true; form.hidden = false; for (const k of TEXT) { S[k] = ''; el(k).value = ''; } Object.assign(S, { buy: 0, sum: '', img: '', own: false }); ownImg = null; paysAt = null; was = ''; el('pic').value = ''; el('buyOwn').value = ''; note(''); if (world) { world.to('portrait'); world.reshell(shellNow()); } picture(); paint(); before(); scrollTo({ top: 0, behavior: 'auto' }); el('name').focus(); };
async function lookAgain() { busy = true; stage = 'confirm'; paint(); let ok = null; try { const r = await C.check(unsure); if (r === true) { ok = unsure; unsure = null; note(''); } else if (r === false) { store(LS,LAST,null);unsure = null; note('The launch did not go through and no coin was made. You can launch it again.'); } else note(`Solana still has no answer. Look again in a moment. ${link('See the transaction', scan(unsure.sig))}`, null, true); } catch { note('Solana could not be reached. Look again in a moment.'); } busy = false; stage = ''; paint(); if (ok) live(ok, ok.name, ok.tick, ok.btc); }
form.onsubmit = async (e) => {
  e.preventDefault(); if (busy) return; if (unsure) return lookAgain(); if (!WA) { note(''); return choose(); }
  if (!cfg.open) return note('Token creation is not available. No transaction was requested.');
  if (!nm()) return note('Give the coin a name first.', 'name'); if (bytes(nm()) > 32) return note('This name is too long for Solana. It takes 32 letters, and an emoji counts as four.', 'name'); if (!tk()) return note('Give the coin a ticker too.', 'tick'); if (bytes(tk()) > 10) return note('This ticker is too long for Solana. It takes 10 letters.', 'tick');
  const btc = btcOf(); if (!btc) return note(S.btc.trim() ? 'This is not a Bitcoin address. Check it letter by letter.' : 'The swarm needs a Bitcoin address to dig for.', 'btc'); if (S.buy === 'own' && !(buy() > 0 && buy() <= 50)) return note('The first buy has to be more than 0 and at most 50 SOL.', 'buy');
  const name = nm(), tick = tk(); S.tick = tick; el('tick').value = tick; busy = true; stage = 'save'; note(''); paint(); D.activeElement?.blur?.(); let ok = null;
  if(!confirm(['Create '+name+' ($'+tick+') on Solana mainnet?', 'BTC payout: '+btc.address, 'Model: '+families[S.model], 'First buy: '+buy()+' SOL plus creation and network fees.','Only approve the matching transaction in your wallet.'].join('\n'))){busy=false;stage='';paint();return}
  try { const img = S.own && /^data:/.test(S.img) ? S.img : drawn(); ok = await C.launch({ name, model:S.model, tick, desc: S.desc, x: S.x, tg: S.tg, web: S.web, buy: buy(), img, btc: btc.address }, (s) => { stage = s; button(); }); }
  catch (x) { busy = false; if (x.code === 'unsure') { unsure = { sig: x.sig, mint: x.mint, id: x.id, until: x.until, name, tick, btc: btc.address }; store(LS, LAST, { mint: x.mint, id: x.id, sig: x.sig, name, tick, btc:btc.address, at: Date.now(), open: true }); } button(); note(esc(x.message) + (x.sig ? ` ${link('See the transaction', scan(x.sig))}` : ''), [...TEXT, 'buy', 'img'].includes(x.f) ? x.f : null, x.code === 'rejected'); }
  busy = false; stage = ''; paint(); if (ok) live(ok, name, tick, btc.address);
};
function before() { const l = store(LS, LAST), e = el('last'); if (!l || !l.mint || Date.now() - l.at > 7 * 864e5) { if (l) store(LS, LAST, null); e.hidden = true; return; } e.hidden = false; e.innerHTML = `${l.open ? 'Not confirmed yet' : 'Your last launch'}: ${l.open || !l.id ? link(esc(l.name), scan(l.sig)) : `<a href="/s/${esc(l.id)}">${esc(l.name)}</a>`}`; }

/* ---------- start ---------- */
(async function start() {
  lookBtc(); await ready; const saved = store(SS, KEEP); if (saved) await fill(saved); const fromBoard=new URLSearchParams(location.search).get('model'); if(keys.includes(fromBoard))S.model=fromBoard;
  const choices=el('models');
  const reflect=()=>{el('modelStatus').textContent=families[S.model]+(cfg.providers?.includes(S.model)?' / Provider configured. Each miner can choose local control.':' / Provider offline. Local scheduling only.'); for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.model===S.model)); };
  for(const k of keys){
    const b=mk('button',{type:'button'},mk('img',{src:markURL(k),alt:'',width:26,height:26}),families[k]);
    b.dataset.model=k;
    b.onclick=()=>{if(busy||S.model===k)return;S.model=k;reflect();reshell();keep();};
    choices.append(b);
  }
  reflect(); picture(); paint(); before();
  const pending=store(LS,LAST);
  if(pending?.open&&/^[a-f0-9]{14}$/.test(pending.id)&&/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(pending.sig))live(pending,pending.name,pending.tick,pending.btc);
  scene().catch((e) => console.error(e)).finally(() => { D.body.dataset.ready = '1'; }); readTip().then((t) => { tip = t; }).catch(() => {});
  try {cfg=await (await fetch('/api/config')).json();reflect();paint();if(cfg.open){$('.chapter').textContent='Launch';$('.notice').textContent='Solana mainnet. Check the mint, first buy and fees in your wallet. The Bitcoin address cannot be changed. '+(cfg.relay?'Bitcoin relay connected.':'Mining is paused until the relay reconnects.');}}catch{}
})();
