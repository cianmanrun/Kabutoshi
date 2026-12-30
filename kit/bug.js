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
  const ink = COL.black, tau = 2 * Math.PI;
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
  // Ink silhouette measured in the 690-unit drawing space of the brand mark.
  // Each horizontal section describes the two edges of a solid cross section.
  function sculpt(rows, color, height, depth, project, joint=body) {
    const sides=16, last=rows.length-1;
    contour(solids,joint,color,sides,last,(t,a)=>{
      const row = rows[Math.round(t*last)];
      const [y,left,right] = row;
      const u = Math.cos(a), v = -Math.sin(a);
      const [x0, y0] = project((left+right)*.5+u*(right-left)*.5, y);
      const z = height + v * depth * Math.min(1,(right-left)/45);
      return [[x0,y0,z],[u*.38, (.5-t)*.52,v]];
    });
  }
  // The front of the face flattens and widens just above the jaw.
  const map=(x,y)=>[(x-342)*.064, 8.95+(447-y)*.062];
  const panel=(rows,c,z,d)=>sculpt(rows,c,z,d,map);
  oval(body,ink,0,1.8,5.4,11.28,5.8,2.65,34,8);
  panel([[565,342,342],[563,310,375],[558,289,396],[546,257,428],
    [530,224,463],[514,214,471],[500,328,359]],10,8.48,.45);
  // The small white chevrons are part of the jacket, not the mouth.
  for(const s of [-1,1]) {
    const path=[[4.05,2.94],[4.98,1.72],[6.97,-.03],[8.15,-1.45]];
    stroke(body,10,path.map(([x,y])=>[s*x,y,9.22,.245]));
    const cuff=[[6.45,.48],[5.55,-.95],[3.14,-.25],[1.98,-1.55]];
    stroke(body,10,cuff.map(([x,y])=>[s*x,y,9.36,.56]));
    for (const [x,y] of cuff) oval(body,10,s*x,y,9.36,.56,.56,.12,10,4);
  }
  panel([[544,345,345],[543,298,393],[541,275,411],[536,251,435],
    [529,230,456],[519,205,481],[514,197,488],[501,188,494],
    [481,177,503],[466,169,510],[460,170,512],[452,173,512],
    [440,177,506],[418,186,493],[399,196,481],[391,204,474],
    [384,216,465],[375,235,446],[366,259,422],[359,284,400],
    [354,307,381],[352,341,341]],11,9.4,.84);
  for(const s of [-1,1]){
    const eyeX=s<0 ? 273.5 : 449;
    panel([[462,eyeX,eyeX],[460,eyeX-4,eyeX+4],[456,eyeX-5.8,eyeX+5.8],
      [441,eyeX-5.8,eyeX+5.8],[436,eyeX-4.4,eyeX+4.4],[434,eyeX-2.3,eyeX+2.3],
      [433.6,eyeX,eyeX]],8,10.44,.15);
    const tip=s<0 ? 317 : 373;
    panel([[556,tip,tip],[554,tip-3,tip+3],[542,tip-11,tip+11],[537,tip-10,tip+10],
      [536,tip,tip]],11,9.74,.32);
    // Two bends in each feeler, with a tapered, teardrop-shaped tip.
    const ant=s<0 ? antL : antR;
    const nodes=[[0,0,.36],[3.39,3.16,.36],[3.15,4.33,.31],[3.97,6.03,.26],[4,6.9,.29]];
    stroke(ant,11,nodes.map(([x,y,w])=>[s*x,y,1.68,w]));
    const bulb=[[0,6.54],[.15,6.85],[.46,7.28],[.75,7.95],[.94,8.69],[.87,9.14],[.65,9.55],[.24,9.79],[0,9.83]];
    contour(solids,ant,11,14,bulb.length-1,(t,a)=>{
      const [r,y]=bulb[Math.round(t*(bulb.length-1))];
      return [[s*(4+.28*(y-6.54))+r*Math.cos(a),y,1.68-r*Math.sin(a)],[Math.cos(a),t-.55,-Math.sin(a)]];
    });
  }
  // Follow the unequal two lobes, the deep rounded notch and the slant of
  // the stem. They share edges at y=189, preserving a clean UV join.
  panel([[383,364,364],[382,335,387],[379,313,400],[375,301,407],
    [367,286,410],[357,295,411],[339,309,413],[305,326,422],
    [276,337,437],[256,341,454],[237,338,480],[221,331,511],
    [211,321,538],[201,308,552],[193,295,557],[189,290,558]],9,10.88,.49);
  panel([[189,290,426],[185,287,406],[178,287,392],[169,290,383],
    [158,293,377],[148,298,374],[142,307,372],[135,329,369],
    [129,352,365],[128,361,361]],9,10.88,.49);
  panel([[189,426,558],[185,446,559],[178,459,562],[169,470,564],
    [158,479,567],[144,487,568],[136,491,563],[128,495,551],
    [120,499,536],[113,506,521],[111,513,513]],9,10.88,.49);
  // Curved, tapered brush dabs on each of the original eighteen leg bones.
  for(let i=0;i<18;i++){
    const section=i%3, width=(i%9<3?.76:1)*[1.08,.8,.88][section];
    contour(solids,leg+i,ink,7,5,(t,a)=>{
      const x=[-.1,-.025,.29,.77,1.02,1.1][Math.round(t*5)];
      const taper=section===2 ? [.01,.66,.94,1.02,.73,.01] : [.01,.92,1,.79,.63,.01];
      const k=taper[Math.round(t*5)]*width;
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
