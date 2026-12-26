// ---------------------------------------------------------------- land and road
const WORLD = 1240, HALF = WORLD / 2, CELL = 2, GN = WORLD / CELL + 1;
const ROAD_PTS = [[-60, -430], [120, -455], [265, -380], [300, -250], [415, -170], [460, -20], [370, 90], [395, 235], [290, 370], [130, 330], [60, 210], [-70, 215], [-130, 345], [-290, 420], [-430, 320], [-395, 170], [-265, 110], [-250, -20], [-385, -90], [-455, -230], [-350, -360], [-215, -330]];
const road = {}; const hgt = new Float32Array(GN * GN), rdD = new Float32Array(GN * GN).fill(99), rdS = new Float32Array(GN * GN);
const baseH = (x, z) => 34 * fbm(x / 420 + 3.3, z / 420 + 8.1, 3) + 5.5 * fbm(x / 75, z / 75 + 4, 3) + 42 * sstep(470, 620, Math.max(Math.abs(x), Math.abs(z)));
function makeWorld() {
  const curve = new THREE.CatmullRomCurve3(ROAD_PTS.map(p => new V3(p[0], 0, p[1])), true, 'centripetal'); curve.arcLengthDivisions = 3000;
  const L = curve.getLength(), n = Math.round(L), P = curve.getSpacedPoints(n).slice(0, n); let h = P.map(p => baseH(p.x, p.z));
  for (let pass = 0; pass < 3; pass++) { const R = 26; let s = 0; for (let k = -R; k <= R; k++) s += h[(k + n) % n]; const o = Array(n); for (let i = 0; i < n; i++) { o[i] = s / (2 * R + 1); s += h[(i + R + 1) % n] - h[(i - R + n) % n]; } h = o; }
  Object.assign(road, { L: n, x: P.map(p => p.x), z: P.map(p => p.z), h, tx: [], tz: [] });
  for (let i = 0; i < n; i++) { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z); road.tx[i] = (b.x - a.x) / l; road.tz[i] = (b.z - a.z) / l; }
  const RH = new Float32Array(GN * GN), R = 32, C = Math.ceil(R / CELL);
  for (let i = 0; i < n; i++) { const cx = Math.round((road.x[i] + HALF) / CELL), cz = Math.round((road.z[i] + HALF) / CELL); for (let gz = Math.max(0, cz - C); gz <= Math.min(GN - 1, cz + C); gz++) for (let gx = Math.max(0, cx - C); gx <= Math.min(GN - 1, cx + C); gx++) { const dx = gx * CELL - HALF - road.x[i], dz = gz * CELL - HALF - road.z[i], d = Math.hypot(dx, dz), o = gz * GN + gx; if (d < Math.abs(rdD[o])) { const side = dx * road.tz[i] - dz * road.tx[i]; rdD[o] = side >= 0 ? d : -d; rdS[o] = i; RH[o] = road.h[i]; } } }
  for (let gz = 0; gz < GN; gz++) for (let gx = 0; gx < GN; gx++) { const o = gz * GN + gx, x = gx * CELL - HALF, z = gz * CELL - HALF, b = baseH(x, z) + .5 * noise(x / 9, z / 9), d = Math.abs(rdD[o]); hgt[o] = d < 32 ? lerp(RH[o] - .05 * sstep(2, 4, d) + .5 * sstep(4.5, 11, d) * (.4 + noise(x / 14, z / 14 + 50)), b, sstep(6, 30, d)) : b; }
}
function sample(A, x, z) { const u = clamp((x + HALF) / CELL, 0, GN - 1.001), v = clamp((z + HALF) / CELL, 0, GN - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * GN + i; return (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + GN] * (1 - a) + A[o + GN + 1] * a) * b; }
const groundH = (x, z) => sample(hgt, x, z), roadD = (x, z) => sample(rdD, x, z);
const roadS = (x, z) => rdS[Math.round(clamp((z + HALF) / CELL, 0, GN - 1)) * GN + Math.round(clamp((x + HALF) / CELL, 0, GN - 1))];
/** what the tyres feel: the mesh height plus small washboard and ruts */
const wheelH = (x, z) => groundH(x, z) + .018 * noise(x * .9, z * .9) + .03 * noise(x * .28, z * .28) + (Math.abs(roadD(x, z)) > 4 ? .05 * noise(x * .6 + 9, z * .6) : 0);

