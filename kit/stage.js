import { atlas } from '../js/models.js';
// The world of Kabutoshi on a canvas: a field of blocks, beetles and loose cubes, drawn with ink and crayon on paper. WebGL2, no libraries.
// live: one pass per frame, soft shadows by filtering. film: many exact passes per frame (light, lens and time move a little in each), added up in linear light.
// Units: one block of the field = 1. x right, y away from the viewer, z up. A beetle voxel is `scale` blocks.
import { buildBug, houseShell, SHELL_W, SHELL_H, PART } from './bug.js';

export const BUG = 20, CUBE = 16; // floats per beetle and per cube
// beetle: 0-2 position, 3 scale, 4-7 turn (quaternion), 8 open, 9 beat (0..1 of a wing beat), 10 wings (0 hidden .. 1 spread), 11 gait (0..1 of a step), 12 stride, 13 tuck (0 stands .. 1 flies), 14 shell number, 15 feeler lift, 16 feeler spread, 17 fade into the page, 18 flat, 19 seed
// cube: 0-2 middle, 3 colour (0 white, 1 orange, 2 black, between is mixed), 4-7 turn, 8-10 size, 11 label (-1 none), 12 fade, 13 shade of the label (0 black, 1 white, 2 orange), 14 seams (0/1), 15 free
const VERT_BUG = `
in vec3 aP; in vec3 aN; in vec3 aC; in vec4 i0, i1, i2, i3, i4; uniform mat4 uVP; uniform float uTime, uWingShift; uniform mat4 uSunM, uSkyM;
vec3 rx(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 ry(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rz(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
vec3 rq(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
const float TAU = 6.2831853;
void place(out vec3 w, out vec3 n) {
  float part = aC.x, open = i2.x, tuck = i3.y; vec3 p = aP; n = aN;
  if (part < .5) { }
  else if (part < 2.5) { float sd = part < 1.5 ? -1. : 1.; vec3 h = vec3(sd * 1.5, -1., 7.); float o = open; p -= h;
    p = ry(p, sd * .3 * o); n = ry(n, sd * .3 * o); p = rx(p, -.46 * o); n = rx(n, -.46 * o); p = rz(p, sd * 1.2 * o); n = rz(n, sd * 1.2 * o); p += h + vec3(sd * 3.4, 1.4, 1.) * o; }
  else if (part < 4.5) { float sd = part < 3.5 ? -1. : 1., d = i2.z, b = (i2.y + uWingShift) * TAU, up = (.16 + .84 * sin(b)) * .72 * d; vec3 h = vec3(sd * 3.2, -3.4, 6.6); p.x *= mix(.4, .98, d); p.y *= mix(.6, 1.12, d);
    p = rx(p, .34 * cos(b) * d); n = rx(n, .34 * cos(b) * d); p = ry(p, -sd * up); n = ry(n, -sd * up); float yaw = -sd * mix(1.45, .3 + .14 * sin(b + 1.), d); p = rz(p, yaw); n = rz(n, yaw); p += h; }
  else if (part < 6.5) { float sd = part < 5.5 ? -1. : 1.; vec3 h = vec3(sd * 2.8, 11., 6.2); float sway = sin(uTime * 2.1 + i4.w * 40. + sd) * .07 + sin(uTime * 5.3 + i4.w * 23. + sd * 2.) * .03, up = .16 + i3.w + sway, out_ = -sd * (.56 + i4.x + sway * .6);
    p = rx(p, up); n = rx(n, up); p = rz(p, out_); n = rz(n, out_); p += h; }
  else { float k = part - 8., leg = floor(k / 3.), seg = k - leg * 3., sd = leg < 2.5 ? 1. : -1., j = mod(leg, 3.);
    vec3 hip = j < .5 ? vec3(7., 6.6, 4.6) : j < 1.5 ? vec3(9.4, .4, 4.6) : vec3(9.2, -8.4, 4.6), foot = j < .5 ? vec3(14.6, 15.6, .6) : j < 1.5 ? vec3(18., 1.8, .6) : vec3(17.2, -15.4, .6); vec2 L = j < .5 ? vec2(7.6, 8.4) : j < 1.5 ? vec2(6.2, 7.) : vec2(7., 8.);
    float ph = fract(i2.w + mod(leg + (sd < 0. ? 0. : 0.), 2.) * .5), c = cos(ph * TAU), s = sin(ph * TAU); foot.y += c * i3.x * .5; foot.z += max(0., -s) * min(i3.x, 6.) * .55;
    float sw = sin(uTime * 3.1 + leg * 1.7 + i4.w * 31.) * .5; vec3 air = hip + (j < .5 ? vec3(6.6, 6.4, -4.6) : j < 1.5 ? vec3(8.2, -3.4, -5.) : vec3(5.6, -10., -4.2)) + vec3(0., sw, sw); foot = mix(foot, air, tuck); hip.x *= sd; foot.x *= sd;
    vec3 f = foot - hip; float d = clamp(length(f), 1.5, L.x + L.y - .05); vec3 u = f / max(length(f), .001); foot = hip + u * d; float a = (L.x * L.x - L.y * L.y + d * d) / (2. * d), hh = sqrt(max(L.x * L.x - a * a, 0.)); vec3 upv = normalize(vec3(0., 0., 1.) - u * u.z + vec3(0., 1e-4, 0.)), knee = hip + u * a + upv * hh;
    vec3 A = seg < .5 ? hip : seg < 1.5 ? knee : foot, B = seg < .5 ? knee : seg < 1.5 ? foot : foot + normalize(vec3(f.xy, 0.)) * 2.4 * vec3(1., 1., 0.) + vec3(0., 0., -.0 - tuck * 1.2);
    vec3 dir = B - A; float len = length(dir); dir /= max(len, .001); vec3 side = normalize(cross(vec3(0., 0., 1.), dir) + vec3(1e-5, 0., 0.)), upp = cross(dir, side); float ext = seg < 1.5 ? .5 : 0.; p = A + dir * (aP.x * (len + ext)) + side * aP.y + upp * aP.z; n = dir * aN.x + side * aN.y + upp * aN.z; }
  p.z = mix(p.z, .4 + p.z * .02, i4.z); w = i0.xyz + rq(i1, p * i0.w); n = rq(i1, n); }
`;
const VERT_FIELD = `
in vec3 aP; in vec3 aN; uniform mat4 uVP; uniform sampler2D uF; uniform ivec4 uRect; uniform vec2 uOrg; uniform float uBot; uniform mat4 uSunM, uSkyM; flat out ivec2 vCell; flat out vec4 vF;
void place(out vec3 w, out vec3 n) { ivec2 c = uRect.xy + ivec2(gl_InstanceID % uRect.z, gl_InstanceID / uRect.z); vec4 f = texelFetch(uF, c, 0); vCell = c; vF = f; w = vec3(vec2(c) + aP.xy + uOrg, mix(min(uBot, f.r - .2), f.r, aP.z)); n = aN; if (f.a <= 0.) w = vec3(0., 0., -1e5); }
`;
const VERT_CUBE = `
in vec3 aP; in vec3 aN; in vec4 i0, i1, i2, i3; uniform mat4 uVP; uniform mat4 uSunM, uSkyM; vec3 rq(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void place(out vec3 w, out vec3 n) { w = i0.xyz + rq(i1, (aP - .5) * i2.xyz); n = rq(i1, aN); }
`;
const FRAG_LIGHT = `
uniform highp sampler2DShadow uSunC, uSkyC; uniform highp sampler2D uSunD, uSkyD; uniform float uVar; uniform vec3 uSun, uSky, uTint, uBg; uniform vec4 uL; uniform float uExact, uTexS, uTexK, uSoft; uniform vec4 uFade; uniform vec2 uFadeC; uniform float uLinear;
// uL: sun, sky, bounce, darkest
float hard(highp sampler2DShadow m, vec4 s) { return texture(m, s.xyz); }
float cheb(vec2 m, float z) { if (z <= m.x) return 1.; float v = max(m.y - m.x * m.x, uVar), d = z - m.x, p = v / (v + d * d); return clamp((p - .12) / .88, 0., 1.); }
float softly(highp sampler2D d, vec4 s, float grow, float range, float lo) { // the further away what casts it, the softer
  vec2 px = 1. / vec2(textureSize(d, 0)); float z = s.z, L = clamp(log2(grow * 4. / px.x), 1., 7.); vec2 m = vec2(0.); for (int i = 0; i < 4; i++) m += textureLod(d, s.xy + (vec2(i & 1, i >> 1) - .5) * px * exp2(L) * .8, L).rg * .25;
  float p = cheb(m, z); if (p > .999) return 1.; float occ = clamp((m.x - p * z) / max(1. - p, .02), 0., z), w = clamp((z - occ) * range * grow, lo, grow * 9.), l = clamp(log2(w / px.x), 0., 7.); vec2 q = vec2(0.);
  for (int i = 0; i < 4; i++) q += textureLod(d, s.xy + (vec2(i & 1, i >> 1) - .5) * px * exp2(l) * .9, l).rg * .25; return mix(max(cheb(q, z), smoothstep(.55, 1., p)), 1., smoothstep(.75, .999, p)); }
vec3 lit(vec3 col, vec3 n, vec3 w, vec4 sS, vec4 sK, float ao) {
  float nd = max(dot(n, uSun), 0.) / uSun.z, sun, sky;
  if (uExact > .5) { sun = nd > 0. ? hard(uSunC, sS) * nd : 0.; float nk = max(dot(n, uSky), 0.) / uSky.z; sky = nk > 0. ? min(nk, 3.) * hard(uSkyC, sK) : 0.; }
  else { sun = nd > 0. ? softly(uSunD, sS, uTexS, uSoft, uTexS * .1) * nd : 0.; sky = (.5 + .5 * n.z) * ao * mix(1., softly(uSkyD, sK, uTexK, uSoft * 2.4, uTexK * .6), max(n.z, 0.)); }
  float L = clamp(uL.x * sun + uL.y * sky + uL.z * (1. - n.z * .5) * .66, 0., 1.); float og = clamp((col.r - col.b) * 1.3 - .1, 0., 1.); return col * mix(mix(uTint * uL.w, vec3(.83, .7, .3), og * .85), vec3(1.), L); }
vec3 done(vec3 c, float fade) { c = mix(c, uBg, clamp(fade, 0., 1.)); return uLinear > .5 ? mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)) : c; }
float farOff(vec2 p) { vec2 q = (p - uFadeC) / uFade.xy; return smoothstep(uFade.z, uFade.w, length(q)); }
float line(vec2 uv, vec2 px, float wide) { vec2 a = min(uv, 1. - uv) / px; return 1. - clamp(min(a.x, a.y) - wide + .5, 0., 1.); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const vs = (body, varyings, extra) => `${HEAD}${varyings.replace(/@/g, 'out')}\n${body}\nout vec3 vW, vN; out vec4 vSS, vSK; vec4 sh(mat4 m, vec3 w) { return vec4((m * vec4(w, 1.)).xyz * .5 + .5, 1.); }
void main() { vec3 w, n; place(w, n); vW = w; vN = n; vSS = sh(uSunM, w + n * uOff.x); vSK = sh(uSkyM, w + n * uOff.y); ${extra} gl_Position = uVP * vec4(w, 1.); }`.replace('out vec3 vW', 'uniform vec2 uOff; out vec3 vW');
const depthVs = (body) => `${HEAD}${body}\nvoid main() { vec3 w, n; place(w, n); gl_Position = uVP * vec4(w, 1.); }`, depthFs = `${HEAD}void main() {}`, momentFs = `${HEAD}out vec4 o; void main() { float z = gl_FragCoord.z; vec2 d = vec2(dFdx(z), dFdy(z)); o = vec4(z, z * z + .25 * dot(d, d), 0., 0.); }`;

const FS_BUG = `${HEAD}in vec3 vW, vN, vP, vLN; in vec4 vSS, vSK; in float vAO; flat in vec4 vI; flat in vec3 vK; out vec4 o; uniform sampler2D uShell, uPencil, uBrands; uniform float uWing, uEngine;\n${FRAG_LIGHT}
// Paper tooth and pigment sit in model coordinates, never in a time-varying
// noise layer. Average fine strokes at distance so small beetles don't flicker.
float chalk(vec2 p, float footprint) {
  float stroke = h21(floor(vec2(p.x+p.y*.48,p.y-p.x*.9)*vec2(1.45,6.)));
  float fleck = h21(floor(p*8.));
  float grain = (stroke-.5)*.19 + (fleck-.5)*.18 + smoothstep(.92,1.,fleck)*.23;
  return grain * (1.-smoothstep(.13,.95,footprint));
}
float band(float v, float width, float aa) {
  return 1.-smoothstep(width-aa,width+aa,abs(v));
}
// Hand-lettered Bitcoin mark, including two stems and different sized bowls.
float letter(vec2 p, float aa){
  p.x+=.16*p.y;
  float spine = max(band(p.x+1.7,.91,aa)*band(p.y,4.6,aa),
     band(abs(p.y)-4.27,.69,aa)*band(p.x+1.48,2.16,aa));
  float stems = max(band(p.x+1.52,.44,aa),band(p.x-.1,.44,aa))*band(p.y,6.45,aa);
  stems *= smoothstep(3.72-aa,3.72+aa,abs(p.y));
  vec2 a=vec2((p.x-.13)*.79,p.y-2.08), b=vec2((p.x-.37)*.72,p.y+2.11);
  float lobes = max(band(length(a)-2.1,.86,aa),band(length(b)-2.16,.88,aa));
  return max(max(spine,stems),max(lobes*smoothstep(-1.1-aa,-1.1+aa,p.x),band(p.y,.77,aa)*band(p.x,1.27,aa)));
}
vec3 crayons(float x) {
  vec3 cyan=vec3(.055,.64,.95), yellow=vec3(1.,.84,.08);
  vec3 red=vec3(.98,.18,.25), pink=vec3(.99,.32,.68), green=vec3(.15,.78,.43);
  float f=fract(x)*5.;
  vec3 a = f<1.? cyan : f<2.? pink : f<3.? yellow : f<4.? red : green;
  vec3 b = f<1.? pink : f<2.? yellow : f<3.? red : f<4.? green : cyan;
  return mix(a,b,smoothstep(.65,1.,fract(f)));
}
void main() {
  int c=int(vK.y+.5);
  float aa=clamp(max(length(dFdx(vP.xy)),length(dFdy(vP.xy)))*.54,.03,1.4);
  float grain=chalk(vP.xy+vP.zz*.16,aa);
  vec2 pencil=vP.xy+.067*sin(vP.yx*3.1)+.045*sin(vP.xy*7.1+vP.yx);
  vec3 ink=vec3(.065,.058,.057), paper=vec3(1.,.982,.886), gold=vec3(.99,.51,.035);
  vec3 col=ink; float alpha=1.;
  if (c==6) {
    int id=int(vI.x+.5);
    ivec2 origin=ivec2(id%32,id/32)*ivec2(21,20);
    int badgeId=int(texelFetch(uShell,origin,0).r*255.+.5);
    vec2 p=(pencil+vec2(0.,10.35))*1.085;
    float rim=length(p*vec2(.947,1.));
    float fill=1.-smoothstep(9.37-aa,9.37+aa,rim);
    if (badgeId>=20 && badgeId<25) {
      // Paint in rest coordinates so each half of a mark moves with its wing.
      vec2 uv=clamp(p*vec2(1.,-1.)/15.9+.5,.012,.988);
      uv.x=(float(badgeId-20)+uv.x)/5.;
      vec3 logo=textureLod(uBrands,uv,clamp(log2(aa*30.),0.,4.5)).rgb;
      vec3 enamel=clamp((logo-.65)*mix(1.,1.32,smoothstep(.12,.7,aa))+.65,0.,1.);
      col=mix(ink,mix(enamel,ink,.28*band(rim-8.6,.12,aa)),fill);
    } else if (badgeId==255) {
      // The two halves of the painted badge travel with their respective wings.
      vec3 badge=mix(paper,gold,letter(p,aa));
      badge=mix(badge,ink,.35*band(rim-8.3,.14,aa));
      col=mix(ink,badge,fill);
    } else {
      ivec2 uv=ivec2(floor(vec2(p.x+10.5,10.-p.y)));
      int mark=int(texelFetch(uShell,origin+clamp(uv,ivec2(0),ivec2(20,19)),0).r*255.+.5);
      col=mix(ink,mark==2?gold:mark==1?paper:ink,fill);
    }
    col=mix(col,paper,.85*band(rim-10.34,.15,aa)*band(p.y+1.,3.,aa));
  } else if (c==9) {
    // The horn is a sculpted surface. Map the actual pencil pigment back
    // into its original drawing coordinates rather than repeating stripes.
    vec2 mark = vec2(342.+vP.x/.064,447.-(vP.y-8.95)/.062);
    vec3 wax = textureLod(uPencil,mark/690.,clamp(log2(aa*41.),0.,3.15)).rgb;
    float energy = max(wax.r,max(wax.g,wax.b));
    vec3 base = crayons((mark.x+mark.y*1.23)*.0108);
    if(textureSize(uPencil,0).x<=1 || energy<.19) wax=base;
    float distant=smoothstep(.13,.53,aa);
    vec3 tint=mix(wax,base,.33*distant);
    col=clamp((tint-.56)*mix(1.1,1.58,distant)+.54-.065*distant,0.,1.);
  } else if (c==7) {
    vec2 p=pencil+vec2(8.,16.);
    float k=floor(p.y*.5)*8.+floor(p.x*.5);
    float pad=max(abs(mod(p.x,2.)-1.),abs(mod(p.y,2.)-1.));
    vec3 bulb=uEngine<0. ? gold : uEngine<k ? vec3(.32,.19,.05) : mix(paper,gold,clamp((uEngine-k)*.4,0.,1.));
    col=mix(ink,bulb,1.-smoothstep(.69-aa,.69+aa,pad));
  } else if(c==4) {
    vec2 t=vec2((abs(pencil.x)-16.)/16.,(pencil.y+1.55)/5.16);
    t.y/=1.+.21*t.x;
    float border=smoothstep(.86-aa*.13,.92+aa*.13,length(t));
    float ribs=max(band(t.y-.16*t.x,.045,aa*.17),band(abs(t.y)-abs(t.x+.48)*.66,.05,aa*.19));
    float stroke=max(border,ribs);
    col=mix(vec3(.79,.91,.96),ink,stroke);
    alpha=uWing>0.?uWing*mix(.38,.85,stroke):1.;
  } else if(c==8) col=vec3(1.,.962,.82);
  else if(c==10 || c==1) col=vec3(1.);
  else if(c==11) col=vec3(.019,.015,.011);
  vec3 shaded=lit(col,normalize(vN),vW,vSS,vSK,vAO);
  vec3 pigment=mix(col,shaded,.2);
  if(c>=8) pigment=col;
  else pigment+=grain*(c==0?.14:.35);
  o=vec4(done(clamp(pigment,0.,1.),vI.y)*alpha,alpha);
}`;
const FS_FIELD = `${HEAD}in vec3 vW, vN; in vec4 vSS, vSK; flat in ivec2 vCell; flat in vec4 vF; out vec4 o; uniform sampler2D uF; uniform vec2 uOrg; uniform float uSeam, uRough;\n${FRAG_LIGHT}
float hAt(ivec2 c) { ivec2 s = textureSize(uF, 0); c = clamp(c, ivec2(0), s - 1); return texelFetch(uF, c, 0).r; }
void main() { vec2 q = vW.xy - uOrg - vec2(vCell); float h = vF.r, ao = 1., stepDist = 2.;
  if (uExact < .5) { if (vN.z > .5) { float s = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { if (i == 0 && j == 0) continue; float delta = hAt(vCell + ivec2(i,j))-h;
      if (abs(delta)>.18 && (i==0 || j==0)) {
        vec2 nearEdge = mix(vec2(1.)-q, q, lessThan(ivec2(i,j),ivec2(0)));
        stepDist = min(stepDist, i==0 ? nearEdge.y : nearEdge.x);
      }
      float d = clamp(delta,0.,2.5); if (d <= 0.) continue; vec2 e = vec2(i == 0 ? 0. : i < 0 ? q.x : 1. - q.x, j == 0 ? 0. : j < 0 ? q.y : 1. - q.y); float r = length(e); s += (i == 0 || j == 0 ? .34 : .16) * d * exp(-r * 2.1 / (.35 + .5 * d)); } ao = 1. / (1. + s); }
    else { float b = hAt(vCell + ivec2(vN.xy)); ao = 1. - .55 * exp(-max(vW.z - b, 0.) * 1.7); } }
  float ore=clamp(vF.g,0.,1.);
  vec3 col=vec3(1.-vF.b*uRough*.016);
  vec2 uv = vN.z > .5 ? q : abs(vN.x) > .5 ? vec2(q.y, fract(h - vW.z)) : vec2(q.x, fract(h - vW.z)), px = fwidth(vN.z > .5 ? vW.xy : abs(vN.x) > .5 ? vW.yz : vW.xz); float see = clamp(1.25 - 3.2 * max(px.x, px.y), 0., 1.);
  vec3 shaded = lit(col, vN, vW, vSS, vSK, ao);
  vec3 paper=vec3(1.,.993,.965), lead=vec3(.145,.116,.096);
  vec2 xy=vW.xy+vec2(.48,.8)*vW.z;
  float fleck=h21(floor(xy*18.)), nib=h21(floor(vec2(xy.x+xy.y,xy.y)*vec2(9.,2.)));
  float wax=(fleck-.5)*.18+(nib-.5)*.24;
  float hatch=smoothstep(.46,.88,nib+fleck*.25);
  float wear=clamp((1.-shaded.g)*1.55,0.,1.);
  float scratch=sin((xy.x+xy.y*.84)*31.+.8*nib);
  float ripple=sin(xy.x*4.+xy.y*6.)*.012+sin(xy.x*1.3-xy.y)*.024;
  vec3 page=mix(paper,lead,.44*wear*(.48+.52*hatch)+.012*fleck);
  if(vN.z<.5) page=mix(page,lead,.17+.13*hatch);
  float vibrate=ripple+.018*sin(15.*(xy.x+xy.y))+.016*(fleck-.5);
  vec2 sketch=fract(uv+vec2(vibrate,-vibrate));
  float mark=line(sketch,max(px,vec2(.0001)),.83)*see;
  float accent=clamp(vF.g-1.,0.,1.);
  vec3 color=mix(vec3(1.,.69,.085)+wax+scratch*.08,lead,accent);
  float pencilEdge=1.-smoothstep(.001,.105,stepDist+ripple+.03*(fleck-.5));
  page=mix(page,lead,pencilEdge*see*.79);
  page=mix(page,lead,clamp(-h*.4,0.,.18)*smoothstep(.16,.9,scratch)*see);
  page=mix(page,lead,(vN.z<.5 ? .27 : .14*wear)*smoothstep(.28,.9,scratch)*see);
  color=mix(color,lead,mark*.91);
  page=mix(page,lead,mark*min(.2,uSeam*.68)*(.64+fleck*.36));
  page=mix(page,color,ore);
  o = vec4(done(clamp(page,0.,1.), max(farOff(vec2(vCell) + .5 + uOrg), 1. - vF.a)), 1.); }`;
const FS_CUBE = `${HEAD}in vec3 vW, vN, vP, vLN; in vec4 vSS, vSK; flat in vec4 vI, vJ, vS; out vec4 o; uniform sampler2D uLabel; uniform float uSeam;\n${FRAG_LIGHT}
vec3 tone(float k) { return k < 1. ? mix(vec3(1.), vec3(.969, .576, .102), k) : mix(vec3(.969, .576, .102), vec3(.066, .066, .07), k - 1.); }
void main() { vec3 an = abs(vLN); vec2 uv = an.z > .5 ? vP.xy : an.x > .5 ? vP.yz : vP.xz, sz = an.z > .5 ? vS.xy : an.x > .5 ? vS.yz : vS.xz; vec3 col = tone(vI.x);
  if (vJ.z > .5) { vec2 px = fwidth(uv); float see = clamp(1.4 - 4. * max(px.x, px.y), 0., 1.); float e = line(uv, max(px, vec2(1e-5)), .8) * see; col = vI.x > 1.5 ? col + e * .1 : col * (1. - e * uSeam * 1.4); }
  if (vI.y > -.5 && (vLN.z > .5 || vLN.y < -.5 && vJ.w < .5)) { int id = int(vI.y + .5); vec2 t = uv; float m = min(sz.x, sz.y); t = (t - .5) * sz / m + .5; if (all(greaterThan(t, vec2(.02))) && all(lessThan(t, vec2(.98)))) { vec2 g = (vec2(id % 16, id / 16) + vec2(t.x, 1. - t.y)) / 16.; float a = textureGrad(uLabel, g, dFdx(t) / 16., dFdy(t) / 16.).a; vec3 k = vJ.y < .5 ? vec3(.066, .066, .07) : vJ.y < 1.5 ? vec3(1.) : vec3(.969, .576, .102); col = mix(col, k, a); } }
  vec3 wash = lit(col,normalize(vN),vW,vSS,vSK,.5+.5*smoothstep(-.6,1.,vN.z));
  vec2 nib=uv+.006*sin(uv.yx*39.);
  float outline=line(clamp(nib,0.,1.),max(fwidth(uv),vec2(.0001)),1.05);
  float pencil=h21(floor(vec2(uv.x+uv.y,uv.y)*sz*vec2(11.,3.)));
  wash=mix(col,wash,.38)*(1.-.06*pencil)*vec3(1.,.991,.95);
  o=vec4(done(mix(wash,vec3(.14,.12,.1),outline*.79),vJ.x),1.); }`;
const FS_ADD = `${HEAD}in vec2 vT; out vec4 o; uniform sampler2D uA, uB; uniform float uMul, uKind; vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); } vec3 dis(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main() { vec4 a = texture(uA, vT); if (uKind < .5) { vec4 b = texture(uB, vec2(vT.x, 1. - vT.y)); vec3 c = dis(a.rgb); o = vec4(lin(clamp(b.rgb + c * (1. - b.a), 0., 1.)) * uMul, uMul); } else o = vec4(dis(a.rgb * uMul), 1.); }`;
const VS_FULL = `${HEAD}out vec2 vT; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vT = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

// ---------- small maths ----------
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
/** A turn from heading (0 = looks to +y, counterclockwise), nose up and roll, in radians. */
export function turn(yaw, pitch = 0, roll = 0, out = [0, 0, 0, 1], at = 0) {
  const a = yaw / 2, b = pitch / 2, c = roll / 2, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sc = Math.sin(c), cc = Math.cos(c); // z * x * y
  out[at] = ca * sb * cc - sa * cb * sc; out[at + 1] = ca * cb * sc + sa * sb * cc; out[at + 2] = sa * cb * cc + ca * sb * sc; out[at + 3] = ca * cb * cc - sa * sb * sc; return out;
}

export function createStage(canvas, { film = false, shadow = film ? 4096 : 2048, alpha = false, labels = null, bg = [1, 1, 1] } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: !film, alpha, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: film, desynchronized: false }); if (!gl) return null;
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
  const progs = {}, jobs = [];
  const compile = (name, v, f) => { const p = gl.createProgram(), mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }; const a = mk(gl.VERTEX_SHADER, v), b = mk(gl.FRAGMENT_SHADER, f); ['aP', 'aN', 'aC', 'i0', 'i1', 'i2', 'i3', 'i4'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); jobs.push([name, p, a, b]); };
  const bugOut = 'out vec3 vP, vLN; @ float vAO; flat @ vec4 vI; flat @ vec3 vK;', cubeOut = 'out vec3 vP, vLN; flat @ vec4 vI, vJ, vS;';
  compile('bug', vs(VERT_BUG, bugOut, 'vP = aP; vLN = aN; vAO = aC.z; vI = vec4(i3.z, i4.y, i3.y, i4.w); vK = vec3(aC.x, aC.y, 0.);'), FS_BUG); compile('field', vs(VERT_FIELD, '', ''), FS_FIELD); compile('cube', vs(VERT_CUBE, cubeOut, 'vP = aP; vLN = aN; vI = vec4(i0.w, i2.w, 0., 0.); vJ = i3; vS = vec4(i2.xyz, 0.);'), FS_CUBE);
  const DF = film ? depthFs : momentFs; compile('bugD', depthVs(VERT_BUG), DF); compile('fieldD', depthVs(VERT_FIELD), DF); compile('cubeD', depthVs(VERT_CUBE), DF); if (film) compile('add', VS_FULL, FS_ADD);
  const par = gl.getExtension('KHR_parallel_shader_compile'); let ok = false;
  const linked = () => jobs.every(([, p]) => !par || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR));
  const finish = () => { if (ok) return true; for (const [name, p, a, b] of jobs) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}\n${gl.getShaderInfoLog(a)}\n${gl.getShaderInfoLog(b)}`); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } progs[name] = { p, u }; } ok = true; init(); return true; };

  // ---------- meshes ----------
  const G = {}; const buf = (data, kind = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b; };
  function vao(verts, stride, attrs, idx, inst, floats) { const v = gl.createVertexArray(); gl.bindVertexArray(v); buf(verts); attrs.forEach(([loc, size, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4); }); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 0; i < floats / 4; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, floats * 4, i * 16); gl.vertexAttribDivisor(3 + i, 1); } } buf(idx, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return v; }
  const cubeV = [], cubeI = []; [[[0, 0, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, -1, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[1, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], [[0, 1, 0], [1, 1, 0], [0, 1, 0], [0, 1, 1], [1, 1, 1]], [[0, 0, -1], [0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]]].forEach(([n, ...P], k) => { P.forEach((p) => cubeV.push(...p, ...n)); cubeI.push(...[0, 1, 2, 0, 2, 3].map((q) => q + k * 4)); });
  // One shared texture per WebGL context. The existing logo is already in
  // the page cache, and the procedural palette is a fallback if it fails.
  const drawing = new Image();
  drawing.src = new URL('../img/kabutoshi.webp',import.meta.url).href;
  const decoded = drawing.decode().then(()=>drawing,()=>null);
  let pencilT,brandT; const sheet=atlas();
  function uploadPencil(image) {
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D,pencilT);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE0);
  }
  const housePattern = houseShell(), bug = buildBug(), S = { bugs: new Float32Array(0), nBugs: 0, cubes: new Float32Array(0), nCubes: 0, fields: [] };
  let W = 0, H = 0, fine = 1, lamps = null, bugI, cubeB, shellT, labelT, whiteT, sunT, skyT, sunF, skyF, sCmp, sNear, acc, sub, overT, bugCap = 0, cubeCap = 0;
  const tex = (w, h, inner, fmt, type, data, filt = gl.NEAREST) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  function init() {
    bugI = gl.createBuffer(); cubeB = gl.createBuffer();
    const A = [[0, 3, 0], [1, 3, 3], [2, 3, 6]]; G.bug = vao(bug.v, 9, A, bug.i, bugI, BUG); G.wing = vao(bug.wing.v, 9, A, bug.wing.i, bugI, BUG); G.cube = vao(new Float32Array(cubeV), 6, [[0, 3, 0], [1, 3, 3]], new Uint16Array(cubeI), cubeB, CUBE); G.block = vao(new Float32Array(cubeV), 6, [[0, 3, 0], [1, 3, 3]], new Uint16Array(cubeI.slice(0, 30)), null, 0);
    brandT = tex(1,1,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,null,gl.LINEAR);
    pencilT = tex(1,1,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,null,gl.LINEAR);
    shellT = tex(SHELL_W * 32, SHELL_H * 32, gl.R8, gl.RED, gl.UNSIGNED_BYTE, null); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); api.shell(0, houseShell());
    whiteT = tex(1, 1, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4), gl.LINEAR); labelT = whiteT; if (labels) api.labels(labels);
    const dep = () => { if (!film) { const n = Math.log2(shadow) + 1 | 0, t = gl.createTexture(), f = gl.createFramebuffer(), d = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, n, gl.RG32F, shadow, shadow); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, shadow, shadow); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); f.depth = d; return [t, f]; }
      const t = tex(shadow, shadow, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); return [t, f]; };
    lamps = () => { for (const [t, f] of [[sunT, sunF], [skyT, skyF]]) if (t) { gl.deleteFramebuffer(f); if (f.depth) gl.deleteRenderbuffer(f.depth); gl.deleteTexture(t); } [sunT, sunF] = dep(); [skyT, skyF] = dep(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }; lamps();
    sCmp = gl.createSampler(); for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.samplerParameteri(sCmp, k, v);
    sNear = gl.createSampler(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.samplerParameteri(sNear, k, v);
    if (film) overT = tex(1, 1, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4), gl.LINEAR); size();
  }
  const points = () => { canvas.width = Math.max(1, Math.round(W * fine)); canvas.height = Math.max(1, Math.round(H * fine)); };
  function size() { if (!ok || !film || !W) return; const mk = (o, depth) => { if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); if (o.d) gl.deleteRenderbuffer(o.d); } const t = tex(W, H, depth ? gl.RGBA16F : gl.RGBA32F, gl.RGBA, depth ? gl.HALF_FLOAT : gl.FLOAT, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d = null; if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { t, f, d }; }; sub = mk(sub, true); acc = mk(acc, false); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }

  // ---------- camera and light ----------
  const cam = { x: 0, y: 0, z: 0, yaw: 0, tilt: 1.05, roll: 0, zoom: 24, sx: 0, sy: 0, lens: 0 }; // tilt: pi/2 looks straight down. zoom: pixels of the canvas per block. sx, sy: where the target stands, in pixels from the middle. lens: 0 = no perspective, else the angle of view
  const light = { x: -.52, y: .5, z: 1, wide: .1, r: 40, up: 12, sun: .5, sky: .45, bounce: .17, dark: .56, tint: [.95, .965, 1] };
  let VP = new Float32Array(16), basis = null;
  const mul = (r, u, f, c, sx, sy, sz, ox, oy, oz) => new Float32Array([r[0] * sx, u[0] * sy, f[0] * sz, 0, r[1] * sx, u[1] * sy, f[1] * sz, 0, r[2] * sx, u[2] * sy, f[2] * sz, 0, -dot(r, c) * sx + ox, -dot(u, c) * sy + oy, -dot(f, c) * sz + oz, 1]);
  function look(jx = 0, jy = 0) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), ce = Math.cos(cam.tilt), se = Math.sin(cam.tilt), f = [sy * ce, cy * ce, -se]; let r = [cy, -sy, 0], u = cross(r, f); if (cam.roll) { const c = Math.cos(cam.roll), s = Math.sin(cam.roll), r2 = r.map((q, i) => q * c + u[i] * s); u = u.map((q, i) => q * c - r[i] * s); r = r2; }
    const c = [cam.x, cam.y, cam.z], ax = 2 * cam.zoom / W, ay = 2 * cam.zoom / H, ox = 2 * (cam.sx + jx) / W, oy = 2 * (cam.sy + jy) / H; basis = { r, u, f, c };
    if (!cam.lens) { const R = Math.max(160, 1.4 * Math.hypot(W, H) / cam.zoom); VP = mul(r, u, f, c, ax, ay, 1 / R, ox, oy, 0); return; }
    const D = H / 2 / (cam.zoom * Math.tan(cam.lens / 2)), n = Math.max(.05, D * .04), fa = D + 400, A = (fa + n) / (fa - n), B = -2 * fa * n / (fa - n), e = c.map((q, i) => q - f[i] * D), tx = ax * D, ty = ay * D, M = new Float32Array(16);
    for (let i = 0; i < 3; i++) { M[i * 4] = r[i] * tx + f[i] * ox; M[i * 4 + 1] = u[i] * ty + f[i] * oy; M[i * 4 + 2] = f[i] * A; M[i * 4 + 3] = f[i]; } const dr = -dot(r, e), du = -dot(u, e), df = -dot(f, e); M[12] = dr * tx + df * ox; M[13] = du * ty + df * oy; M[14] = df * A + B; M[15] = df; VP = M;
  }
  function lamp(dir, R) { const f = dir.map((q) => -q), r = norm(Math.abs(f[2]) > .999 ? [1, 0, 0] : cross(f, [0, 0, 1])), u = cross(r, f), D = R * 1.6 + light.up, t = 2 * R / shadow, c0 = [cam.x + (light.cx || 0), cam.y + (light.cy || 0), light.cz || 0], a = Math.round(dot(r, c0) / t) * t, b = Math.round(dot(u, c0) / t) * t, c = r.map((q, i) => q * a + u[i] * b + f[i] * dot(f, c0)); return { m: mul(r, u, f, c, 1 / R, 1 / R, 1 / D, 0, 0, 0), range: 2 * D, texel: t }; }

  // ---------- drawing ----------
  function things(pass, vp, st) {
    const D = pass === 'depth', use = (n) => { const q = progs[n + (D ? 'D' : '')]; gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, vp); if (!D && q.u.uExact) common(q.u, st); return q; };
    for (const f of S.fields) { if (f.hide || !f.tex) continue; const q = use('field'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.tex); gl.uniform1i(q.u.uF, 0); const [x, y, w, h] = f.rect || [0, 0, f.w, f.h]; if (w <= 0 || h <= 0) continue; gl.uniform4i(q.u.uRect, x, y, w, h); gl.uniform2f(q.u.uOrg, f.x, f.y); gl.uniform1f(q.u.uBot, f.bottom ?? -4); if (!D) { gl.uniform1f(q.u.uSeam, f.seam ?? .1); gl.uniform1f(q.u.uRough, f.rough ?? 1); fade(q.u, f.fade); } gl.bindVertexArray(G.block); gl.drawElementsInstanced(gl.TRIANGLES, 30, gl.UNSIGNED_SHORT, 0, w * h); }
    if (S.nCubes) { const q = use('cube'); if (!D) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, labelT); gl.uniform1i(q.u.uLabel, 0); gl.uniform1f(q.u.uSeam, .1); } gl.bindVertexArray(G.cube); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, S.nCubes); }
    if (S.nBugs) { const q = use('bug'); gl.uniform1f(q.u.uTime, st.time); gl.uniform1f(q.u.uWingShift, st.wing || 0); if (!D) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shellT); gl.uniform1i(q.u.uShell, 0); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D,pencilT); gl.uniform1i(q.u.uPencil,7); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D,brandT); gl.uniform1i(q.u.uBrands,8); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(q.u.uWing, 0); gl.uniform1f(q.u.uEngine, st.engine ?? -1); } gl.bindVertexArray(G.bug); gl.drawElementsInstanced(gl.TRIANGLES, bug.i.length, gl.UNSIGNED_INT, 0, S.nBugs);
      const wings = () => { gl.disable(gl.CULL_FACE); gl.bindVertexArray(G.wing); gl.drawElementsInstanced(gl.TRIANGLES, bug.wing.i.length, gl.UNSIGNED_INT, 0, S.nBugs); gl.enable(gl.CULL_FACE); };
      if (film) { if (st.wingOn) wings(); } else if (!D) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (let k = 0; k < 3; k++) { gl.uniform1f(q.u.uWingShift, (st.wing || 0) + k * .11); gl.uniform1f(q.u.uWing, [.8, .55, .35][k]); wings(); } gl.depthMask(true); gl.disable(gl.BLEND); } }
  }
  const fade = (u, f) => { f = f || { x: 0, y: 0, rx: 1e6, ry: 1e6, from: .5, to: 1 }; gl.uniform4f(u.uFade, f.rx, f.ry, f.from, f.to); gl.uniform2f(u.uFadeC, f.x, f.y); };
  function common(u, st) {
    const t = (unit, tx, smp, loc) => { if (!loc) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tx); gl.bindSampler(unit, smp); gl.uniform1i(loc, unit); }; if (film) { t(1, sunT, sCmp, u.uSunC); t(2, skyT, sCmp, u.uSkyC); gl.uniform1i(u.uSunD, 5); gl.uniform1i(u.uSkyD, 6); } else { gl.uniform1i(u.uSunC, 5); gl.uniform1i(u.uSkyC, 6); t(3, sunT, null, u.uSunD); t(4, skyT, null, u.uSkyD); gl.uniform1f(u.uVar, (.06 / st.sun.range) ** 2); }
    gl.uniformMatrix4fv(u.uSunM, false, st.sun.m); gl.uniformMatrix4fv(u.uSkyM, false, st.sky.m); gl.uniform3fv(u.uSun, st.sunDir); gl.uniform3fv(u.uSky, st.skyDir); gl.uniform4f(u.uL, light.sun, light.sky, light.bounce, light.dark); gl.uniform3fv(u.uTint, light.tint); gl.uniform3fv(u.uBg, bg); gl.uniform1f(u.uExact, film ? 1 : 0); gl.uniform1f(u.uLinear, film ? 1 : 0);
    gl.uniform1f(u.uTexS, .16 / light.r); gl.uniform1f(u.uTexK, .3 / light.r); gl.uniform1f(u.uSoft, st.sun.range * .55); gl.uniform2f(u.uOff, st.sun.texel * 1.3, st.sky.texel * 1.6); fade(u, null);
  }
  function upload() {
    const up = (b, data, n, cap, use) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); if (n > cap) { gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); cap = data.length; } gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, use); return cap; };
    if (S.nBugs) bugCap = up(bugI, S.bugs, S.bugs.length, bugCap, S.nBugs * BUG); if (S.nCubes) cubeCap = up(cubeB, S.cubes, S.cubes.length, cubeCap, S.nCubes * CUBE);
    for (const f of S.fields) { if (!f.tex) { f.tex = tex(f.w, f.h, gl.RGBA32F, gl.RGBA, gl.FLOAT, f.data); f.dirty = false; } else if (f.dirty) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, f.w, f.h, gl.RGBA, gl.FLOAT, f.data); f.dirty = false; } }
  }
  function pass(target, st, jx, jy) {
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); for (let i = 0; i < 5; i++) gl.bindSampler(i, null);
    for (const [fb, m] of [[sunF, st.sun.m], [skyF, st.sky.m]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, shadow, shadow); gl.clearColor(1, 1, 0, 0); gl.clear(film ? gl.DEPTH_BUFFER_BIT : gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); things('depth', m, st); gl.disable(gl.POLYGON_OFFSET_FILL); if (!film) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb === sunF ? sunT : skyT); gl.generateMipmap(gl.TEXTURE_2D); } }
    look(jx, jy); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, target ? W : canvas.width, target ? H : canvas.height); const b = film ? bg.map((c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)) : bg; gl.clearColor(...(alpha ? [0, 0, 0, 0] : [...b, 1])); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); things('main', VP, st); for (let i = 0; i < 5; i++) gl.bindSampler(i, null);
  }
  const api = {
    gl, cam, light, state: S, bugMesh: bug, ready: () => ok || (linked() && finish()), wait: async () => { while (!linked()) await new Promise((r) => setTimeout(r, 12)); finish(); const image=await decoded; if(image) uploadPencil(image);
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D,brandT);
      const page=await sheet;
      gl.bindTexture(gl.TEXTURE_2D,brandT);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,page);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0); }, finish,
    resize(w, h) { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (w === W && h === H) return false; W = w; H = h; points(); size(); return true; },
    /** live: the share of the points on a side that is really drawn, 1 = all. Below 1 the pictures of the shadows are smaller too. Sizes and places go on counting in whole ones. Without a number: what it is now. */
    fine(k) { if (k && k !== fine && !film) { if ((k < 1) !== (fine < 1)) { shadow *= k < 1 ? .5 : 2; lamps?.(); } fine = k; if (W) points(); } return fine; }, get w() { return W; }, get h() { return H; },
    /** The shell with number id (0 = the house beetle). */
    shell(id, a) {
      // Use the unused corner of the GPU texture to select the painted house badge.
      // Never touch the stored or user-generated shell bytes.
      if (housePattern.every((c,i)=>c===a[i])) { a=a.slice(); a[0]=255; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shellT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, (id % 32) * SHELL_W, Math.floor(id / 32) * SHELL_H, SHELL_W, SHELL_H, gl.RED, gl.UNSIGNED_BYTE, a); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); },
    /** A square canvas with 16 x 16 labels, written on the top and the front of cubes. */
    labels(c) { if (labelT && labelT !== whiteT) gl.deleteTexture(labelT); labelT = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, labelT); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); },
    /** { w, h, x, y, data: Float32Array(w * h * 4): height, ore (0 white, 1 orange, 2 black), unevenness, visible } */
    addField(f) { if (!f.data) { f.data = new Float32Array(f.w * f.h * 4); for (let i = 0; i < f.w * f.h; i++) f.data[i * 4 + 3] = 1; } f.dirty = true; S.fields.push(f); return f; }, dropField(f) { S.fields = S.fields.filter((q) => q !== f); if (f.tex) gl.deleteTexture(f.tex); f.tex = null; },
    /** Canvas pixels of a point in the world. */
    project(x, y, z) { look(); const m = VP, w = m[3] * x + m[7] * y + m[11] * z + m[15], X = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w; return [(X * .5 + .5) * W, (.5 - Y * .5) * H, w]; },
    /** The point on the plane z = h under a canvas pixel (no perspective only). */
    ground(px, py, h = 0) { look(); const { r, u, f, c } = basis, a = (px - W / 2 - cam.sx) / cam.zoom, b = (H / 2 - py - cam.sy) / cam.zoom, p = c.map((q, i) => q + r[i] * a + u[i] * b), t = (h - p[2]) / f[2]; return [p[0] + f[0] * t, p[1] + f[1] * t]; },
    /** live: one frame. */
    draw(time, wing = 0, grid = 1, engine = -1) { if (!api.ready() || !W) return false; upload(); const sunDir = norm([light.x, light.y, light.z]), skyDir = [0, 0, 1], st = { time, wing, grid, engine, sunDir, skyDir, sun: lamp(sunDir, light.r), sky: lamp(skyDir, light.r) }; pass(null, st, 0, 0); return true; },
    /** film: n exact passes added up. set(u) puts the world to the moment u (-.5 .. .5 of the open shutter) and returns { time } ; over = a canvas drawn over the picture, or null. */
    expose(n, set, over = null) {
      const base = norm([light.x, light.y, light.z]), t1 = norm(cross(base, [0, 0, 1])), t2 = cross(base, t1); gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (let j = 0; j < n; j++) {
        const m = set((j + .5) / n - .5, j, n) || {}; upload(); if (over && (m.over || j === 0)) { gl.activeTexture(gl.TEXTURE0); gl.bindSampler(0, null); gl.bindTexture(gl.TEXTURE_2D, overT); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, over); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
        // the light, the lens and the clock are shuffled against each other, so that no part of the shutter belongs to one side of the light
        const a = halton(j + 1, 2), b = halton(j + 1, 3), c = halton(j + 1, 5), d = halton(j + 1, 7), e = halton(j + 1, 11), g = halton(j + 1, 13), rr = Math.sqrt(a) * light.wide, th = b * 6.28318, sunDir = norm(base.map((q, i) => q + t1[i] * Math.cos(th) * rr + t2[i] * Math.sin(th) * rr)), z = Math.sqrt(1 - c * .93), s = Math.sqrt(1 - z * z), ph = d * 6.28318, skyDir = [Math.cos(ph) * s, Math.sin(ph) * s, z];
        const st = { time: m.time || 0, wing: (m.wing || 0) + (m.span ?? .4) * ((j + .5) / n - .5), wingOn: (j * 5) % n < n * (m.wings ?? .62), grid: m.grid ?? 1, engine: m.engine ?? -1, sunDir, skyDir, sun: lamp(sunDir, light.r), sky: lamp(skyDir, light.r) }; pass(sub.f, st, e - .5, g - .5);
        const q = progs.add; gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(q.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sub.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, over ? overT : whiteT); gl.uniform1i(q.u.uA, 0); gl.uniform1i(q.u.uB, 1); gl.uniform1f(q.u.uMul, 1); gl.uniform1f(q.u.uKind, 0); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
      }
      const q = progs.add; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(q.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, acc.t); gl.uniform1i(q.u.uA, 0); gl.uniform1i(q.u.uB, 1); gl.uniform1f(q.u.uMul, 1 / n); gl.uniform1f(q.u.uKind, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    /** The picture as RGBA, first row on top. */
    pixels(out) { const a = out || new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; },
    lost: () => gl.isContextLost(), destroy() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
  return api;
}

/** A canvas with the 256 byte values 00 .. ff for stage.labels(). */
export function hexLabels(font = '500 64px monospace', px = 2048) { const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), s = px / 16; x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = font.replace(/\d+px/, Math.round(s * .52) + 'px'); for (let i = 0; i < 256; i++) x.fillText(i.toString(16).padStart(2, '0'), (i % 16 + .5) * s, (Math.floor(i / 16) + .5) * s + s * .185); return c; }
