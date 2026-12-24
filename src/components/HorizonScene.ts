import * as THREE from 'three'
import type { HorizonDay, HorizonEvent } from '@/lib/horizon'

const STEP = 5.2 // how far apart two days stand on the water
const AHEAD = 9.5 // the chosen day stands this far in front of the camera

const COMMON = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}`

const SKY_FRAG = /* glsl */ `
precision highp float;
uniform vec2 res,shift; uniform float t,camY,camZ,alarm,glow,tanF,pitch,yaw,starEl; uniform sampler2D mir; varying vec2 vUv;
${COMMON}
float ridge(float az,float s,float seed){return fb(vec2(az*s+seed,seed*3.1));}
vec3 sky(vec3 d,float soft){
  float e=max(d.y,0.),az=atan(d.x,-d.z);
  vec3 c=mix(vec3(.018,.07,.12),vec3(.006,.012,.036),smoothstep(0.,.42,e));
  c+=vec3(.02,.17,.22)*exp(-e*9.);
  // two hanging curtains of light
  if(e>.015)for(int i=0;i<2;i++){float k=float(i),w=fb(vec2(az*2.1+k*5.+t*.018,t*.02+k*3.)),b=.17+k*.12+(w-.5)*.34;
    float band=smoothstep(b-.015,b+.03,e)*exp(-max(e-b,0.)*(7.-k*2.));
    float rays=.45+.55*ns(vec2(az*34.+w*9.,t*.12+k*4.));
    vec3 col=mix(vec3(.05,.95,.82),vec3(.5,.24,1.),clamp((e-b)*4.2+k*.35,0.,1.));
    c+=mix(col,vec3(1.,.16,.3),alarm*.85)*band*rays*(.62-.16*k)*smoothstep(.12,.55,fb(vec2(az*1.3-t*.01,k*9.)));}
  if(soft<.5){vec2 g=vec2(az*70.,asin(clamp(d.y,-1.,1.))*70.),id=floor(g);float r=h21(id);vec2 f=fract(g)-.5-(vec2(h21(id+3.),h21(id+9.))-.5)*.6;
    c+=vec3(.75,.9,1.)*smoothstep(.985,1.,r)*smoothstep(.11,.0,length(f))*(.55+.45*sin(t*1.3+r*400.))*smoothstep(.04,.2,e)*1.5;}
  // the Clarity star, low over the far shore
  vec2 q=vec2(az,d.y-starEl);float R=length(q);
  float sp=.0009/(abs(q.x)*abs(q.y)*34.+.0011+R*R*.05)*smoothstep(.3,.0,R);
  vec3 sc=mix(vec3(.55,.93,1.),vec3(1.,.42,.48),alarm);
  c+=sc*(sp*.62+exp(-R*R*900.)*1.5+exp(-R*13.)*.24+exp(-R*4.)*.07)*glow;
  // far hills
  if(d.y<.16){float r1=.030+.085*ridge(az,3.2,1.7)*smoothstep(-.02,.5,abs(az)+.12),r2=.012+.05*ridge(az,6.5,8.3)*smoothstep(.0,.42,abs(az)+.07);
  vec3 mist=vec3(.022,.13,.17)*(1.-alarm*.4);
  c=mix(c,mix(vec3(.008,.035,.062),mist,smoothstep(r1,0.,e)*.75),smoothstep(r1+.004,r1-.001,d.y));
  c=mix(c,mix(vec3(.003,.012,.026),mist,smoothstep(r2,0.,e)*.55),smoothstep(r2+.003,r2-.001,d.y));}
  return c;}
