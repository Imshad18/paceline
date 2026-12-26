// ---------------------------------------------------------------- the Marrow Six: a lofted body, +z forward, metres
const CAR = { axF: 1.42, axR: -1.33, R: .35, yAx: .35, track: .8 };
const cW = spline([[-2.24, .93], [-1.8, .975], [-1.33, .99], [-.7, .955], [0, .93], [.6, .928], [1, .945], [1.42, .968], [1.85, .955], [2.26, .93]]);
const cCrest = spline([[-2.24, .90], [-1.8, .945], [-1.33, .965], [-.7, .905], [0, .86], [.6, .845], [1, .865], [1.42, .885], [1.85, .82], [2.26, .705]]);
const cTop = spline([[-2.24, .90], [-1.8, .915], [-1.33, .915], [-.5, .90], [.3, .89], [.9, .875], [1.42, .835], [1.85, .765], [2.26, .66]]);
const cBot = spline([[-2.24, .27], [-1.8, .20], [-1.33, .165], [0, .15], [1, .15], [1.85, .165], [2.26, .19]]);
const bump = (x, a, b, s) => sstep(a - s, a + s, x) * (1 - sstep(b - s, b + s, x));
function bspline(P, t) { const n = P.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, x | 0), f = x - i, g = k => k < 0 ? [-P[-k][0], P[-k][1]] : k > n ? [-P[2 * n - k][0], P[2 * n - k][1]] : P[k], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), w0 = (1 - f) ** 3 / 6, w1 = (3 * f ** 3 - 6 * f * f + 4) / 6, w2 = (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, w3 = f ** 3 / 6; return [a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3, a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3]; }
const ZF = 2.26, ZR = -2.24, ZC = .01;
// superellipse in plan, walked by arc length so nose and tail stay finely sampled
const planT = (() => { const pts = []; const N = 4000; let L = 0, pt = 1, pk = 0; pts.push([0, 1]); for (let i = 1; i <= N; i++) { const a = i / N * Math.PI / 2, c = Math.pow(Math.cos(a), .5), s = Math.pow(Math.sin(a), .5); L += Math.hypot((c - pt) * 2.25, (s - pk) * 1.15); pt = c; pk = s; pts.push([L, c]); } return q => { const x = q * L; let lo = 0, hi = N; while (hi - lo > 1) { const m = lo + hi >> 1; pts[m][0] > x ? hi = m : lo = m; } return lerp(pts[lo][1], pts[hi][1], (x - pts[lo][0]) / (pts[hi][0] - pts[lo][0] || 1)); }; })();
/** u 0..1 nose to tail, v 0..1 belly to spine */
function bodyPoint(u, v, out) {
  const f = u < .5, tt = f ? planT(u * 2) : planT((1 - u) * 2), half = f ? ZF - ZC : ZC - ZR, z0 = ZC + (f ? 1 : -1) * tt * half, kx = Math.pow(Math.max(0, 1 - tt ** 4), 1 / 4), ky = Math.pow(Math.max(0, 1 - tt ** (f ? 9 : 12)), 1 / (f ? 9 : 12));
  const W = cW(z0), yc = cCrest(z0), yt = cTop(z0), yb = cBot(z0);
  let [x, y] = bspline([[0, yb], [.6 * W, yb], [.92 * W, yb + .005], [.978 * W, yb + .1], [.984 * W, .40], [1.012 * W, .60], [.985 * W, yc - .1], [.905 * W, yc + .022], [.66 * W, lerp(yt, yc, .42)], [.34 * W, yt + .006], [0, yt]], v);
  const side = sstep(.7, .95, x / W); // sculpting only on the flanks
  x -= side * .055 * bump(z0, -.62, .92, .42) * Math.exp(-(((y - .47 - .05 * z0) / .13) ** 2));
  for (const [az, R] of [[CAR.axF, .385], [CAR.axR, .392]]) { const d = Math.hypot(z0 - az, y - CAR.yAx); x += side * .02 * Math.exp(-(((d - R) / .075) ** 2)); }
  const yN = f ? .43 : .62; const X = x * kx, Y = yN + (y - yN) * ky; let z = z0;
  if (f) z += sstep(1.5, 2.26, z0) * (.16 * (Y - .5) - .03); else z += sstep(-1.7, -2.24, z0) * (-.16 * (Y - .62) - .10 * sstep(.8, .93, Y) + .10 * sstep(.42, .25, Y));
  return out.set(X, Y, z);
}
const rf = spline([[1.04, .835], [.98, .87], [.6, 1.055], [.2, 1.215], [-.15, 1.258], [-.8, 1.25], [-1.4, 1.195], [-1.78, 1.125], [-2.0, .985], [-2.12, .87]]);
const gw = spline([[1.04, .66], [.6, .755], [.1, .805], [-.7, .815], [-1.4, .80], [-1.9, .735], [-2.12, .68]]);
function cabinPoint(u, v, out) { // v 0 belt .. 1 roof centre
  const z0 = lerp(1.04, -2.12, u), a = v * Math.PI / 2, h = rf(z0) - .8, c = Math.pow(Math.max(0, Math.cos(a)), .78), s = Math.pow(Math.max(0, Math.sin(a)), .78), w = gw(z0), x = w * c * (1 - .17 * s * sstep(0, .3, h)), y = .8 + h * s, q = (x / .78) ** 2;
  return out.set(x, y, z0 - .24 * q * sstep(-.15, .7, z0) + .13 * q * sstep(-1.55, -2.1, z0));
}
function loft(fn, NU, NV, flipEnd) {
  const g = new Geo, p = new V3, a = new V3, b = new V3, du = new V3, dv = new V3, e = 1e-3; const ids = [];
  for (const s of [1, -1]) { const base = g.count; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU, v = j / NV; fn(u, v, p); fn(Math.min(1, u + e), v, a); fn(Math.max(0, u - e), v, b); du.subVectors(a, b); fn(u, Math.min(1, v + e), a); fn(u, Math.max(0, v - e), b); dv.subVectors(a, b); const n = new V3().crossVectors(du, dv); if (n.lengthSq() < 1e-14) n.set(0, 0, u < .5 ? 1 : -1); n.normalize(); if (j === 0 || j === NV) n.x = 0, n.normalize(); g.v(new V3(p.x * s, p.y, p.z), new V3(n.x * s, n.y, n.z), u, v); }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const A = base + i * (NV + 1) + j, B = A + NV + 1; s > 0 ? g.quad(A, B, B + 1, A + 1) : g.quad(A, A + 1, B + 1, B); } }
  return g.build();
}
/** half-width of the bodyside at (z,y), found by scanning the loft */
const flank = (() => { let M; return (z, y) => { if (!M) { M = []; const p = new V3; for (let i = 0; i <= 300; i++) { const r = []; for (let j = 12; j <= 90; j++) { bodyPoint(.08 + .84 * i / 300, .1 + .65 * j / 100, p); r.push([p.x, p.y, p.z]); } M.push(r); } } let best = 9, x = .95; for (const r of M) { if (Math.abs(r[30][2] - z) > .08) continue; for (const q of r) { const d = Math.hypot(q[1] - y, q[2] - z); if (d < best) { best = d; x = q[0]; } } } return x; }; })();

