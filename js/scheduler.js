import {scriptOf} from './dig/btc.js';
import {families} from './models.js';
const levels=['light','steady','full'];
// Online prediction on local observations. No training data leaves the tab.
export function predictor(type){
 const data=[];
 return function step(x,y){
   const last=data.at(-1);
   if(last)last.y=y;
   data.push({x});
   if(data.length>40)data.shift();
   const rows=data.slice(0,-1);
   if(rows.length<4)return y;
   if(type==='neighbors'){
     const close=rows.map(r=>[r.x.reduce((v,n,i)=>v+(x[i]-n)**2,0),r.y]).sort((a,b)=>a[0]-b[0]).slice(0,4);
     return close.reduce((v,p)=>v+p[1],0)/close.length;
   }
   const features=a=>type==='curve'?[1,...a,...a.map(v=>v*v)]:[1,...a];
   const weights=features(x).map(()=>0);
   const dot=a=>a.reduce((s,v,i)=>s+weights[i]*v,0);
   for(let i=0;i<10;i++)for(const row of rows){
     const input=features(row.x),err=row.y-dot(input);
     input.forEach((v,j)=>weights[j]=.999*weights[j]+.055*err*v);
   }
   return Math.max(0,dot(features(x)));
 };
}
export function monitor(dig,option,box){
 const predict=predictor(option.fit);
 let frame,previous=performance.now(),samples=[],stamp=0,advice=2,remote='',running=false;
 const line=document.createElement('div');
 line.className='advisor-line';
 document.body.append(line);
 function measure(t){
   samples.push(t-previous);previous=t;
   if(samples.length>180)samples.shift();
   frame=requestAnimationFrame(measure);
 }
 const decide=async()=>{
   if(!dig.running||document.hidden||samples.length<2)return;
   const a=samples.splice(0).sort((a,b)=>a-b),p90=a[Math.floor(.9*a.length)];
   const load=p90>50?'high':p90>28?'medium':'low';
   const prediction=predict([levels.indexOf(dig.mode)/2,Math.min(1,p90/80),Math.min(1,dig.rate/1e9)],Math.min(1,p90/80))*80;
   const ceiling=levels.indexOf(option.limit);
   const max=Math.min(ceiling,advice);
   const limit=p90>50||prediction>50?0:p90>28||prediction>28?1:2;
   const pace=levels[Math.min(limit,max,levels.indexOf(dig.mode)+1)];
   if(pace!==dig.mode)dig.setMode(pace);
   line.textContent=(remote||'Local '+option.fit)+' / '+Math.round(p90)+' ms frame / '+Math.round(prediction)+' ms forecast / '+pace;
   if(!option.cloud||running||stamp>Date.now()-60000)return;
   stamp=Date.now();running=true;
   try{
     const r=await fetch('/api/advice',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:dig.swarm.id,pace,load,device:dig.kind}),signal:AbortSignal.timeout(9000)});
     const msg=await r.json();
     if(!r.ok||msg.key!==dig.swarm.model||!levels.includes(msg.mode)) throw Error();
     advice=levels.indexOf(msg.mode);remote=families[msg.key]+' / '+msg.model;
   }catch{remote='Provider offline / local '+option.fit;advice=0}
   finally{running=false}
 };
 box.querySelectorAll('[data-m]').forEach(b=>{b.disabled=levels.indexOf(b.dataset.m)>levels.indexOf(option.limit)});
 frame=requestAnimationFrame(measure);
 const timer=setInterval(decide,3000);
 const stop=dig.on('state',()=>{if(!dig.running){clearInterval(timer);cancelAnimationFrame(frame);line.remove();stop()}});
}
export async function consent(s){
 const d=document.createElement('dialog');
 d.className='dig-consent';
 const model=families[s.model]||'Local';
 const personal=s.personal&&s.id==='house'&&!s.btc;
 const can=!!(s.btc||personal)&&s.relay&&!s.archive;
 d.innerHTML='<h2></h2><p class="brief"></p><code></code><section><label>Maximum load<select id="power"><option value="light">Light</option><option value="steady">Steady</option><option value="full">Full</option></select></label><label>Local predictor<select id="fit"><option value="linear">Linear regression</option><option value="neighbors">Nearest neighbors</option><option value="curve">Quadratic regression</option></select></label><label class="cloud"><input type="checkbox"> Ask the selected AI for advice</label><p class="provider"></p></section><div><button type="button" class="block white cancel">Close</button><button type="button" class="block start">Start mining</button></div>';
 const q=x=>d.querySelector(x);
 q('h2').textContent=can?'Mine Bitcoin with this swarm?':s.archive?'Archived swarm':'Mining offline';
 q('.brief').textContent=can?'This uses electricity and may heat your CPU or GPU. Mining stops when you hide the tab or press Stop. All block rewards go to the following address. You earn no share.':s.archive?'This record is preserved for inspection. No work can be submitted.':!s.relay?'The Bitcoin relay is offline on this site. No computation started.':'No payout address is set for this swarm. No computation started.';
 q('code').textContent=s.btc||'';
 q('section').hidden=q('.start').hidden=!can;
 if(!can){q('section').remove();q('.start').remove()}
 else {
   if(personal){
     q('h2').textContent='Mine for your own address?';
     q('.brief').textContent='No shared payout is set. Your public Bitcoin address goes to the server and receives the entire subsidy if your block wins. Solo odds are extremely low. Mining uses electricity and heats your device. Hide this tab or press Stop to end it.';
     const label=document.createElement('label');
     label.textContent='Public Bitcoin address';
     const input=document.createElement('input');
     input.id='reward';input.placeholder='bc1?, 1? or 3?';input.maxLength=90;input.autocomplete='off';input.spellcheck=false;
     input.style.cssText='width:100%;padding:.45em;font:inherit;border:1px solid currentColor;background:transparent;color:inherit';
     label.append(input);q('section').prepend(label);
     input.oninput=()=>{q('code').textContent=''};
   }
   q('.cloud').hidden=!s.cloud;
   if(!s.cloud)q('.cloud').remove();
   q('.provider').textContent=s.cloud?model+' receives only device class, frame-delay range and pace through the server. The local predictor enforces your limit.':model+' is not connected. This session uses only the local predictor.';
 }
 document.body.append(d);
 return new Promise(resolve=>{
   let options=null;
   d.onclose=()=>{d.remove();resolve(options)};
   q('.cancel').onclick=()=>d.close();
   if(can)q('.start').onclick=async()=>{
     const next={fit:q('#fit').value,limit:q('#power').value,cloud:!!q('.cloud input')?.checked};
     if(personal){
       const input=q('#reward'),btc=scriptOf(input.value.trim())?.address;
       if(!btc){q('code').textContent='Enter a valid Bitcoin mainnet address.';input.focus();return}
       input.disabled=q('.start').disabled=true;
       try{
         const r=await fetch('/api/solo',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({btc}),signal:AbortSignal.timeout(12000)});
         const job=await r.json();
         if(!r.ok||job.btc!==btc||!/^p[a-f0-9]{13}$/.test(job.id))throw Error();
         next.personal=job;
       }catch{q('code').textContent='Personal mining is unavailable. Please retry.';return}
       finally{input.disabled=q('.start').disabled=false}
     }
     if(!d.open||document.hidden){d.close();return}
     options=next;d.close();
   };
   d.showModal();
 });
}
