// Only enable official destinations when supplied.
const launch = { mint: '', x: 'https://x.com/kabutoshisat' };
if (launch.mint) {
  for (const button of document.querySelectorAll('[data-contract]')) {
    const mint = launch.mint;
    button.disabled = false;
    button.title = button.dataset.ca = mint;
    button.querySelector('span').textContent = button.classList.contains('full') ? mint : mint.slice(0, 4) + '…' + mint.slice(-4);
    button.querySelector('i').hidden = false;
  }
}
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
for (const b of document.querySelectorAll('[data-ca]')) { const say = b.querySelector('i'); let back = 0; b.addEventListener('click', async () => { const ok = await put(b.dataset.ca); b.focus({ preventScroll: true }); if (!ok) return; say.textContent = 'Copied'; b.classList.add('done'); clearTimeout(back); back = setTimeout(() => { say.textContent = 'Copy'; b.classList.remove('done'); }, 1600); }); }