// masks shared by paint, lens glass and shadow so every cut lines up to the pixel
const CUTS = `
float bx(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float wheelCut(vec3 o){ return abs(o.x) > .5 ? min(length(o.zy - vec2(1.42, .35)) - .383, length(o.zy - vec2(-1.33, .35)) - .39) : 1.; }
float lampF(vec3 o){ if (o.z < 1.55) return 1.; vec2 p = vec2(abs(o.x) - .69, o.y - .618 - (abs(o.x) - .69) * .20); return bx(p, vec2(.185, .043 + .012 * smoothstep(-.1, .15, p.x)), .034); }
float grille(vec3 o){ if (o.z < 1.9) return 1.; float w = .52 - .10 * smoothstep(.44, .31, o.y); return bx(vec2(o.x, o.y - .375), vec2(w, .078), .055); }
float ductF(vec3 o){ if (o.z < 1.75) return 1.; vec2 p = vec2(abs(o.x) - .735, o.y - .36); return bx(p + vec2(p.y * .35, 0.), vec2(.058, .088), .035); }
`;
function carMat(params, body, uniforms = {}) { // paint with live reflections instead of the blurry sky probe
  const m = new THREE.MeshPhysicalMaterial(params);
  return mk(m, sh => {
    sh.vertexShader = 'attribute vec3 aX; varying vec3 vO, vOn; varying vec2 vUU;\n' + inject(sh.vertexShader, 'begin_vertex', 'vO = position; vOn = normal; vUU = uv;');
    let f = sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', SC.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );', 'vec4 envMapColor = textureLod(uCube, vec3(-reflectVec.x, reflectVec.yz), sqrt(roughness) * 5.); envMapColor.rgb *= mix(.35, 1., smoothstep(-.35, .15, reflectVec.y));'));
    f = f.replace('#include <shadowmap_pars_fragment>', SC.shadowmap_pars_fragment.replaceAll('interleavedGradientNoise( gl_FragCoord.xy ) * PI2', '.7')); // smooth paint shows dithered shadow edges
    f = `varying vec3 vO, vOn; varying vec2 vUU; uniform samplerCube uCube; uniform sampler2D uNoise; uniform float uBrake, uLamp;\n${CUTS}\nfloat gH = 0., gCoat = 1.; vec3 gEm = vec3(0.);
    float line(float d, float w){ return 1. - smoothstep(w * .5, w * .5 + max(fwidth(d), .0012), abs(d)); }
    vec3 nz3(vec3 p){ return texture2D(uNoise, p.zy).rgb * .5 + texture2D(uNoise, p.xz).rgb * .5; }\n` + f;
    f = inject(f, 'color_fragment', body);
    f = inject(f, 'normal_fragment_maps', `{ vec2 dH = vec2(dFdx(gH), dFdy(gH)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); normal = normalize(abs(det) * normal - sign(det) * (dH.x * R1 + dH.y * R2)); }`);
    f = f.replace('#include <clearcoat_normal_fragment_begin>', '#ifdef USE_CLEARCOAT\nvec3 clearcoatNormal = normal;\n#endif').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= gCoat;\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEm;');
    sh.fragmentShader = f;
  }, { uBrake: U_CAR.uBrake, uLamp: U_CAR.uLamp, ...uniforms });
}
const U_CAR = { uBrake: { value: 0 }, uLamp: { value: 1 } };
const MUD = `float nA = nz3(vO * .9).r, nB = nz3(vO * 5.).g; float beh = exp(-pow((vO.z - .72) / .34, 2.)) + exp(-pow((vO.z + 1.98) / .3, 2.)); float mud = smoothstep(.50, .9, 1.06 - vO.y * 1.5 + (nA - .5) * .8 + (nB - .5) * .5 + beh * .28 - .12) * .8; mud = max(mud, .05 + .07 * nB);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.155, .108, .068) * (.7 + .6 * nB), mud);`;
function canvasTex(w, h, f) { const [a, c] = newCanvas(w, h); f(c); const t = new THREE.CanvasTexture(a); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANISO; return t; }

