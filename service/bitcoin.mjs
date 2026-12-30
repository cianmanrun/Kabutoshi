import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {coinbaseOf,blockOf,scriptOf,show,numberOf,zerosOf,targetOf,difficultyOf,workOf,subsidyOf} from '../js/dig/btc.js';
export const hash = b=>createHash('sha256').update(b).digest();
const double = b=>hash(hash(b));
export function check(ok, message, status=400) {
  if (!ok) throw Object.assign(new Error(message),{status});
}
export async function rpc(url,method,params=[],auth) {
  const headers={'content-type':'application/json'};
  if(auth) headers.authorization='Basic '+Buffer.from(auth).toString('base64');
  const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(9000)});
  const j=await r.json();
  check(!j.error && r.ok && Object.hasOwn(j,'result'),'Node could not complete request',503);
  return j.result;
}
export function core(env) {
  const node=env.BITCOIN_RPC, network=env.ISOLATED_REGTEST==='1'?'regtest':'main';
  const call=(method,params)=>rpc(node,method,params,env.BITCOIN_COOKIE?readFileSync(env.BITCOIN_COOKIE,'utf8').trim():env.BITCOIN_AUTH);
  let tip, request;
  async function load() {
    check(node && (node.startsWith('https://')||/^http:\/\/(127\.0\.0\.1|localhost):/.test(node)),'Bitcoin relay not configured',503);
    const chain=await call('getblockchaininfo');
    check(chain.chain===network && !chain.initialblockdownload && chain.headers===chain.blocks,'Bitcoin node not in sync',503);
    const template=await call('getblocktemplate',[{rules:['segwit']}]);
    check(template.previousblockhash===chain.bestblockhash && template.height===chain.blocks+1,'Tip changed, retry',503);
    const bits=parseInt(template.bits,16),height=template.height;
    const blocks=await Promise.all(Array.from({length:Math.min(10,height)},async(_,i)=>{
      const id=await call('getblockhash',[height-1-i]);
      const b=await call('getblockheader',[id]);
      return {hash:id,height:b.height,time:b.time,txs:b.nTx,bits:parseInt(b.bits,16),version:b.version,prev:b.previousblockhash,root:b.merkleroot,nonce:b.nonce};
    }));
    check(blocks[0].hash===template.previousblockhash,'Tip changed',503);
    tip={...blocks[0],before:blocks[0].prev,blocks,network,relay:true,at:Date.now(),mintime:template.mintime,next:{height,bits,difficulty:difficultyOf(bits),work:workOf(bits),reward:Number(subsidyOf(height))/1e8}};
    return tip;
  }
  return {
    tip:async()=>tip && Date.now()-tip.at<5000?tip:(request??=load().finally(()=>{request=null})),
    submit:async raw=>{
      const result=await call('submitblock',[raw]);
      tip=null;
      return result;
    },
    active:async id=>(await call('getblockheader',[id])).confirmations>0
  };
}
// Verify by rebuilding the one-transaction coinbase from the immutable launch record.
export function verifyShare(t,s,a) {
  check(a.swarm===s.id && /^[a-f0-9]{16}$/.test(a.bug) && /^[a-f0-9]{160}$/.test(a.header) &&
    Number.isInteger(a.k)&&a.k>=26&&a.k<=64&&Number.isInteger(a.roll)&&a.roll>=0&&a.roll<=4294967295,'Malformed share');
  const h=Buffer.from(a.header,'hex'), btc=scriptOf(s.btc);
  check(btc && h.readUInt32LE(0)===0x20000000,'Invalid header');
  check(show(h.subarray(4,36))===t.hash,'Previous block changed',409);
  const time=h.readUInt32LE(68);
  check(time>=t.mintime && time<=Math.floor(Date.now()/1000)+120 && h.readUInt32LE(72)===t.next.bits,'Invalid timestamp or target');
  const height=t.next.height,cb=coinbaseOf({height,script:btc.script,swarm:s.id,bug:Buffer.from(a.bug,'hex'),k:a.k,roll:a.roll});
  check(double(cb).equals(h.subarray(36,68)),'Wrong payout or work commitment');
  const digest=double(h),best=zerosOf(digest),won=numberOf(digest)<=targetOf(t.next.bits);
  check(best>=a.k || won,'Insufficient work');
  return {height,hash:show(digest),best,work:best>=a.k?2**a.k:0,block:won?Buffer.from(blockOf(h,cb)).toString('hex'):null};
}
