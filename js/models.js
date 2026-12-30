export const families = Object.freeze({claude:'Claude',gpt:'GPT',gemini:'Gemini',qwen:'Qwen',llama:'Llama'});
export const keys = Object.keys(families);
export const icon = (key) => new URL('../img/models/'+key+'.svg',import.meta.url).href;
export function tagged(shell,key) {
  const i = keys.indexOf(key);
  if(i>=0) shell[0]=20+i;
  return shell;
}
export const assets = [];
export const ready = typeof Image==='undefined' ? Promise.resolve() : Promise.all(keys.map(async (key,i)=>{
  const im = new Image();
  im.src=icon(key);
  await im.decode();
  assets[i]=im;
}));
export async function atlas(){
  await ready;
  const sheet=document.createElement('canvas');
  sheet.width=256*keys.length;sheet.height=256;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#fff9e4';ctx.fillRect(0,0,sheet.width,256);
  assets.forEach((im,i)=>ctx.drawImage(im,i*256+12,12,232,232));
  return sheet;
}