function buildWheel(side, width) {
  const g = new THREE.Group(), rub = new THREE.MeshStandardMaterial({ color: 0x17140f, roughness: .9 }), w = width / 2;
  mk(rub, sh => { sh.vertexShader = 'varying vec3 vO;\n' + inject(sh.vertexShader, 'begin_vertex', 'vO = position;'); sh.fragmentShader = 'varying vec3 vO; uniform sampler2D uNoise; float gH;\n' + inject(inject(sh.fragmentShader, 'color_fragment', `float a = atan(vO.y, vO.z), r = length(vO.yz); float n = texture2D(uNoise, vec2(a * .9, vO.x * 2.)).g; float tr = smoothstep(.334, .342, r); float blk = abs(fract(a * 11.46 + abs(vO.x) * 5.) - .5); float gr = smoothstep(.10, .06, blk) * step(.03, abs(vO.x)); gr = max(gr, smoothstep(.007, .004, abs(abs(vO.x) - .045))); gH = -gr * .007 * tr + .0018 * (1. - tr) * (smoothstep(.003, .001, abs(r - .30)) + smoothstep(.003, .001, abs(r - .278)) + step(.5, fract(a * 25.)) * smoothstep(.02, .0, abs(r - .325)));
    diffuseColor.rgb = mix(diffuseColor.rgb * (1. - gr * tr * .8), vec3(.15, .105, .066), clamp((n - .25) * 1.5 * mix(.55, 1., tr) * (1. - gr * .6), 0., .8));`), 'normal_fragment_maps', '{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(gH) * R1 + dFdy(gH) * R2)); }'); });
  const lathe = (p, mat, seg = Q.lite ? 48 : 72) => { const L = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), seg); L.rotateZ(-Math.PI / 2); const m = new THREE.Mesh(L, mat); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const tp = []; const sh = spline([[0, .264], [.2, .29], [.45, .322], [.7, .341], [1, .35]]); for (let i = 0; i <= 10; i++) { const t = i / 10; tp.push([sh(t), -w * (.86 + .16 * Math.sin(t * 2.6) - .13 * t ** 3)]); } const full = [...tp, ...[-.6, -.3, 0, .3, .6].map(k => [.3515, k * w * .8]), ...tp.map(q => [q[0], -q[1]]).reverse()]; lathe(full, rub);
  const metal = carMat({ color: 0x8d8478, metalness: 1, roughness: .26, clearcoat: .6, clearcoatRoughness: .1 }, `float nB = nz3(vO * 6.).g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.14, .1, .065), smoothstep(.5, .95, nB) * .35);`), dark = carMat({ color: 0x1f1c18, metalness: .85, roughness: .42 }, 'float nB = nz3(vO * 6.).g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .095, .06), .25 + .3 * nB); metalnessFactorHack;'.replace('metalnessFactorHack;', ''));
  metal.side = dark.side = THREE.DoubleSide; const o = w * .84;
  lathe([[.262, o + .006], [.268, o], [.262, o - .012], [.248, o - .02], [.24, o - .06], [.236, -o], [.262, -o]], dark); lathe([[.258, o + .002], [.2665, o + .008], [.268, o + .001], [.262, o - .01], [.25, o - .016]], metal);
  // nine pairs of splayed blades, dished toward the hub
  const G = new Geo, sec = [[-1, -.2], [-.72, .8], [0, 1], [.72, .8], [1, -.2]]; for (let k = 0; k < 9; k++) for (const s of [-1, 1]) { const a0 = k / 9 * TAU, rows = [], K = 9; for (let i = 0; i <= K; i++) { const t = i / K, r = lerp(.045, .25, t), a = a0 + s * (.035 + .20 * t * t + .02 * t), W = lerp(.017, .0115, t) + .008 * Math.pow(t, 6), D = .017, x = o - .052 + .042 * t * t - .012 * Math.sin(t * 3.14), c = Math.cos(a), n = Math.sin(a); rows.push(sec.map(([p, q]) => G.v(new V3(x + q * D, r * c - p * W * n, r * n + p * W * c), new V3(Math.max(.15, q), -p * .8 * n, p * .8 * c).normalize(), t, p))); } for (let i = 0; i < K; i++) for (let j = 0; j < 4; j++) G.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]); }
  const sp = new THREE.Mesh(G.build(), metal); sp.castShadow = true; g.add(sp); lathe([[0, o - .012], [.028, o - .014], [.033, o - .022], [.036, o - .034], [.062, o - .04], [.07, o - .056], [.07, o - .09]], metal, 40);
  for (let i = 0; i < 5; i++) { const n = new THREE.Mesh(new THREE.CylinderGeometry(.0085, .0085, .02, 6), dark), a = i / 5 * TAU; n.geometry.rotateZ(Math.PI / 2); n.position.set(o - .035, Math.cos(a) * .05, Math.sin(a) * .05); g.add(n); }
  const disc = lathe([[.07, .035], [.175, .035], [.178, .025], [.178, .012], [.07, .012]], carMat({ color: 0x6d655c, metalness: 1, roughness: .38 }, 'float r = length(vO.yz), a = atan(vO.y, vO.z); float ho = smoothstep(.0045, .003, length(vec2((fract(a * 5.73 + r * 9.) - .5) * r / 5.73, (fract(r * 45.) - .5) / 45.))); diffuseColor.rgb *= (1. - ho * .9) * (.85 + .15 * sin(r * 2600.));'), 64); disc.castShadow = false;
  if (side < 0) g.scale.x = -1; return g;
}

