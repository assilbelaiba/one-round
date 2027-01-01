// The camera lens: draws the scene to a texture, then adds red glow, speed blur, colour fringes, vignette and flashes.
import * as THREE from 'three';

const VS = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const quad = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.Camera(); this.scene = new THREE.Scene();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.scene.add(this.tri);
    // Colours brighter than white need a special kind of picture. Not every phone can draw into the small one, so take the best it has
    const gl = renderer.getContext(), full = !!gl.getExtension('EXT_color_buffer_float'), half = full || !!gl.getExtension('EXT_color_buffer_half_float');
    const hdr = full ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : half ? { type: THREE.HalfFloatType } : {}, o = { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 4 });
    this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o);
    // On white, adding light does nothing. So the glow is a mask of "how red", used to tint what is around it.
    this.pick = quad('varying vec2 u;uniform sampler2D m;void main(){vec3 c=min(texture2D(m,u).rgb,vec3(2.));float r=max(0.,c.r-1.6*max(c.g,c.b)-.12);gl_FragColor=vec4(r,0.,0.,1.);}', { m: { value: this.main.texture } });
    this.blur = quad('varying vec2 u;uniform sampler2D m;uniform vec2 d;void main(){float s=texture2D(m,u).r*.1528;s+=(texture2D(m,u+d*1.4466).r+texture2D(m,u-d*1.4466).r)*.2572;s+=(texture2D(m,u+d*3.3775).r+texture2D(m,u-d*3.3775).r)*.1291;s+=(texture2D(m,u+d*5.3131).r+texture2D(m,u-d*5.3131).r)*.0373;gl_FragColor=vec4(s,0.,0.,1.);}', { m: { value: null }, d: { value: new THREE.Vector2() } });
    // Edge smoothing on the finished picture: it finds the edges by brightness and blends along them. Far cheaper than drawing everything several times
    this.soft = new THREE.WebGLRenderTarget(4, 4, { ...hdr, depthBuffer: false });
    this.edge = quad(`varying vec2 u;uniform sampler2D m;uniform vec2 px;float l(vec3 c){return sqrt(dot(min(c,vec3(1.)),vec3(.3,.59,.11)));}
void main(){vec3 M=textureLod(m,u,0.).rgb;float a=l(textureLod(m,u+vec2(-1.,-1.)*px,0.).rgb),b=l(textureLod(m,u+vec2(1.,-1.)*px,0.).rgb),c=l(textureLod(m,u+vec2(-1.,1.)*px,0.).rgb),d=l(textureLod(m,u+px,0.).rgb),e=l(M);
float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.08)){gl_FragColor=vec4(M,1.);return;}
vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float k=max((a+b+c+d)*.03125,.0078),r=1./(min(abs(g.x),abs(g.y))+k);g=clamp(g*r,-8.,8.)*px;
vec3 A=.5*(textureLod(m,u-g/6.,0.).rgb+textureLod(m,u+g/6.,0.).rgb),B=A*.5+.25*(textureLod(m,u-g*.5,0.).rgb+textureLod(m,u+g*.5,0.).rgb);float n=l(B);gl_FragColor=vec4(n<lo||n>hi?A:B,1.);}`, { m: { value: this.main.texture }, px: { value: new THREE.Vector2() } });
    this.out = quad(`varying vec2 u;uniform sampler2D m,g;uniform float speed,slow,flash,dark,hurt,t,ab,inv,ripk;uniform vec3 rip;uniform vec2 c;uniform float asp;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 v=u;if(ripk>0.){vec2 e=(u-rip.xy)*vec2(asp,1.);float l=length(e),q=l-rip.z*1.15,w=exp(-q*q*70.);v-=e/max(l,.001)/vec2(asp,1.)*w*ripk*.045;}
vec2 d=v-c;float r=length(d*vec2(asp,1.));vec3 s=vec3(0.);float k=speed*.075*smoothstep(.12,.95,r);float j=h(u+t)*.6;
if(k*r<.0008)s=textureLod(m,v,0.).rgb;else{for(int i=0;i<8;i++){float f=(float(i)+j)/8.;s+=textureLod(m,v-d*k*f,0.).rgb;}s/=8.;}
float q=ab*(.0016+.006*speed)*smoothstep(.1,1.,r);if(q>0.){s.r=mix(s.r,texture2D(m,v-d*(k*.4+q*2.)).r,.7);s.b=mix(s.b,texture2D(m,v-d*(k*.4)+d*q*2.).b,.7);}
float w=texture2D(g,u).r;s*=mix(vec3(1.),vec3(1.04,.3,.24),clamp(w*1.15,0.,.8));
if(speed>.39){float an=atan(d.y,d.x*asp)*46.,id=floor(an),ln=step(.86,h(vec2(id,floor(t*22.))))*(1.-abs(fract(an)*2.-1.))*smoothstep(.42,1.05,r+h(vec2(id,3.))*.25)*clamp(speed*1.4-.55,0.,1.);s*=1.-.55*ln*ab;}
float l=dot(s,vec3(.3,.59,.11));s=mix(s,mix(vec3(l),s,.9)*vec3(.95,.985,1.03),slow*.6);
s*=1.-smoothstep(.45,1.25,r)*(.2+.3*slow+.12*speed);
s=mix(s,vec3(.9,.03,.01)*(.25+l),hurt*smoothstep(.15,1.,r+hurt*.5));
if(inv>0.){float rd=clamp((s.r-1.5*max(s.g,s.b))*2.2,0.,1.);s=mix(s,mix(vec3(.88,.035,.012)*smoothstep(.02,.75,l),vec3(1.),rd),inv);}s=mix(s,vec3(1.),flash);s=mix(s,vec3(.012),dark);
s=clamp(s,0.,1.);s=mix(s*12.92,1.055*pow(s,vec3(1./2.4))-.055,step(.0031308,s));
s+=(h(u*vec2(917.,613.)+t)-.5)*.022;gl_FragColor=vec4(s,1.);}`,
      { m: { value: this.main.texture }, g: { value: this.a.texture }, speed: { value: 0 }, slow: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, hurt: { value: 0 }, t: { value: 0 }, ab: { value: 1 }, inv: { value: 0 }, ripk: { value: 0 }, rip: { value: new THREE.Vector3() }, c: { value: new THREE.Vector2(0.5, 0.5) }, asp: { value: 1 } });
    this.u = Object.fromEntries(Object.entries(this.out.uniforms)); 
  }
  size(w, h) { this.main.setSize(w, h); this.soft.setSize(w, h); this.edge.uniforms.px.value.set(1 / w, 1 / h); const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); this.a.setSize(a, b); this.b.setSize(a, b); this.u.asp.value = w / h; }
  smooth(n) { if (this.main.samples !== n) { this.main.samples = n; this.main.dispose(); } }
  pass(mat, to) { this.tri.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  scene3d(scene, camera) { this.r.setRenderTarget(this.main); this.r.render(scene, camera); }
  render(scene, camera) {
    const r = this.r; this.scene3d(scene, camera);
    r.shadowMap.autoUpdate = false; if (!this.main.samples) this.pass(this.edge, this.soft); this.u.m.value = this.main.samples ? this.main.texture : this.soft.texture;
    this.pass(this.pick, this.a); const d = this.blur.uniforms;
    for (const k of [1, 2.2]) { d.m.value = this.a.texture; d.d.value.set(k / this.a.width, 0); this.pass(this.blur, this.b); d.m.value = this.b.texture; d.d.value.set(0, k / this.a.height); this.pass(this.blur, this.a); }
    this.pass(this.out, null); r.shadowMap.autoUpdate = true;
  }
}
