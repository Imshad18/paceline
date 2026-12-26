// ---------------------------------------------------------------- every texture is painted here, at load, in code
let MAXANISO = 8;
const newCanvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
function dataTex(data, w, h, srgb, wrap = true) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = MAXANISO; t.flipY = false; t.needsUpdate = true; return t;
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

/** outline of one leaf, tip toward -y, unit length */
function leafPath(c, kind, L) {
  c.beginPath();
  if (kind === 2) { // lobed
    const pts = [[0, .5], [.05, .3], [.34, .36], [.27, .2], [.5, .02], [.33, 0], [.36, -.2], [.16, -.12], [.12, -.3], [0, -.52]]; c.moveTo(0, .5 * L);
    for (const [x, y] of pts) c.lineTo(x * L, y * L); for (let i = pts.length - 1; i >= 0; i--) c.lineTo(-pts[i][0] * L, pts[i][1] * L);
  } else { const w = kind === 1 ? .36 : .27; c.moveTo(0, .5 * L); c.bezierCurveTo(w * 1.35 * L, .28 * L, w * 1.1 * L, -.22 * L, 0, -.52 * L); c.bezierCurveTo(-w * 1.1 * L, -.22 * L, -w * 1.35 * L, .28 * L, 0, .5 * L); }
  c.closePath();
}
function drawLeaf(c, x, y, L, rot, kind, h, s, l, flat = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(flat, 1); leafPath(c, kind, L);
  const g = c.createLinearGradient(-L * .3, 0, L * .3, 0); g.addColorStop(0, hsl(h, s, l * .8)); g.addColorStop(.49, hsl(h, s, l * 1.06)); g.addColorStop(.52, hsl(h, s, l * .86)); g.addColorStop(1, hsl(h + 4, s, l * 1.16)); c.fillStyle = g; c.fill();
  c.strokeStyle = hsl(h + 6, s * .7, Math.min(l * 1.45, 80), .75); c.lineWidth = Math.max(.6, L * .018); c.beginPath(); c.moveTo(0, .58 * L); c.lineTo(0, -.46 * L); c.stroke();
  c.lineWidth = Math.max(.35, L * .008); c.globalAlpha = .5; for (let k = -2; k < 4; k++) { const yy = k * .115 * L; c.beginPath(); c.moveTo(-.2 * L, yy - .09 * L); c.lineTo(0, yy); c.lineTo(.2 * L, yy - .09 * L); c.stroke(); }
  c.restore();
}
/** height canvas -> tangent normals; packs roughness in b and height in a */
function normalsFrom(hc, w, h, strength, rough, wrap = true) {
  const s = hc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, H = new Float32Array(w * h); for (let i = 0; i < w * h; i++) H[i] = s[i * 4] / 255;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) { const yu = (y ? y - 1 : wrap ? h - 1 : 0) * w, yd = (y < h - 1 ? y + 1 : wrap ? 0 : y) * w, yo = y * w; for (let x = 0; x < w; x++) { const xl = x ? x - 1 : wrap ? w - 1 : 0, xr = x < w - 1 ? x + 1 : wrap ? 0 : x; let nx = (H[yo + xl] - H[yo + xr]) * strength, ny = (H[yu + x] - H[yd + x]) * strength; const k = 1 / Math.hypot(nx, ny, 1), o = (yo + x) * 4; out[o] = (nx * k * .5 + .5) * 255; out[o + 1] = (ny * k * .5 + .5) * 255; out[o + 2] = rough(H[yo + x]) * 255; out[o + 3] = H[yo + x] * 255; } }
  return out;
}
/** stamp wrapped so the sheet tiles */
const wrapped = (S, x, y, m, f) => { for (const ox of x < m ? [0, S] : x > S - m ? [0, -S] : [0]) for (const oy of y < m ? [0, S] : y > S - m ? [0, -S] : [0]) f(x + ox, y + oy); };

const autumn = r => { const k = r(); return k < .32 ? [26 + r() * 10, 42 + r() * 22, 20 + r() * 14] : k < .56 ? [33 + r() * 10, 55 + r() * 22, 28 + r() * 16] : k < .76 ? [16 + r() * 9, 50 + r() * 22, 20 + r() * 12] : k < .9 ? [30, 18 + r() * 14, 24 + r() * 18] : [44 + r() * 8, 58 + r() * 14, 38 + r() * 12]; };