function buildCar() {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body); const add = (geo, mat, p, cast = true, par = body) => { if (!geo.attributes.aX) geo.setAttribute('aX', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)); const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); m.castShadow = cast; m.receiveShadow = true; par.add(m); return m; };
  const PAINT = { color: new THREE.Color(.115, .0034, .0075), metalness: .35, roughness: .34, clearcoat: 1, clearcoatRoughness: .015, side: THREE.DoubleSide };
  const shell = carMat({ ...PAINT }, `
    float wc = wheelCut(vO), gr = grille(vO), lf = lampF(vO), df = ductF(vO); if (min(min(wc, gr), min(lf, df)) < 0.) discard;
    if (!gl_FrontFacing) { diffuseColor.rgb = vec3(.006); gCoat = 0.; roughnessHack; }
    vec3 fk = texture2D(uNoise, vO.zy * 5.3 + vO.x * 3.1).rgb; diffuseColor.rgb *= .97 + .12 * (fk.b - .5); float ax = abs(vO.x), flat_ = 0.;
    // panel gaps, as grooves that catch light on one edge
    float side_ = step(.62, ax) * step(.2, vO.y); float dr = bx(vO.zy - vec2(.10 + (vO.y - .5) * .10, .62), vec2(.64, .40), .07); float g = line(dr, .0055) * side_;
    float hd = abs(ax - (.60 + .10 * smoothstep(1.9, 1., vO.z))); g = max(g, line(hd, .005) * step(.93, vO.z) * step(vO.z, 1.98) * step(.7, vO.y)); g = max(g, line(vO.z - 1.98 + ax * ax * .28, .005) * step(ax, .64) * step(.6, vO.y));
    g = max(g, line(vO.y - .545 - (1.86 - vO.z) * .1, .0045) * step(vO.z, -1.70) * step(.72, ax)); g = max(g, line(vO.y - .56, .005) * step(vO.z, -2.0) * step(ax, .80));
    g = max(g, line(length(vO.zy - vec2(-1.42, .835)) - .062, .004) * step(.7, vO.x)); g = max(g, line(vO.z - 1.865 - (vO.y - .5) * .15, .0045) * step(.74, ax) * step(vO.y, .60) * step(.45, vO.y));
    gH = -g * .0009; diffuseColor.rgb *= 1. - g * .93; gCoat *= 1. - g;
    // flush handle, side blade, sill, lower plastics
    float hn = bx(vO.zy - vec2(-.34, .735), vec2(.085, .0125), .0125) + (1. - side_); gH += smoothstep(.004, -.004, hn) * .003; diffuseColor.rgb *= 1. - .7 * line(hn, .004);
    float pl = max(smoothstep(.004, -.004, vO.y - .235 - .02 * smoothstep(1.2, 2.2, abs(vO.z))), smoothstep(.004, -.004, vO.y - .40 + ax * .06) * step(vO.z, -2.0)); pl = max(pl, smoothstep(.026, .022, min(gr, df)) * step(1.7, vO.z)); pl = max(pl, smoothstep(.016, .012, lf)); pl = max(pl, smoothstep(.0165, .0135, wc));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.0095), pl); gCoat *= 1. - pl * .82;
    // tail: gloss black band, three thin bars a side
    if (vO.z < -1.75) { float bd = bx(vec2(vO.x, vO.y - .735 + .03 * ax), vec2(.915, .062), .05); float k = smoothstep(.003, -.003, bd); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.006, .004, .004), k); gH -= smoothstep(.006, -.004, bd) * .003;
      for (int i = 0; i < 3; i++) { float fi = float(i); vec2 q = vec2(ax - (.665 + fi * .018), vO.y - (.767 - fi * .033) + .03 * ax); float b = bx(q, vec2(.215 - fi * .018, .0085), .008); float in_ = smoothstep(.002, -.003, b); gEm += vec3(1., .035, .012) * (in_ * (1.5 + 7. * uBrake) * (.6 + .4 * smoothstep(-.2, .2, q.x)) + .05 * exp(-max(b, 0.) * 60.) * (1. + 3. * uBrake)) * k; } }
    ${MUD} gCoat *= 1. - min(1., mud * 1.5);`.replace('roughnessHack;', ''), {});
  shell.shadowSide = THREE.BackSide; shell.onBeforeCompile = (old => sh => { old(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .92, clamp(mud, 0., 1.)); if (pl > .5) roughnessFactor = .5; if (!gl_FrontFacing) roughnessFactor = 1.;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= (1. - mud) * (1. - pl);'); })(shell.onBeforeCompile);
  const sd = mk(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), sh => { sh.vertexShader = 'varying vec3 vO;\n' + inject(sh.vertexShader, 'begin_vertex', 'vO = position;'); sh.fragmentShader = 'varying vec3 vO;' + CUTS + inject(sh.fragmentShader, 'map_fragment', 'if (wheelCut(vO) < 0.) discard;'); });
  const bodyG = loft(bodyPoint, Q.lite ? 170 : 300, Q.lite ? 52 : 90); add(bodyG, shell).customDepthMaterial = sd;
  // lamp covers reuse the body surface
  const lens = carMat({ color: 0x0a0908, metalness: 0, roughness: .04, clearcoat: 1, transparent: true, opacity: .16, depthWrite: false }, 'if (lampF(vO) > .001) discard; gH = 0.;'); add(bodyG, lens, null, false).renderOrder = 3;

  // ---- cabin: same loft drawn twice, once as paint and pillars, once as glass
  const GLASS = `float f = vUU.y * 1.0, z0 = 1.04 - 3.16 * vUU.x; float top = .43; vec2 q = vec2(z0, f);
    float hh = vO.y; float sideG = max(max(f - top, .904 + .018 * smoothstep(.4, -1.6, z0) - hh), max(z0 - .86 + .0 * f, -1.70 - z0 + f * .10)); sideG = max(sideG, -(abs(z0 + .52 + (f - .2) * .10) - .018));
    float wind = max(max(.475 - f, .205 - z0), z0 - 1.02); float back = max(max(.46 - f, z0 + 1.80), .955 - hh); float gl = min(min(sideG, wind), back);`;
  const roof = carMat({ ...PAINT }, `${GLASS} if (gl < 0.) discard; if (!gl_FrontFacing) { diffuseColor.rgb = vec3(.012); gCoat = 0.; }
    float trim = smoothstep(.0175, .0145, gl); trim = max(trim, step(z0, .2) * 0.); float pil = step(.2, z0) * step(top - .004, f) * step(f, .479) * 0.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.008), max(trim, pil)); gCoat *= 1. - trim * .5;
    float rl = 0.; gH = -rl * .0006; diffuseColor.rgb *= 1. - rl * .75; float hl = line(z0 + 1.755, .005) * step(.44, f); gH -= hl * .0008; diffuseColor.rgb *= 1. - hl * .9; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.15, .11, .07), .05 * nz3(vO * 5.).g);`);
  const glass = carMat({ color: 0x050605, metalness: 0, roughness: .03, clearcoat: 1, clearcoatRoughness: .01, transparent: true, opacity: .58, side: THREE.DoubleSide, depthWrite: false, specularIntensity: 1 }, `${GLASS} if (gl > .001) discard; float fr = smoothstep(-.035, -.012, gl); diffuseColor.a = mix(diffuseColor.a, 1., fr); if (back < 0. ) { float ht = line(fract(vO.y * 38.) - .5, .05); diffuseColor.rgb += .02 * ht; } float dust = nz3(vO * 3.).g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .15, .1), smoothstep(.55, .9, dust) * .12);`);
  roof.shadowSide = THREE.BackSide; const cab = loft(cabinPoint, Q.lite ? 110 : 200, Q.lite ? 40 : 70); add(cab, roof); const gm = add(cab, glass, null, false); gm.renderOrder = 2;

  const blk = carMat({ color: 0x0c0b0a, metalness: .1, roughness: .55, side: THREE.DoubleSide }, ''), satin = carMat({ color: 0x9a9186, metalness: 1, roughness: .22 }, ''), leather = carMat({ color: 0x5a3018, metalness: 0, roughness: .6 }, 'gH = .0015 * texture2D(uNoise, vO.zy * 14.).a; diffuseColor.rgb *= .7 + .3 * step(.06, abs(fract(vO.y * 9.) - .5));');
  const box = (w, h, d, mat, p, r, par) => { const m = add(new THREE.BoxGeometry(w, h, d, 1, 1, 1), mat, p, true, par); if (r) m.rotation.set(...r); return m; };
  // arch returns and liners
  for (const [az, R] of [[CAR.axF, .383], [CAR.axR, .39]]) for (const s of [-1, 1]) {
    const g = new Geo, N = 60; for (let i = 0; i <= N; i++) { const a = lerp(-.42, Math.PI + .42, i / N), y = CAR.yAx + Math.sin(a) * R, z = az + Math.cos(a) * R, x = flank(z, Math.max(y, .22)), n = new V3(0, -Math.sin(a), -Math.cos(a)); g.v(new V3(s * (x - .001), y, z), n, i / N, 0); g.v(new V3(s * (x - .055), y, z), n, i / N, 1); g.v(new V3(s * .48, CAR.yAx + Math.sin(a) * (R + .015), az + Math.cos(a) * (R + .015)), n, i / N, 2); } for (let i = 0; i < N; i++) for (const k of [0, 1]) g.quad(i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3); add(g.build(), blk);
    const w = add(new THREE.CircleGeometry(R + .02, 40), blk, [s * .48, CAR.yAx, az], false); w.rotation.y = s * Math.PI / 2;
  }
  // nose: slatted grille, ducts, lamps
  box(1.2, .24, .02, blk, [0, .375, 1.93]); for (let i = 0; i < 6; i++) { const m = box(1.06, .006, .05, satin, [0, .315 + i * .0245, 2.055 - i * .002], [.35, 0, 0]); m.scale.x = i === 0 ? .84 : i === 1 ? .92 : 1; } for (const s of [-1, 1]) box(.17, .24, .02, blk, [s * .735, .36, 1.82]);
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.6, 5.4) }), drl = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.3, 4.2) }); mk(led); mk(drl); car.userData.led = led; car.userData.drl = drl;
  for (const s of [-1, 1]) { const L = new THREE.Group(); L.position.set(s * .69, .612, 1.97); L.rotation.y = s * .42; body.add(L); box(.46, .16, .02, blk, [0, 0, -.12], null, L); for (let i = 0; i < 3; i++) { const x = -.105 + i * .105, r = add(new THREE.SphereGeometry(.03, 24, 16), satin, [x, .004 + s * x * .2, -.05], true, L); r.scale.z = .5; add(new THREE.CircleGeometry(.0175, 24), led, [x, .004 + s * x * .2, -.033], false, L); } const d = box(.33, .0065, .01, drl, [0, -.036, -.015], [0, 0, s * .2], L); d.castShadow = false; }
  // tail: diffuser, pipes, plate, badge
  for (const x of [-.45, -.27, -.09, .09, .27, .45]) box(.012, .15, .34, blk, [x, .225, -1.79], [-.18, 0, 0]); box(1.3, .02, .34, blk, [0, .275, -1.79], [-.22, 0, 0]);
  for (const s of [-1, 1]) for (const k of [0, 1]) { const x = s * (.55 + k * .115), g = new THREE.LatheGeometry([[.030, 0], [.036, .02], [.044, .16], [.049, .2], [.052, .2], [.052, .19], [.05, 0]].map(q => new THREE.Vector2(...q)), 32); g.rotateX(-Math.PI / 2); add(g, satin, [x, .356, -1.86]); const b = add(new THREE.CircleGeometry(.034, 20), blk, [x, .356, -1.90], false); b.rotation.y = Math.PI; }
  const ptex = canvasTex(512, 160, c => { c.fillStyle = '#d9b44a'; c.fillRect(0, 0, 512, 160); c.strokeStyle = '#231a10'; c.lineWidth = 7; c.strokeRect(11, 11, 490, 138); c.fillStyle = '#231a10'; c.font = '800 112px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PL 6 412', 256, 88); c.globalAlpha = .25; c.fillStyle = '#5a4022'; for (let i = 0; i < 60; i++) c.fillRect(Math.random() * 512, 90 + Math.random() * 70, 3 + Math.random() * 30, 2); });
  const plate = add(new THREE.PlaneGeometry(.40, .125), mk(new THREE.MeshStandardMaterial({ map: ptex, roughness: .5 })), [0, .485, -2.262]); plate.rotation.set(0, Math.PI, 0); box(.43, .15, .02, blk, [0, .485, -2.245]);
  const bt = canvasTex(512, 64, c => { c.clearRect(0, 0, 512, 64); c.fillStyle = '#e9ddc6'; c.font = '800 44px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'MARROW'].forEach((l, i) => c.fillText(l, 56 + i * 80, 34)); }); const badge = add(new THREE.PlaneGeometry(.46, .0575), mk(new THREE.MeshStandardMaterial({ map: bt, transparent: true, metalness: .9, roughness: .3 })), [0, .735, -2.262], false); badge.rotation.set(-.16, Math.PI, 0); badge.renderOrder = 1; car.userData.tail = [plate, badge];
  // mirrors
  for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 32, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setXYZ(i, p.getX(i) * .105, p.getY(i) * .062 * (1 - .12 * p.getX(i) * s), Math.max(z, -.42) * .085); } g.computeVertexNormals(); add(g, carMat({ ...PAINT, side: THREE.FrontSide }, `if (vO.y < -.018) { diffuseColor.rgb = vec3(.01); gCoat = .2; }`), [s * 1.0, .965, .60]).rotation.y = s * .12; const mg = add(new THREE.CircleGeometry(1, 32), carMat({ color: 0xe8e4da, metalness: 1, roughness: .02 }, ''), [s * 1.0, .966, .562], false); mg.scale.set(.088, .049, 1); mg.rotation.y = Math.PI + s * .12; const a = box(.17, .018, .035, blk, [s * .86, .925, .62], [0, 0, s * .3]); }
  // cabin furniture, visible through the glass
  box(1.5, .05, 2.9, blk, [0, .42, -.5]); box(1.42, .16, .34, blk, [0, .82, .62], [.12, 0, 0]); box(.2, .2, 1.1, blk, [0, .58, -.05]); box(1.26, .24, .74, leather, [0, .70, -1.46]);
  const seatG = (() => { const g = new THREE.BoxGeometry(.5, .66, .16, 8, 12, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - .28 * sstep(.1, .33, y); p.setXYZ(i, x * k, y, z + .5 * x * x * (z > 0 ? 1.4 : 1) - .05 * Math.cos(y * 4)); } g.computeVertexNormals(); return g; })();
  for (const s of [-1, 1]) { const b = add(seatG, leather, [s * .37, .80, -.42]); b.rotation.x = -.22; box(.5, .16, .5, leather, [s * .37, .52, -.14], [-.08, 0, 0]); const h = box(.24, .16, .09, leather, [s * .37, 1.10, -.52], [-.2, 0, 0]); }
  const st = new THREE.Group(); st.position.set(.37, .86, .30); st.rotation.x = -.42; body.add(st); add(new THREE.TorusGeometry(.17, .014, 12, 48), blk, null, true, st); box(.32, .03, .015, satin, [0, 0, 0], null, st); box(.03, .16, .015, satin, [0, -.08, 0], null, st); car.userData.steer = st;
  for (const x of [-.32, .30]) { const m = box(.60, .012, .018, blk, [x, .905, .93], [0, .12, .05]); }

  const wheels = [[CAR.track, CAR.axF, 1], [-CAR.track, CAR.axF, -1], [CAR.track, CAR.axR, 1], [-CAR.track, CAR.axR, -1]].map(([x, z, s], i) => { const hub = new THREE.Group(), w = buildWheel(s, i < 2 ? .255 : .285); hub.position.set(x, CAR.yAx, z); const cal = new THREE.Mesh(new THREE.TorusGeometry(.142, .032, 10, 16, 1.0), carMat({ color: 0xb5561c, roughness: .35, clearcoat: 1 }, '')); cal.geometry.setAttribute('aX', new THREE.BufferAttribute(new Float32Array(cal.geometry.attributes.position.count * 3), 3)); cal.rotation.set(0, Math.PI / 2, 0); cal.position.x = s * .03; cal.geometry.rotateZ(i < 2 ? 2.2 : -.2); hub.add(cal, w); car.add(hub); return { hub, w, x, z, s, comp: 0, spin: 0 }; });
  Object.assign(car.userData, { body, wheels }); return car;
}
