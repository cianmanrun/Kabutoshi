// Small, outbound-only Bitcoin v1 transport. No inbound listener, wallet,
// transaction relay or address book. Only serve a requested full block.
import {connect,isIPv4} from 'node:net';
import {resolve4} from 'node:dns/promises';
import {randomBytes,createHash} from 'node:crypto';
const magic={main:'f9beb4d9',regtest:'fabfb5da'};
const digest=p=>createHash('sha256').update(p).digest();
const sum=p=>digest(digest(p));
const empty=Buffer.alloc(0);
function packet(network,cmd,data=empty){
 const header=Buffer.alloc(24);
 header.write(magic[network],0,'hex'); header.write(cmd,4,'ascii');
 header.writeUInt32LE(data.length,16); sum(data).copy(header,20,0,4);
 return Buffer.concat([header,data]);
}
function version(height,port){
 const client=Buffer.from('/Kabutoshi:1.0/');
 const p=Buffer.alloc(86+client.length);
 p.writeInt32LE(70016);p.writeBigUInt64LE(8n,4);p.writeBigUInt64LE(8n,46);p.writeBigInt64LE(BigInt(Math.floor(Date.now()/1000)),12);
 for(const i of [20,46]){
  p.writeUInt16BE(0xffff,i+18);p.writeUInt16BE(port,i+24);
 }
 randomBytes(8).copy(p,72);
 p[80]=client.length;client.copy(p,81);
 p.writeInt32LE(height,81+client.length);
 return p;
}
function requestsBlock(p,id){
 if(!p.length)return false;
 const short=p[0]<253;
 if(!short&&(p[0]!==253||p.length<3))return false;
 const count=short?p[0]:p.readUInt16LE(1),start=short?1:3;
 if(count>50000||p.length!==start+count*36)return false;
 for(let i=start;i<p.length;i+=36){
  const kind=p.readUInt32LE(i);
  if((kind===2||kind===0x40000002)&&p.subarray(i+4,i+36).equals(id))return true;
 }
 return false;
}
function publicIPv4(host){
 if(!isIPv4(host))return false;
 const [a,b]=host.split('.').map(Number);
 return a>0&&a<224&&a!==10&&a!==127&&!(a===100&&b>=64&&b<=127)
  &&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)
  &&!(a===192&&[0,168].includes(b))&&!(a===198&&[18,19,51].includes(b))&&!(a===203&&b===0);
}
export function exchange(host,height,block=null,{network='main',port=8333,ms=5500}={}){
 if(network==='regtest'?host!=='127.0.0.1':network!=='main'||!publicIPv4(host)||port!==8333)throw Error('Invalid Bitcoin peer');
 const id=block?sum(block.subarray(0,80)):null;
 return new Promise(resolve=>{
  let buf=empty,handshake=false,ready=false,done=false,received=0;
  const socket=connect({host,port,family:4});
  const timer=setTimeout(()=>finish(false),ms);
  function finish(ok){
   if(done)return;done=true;clearTimeout(timer);
   socket.destroy();resolve(ok);
  }
  const write=(name,data)=>socket.write(packet(network,name,data));
  socket.once('connect',()=>write('version',version(height,port)));
  socket.on('error',()=>finish(false));socket.on('close',()=>finish(false));
  socket.on('data',chunk=>{
   if(done)return;
   received+=chunk.length;
   if(received>2_100_000)return finish(false);
   buf=Buffer.concat([buf,chunk]);
   while(!done&&buf.length>=24){
    const n=buf.readUInt32LE(16);
    if(buf.subarray(0,4).toString('hex')!==magic[network]||n>1800003)return finish(false);
    if(buf.length<24+n)return;
    const name=buf.subarray(4,16).toString('ascii').split('\0')[0];
    const p=buf.subarray(24,24+n);
    if(!sum(p).subarray(0,4).equals(buf.subarray(20,24)))return finish(false);
    buf=buf.subarray(24+n);
    if(name==='version'&&!handshake){
     if(p.length<80||p.readInt32LE(0)<70001)return finish(false);
     handshake=true;write('verack');
    }else if(name==='verack'&&handshake&&!ready){
     ready=true;
     if(!block)return finish(true);
     write('headers',Buffer.concat([Buffer.of(1),block.subarray(0,80),Buffer.of(0)]));
    }else if(name==='ping'&&p.length===8)write('pong',p);
    else if(ready&&block&&name==='getdata'&&requestsBlock(p,id)){
     socket.end(packet(network,'block',block),()=>finish(true));return;
    }
   }
  });
 });
}
const seeds=['seed.bitcoin.sipa.be','dnsseed.bluematt.me','seed.bitcoinstats.com'];
let pool=[],until=0;
async function records(name){
 const direct=await resolve4(name).catch(()=>[]);
 if(direct.some(publicIPv4))return direct;
 // Some desktop resolvers supply only synthetic IPs for P2P DNS seeds.
 const response=await fetch('https://dns.google/resolve?type=A&name='+name,{signal:AbortSignal.timeout(4000)});
 const json=await response.json();
 return (json.Answer||[]).filter(a=>a.type===1).map(a=>a.data);
}
async function peers(){
 if(pool.length<4||Date.now()>until){
  const groups=await Promise.all(seeds.map(s=>records(s).catch(()=>[])));
  pool=[...new Set(groups.flat())].filter(publicIPv4);
  until=Date.now()+900000;
 }
 const distinct=new Map();
 for(const ip of pool)distinct.set(ip.split('.').slice(0,2).join('.'),ip);
 return [...distinct.values()].sort(()=>Math.random()-.5);
}
export async function relayAvailable(height){
 const hosts=(await peers()).slice(0,4);
 try{
  await Promise.any(hosts.map(async host=>{
   if(!await exchange(host,height))throw Error('Peer unavailable');
  }));
  return true;
 }catch{return false}
}
export async function deliver(height,raw){
 const block=Buffer.from(raw,'hex');
 const hosts=(await peers()).slice(0,48);
 let delivered=0;
 for(let i=0;i<hosts.length&&delivered<3;i+=16){
  const answers=await Promise.all(hosts.slice(i,i+16).map(h=>exchange(h,height,block,{ms:9000})));
  delivered+=answers.filter(Boolean).length;
 }
 return delivered;
}
