// ---------------------------------------------------------------- core helpers
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const PERM = (() => { const r = rng(9127), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } return new Uint8Array([...p, ...p]); })();
// gradient noise, optionally wrapping every `per` cells so textures tile
function noise(x, y, per = 256) {
  const xf = Math.floor(x), yf = Math.floor(y), fx = x - xf, fy = y - yf;
  const x0 = ((xf % per) + per) % per, y0 = ((yf % per) + per) % per, x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
  const g = (h, a, b) => { switch (h & 7) { case 0: return a + b; case 1: return a - b; case 2: return -a + b; case 3: return -a - b; case 4: return a * 1.4; case 5: return -a * 1.4; case 6: return b * 1.4; default: return -b * 1.4; } };
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const A = PERM[PERM[x0 & 255] + (y0 & 255)], B = PERM[PERM[x1 & 255] + (y0 & 255)], C = PERM[PERM[x0 & 255] + (y1 & 255)], D = PERM[PERM[x1 & 255] + (y1 & 255)];
  return lerp(lerp(g(A, fx, fy), g(B, fx - 1, fy), u), lerp(g(C, fx, fy - 1), g(D, fx - 1, fy - 1), u), v) * .75;
}
function fbm(x, y, oct = 4, per = 256) { let a = .5, s = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, y, per); x *= 2; y *= 2; per *= 2; a *= .5; } return s; }

// natural cubic spline through [x,y] pairs: curvature-continuous, so paint reflections stay smooth
function spline(pts) {
  pts = [...pts].sort((a, b) => a[0] - b[0]); const n = pts.length, X = pts.map(p => p[0]), Y = pts.map(p => p[1]), M = Array(n).fill(0), c = Array(n).fill(0), d = Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], b = 2 * (h0 + h1) - h0 * c[i - 1], r = 6 * ((Y[i + 1] - Y[i]) / h1 - (Y[i] - Y[i - 1]) / h0) - h0 * d[i - 1]; c[i] = h1 / b; d[i] = r / b; }
  for (let i = n - 2; i > 0; i--) M[i] = d[i] - c[i] * M[i + 1];
  return x => { x = clamp(x, X[0], X[n - 1]); let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const h = X[i + 1] - X[i], a = (X[i + 1] - x) / h, b = 1 - a; return a * Y[i] + b * Y[i + 1] + ((a * a * a - a) * M[i] + (b * b * b - b) * M[i + 1]) * h * h / 6; };
}

// ---------------------------------------------------------------- uniforms every material shares
const V3 = THREE.Vector3;
const U = {
  uTime: { value: 0 }, uSun: { value: new V3(0, 1, 0) }, uFogA: { value: new THREE.Color() }, uFogS: { value: new THREE.Color() },
  uFogD: { value: .006 }, uFogY: { value: 0 }, uWind: { value: 1 }, uCube: { value: null }, uCarInv: { value: new THREE.Matrix4() },
  uNoise: { value: null }, uShadowSpan: { value: 110 }, uHaze: { value: 1 }
};
const SC = THREE.ShaderChunk;
SC.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogP;
#endif`;
SC.fog_vertex = `#ifdef USE_FOG
vFogP = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif`;
SC.fog_pars_fragment = `#ifdef USE_FOG
varying vec3 vFogP; uniform vec3 uSun, uFogA, uFogS; uniform float uFogD, uFogY;
vec3 airlight(vec3 c, vec3 p){
  vec3 v = p - cameraPosition; float L = length(v); vec3 rd = v / max(L, .001);
  float k = .028, a = k * rd.y * L, h0 = exp(-k * max(cameraPosition.y - uFogY, -20.));
  float it = abs(a) < 1e-3 ? 1. : (1. - exp(-a)) / a;
  float f = 1. - exp(-uFogD * h0 * clamp(it, 0., 4.) * L * smoothstep(0., 45., L));
  float s = max(dot(rd, uSun), 0.);
  return mix(c, mix(uFogA, uFogS, .75 * pow(s, 5.) + .15 * s), f);
}
#endif`;
SC.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb = airlight(gl_FragColor.rgb, vFogP);
#endif`;
// beyond the shadow map the forest still needs broken light: swap to a dapple pattern in light space
SC.shadowmap_pars_fragment = SC.shadowmap_pars_fragment.replace('float getShadow( sampler2DShadow', `
float dapHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float dapNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(dapHash(i), dapHash(i+vec2(1,0)), f.x), mix(dapHash(i+vec2(0,1)), dapHash(i+vec2(1,1)), f.x), f.y); }
uniform float uShadowSpan;
float getShadow( sampler2DShadow`).replace('return mix( 1.0, shadow, shadowIntensity );', `
vec2 dapE = abs(shadowCoord.xy - .5) * 2.; float dapF = smoothstep(.78, .97, max(dapE.x, dapE.y));
if (dapF > 0.) { vec2 q = shadowCoord.xy * uShadowSpan; float n = dapNoise(q * .16) * .6 + dapNoise(q * .5) * .4; shadow = mix(shadow, smoothstep(.46, .68, n) * .8, dapF); }
return mix( 1.0, shadow, shadowIntensity );`);

let _mk = 0;
/** give a three material the shared uniforms plus its own shader edits */
function mk(mat, edit, uniforms = {}) {
  const key = 'm' + (++_mk);
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, uniforms); if (edit) edit(sh); };
  mat.customProgramCacheKey = () => key; return mat;
}
const inject = (src, tag, add, before) => src.replace(`#include <${tag}>`, before ? `${add}\n#include <${tag}>` : `#include <${tag}>\n${add}`);

// ---------------------------------------------------------------- mesh builder
class Geo {
  constructor() { this.p = []; this.n = []; this.t = []; this.x = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, u, v, a = 1, b = 0, c = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.t.push(u, v); this.x.push(a, b, c); return this.count - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('aX', new THREE.Float32BufferAttribute(this.x, 3)); g.setIndex(this.i); return g;
  }
  /** tube along pts with radii; lobes swell the root like real buttress roots */
  tube(pts, rad, seg, vScale, sway = () => 0, flare = 0, phase = 0) {
    const T = new V3(), N = new V3(), B = new V3(), P = new V3(), O = new V3(), ref = new V3(1, 0, .01); let len = 0, prev = -1; const uRep = Math.max(1, Math.round(rad[0] * TAU / 1.1));
    for (let k = 0; k < pts.length; k++) {
      T.copy(pts[Math.min(k + 1, pts.length - 1)]).sub(pts[Math.max(k - 1, 0)]).normalize(); if (Math.abs(T.dot(ref)) > .95) ref.set(0, .3, 1); N.copy(ref).addScaledVector(T, -ref.dot(T)).normalize(); B.crossVectors(T, N); if (k) len += pts[k].distanceTo(pts[k - 1]);
      const base = this.count;
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * TAU; let r = rad[k];
        if (flare) { const h = pts[k].y; r *= 1 + flare * Math.exp(-Math.max(h, 0) * 2.1) * (.55 + .45 * Math.sin(a * 5 + phase) + .25 * Math.sin(a * 3 + phase * 2)) + .05 * Math.sin(a * 3 + h * .6 + phase); }
        O.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); P.copy(pts[k]).addScaledVector(O, r);
        this.v(P, O, j / seg * uRep, len * vScale, 1, sway(k / (pts.length - 1)), 0);
      }
      if (prev >= 0) for (let j = 0; j < seg; j++) this.quad(prev + j, base + j, base + j + 1, prev + j + 1);
      prev = base;
    }
  }
}
