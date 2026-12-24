// Scene -> half float buffer -> one half-resolution bloom -> grade, vignette, grain.
import * as THREE from 'three';
const VS = `out vec2 vUv; void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const mat = (fs, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;' + fs, uniforms, depthTest: false, depthWrite: false });
export class Post {
  constructor(r, w, h) {
    const rt = (a, b) => new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.r = r; this.size = [w, h]; this.main = rt(w, h); this.a = rt(w >> 1, h >> 1); this.b = rt(w >> 1, h >> 1);
    const u = (v) => ({ value: v });
    this.blur = mat(`uniform sampler2D uTex; uniform vec2 uD; uniform float uPre;
      void main(){vec3 s=vec3(0.);float W=0.;for(int i=-14;i<=14;i++){float x=float(i)/14.;float w=.55*exp(-x*x*22.)+.45*exp(-x*x*3.2);
      if(uPre>.5){ vec3 c=vec3(0.); vec2 e=uD; for(int k=0;k<4;k++){vec3 q=texture(uTex,vUv+e*vec2(k<2?-.5:.5,(k&1)==0?-.5:.5)).rgb; c+=min(q,vec3(1.6))*.25;} o=vec4(c*smoothstep(.02,.7,max(c.r,max(c.g,c.b))),1.); return; }
      vec3 c=texture(uTex,vUv+uD*(float(i)+.25)).rgb; s+=c*w;W+=w;} o=vec4(s/W,1.);}`,
      { uTex: u(null), uD: u(new THREE.Vector2()), uPre: u(0) });
    this.comp = mat(`uniform sampler2D uTex,uBloom; uniform float uFrame,uBlack; uniform vec3 uAir; uniform vec2 uRes;
      float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      void main(){ vec2 q=vUv-.5; float r=length(q*vec2(1.12,1.)); vec3 c=texture(uTex,vUv).rgb+texture(uBloom,vUv).rgb*.30;
       c+=uAir*(1.-smoothstep(.0,.8,r)); c*=1.-.42*smoothstep(.34,.82,r); c=1.-exp(-c*1.18);
       c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
       vec2 px=floor(vUv*uRes); float n=h(vec3(px,uFrame))+h(vec3(px+57.,uFrame+3.))-1.; float n2=h(vec3(floor(px*.5),uFrame+11.))-.5;
       float l=dot(c,vec3(.3,.6,.1)); c+=(n*.022+n2*.014)*(.55+.75*sqrt(clamp(l,0.,1.))*(1.-l*.7)); o=vec4(clamp(c,0.,1.)*uBlack,1.);}`,
      { uTex: u(null), uBloom: u(null), uFrame: u(0), uBlack: u(1), uAir: u(new THREE.Vector3()), uRes: u(new THREE.Vector2(w, h)) });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, cam, { frame, air, black }) {
    const [w, h] = this.size, k = h / 1080, B = this.blur.uniforms, C = this.comp.uniforms;
    this.r.setRenderTarget(this.main); this.r.setClearColor(0, 1); this.r.clear(); this.r.render(scene, cam);
    B.uTex.value = this.main.texture; B.uPre.value = 1; B.uD.value.set(2 / w, 2 / h); this.pass(this.blur, this.a); B.uPre.value = 0;
    B.uTex.value = this.a.texture; B.uD.value.set((2.0 * k * 2) / w, 0); this.pass(this.blur, this.b);
    B.uTex.value = this.b.texture; B.uD.value.set(0, (2.0 * k * 2) / h); this.pass(this.blur, this.a);
    C.uTex.value = this.main.texture; C.uBloom.value = this.a.texture; C.uFrame.value = frame; C.uAir.value.set(...air); C.uBlack.value = black; this.pass(this.comp, null);
  }
}
