import {check,hash} from './bitcoin.mjs';
import {headerOf,show,rev,unhex,bitsOf,targetOf,numberOf,difficultyOf,workOf,subsidyOf} from '../js/dig/btc.js';
import {deliver,relayAvailable} from './peers.mjs';

const urls=['https://mempool.space/api','https://blockstream.info/api'];
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
async function get(url,plain=false){
 const r=await fetch(url,{signal:AbortSignal.timeout(6500),redirect:'error',cache:'no-store'});
 check(r.ok,'Explorer unavailable',503);
 return plain?(await r.text()).trim():r.json();
}
export function validateHeader(b){
 check(b&&hex(b.id)&&hex(b.merkle_root)&&hex(b.previousblockhash)&&
  ['height','version','nonce','bits','timestamp','mediantime'].every(k=>Number.isSafeInteger(b[k]))&&
  b.height>=1&&b.bits>0&&b.bits<=0x1d00ffff&&(b.bits&0x00800000)===0,'Invalid Bitcoin data',503);
 const input=headerOf({version:b.version,prev:b.previousblockhash,root:rev(unhex(b.merkle_root)),time:b.timestamp,bits:b.bits,nonce:b.nonce});
 const d=hash(hash(input));
 check(show(d)===b.id&&numberOf(d)<=targetOf(b.bits),'Invalid explorer header',503);
 return {hash:b.id,height:b.height,time:b.timestamp,bits:b.bits,txs:b.tx_count,version:b.version,prev:b.previousblockhash,root:b.merkle_root,nonce:b.nonce};
}
export function adjust(bits,seconds){
 const interval=1209600;
 const elapsed=Math.max(interval/4,Math.min(seconds,4*interval));
 const target=targetOf(bits)*BigInt(elapsed)/BigInt(interval);
 return bitsOf(target>targetOf(0x1d00ffff)?targetOf(0x1d00ffff):target);
}
export async function verifiedTip(read=get){
 const sources=await Promise.all(urls.map(u=>read(u+'/blocks')));
 const a=sources[0]?.[0],b=sources[1]?.[0];
 check(a&&b&&a.id===b.id&&a.height===b.height&&a.mediantime===b.mediantime,'Waiting for both explorers to agree',503);
 const blocks=sources[0].slice(0,10).map(validateHeader);
 check(blocks.length===10&&blocks.every((v,i)=>!i||(blocks[i-1].prev===v.hash&&blocks[i-1].height===v.height+1)),'Broken header sequence',503);
 const tip=blocks[0],height=tip.height+1,now=Date.now()/1000;
 check(tip.time>now-10800&&tip.time<now+7200&&a.mediantime<now+120,'Stale Bitcoin data',503);
 let bits=tip.bits;
 if(height%2016===0){
  const h=height-2016;
  const ids=await Promise.all(urls.map(u=>read(u+'/block-height/'+h,true)));
  check(ids[0]===ids[1]&&hex(ids[0]),'Difficulty boundary disagrees',503);
  const first=validateHeader(await read(urls[0]+'/block/'+ids[0]));
  check(first.height===h&&first.hash===ids[0],'Invalid retarget header',503);
  bits=adjust(bits,tip.time-first.time);
 }
 return {...tip,blocks,network:'main',before:tip.prev,at:Date.now(),relay:true,source:'p2p',mintime:a.mediantime+1,
   next:{height,bits,difficulty:difficultyOf(bits),work:workOf(bits),reward:Number(subsidyOf(height))/1e8}};
}
export function lightRelay(){
 let current,pending,probe,until=0,ready=false;
 async function refresh(){
  const tip=await verifiedTip();
  if(until<=Date.now()){
   probe??=relayAvailable(tip.height).then(ok=>{ready=ok;until=Date.now()+(ok?300000:20000)}).finally(()=>{probe=null});
   await probe;
  }
  check(ready,'Bitcoin peers unavailable',503);
  current=tip;
  return tip;
 }
 return {
  tip:async()=>current&&Date.now()-current.at<10000?current:(pending??=refresh().finally(()=>{pending=null})),
  async submit(raw,height){
   const count=await deliver(height-1,raw);
   current=null;
   return count;
  },
  async status(height,id){
   const ids=await Promise.all(urls.map(u=>get(u+'/block-height/'+height,true)));
   if(ids[0]!==ids[1]||!hex(ids[0]))return 'sent';
   return ids[0]===id?'accepted':'side';
  }
 };
}
