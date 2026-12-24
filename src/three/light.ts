import {
  BackSide, BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap,
  PMREMGenerator, Scene, WebGLRenderer, HemisphereLight,
} from 'three';

export function makeRenderer(canvas: HTMLCanvasElement, maxRatio = 2) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  // the canvas gets its final size before anything is drawn: resizing later makes the page wait for the graphics chip
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
  if (canvas.clientWidth && canvas.clientHeight) renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 0);
  renderer.debug.checkShaderErrors = false; // checking makes the page wait for the graphics chip
  return renderer;
}

/**
 * three takes 256 samples for every pixel of the light map. Our light is a few soft panels, so 48 look the same
 * and cost a fifth of the graphics work. If a later version of three changes inside, this simply does nothing.
 */
function lighter(p: PMREMGenerator, samples = 48) {
  type Step = { fragmentShader?: string; uniforms?: Record<string, { value: number }> };
  const gen = (p as unknown as { _cubeMapGenerator?: { render?: (t: unknown, lod: number, m: Step) => unknown } })._cubeMapGenerator;
  if (!gen?.render) return;
  const render = gen.render.bind(gen), full = '#define GGX_SAMPLES 256u';
  let changed = false;
  gen.render = (t, lod, m) => {
    if (m.fragmentShader?.includes(full)) { m.fragmentShader = m.fragmentShader.replace(full, `#define GGX_SAMPLES ${samples}u`); changed = true; }
    if (changed && m.uniforms?.lodBias && m.uniforms.roughness.value > 0) m.uniforms.lodBias.value += 0.5 * Math.log2(256 / samples);
    return render(t, lod, m);
  };
}

/** soft window light, built from a few glowing panels instead of an image file */
export function studio(renderer: WebGLRenderer) {
  const s = new Scene();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, k: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: new Color('#a39c94').multiplyScalar(0.5), side: BackSide })));
  box(5, 5, 0.1, -5, 6, 4, '#fffaf2', 9);
  box(2.2, 6, 0.1, 7, 3, 1.5, '#ffe2bf', 6);
  box(6, 1.2, 0.1, 0, 4, -7, '#ffffff', 7);
  box(9, 0.1, 9, 0, -6, 0, '#c98a52', 0.7);
  const p = new PMREMGenerator(renderer);
  lighter(p);
  const t = p.fromScene(s, 0.035).texture;
  p.dispose();
  return t;
}

/** lets the page breathe between two pieces of heavy work, so taps and scrolling keep working */
export const breathe = () => new Promise<void>((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

export function lights(scene: Scene, size = 1024, span = 2) {
  const key = new DirectionalLight('#fff4e4', 2.2);
  key.position.set(-2.6, 4.6, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(size, size);
  Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: 14 });
  key.shadow.radius = 5; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03;
  scene.add(key, new HemisphereLight('#fff6ea', '#7a4a28', 0.35));
  return key;
}
