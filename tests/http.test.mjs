import test from 'node:test';
import assert from 'node:assert/strict';
test('HTTP app: launch disabled without dependencies and no private files served',async()=>{
 process.env.NODE_ENV='test';
 delete process.env.BITCOIN_RPC;
 delete process.env.LAUNCH_ENABLED;
 process.env.PUBLIC_ORIGIN='http://127.0.0.1:43991';
 const {server,db}=await import('../service/app.mjs');
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 try{
  for(const path of ['/','/launch','/docs','/s/1234567890abcd','/js/board.js'])assert.equal((await fetch(url+path)).status,200,path);
  for(const path of ['/.env','/var/main.sqlite','/service/app.mjs','/.git/config'])assert.equal((await fetch(url+path)).status,404);
  const cfg=await (await fetch(url+'/api/config')).json();assert.equal(cfg.open,false);assert.equal(cfg.relay,false);
  assert.equal((await (await fetch(url+'/api/swarms')).json()).count,0);
  const post=(path,data,origin=process.env.PUBLIC_ORIGIN)=>fetch(url+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
  assert.equal((await post('/api/coins',{})).status,503);
  assert.equal((await post('/api/rpc',{method:'sendTransaction'})).status,403);
  assert.equal((await post('/api/shares',{},'https://example.org')).status,403);
 }finally{await new Promise(r=>server.close(r));db.close()}
});
