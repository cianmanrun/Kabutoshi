import {exchange} from '../service/peers.mjs';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {verifyShare} from '../service/bitcoin.mjs';
import {jobOf,scriptOf,hex} from '../js/dig/btc.js';
// Local regtest only. Uses an isolated, wallet-free bitcoin-cli data directory.
for(const p2p of [false,true])test(p2p?'isolated P2P block request and acceptance':'isolated submitblock round trip',{skip:!process.env.REGTEST_DIR||(p2p&&!process.env.REGTEST_PEER_PORT)},async()=>{
 const call=(...args)=>execFileSync(process.env.BTC_CLI||'bitcoin-cli',
   ['-regtest','-datadir='+process.env.REGTEST_DIR,'-rpcport=29481',...args],{encoding:'utf8'}).trim();
 assert.equal(JSON.parse(call('getblockchaininfo')).chain,'regtest');
 const t=JSON.parse(call('getblocktemplate','{"rules":["segwit"]}'));
 assert.ok(t.height<150);
 const tip={hash:t.previousblockhash,mintime:t.mintime,next:{height:t.height,bits:parseInt(t.bits,16)}};
 const a={bug:'12'.repeat(8),swarm:'house',k:26,roll:1},s={id:'house',btc:'1BoatSLRHtKNngkdXEeobR76b53LETtpyT'};
 const j=jobOf({...tip.next,prev:tip.hash,time:t.curtime,script:scriptOf(s.btc).script,...a,bug:Buffer.from(a.bug,'hex')});
 let v;
 for(let i=0;i<64&&!v;i++){
   new DataView(j.header.buffer).setUint32(76,i,true);a.header=hex(j.header);
   try{v=verifyShare(tip,s,a)}catch(e){if(e.message!=='Insufficient work')throw e}
 }
 assert.ok(v.block);
 if(p2p){
  const ok=await exchange('127.0.0.1',t.height-1,Buffer.from(v.block,'hex'),{network:'regtest',port:Number(process.env.REGTEST_PEER_PORT)});
  assert.ok(ok,'Core did not request the advertised block');
  for(let i=0;i<20&&call('getbestblockhash')!==v.hash;i++)await new Promise(r=>setTimeout(r,100));
 }else assert.equal(call('submitblock',v.block),'');
 assert.equal(call('getbestblockhash'),v.hash);
 assert.equal(call('submitblock',v.block),'duplicate');
 console.log('Regtest height',t.height,v.hash);
});