function litterTex(S) {
  const r = rng(11), [a, c] = newCanvas(S), [hb, d] = newCanvas(S); c.fillStyle = '#2a1c11'; c.fillRect(0, 0, S, S); d.fillStyle = '#101010'; d.fillRect(0, 0, S, S);
  const px = S / 2.6, N = 2600;
  for (let i = 0; i < 700; i++) { const x = r() * S, y = r() * S, L = (.04 + r() * .12) * px, q = r() * TAU, w = Math.max(1, .004 * px); wrapped(S, x, y, L, (X, Y) => { c.strokeStyle = hsl(26, 25, 14 + r() * 14); c.lineWidth = w; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(q) * L, Y + Math.sin(q) * L); c.stroke(); d.strokeStyle = '#444'; d.lineWidth = w; d.beginPath(); d.moveTo(X, Y); d.lineTo(X + Math.cos(q) * L, Y + Math.sin(q) * L); d.stroke(); }); }
  for (let i = 0; i < N; i++) {
    const k = i / N, x = r() * S, y = r() * S, L = (.055 + r() * .06) * px, rot = r() * TAU, kind = r() < .5 ? 0 : r() < .6 ? 1 : 2, [h, s, l] = autumn(r), f = .5 + r() * .5, dim = .5 + .55 * k, lv = 40 + 175 * k, tilt = (r() - .5) * 75;
    wrapped(S, x, y, L, (X, Y) => {
      c.save(); c.globalAlpha = .42; c.translate(X + L * .06, Y + L * .08); c.rotate(rot); c.scale(f * 1.08, 1.08); leafPath(c, kind, L); c.fillStyle = '#0a0603'; c.fill(); c.restore(); drawLeaf(c, X, Y, L, rot, kind, h, s, l * dim, f);
      d.save(); d.translate(X, Y); d.rotate(rot); d.scale(f, 1); leafPath(d, kind, L); const g = d.createLinearGradient(-L * .3, 0, L * .3, 0), q = v => { v = clamp(v, 0, 255) | 0; return `rgb(${v},${v},${v})`; }; g.addColorStop(0, q(lv + tilt)); g.addColorStop(.5, q(lv - 20)); g.addColorStop(1, q(lv - tilt * .4 + 14)); d.fillStyle = g; d.fill(); d.restore();
    });
  }
  return [dataTex(new Uint8Array(c.getImageData(0, 0, S, S).data.buffer), S, S, true), dataTex(normalsFrom(hb, S, S, 3.2 * S / 1024, h => .62 + .25 * (1 - h)), S, S, false)];
}
function dirtTex(S) {
  const r = rng(23), [a, c] = newCanvas(S), [hb, d] = newCanvas(S), I = c.createImageData(S, S), J = d.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, n = fbm(u * 6, v * 6, 5, 6), m = noise(u * 90, v * 90, 90), g = noise(u * 230 % 230, v * 230, 230), h = clamp(.42 + n * .7 + m * .16 + g * .1), o = (y * S + x) * 4, t = clamp(.5 + n * 1.3 + g * .22); I.data[o] = lerp(74, 142, t); I.data[o + 1] = lerp(54, 110, t); I.data[o + 2] = lerp(36, 76, t); I.data[o + 3] = 255; J.data[o] = J.data[o + 1] = J.data[o + 2] = h * 170; J.data[o + 3] = 255; }
  c.putImageData(I, 0, 0); d.putImageData(J, 0, 0); const px = S / 3;
  for (let i = 0; i < 3400; i++) { const x = r() * S, y = r() * S, R = (.002 + r() ** 4 * .02) * px, q = r() * TAU, e = .6 + r() * .4, l = 26 + r() * 32, sa = 8 + r() * 16; wrapped(S, x, y, R * 2, (X, Y) => { c.fillStyle = 'rgba(18,11,6,.45)'; c.beginPath(); c.ellipse(X + R * .25, Y + R * .35, R * 1.15, R * e * 1.15, q, 0, TAU); c.fill(); const g = c.createRadialGradient(X - R * .3, Y - R * .4, R * .1, X, Y, R); g.addColorStop(0, hsl(32, sa, l * 1.25)); g.addColorStop(1, hsl(28, sa, l * .75)); c.fillStyle = g; c.beginPath(); c.ellipse(X, Y, R, R * e, q, 0, TAU); c.fill(); const G = d.createRadialGradient(X, Y, 0, X, Y, R); G.addColorStop(0, '#fff'); G.addColorStop(.7, '#ccc'); G.addColorStop(1, '#777'); d.fillStyle = G; d.beginPath(); d.ellipse(X, Y, R, R * e, q, 0, TAU); d.fill(); }); }
  for (let i = 0; i < 260; i++) { const x = r() * S, y = r() * S, L = (.02 + r() * .05) * px, [h, s, l] = autumn(r); wrapped(S, x, y, L, (X, Y) => { drawLeaf(c, X, Y, L, i, 0, h, s * .7, l * .9, .4 + r() * .4); }); }
  return [dataTex(new Uint8Array(c.getImageData(0, 0, S, S).data.buffer), S, S, true), dataTex(normalsFrom(hb, S, S, 3.4 * S / 1024, h => .84 - .1 * h), S, S, false)];
}
function mossTex(S) {
  const r = rng(31), [a, c] = newCanvas(S), [hb, d] = newCanvas(S); c.fillStyle = '#1d2410'; c.fillRect(0, 0, S, S); d.fillStyle = '#1a1a1a'; d.fillRect(0, 0, S, S);
  for (let i = 0; i < 15000; i++) { const x = r() * S, y = r() * S, k = i / 15000, cl = .5 + .9 * noise(x / S * 9, y / S * 9, 9), L = (.008 + r() * .018) * S, q = r() * TAU; const l = (12 + 20 * k) * (.7 + cl * .6), lv = clamp((60 + 150 * k) * (.6 + cl * .7), 0, 255) | 0; wrapped(S, x, y, L, (X, Y) => { c.strokeStyle = hsl(66 + r() * 22, 42 + r() * 20, l); c.lineWidth = S * .0024; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(q) * L * .6, Y + Math.sin(q) * L * .4, X + Math.cos(q) * L, Y + Math.sin(q) * L); c.stroke(); d.strokeStyle = `rgb(${lv},${lv},${lv})`; d.lineWidth = S * .0024; d.beginPath(); d.moveTo(X, Y); d.lineTo(X + Math.cos(q) * L, Y + Math.sin(q) * L); d.stroke(); }); }
  return [dataTex(new Uint8Array(c.getImageData(0, 0, S, S).data.buffer), S, S, true), dataTex(normalsFrom(hb, S, S, 2.6 * S / 1024, () => .9), S, S, false)];
}
function barkTex(W, birch) {
  const H = W * 2, [a, c] = newCanvas(W, H), [hb, d] = newCanvas(W, H), I = c.createImageData(W, H), J = d.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, o = (y * W + x) * 4; let h, R, G, B;
    if (birch) {
      const n = fbm(u * 4, v * 4, 4, 4), pat = sstep(.12, .3, noise(u * 3 + n, v * 5 + 7, 5) * .9 + fbm(u * 12, v * 12, 3, 12) * .5), ln = sstep(.34, .5, noise(u * 7, v * 74, 74)) * .85, k = Math.max(pat, ln); h = .7 - k * .5 + n * .2; const w = .82 + n * .25; R = lerp(214 * w, 44, k); G = lerp(203 * w, 36, k); B = lerp(184 * w, 30, k);
    } else {
      const wx = fbm(u * 5, v * 6, 3, 30) * .35, r1 = 1 - Math.abs(noise(u * 11 + wx * 5, v * 5 + 3, 55)) * 2.4, r2 = 1 - Math.abs(noise(u * 23 + wx * 7, v * 15, 115)) * 2, fine = fbm(u * 40, v * 60, 3, 40);
      h = clamp(.95 - Math.pow(clamp(r1), 3) * .75 - Math.pow(clamp(r2), 4) * .28 + fine * .3); const t = clamp(h + fbm(u * 3, v * 3 + 9, 3, 3) * .5); R = lerp(30, 128, t); G = lerp(22, 106, t); B = lerp(16, 84, t);
    }
    I.data[o] = R; I.data[o + 1] = G; I.data[o + 2] = B; I.data[o + 3] = 255; J.data[o] = J.data[o + 1] = J.data[o + 2] = clamp(h) * 255; J.data[o + 3] = 255;
  }
  d.putImageData(J, 0, 0); return [dataTex(new Uint8Array(I.data.buffer), W, H, true), dataTex(normalsFrom(hb, W, H, (birch ? 2 : 6) * W / 512, h => birch ? .62 : .93 - .12 * h), W, H, false)];
}
/** cut-out sheet: paints colour + matching normals, then bleeds colour under the transparent area */
function cutout(W, H, paint, fallback) {
  const [a, c] = newCanvas(W, H), [b, n] = newCanvas(W, H); n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, W, H); paint(c, n);
  const D = c.getImageData(0, 0, W, H).data, out = new Uint8Array(D.length); for (let i = 0; i < D.length; i += 4) { if (D[i + 3] < 8) { out[i] = fallback[0]; out[i + 1] = fallback[1]; out[i + 2] = fallback[2]; out[i + 3] = 0; } else { out[i] = D[i]; out[i + 1] = D[i + 1]; out[i + 2] = D[i + 2]; out[i + 3] = D[i + 3]; } }
  const m = dataTex(out, W, H, true, false), N = dataTex(new Uint8Array(n.getImageData(0, 0, W, H).data.buffer), W, H, false, false); return [m, N];
}
const nrmCss = (x, y) => { const k = 1 / Math.hypot(x, y, 1); return `rgb(${(x * k * .5 + .5) * 255 | 0},${(y * k * .5 + .5) * 255 | 0},${(k * .5 + .5) * 255 | 0})`; };
function leafBoth(c, n, r, x, y, L, rot, kind, h, s, l) { const f = .55 + r() * .45; drawLeaf(c, x, y, L, rot, kind, h, s, l, f); n.save(); n.translate(x, y); n.rotate(rot); n.scale(f, 1); leafPath(n, kind, L); n.fillStyle = nrmCss((r() - .5) * 1.5, (r() - .5) * 1.5); n.fill(); n.restore(); }

