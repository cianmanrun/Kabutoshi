import {hash,check} from './bitcoin.mjs';
import {scriptOf} from '../js/dig/btc.js';
import {keys} from '../js/models.js';
const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const pump='6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P';
export function decode(text){
  check(typeof text==='string' && text.length<=1800,'Invalid base58');
  let n=0n;
  for(const c of text){const i=alphabet.indexOf(c);check(i>=0,'Not base58');n=n*58n+BigInt(i)}
  const hex=n.toString(16);
  return Buffer.concat([Buffer.alloc(text.match(/^1*/)[0].length),n?Buffer.from(hex.length%2?'0'+hex:hex,'hex'):Buffer.alloc(0)]);
}
export function prepare({mint,owner,coin:c},origin){
  check(decode(mint).length===32&&decode(owner).length===32&&mint!==owner,'Invalid Solana keys');
  check(c && typeof c.name==='string' && c.name.trim() && Buffer.byteLength(c.name)<=32 && typeof c.tick==='string' && c.tick.trim() && Buffer.byteLength(c.tick)<=10 && !/[\x00-\x1f\u202a-\u202e]/.test(c.name+c.tick),'Invalid name or symbol');
  const btc=scriptOf(c.btc);
  check(btc&&keys.includes(c.model),'Select a scheduler and a valid Bitcoin address');
  check(typeof c.desc==='string' && c.desc.length<=600,'Invalid description');
  for (const v of [c.web,c.x,c.tg]) if(v) check(typeof v==='string' && v.length<=300 && URL.canParse(v)&&new URL(v).protocol==='https:','Use an HTTPS link');
  const m=typeof c.img==='string' && c.img.match(/^data:image\/(png|jpeg|gif);base64,([A-Za-z0-9+/=]+)$/);
  check(m,'Use a PNG, JPEG or GIF');
  const image=Buffer.from(m[2],'base64');
  check(image.length<=1400000&&image.toString('hex',0,4).startsWith({png:'89504e47',jpeg:'ffd8ff',gif:'47494638'}[m[1]]),'Invalid image');
  const data={mint,owner,name:c.name,symbol:c.tick,btc:btc.address,model:c.model,descr:c.desc,x:c.x||'',tg:c.tg||'',web:c.web||'',imageDigest:hash(image).toString('hex')};
  const digest=hash(JSON.stringify(data)).toString('hex'),id=digest.slice(0,14);
  return {data:{...data,id,image:'/art/'+digest,uri:origin+'/metadata/'+digest},image,digest,mime:'image/'+m[1]};
}
export function verifyLaunch(tx,s,sig){
  check(tx && tx.meta?.err===null && tx.transaction.signatures[0]===sig,'Not finalized or transaction failed',409);
  const m=tx.transaction.message;
  const accounts=[...m.accountKeys,...(tx.meta.loadedAddresses?.writable||[]),...(tx.meta.loadedAddresses?.readonly||[])];
  check(accounts[0]===s.owner && accounts.slice(0,m.header.numRequiredSignatures).includes(s.mint),'Missing mint or owner signature');
  const tag=hash('global:create_v2').subarray(0,8);
  const ix=m.instructions.find(i=>accounts[i.programIdIndex]===pump && accounts[i.accounts[0]]===s.mint && decode(i.data).subarray(0,8).equals(tag));
  check(ix,'Missing Pump create_v2');
  const data=decode(ix.data);
  let p=8;
  for (const value of [s.name,s.symbol,s.uri]){
    check(p+4<=data.length,'Malformed Pump instruction');
    const size=data.readUInt32LE(p);p+=4;
    check(size===Buffer.byteLength(value)&&data.subarray(p,p+size).toString()===value,'Coin metadata mismatch');
    p+=size;
  }
  check(data.subarray(p,p+32).equals(decode(s.owner)),'Creator mismatch');
  check(Number.isSafeInteger(tx.blockTime)&&tx.blockTime>0,'Missing transaction time',409);
  return {sig,at:tx.blockTime*1000};
}