void main(){
  vec2 p=(vUv*2.-1.-shift)*vec2(res.x/res.y,1.)*tanF;vec3 d=normalize(vec3(p,-1.));
  float cp=cos(pitch),sp=sin(pitch);d=vec3(d.x,d.y*cp-d.z*sp,d.y*sp+d.z*cp);float cy=cos(yaw),sy=sin(yaw);d=vec3(d.x*cy+d.z*sy,d.y,-d.x*sy+d.z*cy);
  vec3 c;
  if(d.y>=0.)c=sky(d,0.);
  else{
    float k=camY/max(-d.y,.0008);vec2 w=vec2(d.x*k,camZ+d.z*k);float far=clamp(k/60.,0.,1.);
    vec2 a=w*vec2(.55,1.25)+vec2(t*.10,t*.22),b=w*vec2(1.7,2.9)-vec2(t*.16,-t*.31);float e=.06;
    float n0=ns(a)+.45*ns(b);vec2 n=vec2(ns(a+vec2(e*.55,0.))+.45*ns(b+vec2(e*1.7,0.))-n0,ns(a+vec2(0.,e*1.25))+.45*ns(b+vec2(0.,e*2.9))-n0)/e;
    n*=mix(.05,.012,sqrt(far));
    vec3 r=normalize(vec3(d.x-n.x*1.1,-d.y+abs(n.y)*.55,d.z));
    float fr=.10+.90*pow(1.-clamp(-d.y,0.,1.),4.);
    c=sky(r,1.)*fr*1.05+vec3(.002,.016,.026)*(1.-fr);
    c+=vec3(.5,.95,1.)*pow(max(n.x*n.y*900.,0.),2.)*.02*(1.-far);
    vec2 uv=vUv+vec2(n.x*.55,n.y*.8)*(1.-far*.6);vec4 m=texture2D(mir,uv);
    c=c*(1.-m.a*.55)+m.rgb*(.72-.25*far);}
  vec2 v=vUv-.5;c*=1.-dot(v,v)*.62;c+=(h21(gl_FragCoord.xy+fract(t))-.5)*.012;
  gl_FragColor=vec4(c,1.);}`

const CRYSTAL_VERT = `varying vec3 vN,vW;varying float vH;void main(){vH=uv.y;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`
const CRYSTAL_FRAG = /* glsl */ `
precision highp float;uniform vec3 col;uniform float t,lit,seed,camZ;varying vec3 vN,vW;varying float vH;
${COMMON}
void main(){vec3 v=normalize(cameraPosition-vec3(vW.x,abs(vW.y),vW.z)),n=normalize(vec3(vN.x,vN.y*sign(vW.y+.0001),vN.z));
 float f=pow(1.-abs(dot(n,v)),2.2),y=abs(vW.y),in1=fb(vec2(vW.x*2.+n.x*3.+seed,y*1.5-t*.22)),in2=smoothstep(.45,.85,in1);
 float up=exp(-y*.75);
 vec3 c=col*(.24+.95*f+.75*up+in2*.75)+vec3(1.)*(pow(f,5.)*.6+in2*up*.35);
 c*=.42+.78*lit;float d=vW.z-camZ;float a=(.62+.38*f)*smoothstep(-1.2,-4.,d)*smoothstep(-64.,-34.,d);gl_FragColor=vec4(c*a,a);}`

const GLOW_FRAG = `precision highp float;uniform vec3 col;uniform float lit,camZ,beam,t;varying vec2 vUv;varying float vZ;void main(){vec2 p=vUv*2.-1.;float d=vZ-camZ,fd=smoothstep(-1.2,-4.,d)*smoothstep(-64.,-30.,d),a;
 if(beam>.5){a=exp(-abs(p.x)*9.)*pow(1.-vUv.y,1.5)*(.8+.2*sin(vUv.y*30.-t*2.));a+=exp(-abs(p.x)*42.)*pow(1.-vUv.y,.8)*.8;}
 else a=pow(max(1.-length(p),0.),2.4);
 gl_FragColor=vec4(col*a*fd*(.35+.65*lit),0.);}`
const GLOW_VERT = `varying vec2 vUv;varying float vZ;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vZ=w.z;gl_Position=projectionMatrix*viewMatrix*w;}`

const COLOURS = { bill: '#ffab2e', out: '#ff7a59', payday: '#2ff2a4', in: '#4fd8ff', paid: '#5f8f9e' }
export interface HorizonLabel { key: string; x: number; y: number; near: number }
export interface HorizonHandle { go: (day: number, now?: boolean) => void; set: (days: HorizonDay[]) => void; warn: (on: boolean) => void; dispose: () => void; pick: (x: number, y: number) => number | null }

export function mountHorizon(host: HTMLElement, canvas: HTMLCanvasElement, first: HorizonDay[], calm: boolean, onLabels: (l: HorizonLabel[]) => void, onLost: () => void): HorizonHandle {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
  gl.autoClear = false
  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 140), stage = new THREE.Scene(), back = new THREE.Scene(), flat = new THREE.Camera(), root = new THREE.Group()
  stage.add(root)
  const mirror = new THREE.WebGLRenderTarget(4, 4, { samples: 0 })
  const shared = { t: { value: 0 }, camZ: { value: 0 } }
  const sky = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, fragmentShader: SKY_FRAG, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', uniforms: { ...shared, res: { value: new THREE.Vector2(1, 1) }, shift: { value: new THREE.Vector2() }, camY: { value: 2 }, alarm: { value: 0 }, glow: { value: 1 }, tanF: { value: 1 }, pitch: { value: 0 }, yaw: { value: 0 }, starEl: { value: 0.17 }, mir: { value: mirror.texture } } })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sky); quad.frustumCulled = false; back.add(quad)

  const prism = new THREE.CylinderGeometry(0.72, 1, 1, 6, 1); prism.translate(0, 0.5, 0)
  const tip = new THREE.ConeGeometry(0.72, 0.34, 6, 1); tip.translate(0, 1.17, 0)
  const gem = new THREE.OctahedronGeometry(0.5, 0); gem.scale(0.72, 1.35, 0.72)
  const plane = new THREE.PlaneGeometry(1, 1), beamPlane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
  let days = first, narrow = false, w = 1, h = 1, ratio = Math.min(devicePixelRatio || 1, 1.5)
  let items: { e: HorizonEvent; top: THREE.Vector3; lit: { value: number }; spin?: THREE.Object3D; board: THREE.Object3D[] }[] = []
  let mats: THREE.Material[] = []

  const glowMat = (col: THREE.Color, lit: { value: number }, beam: number) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: { ...shared, col: { value: col }, lit, beam: { value: beam } } }); mats.push(m); return m }
  const build = () => {
    root.clear(); mats.forEach((m) => m.dispose()); mats = []; items = []
    const biggest = Math.max(1, ...days.flatMap((d) => d.events.filter((e) => e.kind !== 'payday').map((e) => e.amount)))
    let side = 1
    for (const d of days) d.events.forEach((e, n) => {
      side = -side
      const lit = { value: 0 }, pay = e.kind === 'payday' || e.kind === 'in', col = new THREE.Color(e.paid ? COLOURS.paid : COLOURS[e.kind]).convertLinearToSRGB()
      const x = side * (narrow ? 1.25 + n * 0.25 : 2.5 + (e.day % 3) * 0.45), z = -(e.day * STEP) - n * 1.5
      const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g)
      const mat = new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, vertexShader: CRYSTAL_VERT, fragmentShader: CRYSTAL_FRAG, uniforms: { ...shared, col: { value: col }, lit, seed: { value: e.day * 1.7 + n } } }); mats.push(mat)
      const board: THREE.Object3D[] = []
      let top = 0, spin: THREE.Object3D | undefined
      if (pay) {
        const m = new THREE.Mesh(gem, mat); m.position.y = 1.5; g.add(m); spin = m; top = 2.45
        const b = new THREE.Mesh(beamPlane, glowMat(col, lit, 1)); b.scale.set(2.6, 9.5, 1); g.add(b); board.push(b)
      } else {
        top = 0.7 + 2.7 * Math.sqrt(e.amount / biggest); const r = 0.3 + 0.24 * Math.sqrt(e.amount / biggest)
        const m = new THREE.Group(); m.add(new THREE.Mesh(prism, mat), new THREE.Mesh(tip, mat)); m.scale.set(r, top, r); m.rotation.y = e.day * 0.9; g.add(m); top *= 1.36
        const s = new THREE.Mesh(prism, mat); s.scale.set(r * 0.55, top * 0.34, r * 0.55); s.position.set(r * 1.25 * -side, 0, 0.25); s.rotation.y = e.day; g.add(s)
      }
      const halo = new THREE.Mesh(plane, glowMat(col, lit, 0)); halo.scale.setScalar(pay ? 4.2 : 3); halo.position.y = pay ? 1.5 : 0.4; g.add(halo); board.push(halo)
      items.push({ e, top: new THREE.Vector3(x, top + 0.18, z), lit, spin, board })
    })
    // one small light per day: the path you travel along
    days.forEach((_, i) => { const m = new THREE.Mesh(plane, glowMat(new THREE.Color(i === 0 ? '#ffffff' : '#7fe9ff').convertLinearToSRGB(), { value: i === 0 ? 1.3 : 0.55 }, 0)); m.scale.setScalar(i === 0 ? 0.85 : 0.42); m.position.set(0, 0.12, -i * STEP); root.add(m) })
  }

  let target = 0, pos = calm ? 0 : -1.6, vel = 0, raf = 0, last = 0, seen = true, px = 0, py = 0, mx = 0, my = 0, slow = 0, dead = false, alarm = 0, warned = false
  const v = new THREE.Vector3()
  const paint = (now: number, dt: number) => {
    const T = calm ? 6 : now / 1000
    shared.t.value = T
    px += (mx - px) * Math.min(1, dt * 3); py += (my - py) * Math.min(1, dt * 3)
    cam.position.set(px * 0.55, 2.05 + py * 0.25 + (calm ? 0 : Math.sin(T * 0.45) * 0.05), AHEAD - pos * STEP)
    const pitch = narrow ? 0.055 : 0.075, yaw = -px * 0.035
    cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.updateMatrixWorld()
    const d = days[Math.max(0, Math.min(days.length - 1, Math.round(pos)))]
    alarm += ((warned || (d && d.balance < 0) ? 1 : 0) - alarm) * (calm ? 1 : Math.min(1, dt * 2))
    const u = sky.uniforms; shared.camZ.value = cam.position.z; u.camY.value = cam.position.y; u.alarm.value = alarm; u.pitch.value = pitch; u.yaw.value = yaw; u.glow.value = 0.95 + (calm ? 0 : Math.sin(T * 0.8) * 0.06)
    const out: HorizonLabel[] = []
    for (const it of items) {
      const near = Math.abs(it.e.day - pos), want = near < 0.6 ? 1.25 : Math.max(0.35, 0.9 - near * 0.06)
      it.lit.value += (want - it.lit.value) * (calm ? 1 : Math.min(1, dt * 5))
      if (it.spin) { it.spin.rotation.y = T * 0.7; it.spin.position.y = 1.5 + (calm ? 0 : Math.sin(T * 1.2 + it.e.day) * 0.09) }
      for (const b of it.board) b.rotation.y = yaw
      if (it.e.day - pos > -0.9 && it.e.day - pos < 6.5) { v.copy(it.top).project(cam); out.push({ key: it.e.key, x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, near }) }
    }
    root.scale.y = -1; root.updateMatrixWorld(true)
    gl.setRenderTarget(mirror); gl.setClearColor(0, 0); gl.clear(); gl.render(stage, cam)
    root.scale.y = 1; root.updateMatrixWorld(true)
    gl.setRenderTarget(null); gl.clear(); gl.render(back, flat); gl.render(stage, cam)
    onLabels(out)
  }
  const frame = (now: number) => {
    raf = 0; if (dead || !seen || document.hidden) { last = 0; return }
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016
    if (last && now - last > 30) { if (++slow > 40 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.8); slow = 0; size() } } else if (slow > 0) slow -= 0.5
    last = now
    vel += ((target - pos) * 22 - vel * 9.2) * dt; pos += vel * dt
    paint(now, dt); raf = requestAnimationFrame(frame)
  }
  const wake = () => { if (dead) return; if (calm) paint(0, 1); else if (!raf) raf = requestAnimationFrame(frame) }
  const size = () => {
    w = host.clientWidth; h = host.clientHeight; if (!w || !h) return
    const was = narrow; narrow = w < 640; if (was !== narrow || !items.length) build()
    gl.setPixelRatio(ratio); gl.setSize(w, h, false); mirror.setSize(Math.max(2, Math.round(w * ratio * 0.6)), Math.max(2, Math.round(h * ratio * 0.6)))
    cam.aspect = w / h; cam.fov = narrow ? 58 : 46; cam.updateProjectionMatrix()
    // the picture's centre moves right of the big number on a wide screen, and up clear of the controls
    const sx = narrow ? 0 : 0.3, sy = narrow ? 0.1 : 0.2; cam.projectionMatrix.elements[8] = -sx; cam.projectionMatrix.elements[9] = -sy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); sky.uniforms.shift.value.set(sx, sy); sky.uniforms.res.value.set(w, h); sky.uniforms.tanF.value = Math.tan((cam.fov * Math.PI) / 360); sky.uniforms.starEl.value = narrow ? 0.13 : 0.15
  }
  const ro = new ResizeObserver(() => { size(); if (calm) paint(0, 1) }); ro.observe(host)
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake() }); io.observe(host)
  const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; const b = host.getBoundingClientRect(); mx = ((e.clientX - b.left) / b.width) * 2 - 1; my = 1 - ((e.clientY - b.top) / b.height) * 2 }
  const lost = (e: Event) => { e.preventDefault(); dead = true; onLost() }
  host.addEventListener('pointermove', move); document.addEventListener('visibilitychange', wake); canvas.addEventListener('webglcontextlost', lost)
  size(); wake()
  return {
    go: (d, now) => { target = d; if (now || calm) { pos = d; vel = 0 } wake() },
    warn: (on) => { warned = on; wake() },
    set: (next) => { days = next; build(); wake() },
    pick: (x, y) => { let best: number | null = null, far = 70; for (const it of items) { if (it.e.day - pos < -0.9 || it.e.day - pos > 7) continue; v.copy(it.top); v.y *= 0.5; v.project(cam); const d = Math.hypot((v.x * 0.5 + 0.5) * w - x, ((-v.y * 0.5 + 0.5) * h - y) * 0.6); if (d < far) { far = d; best = it.e.day } } return best },
    dispose: () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); host.removeEventListener('pointermove', move); document.removeEventListener('visibilitychange', wake); canvas.removeEventListener('webglcontextlost', lost); mats.forEach((m) => m.dispose()); [prism, tip, gem, plane, beamPlane, quad.geometry].forEach((g) => g.dispose()); sky.dispose(); mirror.dispose(); gl.dispose() },
  }
}
