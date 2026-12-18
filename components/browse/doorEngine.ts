import { Mesh, Program, Renderer, Texture, Triangle } from 'ogl';

/**
 * The hero transition: the current film is a pair of doors. They crack open off-centre,
 * light spills through, and the next film is in the room behind them.
 *
 * Nothing runs between transitions. The page shows a plain <img>; this canvas is uncovered
 * for the second or so the doors are moving and then goes idle again.
 */

const vertex = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }
`;

const fragment = `
precision highp float;
uniform sampler2D tCurrent;
uniform sampler2D tNext;
uniform vec2 uResolution;
uniform vec2 uCurrentSize;
uniform vec2 uNextSize;
uniform float uZoom;      // how far the current still had drifted in when we took over
uniform float uProgress;
uniform float uCrack;     // where the doors meet, 0..1 across
uniform float uTime;
varying vec2 vUv;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// Same crop as object-fit: cover with object-position: 50% 25%, then the drift's zoom.
vec2 cover(vec2 uv, vec2 img, float zoom) {
  uv = (uv - 0.5) / zoom + 0.5;
  float ratio = (uResolution.x / max(uResolution.y, 1.0)) / max(img.x / max(img.y, 1.0), 0.0001);
  vec2 s = ratio > 1.0 ? vec2(1.0, 1.0 / ratio) : vec2(ratio, 1.0);
  return vec2(0.5, 0.75) * (1.0 - s) + uv * s;
}