// a leafy branch end. painted pale so each tree can tint it
function sprayTex(S, kind) {
  return cutout(S, S, (c, n) => {
    const r = rng(41 + kind); c.lineCap = 'round'; const twig = (x, y, a, L, w, dep) => { const X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L; c.strokeStyle = '#4a3a28'; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + X) / 2 + (r() - .5) * L * .15, (y + Y) / 2, X, Y); c.stroke(); const K = dep ? 7 : 6; for (let i = 1; i <= K; i++) { const t = i / K, px = lerp(x, X, t), py = lerp(y, Y, t), sd = i % 2 ? 1 : -1; if (dep) twig(px, py, a + sd * (.5 + r() * .5), L * (.55 - .24 * t) * (.8 + r() * .4), w * .5, dep - 1); else for (let k = 0; k < 2; k++) leaves.push([px, py, a + (k ? -1 : 1) * (.5 + r() * .7)]); } leaves.push([X, Y, a]); }, leaves = [];
    twig(S * .5, S * .985, -Math.PI / 2 + .04, S * .62, S * .011, 1); twig(S * .5, S * .8, -Math.PI / 2 - .75, S * .4, S * .007, 1); twig(S * .5, S * .75, -Math.PI / 2 + .75, S * .4, S * .007, 1); leaves.sort(() => r() - .5);
    leaves.forEach(([x, y, a], i) => { const L = S * (kind === 1 ? .062 : .088) * (.7 + r() * .55), t = i / leaves.length, x2 = clamp(x + Math.cos(a) * L * .55, L * .5, S - L * .5), y2 = clamp(y + Math.sin(a) * L * .55, L * .5, S); leafBoth(c, n, r, x2, y2, L, a + Math.PI / 2 + (r() - .5) * .5, kind, 44 + r() * 16, 40 + r() * 28, (48 + r() * 22) * (.68 + .4 * t)); });
  }, [120, 100, 44]);
}
// a whole mass of crown, for trees further off
function clumpTex(S) {
  return cutout(S, S, (c, n) => {
    const r = rng(77); for (let i = 0; i < 26; i++) { const a = r() * TAU, R = Math.sqrt(r()) * S * .4; c.strokeStyle = '#3d2f20'; c.lineWidth = S * .003; c.beginPath(); c.moveTo(S / 2, S / 2); c.lineTo(S / 2 + Math.cos(a) * R, S / 2 + Math.sin(a) * R); c.stroke(); }
    const blobs = [...Array(36)].map(() => { const a = r() * TAU, R = Math.sqrt(r()) * S * .41; return [S / 2 + Math.cos(a) * R, S / 2 + Math.sin(a) * R, S * (.03 + r() * .075)]; }); const N = 1750;
    for (let i = 0; i < N; i++) { const b = blobs[r() * 36 | 0], a = r() * TAU, R = (r() < .16 ? 1.7 : 1) * Math.sqrt(r()) * b[2], x = b[0] + Math.cos(a) * R, y = b[1] + Math.sin(a) * R * .8, L = S * (.017 + r() * .015), sh = clamp(.62 + .4 * i / N - (y - b[1]) / b[2] * .2, .3, 1.1); leafBoth(c, n, r, clamp(x, L, S - L), clamp(y, L, S - L), L, r() * TAU, 0, 42 + r() * 18, 38 + r() * 30, (46 + r() * 24) * sh); }
  }, [112, 94, 42]);
}
function needleTex(S) {
  return cutout(S, S, (c, n) => {
    const r = rng(53), tw = (x, y, a, L, w, dep) => { const X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L; const K = Math.max(8, L / (S * .0042) | 0); for (let i = 0; i <= K; i++) { const t = i / K, px = lerp(x, X, t), py = lerp(y, Y, t); for (const s of [-1, 1]) { const q = a + s * (.7 + r() * .55), NL = S * .024 * (1 - t * .4) * (.75 + r() * .5); c.strokeStyle = hsl(74 + r() * 30, 26 + r() * 18, 20 + r() * 24 + t * 10); c.lineWidth = Math.max(1, S * .0022); c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(q) * NL, py + Math.sin(q) * NL); c.stroke(); n.strokeStyle = nrmCss(Math.cos(q) * .7 + (r() - .5) * .5, Math.sin(q) * .7); n.lineWidth = Math.max(1.4, S * .003); n.beginPath(); n.moveTo(px, py); n.lineTo(px + Math.cos(q) * NL, py + Math.sin(q) * NL); n.stroke(); } } c.strokeStyle = '#4b3a27'; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); if (dep) { const M = 10; for (let i = 1; i < M; i++) { const t = i / M; tw(lerp(x, X, t), lerp(y, Y, t), a + (i % 2 ? 1 : -1) * (.75 + r() * .25), L * (.52 * (1 - t * .72)), w * .5, dep - 1); } } };
    tw(S * .5, S * .99, -Math.PI / 2, S * .9, S * .009, 1); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) tw(S * .5, S * (.88 - i * .15), -Math.PI / 2 + s * (.95 - i * .05), S * (.44 - i * .062), S * .005, 1);
  }, [58, 62, 34]);
}
function farSpruceTex(W) {
  const H = W * 2; return cutout(W, H, (c, n) => { const r = rng(59); c.fillStyle = '#33271b'; c.fillRect(W * .488, H * .04, W * .024, H * .96); const T = 62; for (let i = T; i >= 0; i--) { const t = i / T, y = H * (.02 + t * .84), w = W * (.03 + .43 * Math.pow(t, .8)) * (.7 + r() * .4); for (let k = 0; k < 34; k++) { const s = r() < .5 ? -1 : 1, q = r(), x = W / 2 + s * q * w, yy = y + q * q * H * .035 + (r() - .5) * H * .012; for (let j = 0; j < 5; j++) { c.strokeStyle = hsl(76 + r() * 26, 24 + r() * 14, 12 + r() * 20 + q * 8); c.lineWidth = W * .006; c.beginPath(); c.moveTo(x, yy); const X = x + s * W * .02 * r() + (r() - .5) * W * .02, Y = yy + H * (.006 + r() * .018); c.lineTo(X, Y); c.stroke(); n.strokeStyle = nrmCss(s * q * .8, .3 - r() * .6); n.lineWidth = W * .008; n.beginPath(); n.moveTo(x, yy); n.lineTo(X, Y); n.stroke(); } } } }, [42, 46, 26]);
}
function frondTex(S) {
  const W = S / 2; return cutout(W, S, (c, n) => { const r = rng(61); const K = 34; for (let i = 0; i < K; i++) { const t = i / K, y = S * (.97 - t * .94), L = W * .47 * Math.sin(Math.PI * Math.pow(.12 + t * .88, .72)) * (1 - t * .25) + W * .015; for (const s of [-1, 1]) { const M = 13; for (let k = 0; k < M; k++) { const q = k / M, x = W / 2 + s * L * q, yy = y - q * q * L * .28 - q * L * .22, l = S * .021 * (1 - q * .72) * (1 - t * .3); for (const u of [-1, 1]) { c.save(); c.translate(x, yy); c.rotate(s * .32 + (u > 0 ? Math.PI : 0) + s * .3 * u); c.fillStyle = hsl(70 + r() * 16, 44 + r() * 14, 30 + r() * 20 + q * 8); c.beginPath(); c.ellipse(0, -l * .5, l * .3, l * .62, 0, 0, TAU); c.fill(); c.restore(); n.save(); n.translate(x, yy); n.rotate(s * .32 + (u > 0 ? Math.PI : 0)); n.fillStyle = nrmCss(s * .3 + (r() - .5) * .4, u * .5); n.beginPath(); n.ellipse(0, -l * .5, l * .34, l * .66, 0, 0, TAU); n.fill(); n.restore(); } } c.strokeStyle = hsl(64, 34, 32); c.lineWidth = W * .006; c.beginPath(); c.moveTo(W / 2, y); c.quadraticCurveTo(W / 2 + s * L * .5, y - L * .2, W / 2 + s * L * .95, y - L * .48); c.stroke(); } } c.strokeStyle = hsl(48, 38, 34); c.lineWidth = W * .016; c.beginPath(); c.moveTo(W / 2, S); c.lineTo(W / 2, S * .03); c.stroke(); }, [82, 88, 34]);
}
function grassTex(S) {
  return cutout(S, S, (c, n) => { const r = rng(67); for (let i = 0; i < 46; i++) { const x = S * (.3 + r() * .4), h = S * (.25 + .72 * r() ** 1.4), bend = (x / S - .5) * S * .7 + (r() - .5) * S * .35, w = S * (.006 + r() * .007), hue = r() < .5 ? 40 + r() * 10 : 56 + r() * 18, X = clamp(x + bend, 4, S - 4), Y = S - h; const g = c.createLinearGradient(0, S, 0, Y); g.addColorStop(0, hsl(hue, 30, 14)); g.addColorStop(1, hsl(hue, 40, 40 + r() * 22)); for (const [q, f] of [[c, g], [n, nrmCss((r() - .5) * 1.6, 0)]]) { q.fillStyle = f; q.beginPath(); q.moveTo(x - w, S); q.quadraticCurveTo(x - w + bend * .15, S - h * .6, X, Y); q.quadraticCurveTo(x + w + bend * .15, S - h * .6, x + w, S); q.fill(); } } }, [84, 82, 38]);
}
function looseLeafTex(S) { // 2x2 sheet of single leaves
  return cutout(S, S, (c, n) => { const r = rng(71), h = S / 2; [[0, 32, 58, 46], [2, 24, 66, 44], [1, 44, 66, 52], [0, 22, 38, 36]].forEach(([k, H, s, l], i) => { const x = (i % 2 + .5) * h, y = ((i >> 1) + .5) * h; drawLeaf(c, x, y, h * .88, 0, k, H, s, l); for (let q = 0; q < 24; q++) { c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = .3; c.fillStyle = hsl(18, 40, 16); c.beginPath(); c.arc(x + (r() - .5) * h * .5, y + (r() - .5) * h * .8, r() * h * .03, 0, TAU); c.fill(); c.restore(); } n.save(); n.translate(x, y); for (const s of [-1, 1]) { n.fillStyle = nrmCss(s * .5, 0); n.fillRect(s > 0 ? 0 : -h / 2, -h / 2, h / 2, h); } n.restore(); }); }, [110, 74, 34]);
}
function noiseTex() { const S = 256, d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (y * S + x) * 4, u = x / S, v = y / S; d[o] = clamp(.5 + fbm(u * 8, v * 8, 4, 8) * 1.15) * 255; d[o + 1] = clamp(.5 + fbm(u * 16 + 5, v * 16 + 5, 3, 16) * 1.15) * 255; d[o + 2] = clamp(.5 + fbm(u * 32 + 9, v * 32, 3, 32) * 1.15) * 255; d[o + 3] = clamp(.5 + noise(u * 64, v * 64, 64)) * 255; } return dataTex(d, S, S, false); }
