// The visual parts share the same hinge IDs in all scenes.
export const PART = { body: 0, elyL: 1, elyR: 2, wingL: 3, wingR: 4, antL: 5, antR: 6, leg: 8 }; // leg i (0..5) segment s (0..2): 8 + i * 3 + s
export const COL = { black: 0, white: 1, orange: 2, inner: 3, membrane: 4, vein: 5, shell: 6, belly: 7, eye: 8 };

export const SHELL_W = 21, SHELL_H = 20;            // the pattern of a shell: SHELL_W wide (middle column 10), SHELL_H rows, row 0 = front
/** The sign on the shell of the house beetle. */
export const SIGN = ['..##.##....', '..##.##....', '########...', '#########..', '..##...###.', '..##...###.', '..##...##..', '..######...', '..#######..', '..##...###.', '..##....###', '..##...####', '##########.', '#########..', '..##.##....', '..##.##....'];
const SIGN_X = 5, SIGN_Y = 1;

// Kabutoshi's pen contours. Each strip is attached to the existing articulated
// rig, so gait, takeoff, shell hinges, flight and per-beetle timing stay intact.
export function buildBug() {
  const solids = { v: [], i: [] }, gauze = { v: [], i: [] };
  const { body, elyL, elyR, wingL, wingR, antL, antR, leg } = PART;
  const ink = COL.black, ivory = COL.eye, tau = 2 * Math.PI;
  function point(dst, p, n, joint, color) {
    const index = dst.v.length / 9;
    dst.v.push(...p, ...n, joint, color, 1);
    return index;
  }
  // Joined contours, wound outwards. Small asymmetries stay fixed on the model.
  function contour(dst, joint, color, count, rings, sample) {
    const start = dst.v.length / 9;
    for (let r = 0; r <= rings; r++) {
      for (let i = 0; i < count; i++) {
        const [p,n] = sample(r / rings, tau * i / count);
        point(dst, p, n, joint, color);
        if (r === rings) continue;
        const a = start + r * count + i, b = start + r * count + (i + 1) % count;
        dst.i.push(a,b,a+count,b,b+count,a+count);
      }
    }
  }
  function oval(joint, color, x,y,z, w,h,d, count=12, rings=5, lean=0) {
    contour(solids,joint,color,count,rings,(t,a)=>{
      const l = Math.PI * (t-.5), u = Math.cos(l), k = Math.sin(l);
      const j = 1 + .012*Math.sin(3*a+.2) + .009*Math.cos(5*a);
      const b = Math.cos(a)*u, c = Math.sin(a)*u;
      return [[x + w*b*j + lean*c, y + h*c*j, z + d*k], [b/w,c/h,k/d]];
    });
  }
  // A flat brush stroke swept between points of varying width.
  function stroke(joint, color, path) {
    const base = solids.v.length/9;
    path.forEach(([x,y,z,width],i)=>{
      const prev = path[Math.max(i-1,0)], next = path[Math.min(i+1,path.length-1)];
      const a = Math.atan2(next[1]-prev[1],next[0]-prev[0]);
      for (const s of [-1,1]) point(solids,[x-s*width*Math.sin(a),y+s*width*Math.cos(a),z],[0,0,1],joint,color);
      if(i) {
        const k = base + i*2 - 2;
        solids.i.push(k,k+2,k+1,k+1,k+2,k+3,k+1,k+2,k,k+3,k+2,k+1);
      }
    });
  }
  // Underwing and the 8 x 8 register in the close-up.
  oval(body,ink,0,-8.65,4.1,11.82,11.54,1.1,28,6);
  const register = [[-8,-16],[8,-16],[8,0],[-8,0]].map(([x,y])=>point(solids,[x,y,5.35],[0,0,1],body,COL.belly));
  solids.i.push(register[0],register[1],register[2],register[0],register[2],register[3]);
  // Each curved cover has a separate pivot and a thin, inked underside.
  for (const s of [-1,1]) {
    const joint = s<0 ? elyL : elyR;
    const center = point(solids,[0,-9.4,9],[0,0,1],joint,COL.shell);
    const back = point(solids,[0,-9.4,5.9],[0,0,-1],joint,ink);
    const count=22;
    const coords = (i,r) => {
      const a = (s<0 ? .5 : -.5) * Math.PI + Math.PI*i/count;
      const u=Math.cos(a),v=Math.sin(a), j=r*(1+.011*Math.sin(5*a)+.007*Math.sin(11*a));
      return [12.35*j*u*(1+.095*v),-9.4+11.3*j*v];
    };
    const row = (r,z,c)=>Array.from({length:count+1},(_,i)=>{
      const [x,y] = coords(i,r);
      return point(solids,[x,y,z],[x*.045,(y+9.4)*.044,1],joint,c);
    });
    const mid=row(.78,8.18,COL.shell),edge=row(1,6.25,COL.shell),base=row(1,6.24,ink);
    for(let i=0;i<count;i++) {
      solids.i.push(center,mid[i],mid[i+1],mid[i],edge[i],edge[i+1],mid[i],edge[i+1],mid[i+1],back,base[i+1],base[i]);
    }
  }
  oval(body,ink,0,3.2,5.35,10.8,4.6,2.35,26,6);
  oval(body,ivory,0,5.95,7.06,8.7,1.72,1.08,24);
  oval(body,ink,0,9.5,7.35,9.38,5.44,2.45,32,8,-.35);
  for (const s of [-1,1]) {
    oval(body,ivory,s*3.98,9.25-s*.1,9.65,.76,1.48,.52,12,4,-.1);
    stroke(body,ivory,[[s*1.68,4.9,9,.84],[s*1.46,3.35,8.8,.06]]);
    // Antenna tips have a hand-inked oval instead of a square cap.
    const ant=s<0?antL:antR;
    stroke(ant,ink,[[0,0,1,.53],[s*.88,2,1.2,.43],[s*2.15,4.2,1.35,.42],[s*3.97,6.85,1.4,.36]]);
    oval(ant,ink,s*4,6.85,1.4,1.08,1.47,1.14,10,4,s*.4);
    for (const [a,b] of [[0,1],[1,2]]) {
      const x=s*(5+a*2.7);
      stroke(body,ivory,[[x,3.08,8.16,.18],[x+s,2.29,8.22,.19],[s*(5+b*2.65),3.1,8.16,.14]]);
    }
  }
  // Forked crayon horn. Use a shared local coordinate system for the two tips.
  stroke(body,9,[[0,12.08,10.05,2.4],[.21,14.6,10.45,2.18],[.34,17.55,10.96,2.24]]);
  for (const s of [-1,1]) {
    stroke(body,9,[[.28,15.92,10.77,2.3],[s*2.38,17.68,11.24,2.22],[s*4.73,20.46+s*.35,11.86,2.19]]);
    oval(body,9,s*4.73,20.46+s*.35,11.87,2.29,2.07,1.2,13,4,s*.14);
  }
  // Curved, tapered brush dabs on each of the original eighteen leg bones.
  for(let i=0;i<18;i++){
    const section=i%3, width=[1.16,.9,1.04][section];
    contour(solids,leg+i,ink,7,5,(t,a)=>{
      const x=[-.1,-.025,.29,.77,1.02,1.1][Math.round(t*5)];
      const k=[.01,.93,1.06,.85,.67,.01][Math.round(t*5)]*width;
      const curve=(i%2?-1:1)*.34*Math.sin(t*Math.PI);
      return [[x,k*Math.cos(a)+curve,k*Math.sin(a)],[0,Math.cos(a),Math.sin(a)]];
    });
  }
  // Translucent, single-surface wings with inked ribs in the fragment shader.
  for (const s of [-1,1]) {
    const joint=s<0?wingL:wingR;
    const center=point(gauze,[s*16,-1.55,0],[0,0,1],joint,COL.membrane);
    for(let i=0;i<32;i++){
      const a=tau*i/32, u=Math.cos(a);
      point(gauze,[s*(16+15.96*u),-1.55+5.16*Math.sin(a)*(1+.21*u),0],[0,0,1],joint,COL.membrane);
      gauze.i.push(center,center+1+i,center+1+(i+1)%32);
    }
  }
  const pack = o => ({v:new Float32Array(o.v),i:new Uint32Array(o.i)});
  return {...pack(solids),wing:pack(gauze)};
}

