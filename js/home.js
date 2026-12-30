import {list} from './board.js';
import {keys,tagged,families} from './models.js';
import {houseShell} from './shell.js';
// The front page. One stage under the first screen and the five steps; where the page is scrolled to decides what the swarm does there.
import { World, PARTS, bitAt } from '../kit/world.js'; import { Draft } from '../kit/draft.js'; import { overHeader, overBeetle, overField, overBits } from '../kit/sketch.js';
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
function sayFacts(){
 if(R.live)return;
 facts.classList.remove('wait');
 const box=facts.firstElementChild;
 if(!tip){box.textContent='Bitcoin data unavailable / retrying';return}
 const link=el('a',{href:'https://mempool.space/block/'+tip.hash,target:'_blank',rel:'noopener'},'Bitcoin / '+count(tip.height));
 box.replaceChildren(link,' / Next ',el('b',{},count(tip.next.height)),innerWidth<600?el('br'):' / ',span(Math.max(0,Date.now()/1000-tip.time))+' since last block');
}
async function chain(){
 try{tip=await readTip()}catch{tip=null;sayFacts();return}
 sayFacts();
 $('#need').textContent='The current target needs about '+needOf(tip.next.bits)+' leading zero bits. The full target decides.';
 const l=tip.blocks[0];
 if(world?.name==='bits'&&world.blockView&&world.hash!==l.hash){
   world.actualBits=l.bits;world.setHash(l.hash);study.bit=null;
 }
 $('#blockof').textContent='Block '+count(l.height)+' was found '+span(Math.max(0,Date.now()/1000-l.time))+' ago. Expected work at this difficulty: '+big(workOf(l.bits))+' hashes.';
 odds();
}
const lastHash = () => tip?.blocks[0]?.hash || rec?.hash;

// ---------- the stage ----------
const box = (e) => { const r = e.getBoundingClientRect(), y = scrollY; return [r.left, r.top + y, r.right, r.bottom + y]; };
function measure() {
  if (!world) return; if (!facts.textContent) sayFacts(); const w = scene.clientWidth, h = scene.clientHeight; vh = innerHeight; const small = w < 901, text = $('.step>div').getBoundingClientRect(); world.roomy = w >= 1240 && h >= 640; const cap = Math.sqrt(4.4e6 / (w * h)), dpr = Math.min(devicePixelRatio || 1, 2, Math.max(1, cap)); draft.u = dpr; ink.width = Math.round(w * dpr); ink.height = Math.round(h * dpr);
  world.size(w, h, dpr, small ? { bottom: Math.round(h * .535), top: 62 } : { left: Math.round(text.right + Math.min(46, w * .024)), top: 74 }); tops = secs.map((s) => { const r = s.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; });
  const boxes = $$('[data-rock]').map(box).map(([a, b, c, d]) => [a, b, c, d]), t = boxes.reduce((m, b) => [Math.min(m[0], b[0]), Math.min(m[1], b[1]), Math.max(m[2], b[2]), Math.max(m[3], b[3])]); const g = 14, f = box(facts.firstElementChild); world.bedrock([[t[0] - g, t[1] - g, t[2] + g, t[3] + g], ...(f[2] > f[0] ? [[f[0] - 16, f[1] - 2, f[2] + 16, f[3] + 40]] : []), ...(w < 641 ? [[-20, -30, w + 20, 64]] : $$('.nav > *').map(box).filter((b) => b[2] > b[0]).map(([a, b, c, d]) => [a - 6, -30, c + 6, d - (scrollY || 0) + 4]))]);
}
/** Which scene belongs to the place the page is at. */
function where() { const y = scrollY + vh * .56; let i = 0; for (let k = 0; k < tops.length; k++) if (y >= tops[k].top) i = k; if (i === 0 || !tops[i]) return 0; return i; }
const keyOf = (i) => secs[i].dataset.scene + (secs[i].dataset.hash || '');
function go(i, first) {
  const s = secs[i], name = s.dataset.scene, key = keyOf(i); if (key === now) return; const was = now; now = key; resetStudy(s); ink.style.opacity = 0; inkOn = false; setTimeout(() => { if (now === key) { draft.c.clearRect(0, 0, ink.width, ink.height); ink.style.opacity = 1; inkOn = true; } }, was ? 240 : 0);
  if (name === 'hero') world.to('hero', { first }); else if (name === 'header') { const own = R.live && R.dig.view?.job; world.won = !own; world.bytes = own ? Uint8Array.from(own.header) : bin(rec.header); $('#which').textContent = own ? `These are the eighty bytes your beetles work on right now, on top of block ${count(R.dig.tip.height)}.` : 'These are the eighty bytes of block 982,071 as they stand on the chain.'; world.to('header'); }
  else if (name === 'rounds') world.to('rounds'); else if (name === 'field') { world.winner=rec.cell; world.map = again.map || recMap; world.to('field'); } else if (name === 'bits') { world.blockView=s.dataset.hash==='block';world.actualBits=tip?.blocks[0]?.bits??parseInt(rec.header.slice(144,152).match(/../g).reverse().join(""),16); const h = s.dataset.hash === 'share' ? shareNow().hash : lastHash(); if (world.name === 'bits') { const same=h===world.hash; world.setHash(h); if(same)world.pass(); world.since = world.t; } else world.to('bits', { hash: h }); }
}
function shareNow() { const l = R.dig?.shares.filter((s) => s.state === 'counted') || [], b = l.reduce((m, s) => (!m || s.zeros > m.zeros ? s : m), null); $('#shareof').textContent = b ? `This one is yours: ${b.zeros} zeros at the front, checked by the server and written down as ${workText(b.work)} hashes.` : 'This one starts with 37 zeros. A single graphics card found it while we tested this page, and on average it takes 137 billion hashes to see one.'; return b || PROOF; }

