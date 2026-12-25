import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { flowerAtlas, wingTexture } from './art.js';
import { audio } from './audio.js';
import PETALS from './petals.bin'; // 8 bytes per petal: x, y (uint16), size, r, g, b

const $ = s => document.querySelector(s);
const cfg = { title: 'A garden, for you', line1: 'One bouquet was never going to be enough,', line2: 'so I grew you a whole garden.', final: 'and it bloomed into you' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = Math.min(innerWidth, innerHeight) < 600;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let seed = 77; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, RR = (a, b) => a + (b - a) * R();

// ---------- renderer
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), powerPreference: 'high-performance' }); }
catch (e) { document.body.classList.add('nogl'); $('#nogl').hidden = false; throw e; }
let dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .1, 400);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .65, .62);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

const U = { t: { value: 0 }, lift: { value: 0 }, form: { value: 0 }, shine: { value: 0 }, dim: { value: 1 }, beat: { value: -9 }, rip: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0)) } };
const FACE_Y = 13, FACE_W = 15, FACE_H = 18;

// ---------- sky
const moonDir = new THREE.Vector3(.9, .27, .42).normalize();
scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { m: { value: moonDir } },
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 m;void main(){vec3 n=normalize(d);float h=clamp(n.y,-.1,1.);
    vec3 c=mix(vec3(.012,.012,.05),vec3(.0025,.003,.018),smoothstep(0.,.7,h));c+=vec3(.012,.007,.03)*exp(-abs(h)*9.);
    float a=max(dot(n,m),0.);c+=vec3(.5,.62,1.)*(pow(a,60.)*.10+pow(a,500.)*.4);
    float disc=smoothstep(.99905,.9993,a);c=mix(c,vec3(1.5,1.55,1.65)*(.82+.18*sin(n.x*90.)*sin(n.y*110.+n.z*70.)),disc);gl_FragColor=vec4(c,1.);}`
})));
{
  const n = 2600, p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = R() * 6.283, y = RR(.02, 1), r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 180, y * 180, Math.sin(a) * r * 180], i * 3); s[i] = R(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  scene.add(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: U.t, px: { value: dpr } },
    vertexShader: 'attribute float s;uniform float t,px;varying float b;void main(){b=(.25+.75*s*s)*(.7+.3*sin(t*(1.+s*3.)+s*60.));gl_PointSize=px*(1.2+2.4*s*s*s);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float b;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.8,.86,1.)*b,smoothstep(.5,.1,d));}' })));
}
const ground = new THREE.Mesh(new THREE.CircleGeometry(190, 64), new THREE.ShaderMaterial({ vertexShader: 'varying float d;void main(){vec4 m=modelViewMatrix*vec4(position,1.);d=length(m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float d;void main(){gl_FragColor=vec4(mix(vec3(.0012,.004,.003),vec3(.024,.019,.08),smoothstep(25.,150.,d)),1.);}' })); ground.rotation.x = -Math.PI / 2; scene.add(ground);

// ---------- the heart
const heart = a => [16 * Math.sin(a) ** 3 * .82, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * .82 - 1.5];
const outline = Array.from({ length: 240 }, (_, i) => heart(i / 240 * 6.28318));
const inside = (x, z) => { let c = false; for (let i = 0, j = 239; i < 240; j = i++) { const [a, b] = outline[i], [p, q] = outline[j]; if ((b > z) !== (q > z) && x < (p - a) * (z - b) / (q - b) + a) c = !c; } return c; };
function inHeart() { for (; ;) { const x = RR(-14, 14), z = RR(-13, 14); if (inside(x, z)) return [x, z]; } }

const tex = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
const atlas = tex(flowerAtlas(small ? 384 : 512), true);
const instanced = (n, attrs, base = new THREE.PlaneGeometry(1, 1)) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv); for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s)); g.instanceCount = n; return g; };
{
  const F = [];
  const add = (x, y, z, s, k, b) => F.push([x, y, z, s, k, R(), b]);
  for (let i = 0; i < 1150; i++) { const [x, z] = heart(i / 1150 * 6.28318); add(x + RR(-.62, .62), RR(.55, 1.05), z + RR(-.62, .62), RR(.85, 1.35), R() < .66 ? 0 : 6, 1.02); }
  const kinds = [1, 2, 3, 4, 5, 7, 3, 2, 4, 1, 5, 0, 6];
  for (let i = 0; i < 2700; i++) { const [x, z] = inHeart(); add(x, RR(.35, 1), z, RR(.75, 1.3), kinds[Math.floor(R() * kinds.length)], RR(.62, 1)); }
  for (let i = 0; i < 3600; i++) { const a = R() * 6.283, r = 15 + 85 * R() ** 1.3, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!inside(x, z)) add(x, RR(.2, .8), z, RR(.7, 1.3), kinds[Math.floor(R() * kinds.length)], RR(.3, .62)); }
  add(2.2, 1.15, 4.1, 2.1, 1, 1); add(-1.1, 1.05, 2.4, 1.8, 2, 1); add(4.4, 1, 1.4, 1.8, 3, 1); add(3.2, 1, -2.4, 1.8, 7, 1);
  const n = F.length, p = new Float32Array(n * 3), q = new Float32Array(n * 4); F.forEach((f, i) => { p.set(f.slice(0, 3), i * 3); q.set(f.slice(3), i * 4); });
  const m = new THREE.Mesh(instanced(n, { o: [p, 3], q: [q, 4] }), new THREE.ShaderMaterial({ alphaToCoverage: true, side: THREE.DoubleSide, uniforms: { map: { value: atlas }, t: U.t, lift: U.lift, beat: U.beat, dim: U.dim },
    vertexShader: `attribute vec3 o;attribute vec4 q;uniform float t,lift,beat;varying vec2 v;varying float g,nr;
      void main(){float s=q.z*6.283,a=s*5.+sin(t*.5+s)*.12;vec2 p=position.xy*q.x;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
      vec3 w=o;w.x+=sin(t*.9+o.z*.6+s)*.06;vec4 mv=viewMatrix*vec4(w,1.);
      mv.xyz+=vec3(p.x*(.86+.14*cos(s*3.)),p.y*(.86+.14*sin(s*7.)),p.x*sin(s*3.)*.45+p.y*cos(s*2.)*.45);gl_Position=projectionMatrix*mv;
      float d=length(o.xz),wv=exp(-pow((d-(t-beat)*9.)*.5,2.));nr=-mv.z;
      g=q.w*(.74+.3*sin(t*(1.4+q.z*3.)+s*9.)*sin(t*.7+s*4.)+wv*.8)*mix(1.,.42,smoothstep(14.,60.,-mv.z))*mix(.3,1.,smoothstep(.35,.95,o.y));
      v=(uv+vec2(mod(q.y,4.),1.-floor(q.y/4.)))/vec2(4.,2.);}`,
    fragmentShader: `uniform sampler2D map;uniform float dim;varying vec2 v;varying float g,nr;void main(){vec4 c=texture2D(map,v);float a=smoothstep(.2,.65,c.a)*smoothstep(.5,1.7,nr);if(a<.06)discard;vec3 k=c.rgb/max(c.a,.3);float l=dot(k,vec3(.3,.6,.1));k=max(mix(vec3(l),k,1.25),0.);gl_FragColor=vec4(k*(1.5-l*.3)*g*dim,a);}` }));
  m.frustumCulled = false; scene.add(m);
}
{ // grass
  const n = small ? 9000 : 17000, p = new Float32Array(n * 3), q = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = R() * 6.283, r = 26 * Math.sqrt(R()); p.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3); q.set([RR(.4, 1.05), R() * 6.283, R()], i * 3); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-.035, 0, 0, .035, 0, 0, 0, 1, 0], 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2)); b.setIndex([0, 1, 2]);
  const m = new THREE.Mesh(instanced(n, { o: [p, 3], q: [q, 3] }, b), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: U.t },
    vertexShader: 'attribute vec3 o,q;uniform float t;varying float h,s;void main(){h=uv.y;s=q.z;vec3 p=o+vec3(position.x*cos(q.y),position.y*q.x,position.x*sin(q.y));p.xz+=h*h*(vec2(cos(q.y*3.),sin(q.y*3.))*.22+vec2(sin(t+o.x),cos(t*.8+o.z))*.07);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying float h,s;void main(){gl_FragColor=vec4(mix(vec3(.002,.010,.006),vec3(.015,.10,.035)*(.5+s),h*h),1.);}' }));
  m.frustumCulled = false; scene.add(m);
}

// ---------- butterflies
{
  const n = small ? 330 : 460, o = new Float32Array(n * 3), s = new Float32Array(n * 4), c = new Float32Array(n * 3), c2 = new Float32Array(n * 3), C = new THREE.Color();
  const pal = [['#1f6bff', '#ffc23d'], ['#ff2f74', '#ff9dbd'], ['#12d6a0', '#a8ffe4'], ['#ffb01f', '#ffe79a'], ['#e9e4ff', '#ffffff'], ['#8a3dff', '#e0a8ff']];
  for (let i = 0; i < n; i++) { const [x, z] = R() < .75 ? inHeart() : [RR(-24, 24), RR(-22, 22)]; o.set([x, 1.6 + 5.5 * R() ** 1.7, z], i * 3); s.set([R(), R(), R(), R()], i * 4); const k = i % 6 && R() < .3 ? pal[1] : pal[Math.floor(R() * 6)]; c.set(C.set(k[0]).toArray(), i * 3); c2.set(C.set(k[1]).toArray(), i * 3); }
  const b = new THREE.BufferGeometry(); // two wings hinged on the body
  b.setAttribute('position', new THREE.Float32BufferAttribute([0, -.5, 0, 1, -.5, 0, 1, .5, 0, 0, .5, 0, 0, -.5, 0, -1, -.5, 0, -1, .5, 0, 0, .5, 0], 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2)); b.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
  const m = new THREE.Mesh(instanced(n, { o: [o, 3], s: [s, 4], c: [c, 3], c2: [c2, 3] }, b), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: tex(wingTexture(), false) }, t: U.t, lift: U.lift, form: U.form },
    vertexShader: `attribute vec3 o,c,c2;attribute vec4 s;uniform float t,lift,form;varying vec2 v;varying vec3 a,b;varying float nr;
      void main(){v=uv;a=c;b=c2;float sp=.35+s.x*.5;
      vec3 p=o+vec3(sin(t*sp+s.y*40.)*1.5,sin(t*sp*1.7+s.z*30.)*.6,cos(t*sp*.8+s.w*50.)*1.5);
      float k=smoothstep(0.,1.,clamp(lift*1.6-s.y*.6,0.,1.)),an=s.x*6.283+t*(.3+.3*s.z);
      vec3 q=vec3(cos(an)*(6.+9.*s.y),3.+s.w*20.,sin(an)*(6.+9.*s.y));p=mix(p,q,k);
      float f=smoothstep(0.,1.,clamp(form*1.5-s.z*.5,0.,1.)),r=s.w*6.283+sin(t*.12+s.x*9.)*.25;
      vec3 e=vec3(cos(r)*(8.6+s.y*6.),13.+sin(r)*(9.6+s.x*4.),1.2+s.z*2.);e+=vec3(sin(t*.7+s.x*30.)*.5,sin(t*.9+s.y*30.)*.5,0.);p=mix(p,e,f);
      float sz=mix(.42+s.z*.4,.42+s.z*.28,f)*(1.-step(.24,s.y*.999)*f*step(.0,f)*smoothstep(.5,1.,f));
      float fl=.25+1.0*pow(.5+.5*sin(t*(7.+s.x*5.)+s.y*40.),1.3);vec3 l=vec3(position.x*cos(fl),position.y*1.05,abs(position.x)*sin(fl))*sz;
      float ro=(s.w-.5)*1.7+sin(t*.6+s.z*20.)*.35,ti=(s.x-.5)*1.5;
      l.xy=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*l.xy;l.yz=mat2(cos(ti),sin(ti),-sin(ti),cos(ti))*l.yz;
      vec4 mv=viewMatrix*vec4(p,1.);mv.xyz+=l;nr=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D map;varying vec2 v;varying vec3 a,b;varying float nr;void main(){vec4 m=texture2D(map,v);float al=m.a*smoothstep(1.8,4.2,nr);if(al<.02)discard;gl_FragColor=vec4(a*(m.r*.95+.08)+b*m.g*m.g*1.25,al*clamp(.5+m.g,0.,.96));}` }));
  m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
}

// ---------- the portrait, one petal at a time
let petals, wreath;
const RIP = `uniform vec4 rip[4];float ripple(vec2 p,float t){float r=0.;for(int i=0;i<4;i++){float a=t-rip[i].z;if(a>0.&&a<4.){float d=length(p-rip[i].xy);r+=exp(-pow((d-a*6.)*.9,2.))*exp(-a*.9);}}return r;}`;
const FLY = `vec3 fly(vec3 g,vec3 e,vec4 s,out float k,out float f){k=smoothstep(0.,1.,clamp(lift*1.7-s.y*.7,0.,1.));f=smoothstep(0.,1.,clamp(form*1.6-s.w*.35-length(e.xy-vec2(0.,13.))*.022,0.,1.));
  float an=s.z*6.283+t*(.35+s.w*.5)+k*2.,ra=2.5+12.*sqrt(s.x);vec3 q=vec3(cos(an)*ra,2.+s.y*23.,sin(an)*ra);q.y+=sin(t+s.x*20.)*.5;vec3 p=mix(g,q,k);
  float w=f*6.283*.35;p.xz=mat2(cos(w),sin(w),-sin(w),cos(w))*p.xz;return mix(p,e,f);}`;
function plant(list, showWreath) {
  for (const m of [petals, wreath]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
  petals = wreath = null; if (!list) return;
  const n = list.length, g = new Float32Array(n * 3), e = new Float32Array(n * 4), s = new Float32Array(n * 4), c = new Float32Array(n * 3), C = new THREE.Color();
  list.forEach((p, i) => { const [x, z] = inHeart(); g.set([x, .8, z], i * 3); e.set([p.x * FACE_W, FACE_Y + p.y * FACE_H, R() * .08, p.s * FACE_W], i * 4); s.set([R(), R(), R(), R()], i * 4); c.set(C.setRGB(p.c[0] / 255, p.c[1] / 255, p.c[2] / 255, THREE.SRGBColorSpace).toArray(), i * 3); });
  petals = new THREE.Mesh(instanced(n, { g: [g, 3], e: [e, 4], s: [s, 4], c: [c, 3] }), new THREE.ShaderMaterial({ alphaToCoverage: true, uniforms: U,
    vertexShader: `attribute vec3 g,c;attribute vec4 e,s;uniform float t,lift,form,shine;varying vec2 v;varying vec3 k3;varying float ff;${RIP}${FLY}
      void main(){float k,f;vec3 p=fly(g,e.xyz,s,k,f);float r=ripple(e.xy,t)*f;p.z+=f*(sin(e.x*.45+t*.8)*.16+sin(e.y*.4-t*.6)*.14)+r*1.1;
      float a=s.x*6.283+t*(1.-f)*2.;float z=mix(.17+s.y*.2,e.w,f)*smoothstep(.04,.35,k)*(1.+r*.25);vec2 q=position.xy*z*1.12;q.x*=mix(.45+.55*abs(cos(t*3.+s.z*20.)),1.,f);q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
      vec4 mv=viewMatrix*vec4(p,1.);mv.xy+=q*mix(smoothstep(1.5,7.,-mv.z),1.,f);gl_Position=projectionMatrix*mv;v=position.xy*2.;ff=f;
      float sw=exp(-pow((e.y+e.x*.4-(shine*34.-4.))*.5,2.))*step(.001,shine)*step(shine,.999);
      vec3 wild=mix(vec3(.9,.09,.25),vec3(1.,.42,.1),step(.6,s.w));wild=mix(wild,vec3(.35,.12,.9),step(.86,s.z));
      k3=mix(wild*.75,c*(.97+.05*sin(t*(1.+s.x*2.)+s.y*50.)),f*f)*(1.+r*.7+sw*.55);}`,
    fragmentShader: `varying vec2 v;varying vec3 k3;varying float ff;void main(){float d=length(v),a=atan(v.y,v.x),r=.86+.11*cos(a*5.);float w=fwidth(d)+.02,m=1.-smoothstep(r-w,r+w,d);if(m<.05)discard;
      float h=mix(.74,1.12,smoothstep(.1,.85,d))*(1.-.12*(1.-abs(cos(a*2.5))));gl_FragColor=vec4(k3*mix(h,1.15,(1.-smoothstep(.12,.24,d))*.5),m);}` }));
  petals.frustumCulled = false; scene.add(petals);
  if (!showWreath) return;
  // blossoms tucked along the top and left, where the photo itself is cropped
  const W = [], path = [[-.47, .06], [-.505, .16], [-.49, .262], [-.38, .305], [-.26, .335], [-.12, .368], [.02, .395], [.15, .412], [.26, .41], [.335, .365], [.365, .3]];
  const cv = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x * FACE_W, FACE_Y + y * FACE_H, 0)));
  for (let i = 0; i < 104; i++) { const u = i / 103, p = cv.getPointAt(u), z = .55 + .45 * Math.sin(u * Math.PI); W.push([p.x + RR(-.5, .5), p.y + RR(-.55, .75), .25 + R() * .7, RR(1.0, 1.9) * z, [1, 2, 3, 5, 7, 0, 4, 6][Math.floor(R() * 8)]]); }
  const N = W.length, wg = new Float32Array(N * 3), we = new Float32Array(N * 4), ws = new Float32Array(N * 4), wk = new Float32Array(N);
  W.forEach((q, i) => { const [x, z] = inHeart(); wg.set([x, .8, z], i * 3); we.set(q.slice(0, 4), i * 4); ws.set([R(), R(), R(), R()], i * 4); wk[i] = q[4]; });
  wreath = new THREE.Mesh(instanced(N, { g: [wg, 3], e: [we, 4], s: [ws, 4], k: [wk, 1] }), new THREE.ShaderMaterial({ alphaToCoverage: true, uniforms: { ...U, map: { value: atlas } },
    vertexShader: `attribute vec3 g;attribute vec4 e,s;attribute float k;uniform float t,lift,form;varying vec2 v;varying float b;${RIP}${FLY}
      void main(){float kk,f;vec3 p=fly(g,e.xyz,s,kk,f);float r=ripple(e.xy,t)*f;p.z+=r;float a=s.x*6.283+sin(t*.5+s.y*9.)*.12+t*(1.-f);vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*e.w*smoothstep(0.,.2,kk);
      vec4 mv=viewMatrix*vec4(p,1.);mv.xy+=q*mix(smoothstep(3.,9.,-mv.z),1.,f);gl_Position=projectionMatrix*mv;b=.8+.1*sin(t*1.5+s.z*30.)+r*.4;v=(uv+vec2(mod(k,4.),1.-floor(k/4.)))/vec2(4.,2.);}`,
    fragmentShader: 'uniform sampler2D map;varying vec2 v;varying float b;void main(){vec4 c=texture2D(map,v);float a=smoothstep(.2,.65,c.a);if(a<.06)discard;gl_FragColor=vec4(c.rgb/max(c.a,.3)*b,a);}' }));
  wreath.frustumCulled = false; scene.add(wreath);
}
function readPetals(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  for (let i = 0; i < b.byteLength; i += 8) out.push({ x: v.getUint16(i, true) / 65535 - .5, y: v.getUint16(i + 2, true) / 65535 - .5, s: b[i + 4] / 20000, c: [b[i + 5], b[i + 6], b[i + 7]] });
  return out;
}

// ---------- camera: spiral down, skim the flowers, rise to the portrait
let endR = 26;
const KEYS = () => [[0, 0, 0, 0, startR(), .03, -.3], [3.6, 0, 0, 1, 15, .62, .5], [6, 1.4, 1, 2.2, 4.4, 1.27, 1.5], [8, .8, 2, .5, 6, 1.45, 2.7], [10, 0, 5.2, 0, 12, 1.5, 4.25], [13, 0, FACE_Y - .1, 0, endR * 1.02, 1.55, 6.2832], [18, 0, FACE_Y - endShift, 0, endR, 1.5608, 6.2832]];
let endShift = 0; const startR = () => 21 / Math.tan(23 * Math.PI / 180) / Math.min(1, camera.aspect * 1.12) * 1.02;
function pose(t) {
  const K = KEYS(); t = clamp(t, 0, 18); let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, p = K[i - 1], n = K[i + 2];
  return a.slice(1).map((v, j) => { j++; const s = (b[j] - v) / h; const slope = (x, y, z) => { if (!x || !z) return 0; const d1 = (y[j] - x[j]) / (y[0] - x[0]), d2 = (z[j] - y[j]) / (z[0] - y[0]); return d1 * d2 <= 0 ? 0 : 2 * d1 * d2 / (d1 + d2); }; // monotone, so it never overshoots
    const m0 = slope(p, a, b), m1 = slope(a, b, n), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * b[j] + (u3 - u2) * h * m1; });
}
const view = { x: 0, y: 0, tx: 0, ty: 0 };
function setCamera(t, clock) {
  const [lx, ly, lz, r, pol, az0] = pose(t), f = smooth(12, 16, t), idle = t <= 0 ? Math.sin(clock * .12) * .12 : 0;
  const az = az0 + idle + view.x * (.05 + .45 * f) + f * Math.sin(clock * .25) * .05, po = clamp(pol + view.y * .22 * f, .02, 1.75);
  const sp = Math.sin(po), cp = Math.cos(po), sa = Math.sin(az), ca = Math.cos(az);
  camera.position.set(lx + r * sp * sa, Math.max(.9, ly + r * cp), lz + r * sp * ca); camera.up.set(-cp * sa, sp, -cp * ca); camera.lookAt(lx, ly, lz);
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix(); const k = Math.tan(23 * Math.PI / 180); endR = Math.max((FACE_H * .56) / k * 1.1, (FACE_W * .54) / k / camera.aspect); endShift = endR * k * .1;
}
addEventListener('resize', resize); resize();

// ---------- story
let T = 0, playing = false, last = 0, clock = 0, sparkled = false;
const cap = $('#cap'), fin = $('#final');
function story() {
  cap.classList.toggle('on', playing && T > .8 && T < 10.2 && Math.abs(T - 5.4) > .6); const second = T > 5.4; if (cap.dataset.k !== String(second)) { cap.dataset.k = second; cap.textContent = second ? cfg.line2 : cfg.line1; }
  fin.classList.toggle('on', T > 15.4); document.body.classList.toggle('done', T > 16.5);
  if (T > 8.4 && !sparkled) { sparkled = true; audio.sparkle(); }
}
function render() {
  U.t.value = clock; U.lift.value = clamp((T - 7.4) / 3); U.form.value = clamp((T - 10.2) / 3.6); U.shine.value = clamp((T - 15) / 2.2);
  U.dim.value = 1 - .45 * smooth(9, 13, T); const f = smooth(11.5, 14.5, T); bloom.strength = .25 + .14 * Math.exp(-(((T - 11.4) / 1.1) ** 2)) - .13 * f; bloom.threshold = .7 + .14 * f;
  setCamera(T, clock); composer.render();
}
let slow = 0;
function frame(now) {
  const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw || 0); clock += dt; if (playing && T < 60) T += dt;
  if (raw > .03 && raw < .3) slow++; else slow = Math.max(0, slow - 1); if (slow > 50 && dpr > .9) { dpr = Math.max(.9, dpr * .82); slow = 0; resize(); }
  view.x += (view.tx - view.x) * .06; view.y += (view.ty - view.y) * .06; story(); render(); requestAnimationFrame(frame);
}
function begin() { document.body.classList.add('open'); T = calm ? 14.5 : 0; sparkled = calm; U.beat.value = clock + 1.2; playing = true; audio.start(); }
$('#begin').onclick = begin; $('#replay').onclick = begin;
$('#mute').onclick = e => { audio.mute(!audio.muted); e.currentTarget.textContent = audio.muted ? 'Sound on' : 'Sound off'; };
let drag = null, ripN = 0; const cvs = $('#scene'), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
cvs.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; if (T < 14) return; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); const p = ray.ray.intersectPlane(plane, new THREE.Vector3()); if (p) { U.rip.value[ripN++ % 4].set(p.x, p.y, clock, 0); audio.bell(clamp((p.y - 4) / 18)); } });
addEventListener('pointermove', e => { if (e.pointerType === 'touch' && !drag) return; view.tx = -(e.clientX / innerWidth - .5) * 1.6; view.ty = -(e.clientY / innerHeight - .5); });
addEventListener('pointerup', e => { drag = null; if (e.pointerType === 'touch') view.tx = view.ty = 0; });

// ---------- words
$('#title').textContent = document.title = cfg.title;
fin.replaceChildren(...[...cfg.final].map((ch, i) => { const s = document.createElement('span'); s.textContent = ch; s.style.transitionDelay = i * 45 + 'ms'; return s; }));

plant(readPetals(PETALS), true); document.body.classList.add('ready'); requestAnimationFrame(frame);
window.garden = { seek(t, c = t) { document.body.classList.add('open'); playing = true; T = t; clock = c; story(); render(); }, get petals() { return petals?.geometry.instanceCount; } };
