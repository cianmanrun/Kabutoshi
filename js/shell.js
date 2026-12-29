// The shell of a coin's beetle: SHA-256 of its name, read as a pattern. The same name has the same shell everywhere.
import { sha256, hex } from './dig/btc.js'; import { shellOf, houseShell } from '../kit/bug.js';
export { houseShell };
export const nameHash = (name) => sha256(new TextEncoder().encode(name.trim()));
export const nameShell = (name) => shellOf(nameHash(name)); export const nameHex = (name) => hex(nameHash(name));
/** Ink illustration for thumbnails and the no-WebGL portrait. */
export function flat(canvas, shell = houseShell(), pad = .1) {
  const c=canvas.getContext('2d'), ink='#171411', paper='#fffbe8', orange='#fc8a0d';
  const width=canvas.width, height=canvas.height;
  const scale=Math.min(width,height)*(1-2*pad)/44;
  c.save();
  c.fillStyle='#fff';
  c.fillRect(0,0,width,height);
  c.translate(width/2,height/2); c.scale(scale,scale);
  c.lineCap=c.lineJoin='round';
  const pen=(d,color,w)=>{
    c.strokeStyle=color; c.lineWidth=w;
    c.stroke(new Path2D(d));
  };
  const oval=(x,y,rx,ry,color)=>{
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    c.fillStyle=color; c.fill();
  };
  for(const side of [-1,1]){
    c.save(); c.scale(side,1);
    pen('M7 -5 Q13 -12 16 -12 L17 -15 M8 1 Q17 -2 18 0 L20 0 M9 10 Q16 12 17 16 L19 17',ink,2.12);
    pen('M4 -10 Q6 -15 10 -16',ink,1);
    oval(10,-16,1.24,1,ink); c.restore();
  }
  oval(0,-3,10.6,5.6,ink);
  oval(0,9,12,11.7,ink);
  oval(0,9,9.6,9.3,paper);
  if(houseShell().every((v,i)=>shell[i]===v)){
    c.save(); c.translate(0,9); c.rotate(.14);
    pen('M-3 -4H1C5 -4 5 -.7 1 0H-1 M1 0C5 0 5 4 1 4H-3 M-1.8 -4V4',orange,1.8);
    pen('M-1.65 -6V-4 M.55 -6V-4 M-1.65 4V6 M.55 4V6',orange,1.15);
    c.restore();
  } else {
    c.save(); c.clip();
    shell.forEach((v,i)=>{
      if(v!==1) oval((i%21)-10, Math.floor(i/21)-.6,.78,.76,v===2?orange:ink);
    });
    c.restore();
  }
  pen('M-8 -2L-6 -1L-4 -2 M4 -2L6 -1L8 -2',paper,.52);
  oval(0,-9,9.2,5.35,ink);
  for(const s of [-1,1]){
    oval(s*4,-9,.81,1.43,paper);
    pen('M'+(s*1.55)+' -4.5l-.1 1.2',paper,1.15);
  }
  c.save();
  c.clip(new Path2D('M-2 -12L-2 -15Q-9 -19 -6 -21Q-4 -23 0 -18Q5 -24 7 -20Q8 -19 2 -15L2 -12Z'));
  const pencil=['#17bb71','#fb4962','#ffc613','#ff6eae','#229ce3'];
  for(let i=0;i<36;i++)pen('M'+(i*.8-18)+' -11l8 -12',pencil[Math.floor(i/2)%5],1.15);
  c.restore(); c.restore();
  return canvas;
}
