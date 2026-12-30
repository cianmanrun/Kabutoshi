import {assets,ready} from './models.js';
// The shell of a coin's beetle: SHA-256 of its name, read as a pattern. The same name has the same shell everywhere.
import { sha256, hex } from './dig/btc.js'; import { shellOf, houseShell } from '../kit/bug.js';
export { houseShell };
export const nameHash = (name) => sha256(new TextEncoder().encode(name.trim()));
export const nameShell = (name) => shellOf(nameHash(name)); export const nameHex = (name) => hex(nameHash(name));
/** Ink illustration for thumbnails and the no-WebGL portrait. */
export function flat(canvas, shell = houseShell(), pad = .1) {
  const c=canvas.getContext('2d'), ink='#171411', paper='#fffbe8', orange='#fc8a0d';
  const width=canvas.width, height=canvas.height;
  const scale=Math.min(width,height)*(1-2*pad)/56;
  c.save();
  c.clearRect(0,0,width,height);
  if(!canvas.hasAttribute('data-paper')){c.fillStyle='#fff';c.fillRect(0,0,width,height)}
  c.translate(width/2,height/2); c.scale(scale,scale); c.translate(0,3);
  c.lineCap=c.lineJoin='round';
  const pen=(d,color,w)=>{
    c.strokeStyle=color; c.lineWidth=w;
    c.stroke(new Path2D(d));
  };
  const oval=(x,y,rx,ry,color)=>{
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    c.fillStyle=color; c.fill();
  };
  const shape=(d,fill)=>{
    c.fillStyle=fill; c.fill(new Path2D(d));
  };
  for(const side of [-1,1]){
    c.save(); c.scale(side,1);
    pen('M8 -1 Q14 2 13.3 10',ink,5.4);
    oval(13.25,10.8,2.96,3,ink);
    pen('M11 8.6 Q13.2 9 15.5 8.45',paper,.56);
    pen('M4.7 13V21',ink,6.7);
    oval(6.5,22,4.88,2.3,ink);
    pen('M2.7 22.7 Q6.5 23.6 10.5 22.5',paper,.39);
    pen('M7 -12 L7.8 -14.2 L9.8 -16 L10.2 -17',ink,.55);
    oval(10.4,-17.35,1.07,1.34,ink); c.restore();
  }
  oval(0,-1.8,11.15,5.6,ink);
  oval(0,6,10.2,10.5,ink);
  oval(0,8,6.1,6.1,paper);
  if (shell[0]>=20 && shell[0]<25) {
    const image=assets[shell[0]-20]; if (image) c.drawImage(image,-4.65,3.35,9.3,9.3); else ready.then(()=>flat(canvas,shell,pad));
  } else if(houseShell().every((v,i)=>shell[i]===v)){
    c.save(); c.translate(0,8); c.scale(.68,.68); c.rotate(.14);
    pen('M-3 -4H1C5 -4 5 -.7 1 0H-1 M1 0C5 0 5 4 1 4H-3 M-1.8 -4V4',orange,1.8);
    pen('M-1.65 -6V-4 M.55 -6V-4 M-1.65 4V6 M.55 4V6',orange,1.15);
    c.restore();
  } else {
    c.save(); c.clip(); c.translate(0,1.3); c.scale(.67,.67);
    shell.forEach((v,i)=>{
      if(v!==1) oval((i%21)-10, Math.floor(i/21)+.4,.78,.76,v===2?orange:ink);
    });
    c.restore();
  }
  for(const side of [-1,1]){
    c.save(); c.scale(side,1);
    pen('M4 -3 L7.5 .4',paper,.53);
    pen('M6.4 -1 L5.5 .7 L3.2 0 L2 1',paper,1.08);
    c.restore();
  }
  // Same asymmetric silhouette as the rig in the scene, with dark teeth.
  oval(0,-4,8.3,2.46,paper);
  shape('M-11 -8 Q-10 -11 -9 -12.3 C-6 -15.45 5 -15.8 8 -13 L11 -9 L9.4 -5 Q7 -3.25 2.8 -3 L2 -2 L1.3 -3 L-1 -3 L-1.6 -2 L-2.3 -3 Q-7 -3.1 -9.5 -5Z',ink);
  for(const x of [-4.4,6.85])pen('M'+x+' -9.55v1.07',paper,.92);
  c.save();
  c.clip(new Path2D('M-3.6 -14 Q3 -19 -2 -24 L-3.5 -25 Q-4 -28 1.2 -28.8 Q4.2 -21 9.7 -29 Q10.5 -31 14.5 -27 L13.4 -24.4 Q5 -21 4.4 -14 Q2 -12 -3.6 -14Z'));
  const pencil=['#17bb71','#fb4962','#ffc613','#ff6eae','#229ce3'];
  for(let i=0;i<42;i++) pen('M'+(i*.8-18)+' -12l22 -18',pencil[Math.floor(i/2)%5],1.12);
  c.restore(); c.restore();
  return canvas;
}
