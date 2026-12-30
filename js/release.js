import {consent,monitor} from './scheduler.js';
// The button that lets the beetles out, and everything between the ground on the screen and the real work: which blocks they have reached, what the answers were, and when the land is dug.
import { createDig } from './dig/dig.js'; import { dock, load, $ } from './ui.js';
/** button: the one that starts and stops. swarm(): { id, name, btc }. changed(): called when digging begins or ends. */
export function releaser({ button, swarm, name, words = ['Release the beetles', 'Waking the beetles', 'Call the beetles back'], changed = () => {}, checked = () => {} }) {
  let dig = null, bar = null, waking = false, fresh = false; const batch = [], onHero = () => R.world?.name === 'hero';
  const R = { world: null, live: false, get dig() { return dig; },
    /** Zeros of a block of the field: of the real one while it digs, of the recorded one before. */
    known: (rec) => (cell) => (R.live && dig?.view ? dig.view.zeros[cell] : rec[cell]),
    /** A beetle has struck a block of the ground. */
    ask(i, rec) { const w = R.world; if (R.live) batch.push(w.cellOf(i)); else w.after(.03 + Math.random() * .05, () => w.answer(i, rec[w.cellOf(i)])); }, flush() { if (batch.length) { if (R.live) dig.ask(batch); batch.length = 0; } },
    renewed() { if (R.live && !fresh) dig.nextView(); fresh = false; }, toggle };
  function heard({ field, cells, zeros }) { const w = R.world; if (!field.view || field !== dig.view || !R.live || !onHero()) return; for (let i = 0; i < cells.length; i++) { const g = w.groundOf(cells[i]); if (g >= 0 && w.ground.state[g] < 2) w.answer(g, zeros[i]); } }
  function state() { if (dig.running) button.textContent = words[2]; else if (!waking) { button.textContent = words[0]; if (R.live) { R.live = false; if (R.world) R.world.resting = true; } } changed(R); }
  async function toggle() {
    if (dig?.running) { dig.stop(); return; } if (waking) return; waking = true; button.disabled = true; button.textContent = words[1];
    let s = await swarm().catch(()=>null);
    const config = await load('/api/config').catch(()=>({}));
    if(!config.relay&&config.transport&&config.transport==='p2p'){
      const tip=await load('/api/tip').catch(()=>null);
      if(tip?.relay){config.relay=true;config.personal=!config.house}
    }
    const opt=await consent({...s,personal:config.personal,relay:config.relay,cloud:config.providers?.includes(s?.model)});
    if(!opt||document.hidden){ waking = false; button.disabled = false; button.textContent = words[0]; return; }
    if(opt.personal)s=opt.personal;
    if(dig&&(dig.swarm.id!==s.id||dig.swarm.btc!==s.btc))dig.setSwarm(s);
    if(!dig){ dig = createDig(s); bar = dock(dig, { name: name || s.name }); dig.on('dug', heard); dig.on('chain', () => { if (R.live && onHero()) { fresh = true; R.world.renew(); } }); dig.on('state', state); dig.on('checked', checked); }
    bar.waking(); const w = R.world; if (w) { w.resting = false; if (onHero()) w.renew({ wait: true }); }
    try { await dig.start("light"); if(document.hidden){dig.stop();waking=false;button.disabled=false;button.textContent=words[0];return;} monitor(dig,opt,bar.box); } catch (e) { waking = false; button.disabled = false; button.textContent = words[0]; R.live = false; bar.failed(/Bitcoin/.test(e.message) ? 'The Bitcoin chain cannot be reached right now. Try again in a moment.' : 'The beetles could not start in this browser.'); R.world?.land(); return; }
    waking = false; button.disabled = false; R.live = true; fresh = true; R.world?.land();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dig?.stop()});
  window.addEventListener('pagehide',()=>dig?.stop());
  button.addEventListener('click', toggle); return R;
}
/** The address the beetles of the front page dig for. */
export const house = async () => {const cfg=await load('/api/config');return { id:'house',name:'Kabutoshi',btc:cfg.house,model:cfg.model||'claude' }};
