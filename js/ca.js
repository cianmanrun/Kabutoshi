const launch = { x: 'https://x.com/kabutoshisat' };
const source = 'https://raw.githubusercontent.com/cianmanrun/Kabutoshi/main/contract.json';
const contractButtons = [...document.querySelectorAll('[data-contract]')];
let revision = 0, delay = 1800, timer, loading = false;
function validMint(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) return false;
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let n = 0n;
  for (const c of value) n = n * 58n + BigInt(alphabet.indexOf(c));
  return n > 0n && value.match(/^1*/)[0].length + Math.ceil(n.toString(2).length / 8) === 32;
}
function render({mint, revision: next}) {
  if (!Number.isSafeInteger(next) || next <= revision || !validMint(mint)) return;
  revision = next;
  for (const b of contractButtons) {
    b.disabled = !mint;
    b.dataset.ca = mint;
    b.title = mint || 'Contract address to be announced';
    b.querySelector('span').textContent = !mint ? 'TBA' : b.classList.contains('full') ? mint : mint.slice(0,4) + '\u2026' + mint.slice(-4);
    b.querySelector('i').hidden = !mint;
    b.querySelector('i').textContent = 'Copy';
    b.classList.remove('done');
  }
}
async function refreshContract() {
  clearTimeout(timer);
  if (loading || document.hidden || !navigator.onLine) return;
  loading = true;
  try {
    const r = await fetch(source + '?t=' + Math.floor(Date.now()/1500), {
      cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(6000)
    });
    if (!r.ok) throw Error('Config unavailable');
    render(await r.json());
    delay = contractButtons.some(b => b.dataset.ca) ? 12000 : 1800;
  } catch { delay = Math.min(delay * 2, 60000); }
  finally {
    loading = false;
    if (!document.hidden) timer = setTimeout(refreshContract, delay);
  }
}
for (const evt of ['pageshow','online','visibilitychange']) addEventListener(evt, refreshContract);
refreshContract();
if (launch.x) {
  for (const a of document.querySelectorAll('.social')) {
    a.removeAttribute('aria-disabled');
    a.setAttribute('aria-label', a.title = 'Kabutoshi on X');
    a.href = launch.x;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
}
const nav = document.querySelector('.nav');
const key = nav.querySelector('.menukey');
function toggle(open) {
  key.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('expanded', open);
}
key.addEventListener('click', () => toggle(!nav.classList.contains('expanded')));
document.addEventListener('click', e => { if (!key.contains(e.target)) toggle(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('expanded')) { toggle(false); key.focus(); }
});
document.addEventListener('focusin', e => { if (!nav.contains(e.target)) toggle(false); });

const put = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement('textarea'); a.value = t; a.readOnly = true; a.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; } };
for (const b of document.querySelectorAll('[data-contract], [data-ca]')) { const say = b.querySelector('i'); let back = 0; b.addEventListener('click', async () => { const value = b.dataset.ca; if (!value) return; const ok = await put(value); if (value !== b.dataset.ca) return; b.focus({ preventScroll: true }); if (!ok) return; say.textContent = 'Copied'; b.classList.add('done'); clearTimeout(back); back = setTimeout(() => { say.textContent = 'Copy'; b.classList.remove('done'); }, 1600); }); }
