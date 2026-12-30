import {keys} from '../js/models.js';
import {check} from './bitcoin.mjs';
const modes=['light','steady','full'];
const cache=new Map();
const local=(env,k)=>k==='qwen'&&/^http:\/\/127\.0\.0\.1:\d+\/v1\/chat\/completions$/.test(env.QWEN_URL);
export function configured(env){
 return keys.filter(k=>env[k.toUpperCase()+'_MODEL']&&env[k.toUpperCase()+'_URL']&&(local(env,k)||env[k.toUpperCase()+'_KEY']));
}
// Only derived device buckets go to the configured vendor, never wallets or user prompts.
export async function advisor(env,key,stats){
 check(configured(env).includes(key),'Scheduler offline',503);
 const {pace,load,device}=stats;
 check(modes.includes(pace)&&['low','medium','high'].includes(load)&&['cpu','gpu'].includes(device),'Invalid profile');
 const bucket=[key,pace,load,device].join('|'),previous=cache.get(bucket);
 if(previous?.expiry>Date.now())return previous.request;
 const conf=n=>env[key.toUpperCase()+'_'+n],model=conf('MODEL');
 const request=(async()=>{
  const prompt='Choose one browser resource limit for a responsive foreground page. Current limit '+pace+', frame delay '+load+', compute device '+device+'. High delay requires light. Reply only light, steady, or full.';
  const headers={'Content-Type':'application/json'};
  const body={model,messages:[{role:'user',content:prompt}]};
  if(key==='claude'){headers['x-api-key']=conf('KEY');headers['anthropic-version']='2023-06-01';body.max_tokens=32}
  else if(local(env,key))Object.assign(body,{temperature:0,max_tokens:8,grammar:'root ::= "light" | "steady" | "full"'});
  else headers.Authorization='Bearer '+conf('KEY');
  const response=await fetch(conf('URL'),{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(7500)});
  check(response.ok,'Scheduler unavailable',503);
  const data=await response.json();
  const mode=(key==='claude'?data.content?.[0]?.text:data.choices?.[0]?.message?.content)?.trim()?.toLowerCase();
  check(modes.includes(mode),'Invalid scheduler reply',503);
  return {model,key,mode:load==='high'?'light':mode};
 })();
 cache.set(bucket,{expiry:Date.now()+300000,request});
 try{return await request}catch(error){if(cache.get(bucket)?.request===request)cache.delete(bucket);throw error}
}
