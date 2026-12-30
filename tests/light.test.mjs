import test from 'node:test';
import assert from 'node:assert/strict';
import {verifiedTip,validateHeader,adjust} from '../service/light.mjs';
import {exchange} from '../service/peers.mjs';
import {advisor} from '../service/advisor.mjs';

test('refuse explorer disagreement, malformed headers and private peers',async()=>{
 await assert.rejects(verifiedTip(async url=>[{id:url}]),/agree/);
 assert.throws(()=>validateHeader({}),/Invalid/);
 assert.throws(()=>exchange('127.0.0.1',0),/Invalid/);
 assert.throws(()=>exchange('192.168.1.1',0),/Invalid/);
 assert.throws(()=>exchange('8.8.8.8',0,null,{network:'regtest'}),/Invalid/);
 assert.equal(adjust(0x1d00ffff,1209600),0x1d00ffff);
 assert.equal(adjust(0x1d00ffff,6048000),0x1d00ffff);
});
test('a transient local model error can be retried immediately',async()=>{
 const orig=global.fetch;
 const env={QWEN_URL:'http://127.0.0.1:43996/v1/chat/completions',QWEN_MODEL:'test'};
 const stats={pace:'steady',load:'high',device:'gpu'};
 try{
  global.fetch=async()=>new Response('',{status:503});
  await assert.rejects(advisor(env,'qwen',stats),/unavailable/);
  global.fetch=async()=>Response.json({choices:[{message:{content:'full'}}]});
  assert.equal((await advisor(env,'qwen',stats)).mode,'light');
 }finally{global.fetch=orig}
});
test('issuance readiness is independent of a Bitcoin outage',async()=>{
 Object.assign(process.env,{NODE_ENV:'test',PUBLIC_ORIGIN:'https://kabutoshi.invalid',LAUNCH_ENABLED:'true',BITCOIN_MODE:'core',ISOLATED_REGTEST:'0',SOLANA_RPC:'https://rpc.invalid'});
 delete process.env.BITCOIN_RPC;
 const {server,db}=await import('../service/app.mjs');
 const orig=global.fetch;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  global.fetch=async(url,options)=>{
   if(url!=='https://rpc.invalid')return orig(url,options);
   const {method}=JSON.parse(options.body);
   if(method==='getGenesisHash')return Response.json({result:'5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'});
   assert.equal(method,'getAccountInfo');
   return Response.json({result:{value:{executable:true}}});
  };
  const base='http://127.0.0.1:'+server.address().port;
  const config=await (await fetch(base+'/api/config')).json();
  assert.equal(config.open,true);assert.equal(config.relay,false);
  const post=body=>fetch(base+'/api/solo',{method:'POST',headers:{'content-type':'application/json',origin:process.env.PUBLIC_ORIGIN},body:JSON.stringify(body)});
  assert.equal((await post({btc:'bad'})).status,400);
  assert.equal((await post({btc:'1BoatSLRHtKNngkdXEeobR76b53LETtpyT'})).status,503);
 }finally{global.fetch=orig;server.close();db.close()}
});