function frame(dt, t) {
  const i = where(), k = keyOf(i); if (k !== want) { want = k; wantAt = t; } if (want !== now && t - wantAt > 110) go(i); world.slide = Math.min(scrollY, vh * 1.4); for (let left = dt; left > 1e-5; left -= 1 / 60) world.step(Math.min(left, 1 / 60)); R.flush(); world.draw(); if (inkOn) drawInk();
}
/** The drawing over the scene. */
function drawInk() {
  const s = world.t - world.since, c = draft.c, n = world.name; if (n === 'hero') return; c.clearRect(0, 0, ink.width, ink.height); const u = draft.u, small = world.view.w < 901, size = small ? 12 : world.view.w > 1700 ? 15 : 14, left = world.view.left * u;
  if (n === 'header') overHeader(draft, world, s, { size: small ? 11.5 : size, names: small ? ['version', 'block before', 'merkle root', 'time', 'target', 'nonce'] : undefined }); else if (n === 'rounds' && world.starBug) { if (world.roomy) overBeetle(draft, world, world.starBug, s, { left: left - 10 * u, size }); } else if (n === 'field') overField(draft, world, s, small ? { win: again.busy||world.markCell!==rec.cell ? null : rec.win, size, title: '609b64f0', lines: ['closed block 982,071.'] } : { win: again.busy||world.markCell!==rec.cell ? null : rec.win, size, title: 'Nonce 609b64f0', lines: ['closed block 982,071', 'with 82 zeros at the front.'] });
  else if (n === 'bits') overBits(draft,world,s,world.zeros?.lead||0,{size,sub:world.blockView?'Block hash':'Share hash'});
  studyInk(n,s);
}

// ---------- digging for real ----------
const R = releaser({ button, swarm: house, name: 'Kabutoshi', changed: () => { facts.hidden = R.dig.running; if (!R.dig.running) sayFacts(); }, checked: () => { if (now === 'bitsshare' && world?.name === 'bits') world.setHash(shareNow().hash); } });

