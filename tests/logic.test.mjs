import test from 'node:test';
import assert from 'node:assert/strict';
import {store} from '../service/store.mjs';
import {verifyShare,hash} from '../service/bitcoin.mjs';
import {prepare,verifyLaunch,decode} from '../service/registry.mjs';
import {jobOf,scriptOf,hex} from '../js/dig/btc.js';
import {predictor} from '../js/scheduler.js';
import {advisor} from '../service/advisor.mjs';
const btc='1BoatSLRHtKNngkdXEeobR76b53LETtpyT';
const owner='So11111111111111111111111111111111111111112', mint='11111111111111111111111111111111';
const coin={name:'Test',tick:'T',btc,desc:'',model:'qwen',img:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR5kAAAAASUVORK5CYII='};
const draft=prepare({mint,owner,coin},'https://example.invalid');
const sig='1'.repeat(64);
test('invalid addresses, links and schedulers rejected',()=>{
 for(const diff of [{model:'wrong'},{btc:btc+'a'},{web:'javascript:void(0)'}]) assert.throws(()=>prepare({mint,owner,coin:{...coin,...diff}},'https://example.invalid'));
});
test('only a successful matching Pump instruction can finalize a draft',()=>{
 const data=[hash('global:create_v2').subarray(0,8)];
 for(const t of [coin.name,coin.tick,draft.data.uri])data.push(Buffer.from([t.length,0,0,0]),Buffer.from(t));
 data.push(decode(owner),Buffer.of(0));
 let n=BigInt('0x'+Buffer.concat(data).toString('hex')),text='';
 while(n){text='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'[Number(n%58n)]+text;n/=58n}
 const tx={blockTime:1000,meta:{err:null},transaction:{signatures:[sig],message:{header:{numRequiredSignatures:2},accountKeys:[owner,mint,'6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'],instructions:[{programIdIndex:2,accounts:[1],data:text}]}}};
 const db=store(':memory:');
 const {id}=db.draft(draft);
 assert.throws(()=>db.get(id));
 assert.throws(()=>verifyLaunch(tx,{...draft.data,uri:'wrong'},sig));
 assert.throws(()=>verifyLaunch({...tx,meta:{err:{}}},draft.data,sig));
 assert.throws(()=>verifyLaunch(null,draft.data,sig));
 const result=verifyLaunch(tx,draft.data,sig);
 db.confirm(draft.data,result);db.confirm(draft.data,result);
 assert.equal(db.get(id).model,'qwen');assert.equal(db.one('SELECT COUNT(*) n FROM coins').n,1);
 db.close();
});
test('share receipt, wrong payout, stale tip, duplicate and low work',()=>{
 const tip={hash:'00'.repeat(32),mintime:0,next:{height:1,bits:0x207fffff}};
 const a={bug:'11'.repeat(8),swarm:'house',k:26,roll:0},s={id:'house',btc};
 const j=jobOf({...tip.next,prev:tip.hash,time:1700000000,script:scriptOf(btc).script,...a,bug:Buffer.from(a.bug,'hex')});
 let v;
 for(let i=0;i<50&&!v;i++){
  new DataView(j.header.buffer).setUint32(76,i,true);a.header=hex(j.header);
  try{v=verifyShare(tip,s,a)}catch{}
 }
 assert.ok(v?.block);
 assert.throws(()=>verifyShare(tip,s,{...a,k:25}));
 assert.throws(()=>verifyShare({...tip,hash:'11'.repeat(32)},s,a),{status:409});
 assert.throws(()=>verifyShare(tip,{...s,btc:'1BitcoinEaterAddressDontSendf59kuE'},a));
 const db=store(':memory:');db.record(a,v);db.record(a,v);assert.equal(db.stats(s).shares,1);db.close();
});
test('all three local predictors consume actual samples and track frame pressure',()=>{
 for(const type of ['curve','linear','neighbors']){
 const f=predictor(type);
 for(let i=0;i<20;i++)f([.5,.2,.25],.2);
 const low=f([.5,.2,.25],.2);
 for(let i=0;i<20;i++)f([.5,.8,.2],.8);
 assert.ok(f([.5,.8,.2],.8)>low);
 }
});
test('no provider inference without explicit configuration',async()=>{
 await assert.rejects(advisor({},'gpt',{}),{status:503});
});
