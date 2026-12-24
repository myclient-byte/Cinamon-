import { CanvasTexture, Color, Group, Mesh, PerspectiveCamera, PlaneGeometry, RepeatWrapping, ShaderMaterial } from 'three';
import { rng } from './pastry';

/** Soft cloud pattern that repeats without a seam. Red, green and blue hold three different ones. */
function clouds() {
  const n = 128, c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d')!, d = x.createImageData(n, n), out = new Float32Array(n * n);
  for (let ch = 0; ch < 3; ch++) {
    out.fill(0);
    for (let o = 0, cells = 4, amp = 1; o < 4; o++, cells *= 2, amp *= 0.52) {
      const r = rng(ch * 97 + o * 13 + 5), g = new Float32Array(cells * cells).map(() => r());
      const lo = new Uint8Array(n), hi = new Uint8Array(n), w = new Float32Array(n);
      for (let i = 0; i < n; i++) { const u = (i / n) * cells, t = u - (u | 0); lo[i] = u | 0; hi[i] = (lo[i] + 1) % cells; w[i] = t * t * t * (t * (t * 6 - 15) + 10); }
      for (let j = 0, k = 0; j < n; j++) {
        const top = lo[j] * cells, bot = hi[j] * cells, q = w[j];
        for (let i = 0; i < n; i++, k++) {
          const p = w[i], A = g[top + lo[i]], B = g[bot + lo[i]];
          const up = A + (g[top + hi[i]] - A) * p, dn = B + (g[bot + hi[i]] - B) * p;
          out[k] += amp * (up + (dn - up) * q);
        }
      }
    }
    let min = 9, max = 0;
    for (let i = 0; i < out.length; i++) { if (out[i] < min) min = out[i]; if (out[i] > max) max = out[i]; }
    for (let i = 0; i < out.length; i++) d.data[i * 4 + ch] = ((out[i] - min) / (max - min)) * 255;
  }
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
  x.putImageData(d, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Warm steam: two sheets of drifting wisps, one behind the middle of the roll and one in front. */
export function makeSteam(camera: PerspectiveCamera) {
  const map = clouds(), group = new Group();
  const sheet = (z: number, seed: number, strength: number) => {
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uMap: { value: map }, uTime: { value: 0 }, uAlpha: { value: 0 }, uRise: { value: 0 }, uSeed: { value: seed }, uStrength: { value: strength }, uColor: { value: new Color('#fff8ee') } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D uMap; uniform vec3 uColor; uniform float uTime,uAlpha,uRise,uSeed,uStrength;
        float plume(vec2 p, float at, float w){ float k=(p.x-at)/w; return exp(-k*k); }
        void main(){
          float y=vUv.y, x=vUv.x*2.-1., t=uTime;
          // slow sway first, then small curls; both grow as the steam climbs
          float sway=texture2D(uMap, vec2(x*.10+uSeed, y*.26-t*.045)).r-.5;
          float curl=texture2D(uMap, vec2(x*.34+uSeed*1.7, y*.62-t*.095)).g-.5;
          float fine=texture2D(uMap, vec2(x*.9-uSeed, y*1.5-t*.17)).b-.5;
          vec2 p=vec2(x+(sway*1.5+curl*.95)*(.10+y*1.05)+fine*.16*y, y);
          float w=.075+.21*y;
          float body=plume(p,-.27,w)*.85+plume(p,.03,w*1.12)+plume(p,.31,w)*.8;
          // threads inside the steam, pulled long by the rise
          float a=texture2D(uMap, vec2(p.x*.62+uSeed, y*.30-t*.082)).g;
          float b=texture2D(uMap, vec2(p.x*1.45-uSeed*.6, y*.52-t*.13)).r;
          float thread=1.-abs(a*2.-1.);
          float d=body*(smoothstep(.36,.86,a*.55+b*.45)*.95+pow(thread,5.)*.38);
          // comes in breaths rather than one steady stream
          d*=.55+.75*smoothstep(.25,.75,texture2D(uMap, vec2(uSeed+.4, y*.16-t*.05)).b);
          float top=mix(.15,1.,uRise);
          d*=smoothstep(.0,.16,y)*(1.-smoothstep(top*.34,top,y))*(1.-smoothstep(.72,1.,abs(x)));
          gl_FragColor=vec4(uColor, clamp(d*uStrength,0.,.82)*uAlpha);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new Mesh(new PlaneGeometry(2.7, 2.15), m);
    mesh.position.set(0, 1.075, z); mesh.renderOrder = 12; mesh.frustumCulled = false;
    group.add(mesh);
    return m;
  };
  const sheets = [sheet(-0.18, 0.13, 0.95), sheet(0.22, 0.61, 0.7)];
  group.position.set(0, 0.84, 0);
  group.quaternion.copy(camera.quaternion); // always faces the viewer
  return {
    group,
    /** weak phones get one sheet instead of two */
    thin() { group.children[1].visible = false; },
    set(time: number, alpha: number, rise: number) {
      group.visible = alpha > 0.004;
      for (const s of sheets) { s.uniforms.uTime.value = time; s.uniforms.uAlpha.value = alpha; s.uniforms.uRise.value = rise; }
    },
  };
}