// ---------- a finished block, dug again ----------
const again = { busy: false, map: null }, said = $('#said'), dig2 = $('#again'); let halt = null;
dig2.addEventListener('click', async () => {
  if (again.busy) { halt.now = true; return; } if (!rec) return; again.busy = true; halt = { now: false }; dig2.textContent = 'Stop digging'; said.textContent = 'Building the field again from its eighty bytes.'; const was = R.dig?.running; if (was) R.dig.pause(true); let n = 0; const map = new Uint8Array(65536).fill(NONE), t0 = performance.now(), on = world?.name === 'field'; if (on) world.redig();
  const heard = (cells, zeros) => { n += cells.length; for (let i = 0; i < cells.length; i++) map[cells[i]] = zeros[i]; if (world?.name === 'field') { world.dug(cells, zeros); world.fieldFront = n / 256; } const s = (performance.now() - t0) / 1000; said.textContent = `${count(n * 65536)} of 4,294,967,296 numbers tried, ${rateText(n * 65536 / Math.max(.2, s))}.`; };
  try { const r = await digAgain(bin(rec.header), heard, halt); again.map = map; if(world?.name==='field'){world.map=map;world.inspectCell(rec.cell)} if (r.best) { const c = r.best.word >>> 16; map[c] = r.best.zeros; if (world?.name === 'field') world.dug(Uint16Array.of(c), Uint8Array.of(r.best.zeros)); } said.textContent = r.best?.hash === rec.hash ? `Found it. Your machine tried all 4,294,967,296 numbers in ${(r.ms / 1000).toFixed(1)} seconds, and ${r.best.word.toString(16).padStart(8, '0')} is the one that won, with ${r.best.zeros} zeros.` : 'All numbers are tried, but the winner is not among them. Something is wrong with this machine or this browser.'; }
  catch (e) { said.textContent = e.message === 'stopped' ? 'Stopped.' : 'This browser cannot dig: ' + e.message; if (world?.name === 'field') { world.map = recMap; world.on_field('field'); } } again.busy = false; dig2.textContent = 'Dig it again'; if (was) R.dig.pause(false); if (world?.name === 'field') world.since = world.t - 2.6;
});

// ---------- the swarms ----------
// ---------- the odds ----------
let rate = 3e9; const people = $('#people');
function odds() { if (!tip) return; const n = Math.round(10 ** (people.value / 100)), nn = Number(n.toPrecision(n > 100 ? 2 : 3)), r = nn * rate, w = tip.next.work, sec = w / r, em = (t) => el('em', {}, t), day = 86400 / sec, net = tip.next.difficulty * 4294967296 / 600; $('#peopleN').textContent = count(nn); people.setAttribute('aria-valuetext', count(nn) + ' browsers');
  $('#sayOdds').replaceChildren(em(nn === 1 ? 'One browser' : count(nn) + ' browsers'), nn === 1 ? ' makes ' : ' make ', em(rateText(r)), '. At that pace a block comes once in ', em(span(sec)), ' on average.');
  $('#after').textContent = `The chance of a block in the next 24 hours is 1 in ${big(1 / -Math.expm1(-day))}. At a ten-minute block interval, Bitcoin would average ${rateText(net)}, and the difficulty is ${big(tip.next.difficulty)}: that is how many whole fields have to be dug for one block. The address of the swarm gets ${tip.next.reward}\u00a0BTC for it.`; }