void main() {
  float p = clamp(uProgress, 0.0, 1.0);
  float crackIn = smoothstep(0.0, 0.22, p);
  float swing = smoothstep(0.2, 1.0, p);
  float w = 0.012 * crackIn + 1.12 * swing * swing;
  float env = crackIn * (1.0 - smoothstep(0.72, 1.0, p));

  // Wider at the floor than at the lintel, with the edge breathing slightly.
  float y = 1.0 - vUv.y;
  float wobble = (noise(vec2(vUv.y * 7.0, uTime * 1.4)) - 0.5) * 0.004 * env;
  float halfW = w * mix(0.72, 1.0, y) + wobble;
  float side = vUv.x - uCrack;
  float d = abs(side) - halfW;

  // The room behind: starts a step back and settles to rest.
  vec3 room = texture2D(tNext, cover(vUv, uNextSize, 1.0 + 0.10 * (1.0 - swing))).rgb;
  room *= mix(0.55, 1.0, swing);

  // Each door folds back toward its own side of the frame, darkening as it turns away.
  float hinge = side < 0.0 ? uCrack : 1.0 - uCrack;
  float open = max(hinge - halfW, 0.0001);
  float along = clamp((abs(side) - halfW) / open, 0.0, 1.0);
  vec2 doorUv = vec2(uCrack + sign(side) * along * hinge, vUv.y);
  vec3 door = texture2D(tCurrent, cover(doorUv, uCurrentSize, uZoom)).rgb;
  door *= 1.0 - 0.72 * swing * (0.35 + 0.65 * (1.0 - along)) - 0.18 * crackIn * (1.0 - swing);

  // Light through the gap: a hot edge, a red falloff on the doors, more of it near the floor.
  float spill = exp(-max(d, 0.0) * 13.0) * mix(0.35, 1.0, y) + 0.5 * exp(-max(d, 0.0) * 60.0);
  door += vec3(0.90, 0.20, 0.16) * spill * 0.55 * env;

  float px = 1.5 / uResolution.x;
  float inside = 1.0 - smoothstep(-px, px, d);
  vec3 col = mix(door, room, inside * step(0.0005, p));
  col += mix(vec3(0.95, 0.24, 0.18), vec3(1.0, 0.9, 0.82), 0.45) * exp(-abs(d) * 420.0) * env * 0.9;
  gl_FragColor = vec4(col, 1.0);
}
`;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeOut   = (t: number) => 1 - (1 - t) ** 2;

/** Where the doors meet: right of centre, clear of the title. Phones have the title below, so the middle. */
export const crackAt = (phone: boolean) => (phone ? 0.5 : 0.64);

export class DoorEngine {
  private renderer: Renderer;
  private program: Program;
  private mesh: Mesh;
  private textures = new WeakMap<HTMLImageElement, Texture>();
  private raf = 0;
  private ro: ResizeObserver;
  private dead = false;
  readonly canvas: HTMLCanvasElement;
  progress = 0;

  /** Throws when WebGL isn't available; the caller falls back to a CSS reveal. */
  constructor(private container: HTMLElement) {
    // Full-screen triangle, so no edges for MSAA to smooth. 1.5x is plenty under motion.
    this.renderer = new Renderer({ alpha: false, antialias: false, dpr: Math.min(window.devicePixelRatio || 1, 1.5) });
    const gl = this.renderer.gl;
    this.canvas = gl.canvas as HTMLCanvasElement;
    this.canvas.className = 'door-canvas';
    const blank = new Texture(gl);
    this.program = new Program(gl, {
      vertex, fragment,
      uniforms: {
        tCurrent: { value: blank }, tNext: { value: blank },
        uResolution: { value: [1, 1] }, uCurrentSize: { value: [1, 1] }, uNextSize: { value: [1, 1] },
        uZoom: { value: 1 }, uProgress: { value: 0 }, uCrack: { value: 0.5 }, uTime: { value: 0 },
      },
    });
    this.mesh = new Mesh(gl, { geometry: new Triangle(gl), program: this.program });
    container.appendChild(this.canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    this.renderer.setSize(Math.max(w, 1), Math.max(h, 1));
    this.program.uniforms.uResolution.value = [this.canvas.width, this.canvas.height];
    if (this.canvas.classList.contains('is-on')) this.draw();
  }

  /** Upload ahead of time, so the first frame of a transition isn't spent on it. */
  prime(img: HTMLImageElement) {
    if (this.dead || this.textures.has(img)) return;
    const t = new Texture(this.renderer.gl, { generateMipmaps: false });
    t.image = img;
    t.update();
    this.textures.set(img, t);
  }

  /** Put the doors in front of the page's still image, closed. */
  begin(from: HTMLImageElement, to: HTMLImageElement, zoom: number, crack: number) {
    this.prime(from);
    this.prime(to);
    const u = this.program.uniforms;
    u.tCurrent.value = this.textures.get(from);
    u.tNext.value = this.textures.get(to);
    u.uCurrentSize.value = [from.naturalWidth || 1, from.naturalHeight || 1];
    u.uNextSize.value = [to.naturalWidth || 1, to.naturalHeight || 1];
    u.uZoom.value = zoom;
    u.uCrack.value = crack;
    this.set(0);
    this.canvas.classList.add('is-on');
  }

  set(p: number) {
    this.progress = p;
    this.program.uniforms.uProgress.value = p;
    this.program.uniforms.uTime.value = performance.now() / 1000;
    this.draw();
  }

  private draw() { if (!this.dead) this.renderer.render({ scene: this.mesh }); }

  /** Swing to `to` (1 = open, 0 = shut again). Resolves when the doors stop. */
  swing(to: number, ms: number): Promise<void> {
    cancelAnimationFrame(this.raf);
    const from = this.progress;
    const ease = from === 0 ? easeInOut : easeOut;
    const start = performance.now();
    return new Promise(resolve => {
      const tick = (now: number) => {
        if (this.dead) return;
        const t = Math.min(Math.max((now - start) / ms, 0), 1);
        this.set(from + (to - from) * ease(t));
        if (t < 1) this.raf = requestAnimationFrame(tick); else resolve();
      };
      this.raf = requestAnimationFrame(tick);
    });
  }

  hide() { this.canvas.classList.remove('is-on'); }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.canvas.remove();
    this.renderer.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