let T = {}; // textures
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  return mk(m, sh => {
    sh.vertexShader = 'attribute float aRoad; varying float vRoad; varying vec3 vW, vNW;\n' + inject(sh.vertexShader, 'begin_vertex', 'vRoad = aRoad; vW = (modelMatrix * vec4(transformed, 1.)).xyz; vNW = normal;');
    sh.fragmentShader = `varying float vRoad; varying vec3 vW, vNW; uniform sampler2D tLit, tLitN, tDirt, tDirtN, tMoss, tMossN, uNoise; uniform mat4 uCarInv; uniform samplerCube uCube;
      vec4 gC, gN; float gPud, gOcc;
      mat2 r2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
      void two(sampler2D A, sampler2D B, vec2 p, float s, float k, out vec4 c, out vec4 n){
        vec2 u = p / s, v = r2(1.1) * p / (s * 1.27) + .37; vec4 n1 = texture2D(B, u), n2 = texture2D(B, v);
        float w = smoothstep(-.12, .12, (n2.a - n1.a) * .5 + (k - .5) * 1.4); c = mix(texture2D(A, u), texture2D(A, v), w); n2.xy = (n2.xy - .5) * r2(1.1) + .5; n = mix(n1, n2, w); }
    ` + inject(inject(inject(sh.fragmentShader, 'map_fragment', `
      vec2 p = vW.xz; vec4 N1 = texture2D(uNoise, p / 23.), N2 = texture2D(uNoise, p / 6.1 + .3), N3 = texture2D(uNoise, p / 97.);
      vec4 dc, dn, lc, ln, mc, mn; two(tDirt, tDirtN, p, 3., N1.g, dc, dn); two(tLit, tLitN, p, 2.6, N1.b, lc, ln); two(tMoss, tMossN, p, 1.9, N2.r, mc, mn);
      float d = abs(vRoad), e = d + (N1.r - .5) * 2.6 + (N2.g - .5) * 1.1, onR = 1. - smoothstep(2.7, 3.7, e), rut = exp(-pow((d - .86 + (N1.g - .5) * .3) / .36, 2.));
      dc.rgb *= mix(vec3(.86, .82, .78), vec3(1.1, 1.05, .98), N1.g) * mix(1., .72, rut * .75) * (.8 + .4 * N3.r);
      dn.a = dn.a * .8 + .12;
      float cov = smoothstep(.44, .66, N2.r * .55 + N1.b * .5 + .2 * smoothstep(1.4, 3., d) + .07 * (1. - smoothstep(0., .5, d))) * (1. - rut * .85);
      float lw = max(1. - onR, cov * .85), hl = ln.a + lw * 1.6 - .95, hd = dn.a * .7 + (1. - lw) * .75 - .2; float w = smoothstep(-.09, .09, hl - hd);
      lc.rgb *= mix(vec3(.72, .64, .58), vec3(1.22, 1.12, .98), N3.g * .6 + N2.b * .4);
      gC = mix(dc, lc, w); gN = mix(dn, ln, w);
      float mo = smoothstep(.53, .72, N1.r * .6 + N3.b * .5 + (N2.a - .5) * .12) * smoothstep(3.4, 6., d + (N2.r - .5) * 2.); mo = smoothstep(.35, .65, mo + (mn.a - ln.a) * .5); gC = mix(gC, mc, mo * .92); gN = mix(gN, mn, mo * .92);
      gPud = smoothstep(.6, .66, N1.r * .75 + N3.r * .28 + rut * .12 - dn.a * .1) * onR * (1. - w) * smoothstep(3., 1.8, d); float wet = max(gPud, smoothstep(.5, .64, N1.r * .75 + N3.r * .28 + rut * .12) * onR);
      gC.rgb *= mix(1., .5, wet); gC.rgb = mix(gC.rgb, vec3(.018, .013, .008), gPud * .8);
      gN.b = mix(gN.b, .42, wet * (1. - gPud)); gN.b = mix(gN.b, .04, gPud);
      vec3 q = (uCarInv * vec4(vW, 1.)).xyz; vec2 bx = max(abs(q.xz) - vec2(.62, 1.95), 0.); gOcc = 1. - .93 * exp(-dot(bx, bx) * 9.) * smoothstep(1.1, 0., abs(q.y));
      diffuseColor.rgb = gC.rgb * mix(.45, 1., smoothstep(0., .45, gN.a));`),
      'roughnessmap_fragment', 'roughnessFactor = gN.b;'),
      'normal_fragment_maps', `vec3 gw = normalize(vNW); vec2 nn = (gN.xy * 2. - 1.) * (1. - gPud); vec3 tx = normalize(cross(vec3(0., 0., 1.), gw)), tz = cross(gw, tx); gw = normalize(gw + (tx * nn.x + tz * nn.y) * 1.25); normal = normalize((viewMatrix * vec4(gw, 0.)).xyz);`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= gOcc * mix(.5, 1., smoothstep(0., .5, gN.a)); reflectedLight.indirectSpecular *= gOcc; reflectedLight.directDiffuse *= mix(.35, 1., gOcc);
      if (gPud > .01) { vec3 vd = normalize(cameraPosition - vW), rr = reflect(-vd, normalize(vNW)); rr.y = abs(rr.y); float fr = .03 + .97 * pow(1. - clamp(dot(vd, vNW), 0., 1.), 5.); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, textureLod(uCube, vec3(-rr.x, rr.yz), .4).rgb * fr * gOcc, gPud); }`);
  }, { tLit: { value: T.lit[0] }, tLitN: { value: T.lit[1] }, tDirt: { value: T.dirt[0] }, tDirtN: { value: T.dirt[1] }, tMoss: { value: T.moss[0] }, tMossN: { value: T.moss[1] } });
}
const chunks = [];
function makeGround(scene) {
  const mat = groundMaterial(), Q = 62, M = (GN - 1) / Q; const idx = []; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; idx.push(a, c, b, b, c, d); } const IB = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  for (let cz = 0; cz < M; cz++) for (let cx = 0; cx < M; cx++) {
    const K = (Q + 1) ** 2, p = new Float32Array(K * 3), n = new Float32Array(K * 3), rd = new Float32Array(K); let o = 0;
    for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++, o++) { const gx = cx * Q + i, gz = cz * Q + j, k = gz * GN + gx, L = hgt[gx ? k - 1 : k], R = hgt[gx < GN - 1 ? k + 1 : k], D = hgt[gz ? k - GN : k], Up = hgt[gz < GN - 1 ? k + GN : k]; p[o * 3] = gx * CELL - HALF; p[o * 3 + 1] = hgt[k]; p[o * 3 + 2] = gz * CELL - HALF; const nx = (L - R) / (2 * CELL), nz = (D - Up) / (2 * CELL), l = 1 / Math.hypot(nx, 1, nz); n[o * 3] = nx * l; n[o * 3 + 1] = l; n[o * 3 + 2] = nz * l; rd[o] = rdD[k]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('aRoad', new THREE.BufferAttribute(rd, 1)); g.setIndex(IB); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; scene.add(m); chunks.push(m);
  }
}

// ---------------------------------------------------------------- sky
const skyU = { uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uBand: { value: 0 } };
function skyMesh() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...skyU, uSun: U.uSun, uNoise: U.uNoise },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 uHor, uZen, uSunC, uSun; uniform float uBand; uniform sampler2D uNoise;
    void main(){ vec3 r = normalize(d); float u = max(r.y, 0.); vec3 c = mix(uHor, uZen, pow(u, .5)); vec2 q = r.xz / (u + .25); float cl = texture2D(uNoise, q * .06).r * .7 + texture2D(uNoise, q * .17).g * .3; c *= .8 + .45 * smoothstep(.35, .7, cl);
      float s = max(dot(r, uSun), 0.); c += uSunC * (.10 * pow(s, 6.) + .35 * pow(s, 60.) + 5. * smoothstep(.9994, .9998, s) * (1. - uBand)); c = mix(uHor * vec3(.34, .29, .2), c, smoothstep(-.12, .06, r.y));
      if (uBand > 0.) { float a = atan(r.z, r.x), h = .42 + .3 * (texture2D(uNoise, vec2(a / 6.283, .2)).r - .3) + .25 * (texture2D(uNoise, vec2(a / 6.283 * 6., .6)).b - .5); vec3 f = uHor * mix(vec3(.13, .12, .05), vec3(.34, .27, .1), texture2D(uNoise, vec2(a, r.y * 2.)).g); c = mix(c, f, uBand * .82 * smoothstep(h, h - .22, r.y) * smoothstep(-.3, .02, r.y)); if (r.y < 0.) c = mix(c, uHor * vec3(.16, .115, .06), smoothstep(0., -.12, r.y)); }
      gl_FragColor = vec4(c, 1.); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}