people.addEventListener('input', odds); $$('.kinds button').forEach((b) => b.addEventListener('click', () => { rate = +b.dataset.rate; $$('.kinds button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); odds(); }));

// ---------- start ----------
chain(); list(); setInterval(() => { if (!document.hidden) chain(); }, 20_000); setInterval(() => { if (!document.hidden) list(); }, 15_000);
(async () => {
  const [map, info] = await Promise.all([fetch('data/field.bin').then((r) => r.arrayBuffer()), load('data/field.json'), document.fonts.load('600 40px "Paper Mono"', '0123456789abcdef'), document.fonts.load('400 40px Brush'), document.fonts.load('400 18px "Host Grotesk"')]); recMap = new Uint8Array(map); rec = info;
  const w = new World(gl, { swarm: 80 }); if (!w.ok) { document.body.classList.add('flat'); return; } await w.init(); keys.forEach((k,i)=>w.stage.shell(10+i,tagged(houseShell().slice(),k))); w.bugs.forEach((b,i)=>{b.shell=10+i%keys.length;}); world = w; draft = new Draft(ink.getContext('2d'), { u: 1 }); world.map = recMap; R.world = world; world.known = R.known(recMap); world.ask = (i) => R.ask(i, recMap); world.onRenew = R.renewed; measure(); let size = [innerWidth, innerHeight]; new ResizeObserver(() => { if (size[0] === innerWidth && Math.abs(size[1] - innerHeight) < 130 && size[0] < 900) return; size = [innerWidth, innerHeight]; measure(); }).observe(document.documentElement); addEventListener('resize', () => { if (innerWidth >= 900 || size[0] !== innerWidth) { size = [innerWidth, innerHeight]; measure(); } });
  if (scene.clientWidth < 641) { const open = world.open; world.open = (part) => open.call(world, part * .3); world.heroN = 5; } // on a phone there is little land below the letters: fewer beetles, and most of it is whole when the page opens
  document.body.classList.add('withStudy'); const i = where(); world.slide = Math.min(scrollY, vh * 1.4); want = keyOf(i); go(i, true); if (still) { for (let k = 0; k < 360; k++) world.step(1 / 60); world.resting = true; } world.step(1 / 120); world.draw(); gl.classList.add('on'); const c = clock(frame, world.stage); new IntersectionObserver(([e]) => c.run(e.isIntersecting)).observe(stageBox); window.__world = world; document.body.dataset.ready = '1';
})().catch((e) => { console.error(e); document.body.classList.add('flat'); });


// A separate drawing layer inspects the recorded example. It never submits work.
const study = {row:null,bit:null};
const labels=['Next field','Pause rounds','Find winning tile','Count zeros','Inspect next byte'];
const describe=['Select a byte on the diagram.','Tap the beetle to close its shell.','Select a tile to see its nonce range.','Follow the first nonzero bit.','Select a bit on the grid.'];
secs.slice(1).forEach((item,i)=>{
  const action=el('button',{type:'button'},labels[i]);
  const note=el('output',{'aria-live':'polite'},describe[i]);
  item.firstElementChild.append(el('div',{class:'study'},action,note));
  action.onclick=()=>{
    if(!world)return;
    const index=secs.indexOf(item);
    if(now!==keyOf(index))go(index);
    if(i===0)pickByte(PARTS[(world.inspectField+1)%6][1]);
    if(i===1){
      world.closed=false;
      world.frozen=!world.frozen;
      action.textContent=world.frozen?'Resume rounds':labels[i];
      note.textContent=world.frozen?'Stopped at round '+Math.min(64,Math.max(1,Math.floor(world.engine)+1))+' of 64.':describe[i];
    }
    if(i===2){if(again.busy)note.textContent='Wait for this search to finish.';else pickTile(rec.cell)}
    if(i===3){world.pass();study.bit=null;note.textContent=world.zeros.lead+' leading zeros in this share.'}
    if(i===4)pickBit(study.bit==null?0:(study.bit+8)&255);
  };
});
function resetStudy(item){
  study.bit=null; study.row=item.querySelector('.study');
  if(study.row){
    const i=secs.indexOf(item)-1;
    study.row.firstChild.textContent=labels[i];study.row.lastChild.textContent=describe[i];
  }
}
const hex=(n,w=2)=>n.toString(16).padStart(w,'0');
function pickByte(byte){
  const i=PARTS.findIndex(([,start,len])=>byte>=start&&byte<start+len);
  if(i<0)return;
  world.selectField(i);
  study.row.lastChild.textContent=PARTS[i][0]+' / byte '+byte+' = 0x'+hex(world.bytes[byte]);
}
function pickBit(i){
  world.checkAt=world.t-4;study.bit=i;
  const j=i>>3,b=world.hash.slice(j*2,j*2+2);
  study.row.lastChild.textContent='Bit '+i+' = '+world.zeros.list[i]+' / byte '+j+' = 0x'+b;
  const actor=world.blockView?null:world.bugs.find(b=>!b.off);
  if(actor){actor.fly(world.t,{x:bitAt(i).x,y:-8.2,z:.1,yaw:0,ground:true},{T:.72});}
}
function pickTile(i){
  world.inspectCell(i);
  const z=world.map[i];
  study.row.lastChild.textContent=hex(i,4)+'0000 to '+hex(i,4)+'ffff / '+(z===255?'No result':z+' leading zeros');
}
scene.addEventListener('click',e=>{
  if(!world||e.target.closest('button,a'))return;
  const rect=gl.getBoundingClientRect(),d=world.view.dpr;
  const px=(e.clientX-rect.left)*d,py=(e.clientY-rect.top)*d;
  const n=world.name;
  if(n==='hero'||n==='rounds'){
    for(const b of world.bugs){
      if(b.off)continue;
      const [x,y]=world.part(b,world.t,[0,0,6]), r=world.stage.cam.zoom*b.scale;
      if(Math.abs(px-x)>r*(n==='rounds'?33:21)||Math.abs(py-y)>r*26)continue;
      b.flutterUntil=world.t+1.1;
      if(n==='rounds'){
        world.closed=!world.closed;
        if(!world.closed)world.engineAt=world.t;
        study.row.lastChild.textContent=world.closed?'Tap again to reveal the 64 cells.':describe[1];
      }
      return;
    }
  }
  if(!study.row)return;
  const [x,y]=world.stage.ground(px,py,n==='header'?2.2:n==='bits'?1:0);
  if(n==='header'&&Math.abs(x)<8*2.62&&Math.abs(y)<2.5*2.62)pickByte(Math.floor(x/2.62+8)+16*Math.floor(2.5-y/2.62));
  if(n==='field'&&Math.abs(x)<128&&Math.abs(y)<128&&!again.busy)pickTile(Math.floor(x+128)+256*Math.floor(y+128));
  if(n==='bits'&&Math.abs(x)<16*1.18&&Math.abs(y)<4*1.18)pickBit(Math.floor(x/1.18+16)+32*Math.floor(4-y/1.18));
});
function studyInk(n,s){
  const d=draft,u=d.u,ctx=d.c,project=(x,y,z)=>world.stage.project(x,y,z);
  if(n==='field'&&world.markCell!=null&&!again.busy){
    const i=world.markCell,[x,y]=project((i&255)-127.5,(i>>8)-127.5,.3);
    ctx.save();ctx.strokeStyle='#18130c';ctx.lineWidth=1.5*u;
    ctx.beginPath();ctx.arc(x,y,(9+Math.sin(s*4))*u,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#ffbe00';ctx.fillRect(x-2*u,y-2*u,4*u,4*u);ctx.restore();
  }
  if(n==='bits'){
    const elapsed=world.t-world.checkAt;
    if(world.blockView && s>1.4 && world.actualBits){
      const target=targetOf(world.actualBits).toString(16).padStart(64,'0');
      const diff=Array.from(world.hash).findIndex((v,i)=>target[i]!==v);
      const byte=diff<0?31:diff>>1;
      const index=study.bit==null?Math.min(byte,Math.floor(Math.max(0,elapsed-1)*4)):study.bit>>3;
      const at=index*2;
      const [cx,cy]=project(0,-8.1,0);
      const hashByte=world.hash.slice(at,at+2),limit=target.slice(at,at+2);
      const small=world.view.w<901;
      const description=hashByte===limit?'=':hashByte<limit?'<':'>';
      const caption='Byte '+index+'  /  '+hashByte+' '+description+' '+limit;
      d.text(caption,cx,cy,{size:small?12:17,mono:true,align:'center',weight:650});
      const verdict=study.bit==null&&index===byte&&world.hash<=target?'Block hash meets target':'Hash vs. target';
      d.text(verdict,cx,cy+(small?17:25)*u,{size:small?11:14,col:'#735209',align:'center'});
      if(study.bit==null){
        const start=bitAt(index*8),[a,b]=project(start.x,start.y,1.2),r=.59*world.stage.cam.zoom;
        ctx.save();ctx.strokeStyle='#bd4122';ctx.lineWidth=2*u;ctx.strokeRect(a-r,b-.84*r,16*r,1.68*r);ctx.restore();
        return;
      }
    }
    const k=study.bit??Math.min(255,Math.floor(world.zeros.lead*Math.min(1,Math.max(0,elapsed)/2)));
    const p=bitAt(k),[x,y]=project(p.x,p.y,1.15),r=.58*world.stage.cam.zoom;
    ctx.save();ctx.strokeStyle='#b13d21';ctx.lineWidth=2*u;ctx.strokeRect(x-r,y-.83*r,2*r,1.66*r);ctx.restore();
  }
}
