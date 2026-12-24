// Particle sculptures. Every particle is a soft dot or a short brush stroke; all motion happens in the vertex shader.
import * as THREE from 'three';
import { rng } from './util.js';
export const NB = 56, NBIRD = 32, MAX = 60000;
export const K = { RIGID: 0, GRASS: 1, TAIL: 2, STRING: 3, BIRD: 4, WAVE: 5, SCROLL: 6, LOITER: 7, MOTE: 9, INK: 10 };
const VERT = `
#define NB ${NB}
uniform mat4 uBones[NB]; uniform vec3 uPal[6]; uniform vec2 uRes; uniform vec3 uA,uB; uniform vec4 uBirdP[32]; uniform float uEnv[64]; uniform float uLayer[8];
uniform vec4 uCalm,uGust; uniform vec3 uTrail,uFall,uSweep; uniform float uT,uReveal,uBreak,uPx,uJit,uForget,uScroll,uOpen,uForm,uFar,uStay,uSnap;
in vec4 aG0,aG1,aG2; in vec3 aDir; in float aW; in vec4 aCol; in vec4 aRnd; in vec4 aX; in vec3 aK;
flat out vec4 vS; flat out vec4 vC; flat out float vOcc; flat out float vSq;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec3(1.,57.,113.));
 return mix(mix(mix(h1(n),h1(n+1.),f.x),mix(h1(n+57.),h1(n+58.),f.x),f.y),mix(mix(h1(n+113.),h1(n+114.),f.x),mix(h1(n+170.),h1(n+171.),f.x),f.y),f.z);}
float env(float a){a=clamp(a,0.,62.9);int i=int(a);return mix(uEnv[i],uEnv[i+1],fract(a));}
// A bird made from one bar of the waveform. s: -1..1 across the wings, v: chord, body>0: along the body.
// a1, a2: angle of the inner and outer wing; fo: how far the wings are swept back.
vec3 bird(float s,float v,float a1,float a2,float fo,float body){
 if(body>.5){ float tl=smoothstep(-.20,-.5,v), hd=smoothstep(.12,.34,v); float w=.078*sqrt(max(.02,1.-3.4*(v-.02)*(v-.02)))*(1.-.3*hd)*(1.-tl)+tl*.13; return vec3(v*1.02+.06-tl*abs(s)*.24+tl*.06,.03*(1.-s*s),s*w); }
 float u=abs(s),inn=min(u,.4),outw=max(u-.4,0.);
 float lead=.17+.56*u-1.16*u*u-fo*(.25*u+.75*u*u), ch=.37*pow(max(0.,1.-u),.55)*(1.-.35*u); inn*=1.28; outw*=1.28*(1.-.45*fo); return vec3(lead-ch*(v+.5),inn*sin(a1)+outw*sin(a2),sign(s)*(inn*cos(a1)+outw*cos(a2)));}
// Heading th in the picture plane, belly to the camera, then banked and pitched.
mat3 face(float th,float bank,float pit){ vec3 X=vec3(cos(th)*cos(pit),sin(th)*cos(pit),sin(pit)),S=vec3(-sin(th),cos(th),0.),N=cross(S,X); return mat3(X,N*cos(bank)-S*sin(bank),S*cos(bank)+N*sin(bank)); }
float wave(float x,float s,float z){float e=env(abs(x)*2.6);float sp=(s-.5);
 float a=abs(x); float y=sin(a*1.75-uT*2.6+sp*1.9)*.70+sin(a*3.9-uT*4.1+sp*3.6+z)*.30+sin(a*8.3-uT*6.7+sp*6.)*.10;
 float w=exp(-x*x*.018)*smoothstep(0.,mix(.55,max(.05,uOpen*7.),1.-smoothstep(.7,1.,uOpen)),uOpen*9.-abs(x)); 
 float q1=x-uCalm.x,q2=x-uCalm.z; y*=1.-uCalm.y*exp(-q1*q1*.32)-uCalm.w*exp(-q2*q2*.45); return y*e*w*(1.2-1.5*abs(sp))+sp*.42*w*(.12+e);}
void main(){
 vec3 p=position,d=aDir; float shade=aCol.y; float kind=aK.y,al=aCol.z; int L=int(aK.z);
 if(kind==1.){ float h=aX.x; float s=sin(uT*1.15+p.x*.42+p.z*.33)*.6+sin(uT*2.3+aX.y*6.28)*.18+.35; s+=uGust.x*smoothstep(0.,2.6,uGust.y-p.x)*(1.5+.55*sin(p.x*1.1+p.z*.5-uT*8.+aX.y*2.)); float b=s*aX.z; p.x+=b*pow(h,1.7); p.y-=abs(b)*.22*h*h; d.x+=b*1.7*pow(max(h,.02),.7)*aX.w; }
 else if(kind==2.){ float s=aX.x; float f=uT*2.1+uGust.z-s*5.2; vec3 c=vec3(-.62*s*s+.34*s*sin(f),-1.75*s+.10*sin(f*.7),.25*s*cos(f)); vec3 c2=vec3(-1.24*s+.34*sin(f)-1.77*s*cos(f),-1.75,0.);
   vec2 T=normalize(c2.xy); mat2 R=mat2(-T.y,T.x,-T.x,-T.y); p.xy=R*p.xy; d=(aX.y>.5)?vec3(T*aX.z,0.):vec3(R*d.xy,d.z); p+=c+vec3(0.,-1.2,0.); }
 else if(kind==3.){ float s=aX.x; float sag=aX.y*uGust.w; vec3 g=vec3(0.,-sag*4.*s*(1.-s),0.); p+=mix(uA,uB,s)+g; d=((uB-uA)+vec3(0.,-sag*4.*(1.-2.*s),0.))*aX.z;
   // The string gives way near the hand: the long part whips after the kite, the short one drops.
   if(uSnap>0.){ float k=smoothstep(0.,.35,uSnap),cut=.24; if(s>cut){ float q=(1.-s)/(1.-cut),L=4.6*q,w=sin(q*7.-uSnap*13.)*.42*q; p=mix(p,uB+vec3(-L*(.80-.25*min(uSnap,1.2))+w*.4,-L*(.46+.34*min(uSnap,1.2))+w,0.),k); } else { float q=s/cut; p=mix(p,uA+vec3(q*(.95-.75*smoothstep(0.,.8,uSnap)),q*(.55-1.35*smoothstep(0.,.8,uSnap)),0.),k); } d=mix(d,vec3(.012,-.012,0.),k); } }
 else if(kind==4.){ // three waveform bars -> one bird, whose place and wing pose come from its own matrix
   int id=int(aDir.x); vec4 B=uBirdP[id]; float ta=B.x; d=vec3(0.,aX.w>1.5?0.:aX.z,0.);
   if(aX.w<1.5){ float m=smoothstep(0.,1.,(ta-.04-aRnd.y*.12)/.34); vec3 C=uBones[id][3].xyz; vec3 b=(uBones[id]*vec4(bird(aX.x,aX.y,B.y,B.z,B.w,aX.w),1.)).xyz;
     float vib=uEnv[int(aDir.z)]; vec3 home=vec3(p.x,p.y*vib,p.z)+(ta>0.?C-vec3(aDir.y,0.,0.):vec3(0.)); home.x=mix(home.x,ta>0.?C.x:home.x,.6*smoothstep(0.,.25,ta)); p=mix(home,b,m); d*=1.-smoothstep(0.,.35,m); al*=mix(1.,1.2,m); }
   else al*=mix(1.,.6,smoothstep(0.,1.2,ta)); }
 else if(kind==7.){ float ra=aRnd.x; float id=aDir.x,sz=aDir.z,r1=h1(id+1.),r2=h1(id+31.),r3=h1(id+77.); d=vec3(0.); float ph=uT*(6.+2.*r1)+r1*6.28;
   vec3 C=position+vec3(.30*sin(uT*.41+r1*6.),.16*sin(uT*.53+r2*6.),0.); C=mix(vec3(C.x*.72+.6,-.15,C.z),C,1.-pow(1.-clamp((uGust.x-r1*.4)/.6,0.,1.),2.5)); p=C+face(.55+.5*(r3-.5)+.15*sin(uT*.6+r1*6.),.7*sin(uT*.5+r3*6.28),.3*sin(r2*20.))*(bird(aX.x,aX.y,.62*sin(ph)*(.4+r2)+.14,.8*sin(ph-.75)*(.4+r2)+.05,.45*r1*r3,aX.w)*sz); }
 else if(kind==9.){ float per=aX.x,y=mod(p.y+uT*aX.y,per); p.y=y-.15; p.x+=.22*sin(uT*.7+aRnd.x*40.)*(.3+y*.2); al*=smoothstep(0.,.5,y)*pow(1.-smoothstep(0.,per,y),1.4); }
 else if(kind==10.){ // ink: aX.x is the place along the pen stroke. It is written up to B.x while everything before B.y is already dust.
   vec4 B=uBirdP[int(aX.y)]; float born=smoothstep(0.,.05,B.x-aX.x-.02*aRnd.y), e=max(0.,B.y-aX.x+.10*(aRnd.z-.5))*B.z; vec3 q=vec3(aRnd.x-.5,aRnd.y-.5,aRnd.z-.5);
   float sw=n3(vec3(p.xy*2.3,aX.y*7.+uT*.25)); p+=q*(1.-born)*B.w+vec3(.30+.5*(sw-.5),.42+.6*(aRnd.x-.35),0.)*pow(e,1.35)*(.35+aRnd.w)+q*.5*e; d*=1.-smoothstep(0.,.12,e); al*=born*exp(-e*(.7+.9*aRnd.y))*(aX.z>0.?1.-smoothstep(0.,aX.z,e):1.); }
 else if(kind==5.){ float early=1.-smoothstep(.55,1.,uOpen),lone=1.+early*(.75*exp(-(aX.x-.5)*(aX.x-.5)*22.)-.45+.30*sin(aX.x*71.)); float x=position.x*uOpen*lone+aDir.x*(1.-uForm); float y=wave(x,aX.x,aX.y); float y2=wave(x+.03,aX.x,aX.y); p=vec3(x,mix(aDir.y,y,uForm),position.z*(.3+env(abs(x)*2.6))*uForm); d=vec3(1.,(y2-y)/.03*uForm,0.); d*=aX.z/length(d); float e=env(abs(x)*2.6); al*=1.-early*smoothstep(.02,.3,uForm)*smoothstep(3.5,9.8,abs(position.x)); shade*=1.+1.5*(1.-smoothstep(.02,.5,uOpen)); al*=mix(1.,.22+1.1*e,uForm)*exp(-x*x*.02)*mix(1.,smoothstep(0.,.4,uOpen*9.-abs(x)),uForm)*mix(.3+.7*uOpen,1.,smoothstep(.6,1.,uOpen)); d*=mix(.1+.9*uOpen,1.,smoothstep(.6,1.,uOpen)); }
 else if(kind==6.){ float per=aX.x; p.x=mod(p.x-uScroll*aX.y+per*.5,per)-per*.5; al*=smoothstep(per*.5,per*.5-aX.z,abs(p.x)); }
 mat4 M=modelMatrix*uBones[int(aK.x)]; vec3 w=(M*vec4(p,1.)).xyz, wd=mat3(M)*d;
 vec3 lp=w-modelMatrix[3].xyz;
 vec3 dr=vec3(sin(uT*.7+aRnd.x*40.),cos(uT*.6+aRnd.y*40.),sin(uT*.5+aRnd.z*40.)); w+=dr*uJit*(kind==5.?.05:dot(d,d)>0.?.3:.35+3.2*pow(aRnd.w,9.));
 if(aX.w==9.){ float q=pow(aRnd.w,7.)*(.4+.9*aRnd.x); w+=uTrail*q; al*=1.-.55*smoothstep(0.,.5,q); }
 float fg=smoothstep(.34,.62,n3(lp*.9+vec3(0.,uT*.12,3.))); al*=mix(1.,mix(.42,1.,fg),uForget*(1.-smoothstep(.75,.97,aCol.w)));
 // People as one body of light (see silhouette.js): placed by two bones, one tone, dust at the edge. They stay that way until the last pixel has fallen.
 float Wd=aW,oc=aCol.w,man=aG2.x>0.?1.:0.;
 if(man>.5){ vec3 g=mix((modelMatrix*uBones[int(aG1.x)]*vec4(aG0.xy,0.,1.)).xyz,(modelMatrix*uBones[int(aG1.y)]*vec4(aG0.zw,0.,1.)).xyz,aG1.z),l2=g-modelMatrix[3].xyz; float up=smoothstep(0.,1.8,l2.y);
  g+=(uTrail*pow(aRnd.w,2.)*.5*(.35+up)+dr*.045)*aG1.w; float mot=n3(l2*3.1+vec3(uT*.05,uT*.17,9.)); wd*=0.; w=g; lp=l2;
  shade=aG2.y*mix(.74,1.2,mot)*mix(.8,1.1,up); al=aG2.z*(1.-.5*smoothstep(.2,1.4,aG1.w)*mot); Wd=aG2.x; oc=aG2.w; }
 // Deletion: lose softness, become square pixels, and go the way of uFall (mist, aX.w = 7, only fades). uSweep says which side goes first; people go last.
 float tb=uBreak<0.?-9.:uBreak-aRnd.x*.55-aRnd.y*.25-1.05*n3(lp*.75+7.)+dot(clamp(lp,-7.,7.),uSweep)-.15-man*uStay; float mist=kind==0.&&aX.w==7.?1.:0.; float sq=smoothstep(0.,.22,tb)*(1.-mist); al*=1.-mist*smoothstep(-.1,.75,tb); float tf=max(tb-.16,0.); vec3 nf=normalize(uFall),sp=vec3(aRnd.z-.5,aRnd.y-.5,0.)*.35*tf+vec3(aRnd.x-.5,aRnd.w-.5,0.)*.55*tf*tf;
 w+=uFall*tf*tf*(.7+.6*aRnd.z)+sp-nf*dot(sp,nf); wd*=1.-sq; al*=1.-smoothstep(1.1,2.3,tb+aRnd.w*.5);
 mat4 PV=projectionMatrix*viewMatrix; vec4 c=PV*vec4(w,1.),c0=PV*vec4(w-wd,1.),c1=PV*vec4(w+wd,1.);
 if(c.w<.12||al<=.001){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
 vec2 a=(c1.xy/max(c1.w,.05)-c0.xy/max(c0.w,.05))*uRes*.5; float Lp=.5*length(a); float W=Wd*uPx/c.w; W=mix(W,clamp(W*.95,uRes.y*mix(.0020,.0036,aRnd.z),uRes.y*mix(.0045,.0085,aRnd.y))*(1.-mix(.22,.62,smoothstep(.1,.7,uFar))),sq); oc=mix(oc,1.,sq*.85); al*=1.-sq*.35*smoothstep(.15,.6,uFar);
 float mn=uRes.y*.00075; if(W<mn){al*=max(W/mn,.18);W=mn;} Lp=min(Lp,480.);
 vec2 u=Lp>.05?normalize(a):vec2(1.,0.); vS=vec4(u.x,-u.y,Lp,W); vSq=sq;
 al*=smoothstep(.12,.9,c.w)*uReveal*uLayer[L]; vC=vec4(uPal[int(aCol.x)]*shade,al); vOcc=oc;
 gl_Position=c; gl_PointSize=min(2.*(Lp+W*2.1)+2.,1000.);
}`;
const FRAG = `
precision highp float; flat in vec4 vS; flat in vec4 vC; flat in float vOcc; flat in float vSq; out vec4 o;
void main(){ float R=vS.z+vS.w*2.1+1.; vec2 q=(gl_PointCoord-.5)*2.*R; q=vec2(q.x*vS.x+q.y*vS.y,-q.x*vS.y+q.y*vS.x);
 q.x=max(abs(q.x)-vS.z,0.); float r=length(q)/vS.w; float soft=exp(-r*r*1.15)*smoothstep(2.1,1.5,r);
 vec2 g=abs((gl_PointCoord-.5)*2.*R); float s=step(max(g.x,g.y),vS.w); float a=mix(soft,s,vSq)*vC.a; if(a<.002) discard; a=min(a,1.); o=vec4(vC.rgb*a,a*vOcc); }`;
