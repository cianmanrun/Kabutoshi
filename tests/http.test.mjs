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
  const market=await fetch(url+'/market');
  assert.equal(market.status,200);
  assert.match(await market.text(),/id="lineup"/);
  assert.equal((await fetch(url+'/api/swarms?after=bad')).status,400);
  // In-memory fixtures only. Include a pending draft and cross a directory boundary.
  for(let i=0;i<103;i++){
   const id=i.toString(16).padStart(14,'0');
   db.run('INSERT INTO coins(id,data,sig,at) VALUES(?,?,?,?)',id,JSON.stringify({id}),i===0?null:id,1234);
  }
  const first=await (await fetch(url+'/api/swarms')).json();
  assert.equal(first.count,102);assert.equal(first.swarms.length,100);
  const tail=await (await fetch(url+'/api/swarms?after='+first.next)).json();
  assert.equal(tail.next,null);assert.equal(tail.swarms.length,2);
  const ids=first.swarms.concat(tail.swarms).map(x=>x.id);
  assert.equal(new Set(ids).size,102);assert.ok(!ids.includes('0'.repeat(14)));
  const post=(path,data,origin=process.env.PUBLIC_ORIGIN)=>fetch(url+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
  assert.equal((await post('/api/coins',{})).status,503);
  assert.equal((await post('/api/rpc',{method:'sendTransaction'})).status,403);
  assert.equal((await post('/api/shares',{},'https://example.org')).status,403);
 }finally{await new Promise(r=>server.close(r));db.close()}
});
