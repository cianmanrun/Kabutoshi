import {el as h,$,rateText,workText,span,count,load} from './ui.js';
import {flat,houseShell} from './shell.js';
import {keys,icon,families,tagged} from './models.js';

const PAGE=12,quotes=new Map(),cash=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2});
const valid=s=>/^[0-9a-f]{14}$/.test(s.id)&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.mint)&&keys.includes(s.model)&&!!s.sig&&s.at>0;
const tab=(caption,props={})=>h('button',{type:'button',...props},caption);
const link=(href,caption)=>h('a',{href,target:'_blank',rel:'noopener noreferrer'},caption);
const short=x=>x.slice(0,5)+'?'+x.slice(-5);
let page=0,items=[],fingerprint='',stale=false,busy=false;
const root=$('#list'),status=$('#boardStatus'),filter=$('#family'),sort=$('#order'),find=$('#search');
const money=n=>Number.isFinite(n)?cash.format(n):'Unlisted';
for(const key of keys)filter.add(new Option(families[key],key));
function card(s){
 const details=localBitPath('/s/'+s.id),q=quotes.get(s.mint);
 const picture=h('img',{class:'art',src:localBitPath(s.image),alt:'',width:56,height:56,loading:'lazy'});
 picture.onerror=()=>{picture.onerror=null;picture.src=icon(s.model)};
 const ca=tab(short(s.mint),{title:s.mint,class:'copyMint','aria-label':'Copy '+s.name+' mint address'});
 ca.onclick=async()=>{
  try{await navigator.clipboard.writeText(s.mint);ca.textContent='Copied';setTimeout(()=>ca.textContent=short(s.mint),1600)}
  catch{ca.textContent=s.mint;ca.classList.add('selectable')}
 };
 const field=(k,v)=>h('div',{},h('dt',{},k),h('dd',{},v));
 const body=h('a',{href:details,class:'summary','aria-label':'Inspect '+s.name},
    h('div',{class:'coinLine'},picture,h('div',{},h('h3',{title:s.name},s.name),h('span',{},'$'+s.symbol))),
    h('div',{class:'tagLine'},h('b',{},h('img',{src:icon(s.model),alt:'',width:17,height:17}),families[s.model]),
      h('time',{dateTime:new Date(s.at).toISOString(),title:new Date(s.at).toUTCString()},span((Date.now()-s.at)/1000)+' ago')),
    h('dl',{},field('Market cap',q===undefined?'Unavailable':money(q?.marketCap)),field('Volume / 24h',q===undefined?'Unavailable':money(q?.volume?.h24)),
      field('Hash rate',rateText(s.rate)),field('Beetles',count(s.bugs)),field('Est. work',workText(s.work)),field('Best hash',s.best?s.best+' bits':'No shares')));
 return h('article',{class:'launchCard'},body,h('div',{class:'rowFoot'},ca,link('https://solscan.io/tx/'+s.sig,'Tx'),link('https://pump.fun/coin/'+s.mint,'pump.fun')));
}
function firstCard(){
 const canvas=h('canvas',{width:340,height:340,'aria-label':'Shell preview'});
 const model=h('h3',{}),launch=h('a',{class:'block small'},'Launch a swarm');
 const choices=h('div',{class:'modelRail',role:'group','aria-label':'Preview a shell'});
 const choose=k=>{
    model.textContent=families[k]+' swarm';
    launch.href=localBitPath('/launch')+'?model='+k;
    for(const btn of choices.children)btn.setAttribute('aria-pressed',String(btn.title===families[k]));
    flat(canvas,tagged(houseShell().slice(),k),.04);
 };
 for(const k of keys)choices.append(tab(h('img',{src:icon(k),alt:families[k],width:23,height:23}),{title:families[k],on:{click:()=>choose(k)}}));
 choose(keys[0]);
 return h('div',{class:'firstSwarm'},
  h('div',{class:'sampleCard'},canvas,h('div',{},h('small',{},'Shell preview'),model)),
  h('div',{class:'firstText'},h('h3',{},'Choose the first shell'),h('p',{},'No verified launches yet. Pick a model to preview its beetle, then take it to the launch page.'),choices),launch);
}
function repaint(){
 const term=find.value.trim().toLowerCase();
 const visible=items.filter(s=>(!filter.value||filter.value===s.model)&&[s.name,s.symbol,'$'+s.symbol,s.mint].some(v=>v.toLowerCase().includes(term)));
 const order={work:s=>s.work,recent:s=>s.at,rate:s=>s.rate,cap:s=>quotes.get(s.mint)?.marketCap??-1}[sort.value];
 visible.sort((a,b)=>order(b)-order(a)||b.at-a.at||a.id.localeCompare(b.id));
 const pages=Math.ceil(visible.length/PAGE);
 page=Math.max(0,Math.min(page,pages-1));
 $('#boardTools').hidden=!items.length;
 status.textContent=stale?'Refresh failed. Retrying?':visible.length+' verified '+(visible.length===1?'launch':'launches');
 $('#boardMarket').hidden=!visible.length;
 const subset=visible.slice(page*PAGE,(page+1)*PAGE);
 const key=JSON.stringify([subset.map(s=>[s,quotes.get(s.mint),quotes.has(s.mint)]),stale,items.length,page,pages,Math.floor(Date.now()/60000)]);
 if(key===fingerprint)return;
 fingerprint=key;
 if(!items.length&&!stale){
   if(!root.querySelector('.firstSwarm'))root.replaceChildren(firstCard());
   return;
 }
 if(!subset.length){
   const clear=tab('Clear filters',{class:'block white small'});
   clear.onclick=()=>{filter.value=find.value='';page=0;repaint()};
   const title=items.length?'No matches':stale?'Directory unavailable':'Launch the first swarm';
   root.replaceChildren(h('div',{class:'emptyBoard'},
      h('div',{},h('h3',{},title),h('p',{},items.length?'Try another name, ticker or contract.':stale?'No new data was loaded. We?ll check again shortly.':'Pick a model and a Bitcoin payout address. Each confirmed coin gets a page of its own.')),
      items.length?clear:h('a',{href:localBitPath('/launch'),class:'block small'},'Launch a swarm')));
   return;
 }
 const grid=h('div',{class:'launchGrid'},subset.map(card));
 root.replaceChildren(grid);
 if(pages>1){
  const step=(t,d)=>tab(t,{disabled:page+d<0||page+d>=pages,on:{click:()=>{page+=d;repaint();$('#swarms').scrollIntoView()}}});
  root.append(h('nav',{class:'boardPages','aria-label':'Launch pages'},step('Previous',-1),h('span',{},(page+1)+' / '+pages),step('Next',1)));
 }
}
for(const e of [find,sort,filter])e.oninput=()=>{page=0;repaint()};
async function prices(){
 const pending=items.filter(s=>!quotes.has(s.mint)||Date.now()-quotes.get(s.mint).at>30000);
 for(let i=0;i<pending.length;i+=30){
  const mints=pending.slice(i,i+30).map(s=>s.mint);
  try{
   const pairs=await load('https://api.dexscreener.com/tokens/v1/solana/'+mints.join(','),6000);
   if(!Array.isArray(pairs))continue;
   for(const mint of mints){
    const pool=pairs.filter(p=>p.chainId==='solana'&&p.baseToken?.address===mint).sort((a,b)=>(b.liquidity?.usd||0)-(a.liquidity?.usd||0))[0];
    quotes.set(mint,{marketCap:pool?.marketCap,volume:pool?.volume,at:Date.now()});
   }
  }catch{for(const mint of mints)quotes.delete(mint)}
 }
 if(pending.length&&!root.contains(document.activeElement))repaint();
}
export async function list(){
 if(busy||document.hidden)return;
 busy=true;
 try{
   const d=await load('/api/swarms');
   if(!Array.isArray(d.swarms))throw Error();
   items=d.swarms.filter(valid);stale=false;
 }catch{stale=true}
 if(!root.contains(document.activeElement))repaint();
 try{await prices()}finally{busy=false}
}
document.addEventListener('visibilitychange',list);