export class PB {
  constructor(seed) { this.r = rng(seed); this.d = { position: [], aDir: [], aW: [], aCol: [], aRnd: [], aX: [], aK: [] }; this.n = 0; }
  // One particle. o: dir, w (radius), pal, sh (brightness), a (alpha), occ (1 hides what is behind), bone, kind, layer, x
  add(x, y, z, o) {
    const d = this.d, r = this.r, e = o.dir || [0, 0, 0], X = o.x || [0, 0, 0, 0];
    d.position.push(x, y, z); d.aDir.push(e[0], e[1], e[2]); d.aW.push(o.w ?? 0.02); d.aCol.push(o.pal ?? 0, o.sh ?? 1, o.a ?? 1, o.occ ?? 0);
    d.aRnd.push(r(), r(), r(), r()); d.aX.push(X[0], X[1], X[2], X[3]); d.aK.push(o.bone ?? 0, o.kind ?? 0, o.layer ?? 0); this.n++;
  }
  // The points of a silhouette (silhouette.js).
  glow(list, o) { for (const s of list) { this.add(0, 0, 0, { ...o, occ: s.occ, w: s.w }); (this.lit ??= []).push([this.n - 1, s]); } }
  // Overlapping brush strokes along a line.
  line(a, b, n, o, jit = 0) {
    const r = this.r, dx = b.map((v, i) => v - a[i]), l = 0.75 / n;
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, g = () => r.gauss() * jit;
      this.add(a[0] + dx[0] * u + g(), a[1] + dx[1] * u + g(), a[2] + dx[2] * u + g(), { ...o, sh: (o.sh ?? 1) * r.range(0.8, 1.2), dir: dx.map((v) => v * l) }); }
  }
  // A chalky line: thin broken strokes with fine dust around them.
  chalk(a, b, n, o, jit = 0.006) { const r = this.r; this.line(a, b, n, { ...o, a: (o.a ?? 1) * 0.8 }, jit * 0.35);
    for (let i = 0; i < n * (o.dust ?? 1.6); i++) { const u = r(), k = r() < 0.12 ? 3.5 : 1; this.add(a[0] + (b[0] - a[0]) * u + r.gauss() * jit * k, a[1] + (b[1] - a[1]) * u + r.gauss() * jit * k, a[2] + (b[2] - a[2]) * u, { ...o, w: (o.w ?? 0.01) * r.range(0.35, 0.8), sh: (o.sh ?? 1) * r.range(0.5, 1.4), a: (o.a ?? 1) * 0.7, occ: 0 }); } }
  path(pts, per, o, jit = 0) { for (let i = 1; i < pts.length; i++) this.line(pts[i - 1], pts[i], per, o, jit); }
  ring(c, R, n, o, jit = 0, a0 = 0, a1 = 6.2831853) {
    const r = this.r; for (let i = 0; i < n; i++) { const t = a0 + ((a1 - a0) * (i + 0.5)) / n, q = R + r.gauss() * jit, l = ((a1 - a0) * R * 0.75) / n;
      this.add(c[0] + Math.cos(t) * q, c[1] + Math.sin(t) * q, c[2] + r.gauss() * jit * 0.5, { ...o, sh: (o.sh ?? 1) * r.range(0.8, 1.2), dir: [-Math.sin(t) * l, Math.cos(t) * l, 0] }); }
  }
  build() {
    if (this.n > MAX) throw new Error(`particle budget exceeded: ${this.n}`);
    const g = new THREE.BufferGeometry(), sz = { position: 3, aDir: 3, aW: 1, aCol: 4, aRnd: 4, aX: 4, aK: 3 };
    for (const k in sz) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(this.d[k]), sz[k]));
    if (this.lit) { const G = [0, 1, 2].map(() => new Float32Array(this.n * 4)); for (const [i, s] of this.lit) { const [x, y, A, p, q, B, k] = s.g; G[0].set([x, y, p, q], i * 4); G[1].set([A, B, k, s.dust], i * 4); G[2].set([s.w, s.sh, s.a, s.occ], i * 4); } G.forEach((a, k) => g.setAttribute('aG' + k, new THREE.BufferAttribute(a, 4))); }
    const v = (value) => ({ value }), u = { uBones: v(Array.from({ length: NB }, () => new THREE.Matrix4())), uPal: v(Array.from({ length: 6 }, () => new THREE.Vector3())), uRes: v(new THREE.Vector2()),
      uA: v(new THREE.Vector3()), uB: v(new THREE.Vector3()), uBirdP: v(Array.from({ length: NBIRD }, () => new THREE.Vector4(-9, 0, 0, 0))), uEnv: v(new Float32Array(64)), uLayer: v(new Float32Array(8).fill(1)),
      uT: v(0), uReveal: v(1), uBreak: v(-9), uPx: v(1000), uJit: v(0.01), uForget: v(0.6), uScroll: v(0), uOpen: v(1), uCalm: v(new THREE.Vector4()), uTrail: v(new THREE.Vector3()), uForm: v(1), uFar: v(0),
      uGust: v(new THREE.Vector4(0, 0, 0, 1)), uSnap: v(0), uFall: v(new THREE.Vector3(0, -2.6, 0)), uSweep: v(new THREE.Vector3(0, 0.1, 0)), uStay: v(0) };
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; const count = this.n; this.d = null;
    return { pts, u, count, bones: u.uBones.value, dispose() { g.dispose(); m.dispose(); } };
  }
}
