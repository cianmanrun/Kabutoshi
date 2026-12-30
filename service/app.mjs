import {createServer} from 'node:http';
import {readFileSync,mkdirSync} from 'node:fs';
import {extname} from 'node:path';
import {store} from './store.mjs';
import {lightRelay} from "./light.mjs";
import {hash,verifyShare,check,core,rpc} from './bitcoin.mjs';
import {prepare,verifyLaunch,decode} from './registry.mjs';
import {configured,advisor} from './advisor.mjs';
import {scriptOf} from '../js/dig/btc.js';
const E=process.env, port=Number(E.PORT||43991),origin=E.PUBLIC_ORIGIN||'http://127.0.0.1:'+port;
const reg=E.ISOLATED_REGTEST==='1', light=!reg&&E.BITCOIN_MODE==='light',btc=light?lightRelay():core(E), sol=E.SOLANA_RPC||'https://api.mainnet-beta.solana.com';
if(E.NODE_ENV!=='test')mkdirSync('var',{recursive:true});
const db=store(E.NODE_ENV==='test'?':memory:':reg?'var/regtest.sqlite':'var/main.sqlite');
const publicFiles=new Set(JSON.parse(readFileSync('public-files.json')).filter(p=>!p.startsWith('api/')).concat('local.js'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.json':'application/json'};
let nextCheck=0,checking;
async function network(){
 if(Date.now()<nextCheck)return;
 return checking??=Promise.all([
  rpc(sol,'getGenesisHash'),
  rpc(sol,'getAccountInfo',['6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',{encoding:'base64',dataSlice:{offset:0,length:0},commitment:'finalized'}])
 ]).then(([genesis,pump])=>{
  check(genesis==='5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'&&pump?.value?.executable,'Solana mainnet or Pump unavailable',503);
  nextCheck=Date.now()+20000;
 }).finally(()=>{checking=null});
}
const sealed=reg||!origin.startsWith('https://')||E.LAUNCH_ENABLED!=='true';
const limits=new Map();
setInterval(()=>limits.clear(),60000).unref();
const house={id:'house',name:'Kabutoshi',btc:scriptOf(E.HOUSE_BTC)?.address,model:E.HOUSE_MODEL||'claude'};
db.run('CREATE TABLE IF NOT EXISTS personal(id TEXT PRIMARY KEY,btc TEXT NOT NULL)');
function swarm(id){
 if(id==='house')return house;
 if(/^p[a-f0-9]{13}$/.test(id)){
  const row=db.one('SELECT * FROM personal WHERE id=?',id);
  check(row,'Unknown personal job',404);
  return {...row,name:'Personal',model:house.model};
 }
 return db.get(id);
}
const limit=(k,n)=>{const x=1+(limits.get(k)||0);limits.set(k,x);check(x<=n,'Too many requests',429)};
const inflight=new Set();
async function relay(row){
 if(inflight.has(row.hash))return;
 inflight.add(row.hash);
 try{
  if(light){
   if(row.state==='sent'){
    const status=await btc.status(row.height,row.hash);
    if(status!=='sent')db.run('UPDATE shares SET state=? WHERE hash=?',status,row.hash);
   }else if(await btc.submit(row.raw,row.height)>0){
    db.run("UPDATE shares SET state='sent' WHERE hash=?",row.hash);
   }else{
    const status=await btc.status(row.height,row.hash);
    if(status!=='sent')db.run('UPDATE shares SET state=? WHERE hash=?',status,row.hash);
   }
   return;
  }
  const answer=await btc.submit(row.raw);
  const state=answer===null||answer==='duplicate'||answer==='duplicate-inconclusive'?
    (await btc.active(row.hash)?'accepted':'side'):'refused';
  db.run('UPDATE shares SET state=? WHERE hash=?',state,row.hash);
 }finally{inflight.delete(row.hash)}
}
async function settle(id,sig){
 const s=db.get(id,true);
 if(s.sig){check(s.sig===sig,'Different receipt',409);return s}
 check(decode(sig).length===64,'Invalid signature');
 await network();
 const tx=await rpc(sol,'getTransaction',[sig,{encoding:'json',commitment:'finalized',maxSupportedTransactionVersion:0}]);
 if(tx?.meta?.err)check(false,'Transaction failed on Solana',400);
 return db.confirm(s,verifyLaunch(tx,s,sig));
}
db.run('CREATE TABLE IF NOT EXISTS receipts(sig TEXT PRIMARY KEY,id TEXT,ts INTEGER)');
setInterval(async()=>{
 for(const row of db.all("SELECT raw,hash,height,state FROM shares WHERE state IN ('pending','sent') LIMIT 20")) await relay(row).catch(()=>{});
 db.run('DELETE FROM receipts WHERE ts<?',Date.now()-3600000);
 for(const row of db.all('SELECT sig,id FROM receipts ORDER BY ts LIMIT 10')){
  try{await settle(row.id,row.sig);db.run('DELETE FROM receipts WHERE sig=?',row.sig)}
  catch(e){if(e.status===400)db.run('DELETE FROM receipts WHERE sig=?',row.sig)}
 }
},15000).unref();
const methods=new Set(['getBalance','getLatestBlockhash','getAccountInfo','getMultipleAccounts','getSignatureStatuses','simulateTransaction','getBlockHeight','isBlockhashValid','getFeeForMessage','getAddressLookupTable','getSlot']);
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' https://raw.githubusercontent.com https://api.dexscreener.com https://mempool.space https://blockstream.info https://solana.publicnode.com; object-src 'none'; base-uri 'none'");
 function send(value,type='application/json',status=200){
  res.writeHead(status,{'content-type':type});res.end(type==='application/json'&&!Buffer.isBuffer(value)?JSON.stringify(value):value);
 }
 try{
  const p=new URL(req.url,origin).pathname;
  if(req.method==='GET'){
   if(p==='/api/config'){
    const probe=btc.tip().then(()=>true,()=>false);
    // The launch form must not wait for a full peer discovery timeout.
    const ready=reg?probe:Promise.race([probe,new Promise(r=>setTimeout(r,1500,false).unref())]);
    const [relay,open]=await Promise.all([ready,!sealed&&network().then(()=>true,()=>false)]);
    return send({open,relay,transport:light?"p2p":"core",personal:relay&&!house.btc,house:house.btc||null,model:house.model,regtest:reg,providers:configured(E),cost:.0031,costBuy:.0046});
   }
   if(p==='/api/tip')return send(await btc.tip());
   if(p==='/api/swarms'){
    const after=new URL(req.url,origin).searchParams.get('after')||'';
    check(!after||/^[a-f0-9]{14}$/.test(after),'Invalid cursor');
    const items=db.all('SELECT id FROM coins WHERE sig IS NOT NULL AND id>? ORDER BY id LIMIT 101',after);
    return send({swarms:items.slice(0,100).map(r=>db.stats(db.get(r.id),false)),
      next:items.length>100?items[99].id:null,
      house:db.stats(house,false),count:db.one('SELECT COUNT(*) n FROM coins WHERE sig IS NOT NULL').n});
   }
   if(/^\/api\/swarm\/(house|p[a-f0-9]{13}|[a-f0-9]{14})$/.test(p))return send(db.stats(swarm(p.split('/').pop())));
   if(/^\/api\/proof\/[a-f0-9]{64}$/.test(p)){
     const r=db.one('SELECT * FROM shares WHERE hash=?',p.slice(-64));check(r,'Unknown proof',404);return send({...r,btc:swarm(r.swarm).btc});
   }
   if(/^\/(art|metadata)\/[a-f0-9]{64}$/.test(p)){
    const r=db.one('SELECT data,mime,art FROM coins WHERE digest=?',p.slice(-64));check(r,'Unknown coin',404);
    res.setHeader('Cache-Control','public, max-age=31536000, immutable');
    if(p.startsWith('/art/')) return send(r.art,r.mime);
    const c=JSON.parse(r.data);return send({name:c.name,symbol:c.symbol,description:c.descr,image:origin+c.image,twitter:c.x,telegram:c.tg,website:c.web,external_url:origin+'/s/'+c.id,bitcoin:c.btc,scheduler:c.model,showName:true});
   }
   const file=p==='/'?'index.html':p==='/market'||p==='/launch'||p==='/docs'?p.slice(1)+'.html':/^\/s\/[a-f0-9]{14}$/.test(p)?'s/detail.html':p.slice(1).replace(/^s\/(house|vs95rdrnpvfa)$/,'s/$1.html');
   check(publicFiles.has(file),'Not found',404);
   return send(readFileSync(file),types[extname(file)]|| (file.startsWith('i/')?'image/jpeg':'application/octet-stream'));
  }
  check(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']?.startsWith('application/json'),'Check request origin',403);
  const ip=E.TRUST_PROXY==='true'?req.headers['x-real-ip']:req.socket.remoteAddress;
  limit(ip,180);
  const chunks=[];let length=0;
  for await(const ch of req){length+=ch.length;check(length<=(p==='/api/coins'?2000000:32000),'Request too large',413);chunks.push(ch)}
  const a=JSON.parse(Buffer.concat(chunks).toString());check(a&&typeof a==='object','Missing data');
  if(p==='/api/solo'){
   limit(ip+'solo',10);
   check(!house.btc,'Personal mode is not enabled',403);
   const btcAddress=typeof a.btc==='string'&&a.btc.length<100&&scriptOf(a.btc)?.address;
   check(btcAddress,'Invalid Bitcoin address');
   await btc.tip();
   const id='p'+hash(btcAddress).toString('hex').slice(0,13);
   db.run('INSERT OR IGNORE INTO personal VALUES(?,?)',id,btcAddress);
   const s=swarm(id);check(s.btc===btcAddress,'Job conflict',409);
   return send(s);
  }
  if(p==='/api/advice'){
   const s=swarm(a.id);limit(ip+'adv',12);
   return send(await advisor(E,s.model,a));
  }
  if(p==='/api/shares'){
   const s=swarm(a.swarm),tip=await btc.tip(),v=verifyShare(tip,s,a);
   const row=db.record(a,v);
   if(row.state==='pending')await relay({hash:v.hash,height:v.height,raw:v.block}).catch(()=>{});
   return send({ok:true,hash:v.hash,work:db.one('SELECT sum(work) w FROM shares WHERE swarm=?',a.swarm).w,state:db.one('SELECT state FROM shares WHERE hash=?',v.hash).state});
  }
  if(p==='/api/rpc'){
   check(methods.has(a.method),'RPC method not available',403);
   const result=await rpc(sol,a.method,a.params||[]);
   return send({jsonrpc:'2.0',id:a.id,result});
  }
  if(p==='/api/coins'){
   check(!sealed,'Launch disabled',503);limit(ip+'coin',4);limit('uploads',15);
   await network();
   return send(db.draft(prepare(a,origin)));
  }
  if(/^\/api\/coins\/[a-f0-9]{14}$/.test(p)){
   const id=p.slice(-14);
   try{return send(await settle(id,a.sig))}
   catch(error){
    if([409,503].includes(error.status)&&decode(a.sig).length===64){
     db.run('INSERT OR IGNORE INTO receipts VALUES(?,?,?)',a.sig,id,Date.now());
     return send({pending:true},'application/json',202);
    }throw error;
   }
  }
  check(false,'Route not found',404);
 }catch(e){
  const status=e.status||(e instanceof SyntaxError?400:503);
  send({error:e.status?e.message:'Service unavailable',stale:status===409},'application/json',status);
 }
});
export {server,db};
if(light&&E.NODE_ENV!=='test')btc.tip().catch(()=>{});
if (process.env.NODE_ENV!=='test')server.listen(port,reg?'127.0.0.1':E.BIND||'127.0.0.1',()=>console.log('Kabutoshi '+origin+(reg?' isolated regtest':'')));