// ---------- shells ----------
/** A shell is SHELL_W x SHELL_H colour numbers (COL.white / black / orange). The house beetle carries the Bitcoin sign. */
export function houseShell() { const a = new Uint8Array(SHELL_W * SHELL_H).fill(COL.white); SIGN.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') a[(j + SIGN_Y) * SHELL_W + i + SIGN_X] = COL.orange; })); a[10] = COL.black; for (let y = SIGN_Y + SIGN.length; y < SHELL_H; y++) a[y * SHELL_W + 10] = COL.black; return a; }
/** The shell of a coin: read off the 32 bytes of SHA-256(name). Mirrored like a real beetle, black and orange on white, with the seam in the middle. */
export function shellOf(hash) {
  const a = new Uint8Array(SHELL_W * SHELL_H).fill(COL.white), bit = (n) => (hash[(n >> 3) & 31] >> (7 - (n & 7))) & 1; let n = 8; const kind = hash[0] % 4, R = 9, C = 5, m = Array.from({ length: R }, () => new Uint8Array(C));
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const v = bit(n++) * 2 + bit(n++); m[y][x] = v === 3 ? 2 : v === 2 ? 1 : 0; }
  // four families of markings, chosen by the first byte: spots, bands, stripes, blocks
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { let v = m[y][x]; if (kind === 1) v = m[y][x >> 2]; if (kind === 2) v = m[y >> 2][x]; if (kind === 0 && (x + y) % 2) v = 0; if (!v) continue;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = 1 + x * 2 + i, Y = 1 + y * 2 + j; if (X > 9 || Y >= SHELL_H) continue; for (const s of [-1, 1]) a[Y * SHELL_W + 10 + s * X] = v === 2 ? COL.orange : COL.black; } }
  for (let y = 0; y < SHELL_H; y++) a[y * SHELL_W + 10] = COL.black; return a;
}
