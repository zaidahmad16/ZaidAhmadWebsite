#!/usr/bin/env node
/* hall-light.cjs   works out the light in the throne room of the Pokémon battle and writes static/images/pb/light.png.
   Run it after changing the shape of the hall in static/js/pb/mesh.js. It takes a few seconds and has nothing to install.

   Light falls in through the hole in the wall, lands on the stone and bounces on from there. Doing that sixty times a second is
   too much for a graphics chip, so it's done once here. The picture has one pixel for every corner of the model. Red is light
   straight from the hole, green is what bounces off the stone, and blue is how open the spot is.

   The two still pictures for computers without a graphics chip, hall-day.webp and hall-night.webp, are photos of the hall
   itself. When its shape changes, take them again in a browser. */
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), os = require('os'), path = require('path'), zlib = require('zlib'), fs = require('fs');
global.window = global; require('../static/js/pb/art.js'); require('../static/js/pb/mesh.js');
const A = PB.art, M = PB.mesh, OUT = process.argv[2] || path.join(__dirname, '../static/images/pb/light.png');
const RAYS = +(process.env.RAYS || 160), SKY = +(process.env.SKY || 90), SUN = (() => { const v = [-0.17, 0.43, -1], l = Math.hypot(...v); return v.map(x => x / l); })();

function scene() {
  const m = M.build(), n = m.occ.length, tri = new Float64Array(n * 2 * 9), own = new Int32Array(n * 2);
  m.occ.forEach((q, i) => { [[0, 1, 2], [0, 2, 3]].forEach((t, k) => { t.forEach((c, j) => { tri.set(q[c], (i * 2 + k) * 9 + j * 3); }); own[i * 2 + k] = i; }); });
  // a tree of boxes, so that a ray only looks at the few surfaces near it
  const N = n * 2, ids = Array.from({ length: N }, (_, i) => i), cen = i => [0, 1, 2].map(a => (tri[i * 9 + a] + tri[i * 9 + 3 + a] + tri[i * 9 + 6 + a]) / 3), C = ids.map(cen), box = [], kid = [], list = [];
  (function split(a) {
    const me = box.length / 6, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of a) for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) { const x = tri[i * 9 + v * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
    box.push(...lo.map(v => v - 1e-4), ...hi.map(v => v + 1e-4)); kid.push(0, 0);
    if (a.length <= 4) { kid[me * 2] = -(list.length + 1); kid[me * 2 + 1] = a.length; list.push(...a); return me; }
    const ax = [0, 1, 2].sort((p, q) => (hi[q] - lo[q]) - (hi[p] - lo[p]))[0], s = a.slice().sort((p, q) => C[p][ax] - C[q][ax]), h = s.length >> 1;
    const l = split(s.slice(0, h)), r = split(s.slice(h)); kid[me * 2] = l; kid[me * 2 + 1] = r; return me;
  })(ids);
  return { m, tri, own, box: new Float64Array(box), kid: new Int32Array(kid), list: new Int32Array(list) };
}
const stack = new Int32Array(128), hit = { t: 0, tri: -1, u: 0, v: 0 };
function cast(S, ox, oy, oz, dx, dy, dz, far, any) {
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz, { box, kid, list, tri } = S; let sp = 0, best = far, who = -1, bu = 0, bv = 0; stack[sp++] = 0;
  while (sp) {
    const n = stack[--sp], b = n * 6; let t0 = (box[b] - ox) * ix, t1 = (box[b + 3] - ox) * ix, lo = Math.min(t0, t1), hi = Math.max(t0, t1); t0 = (box[b + 1] - oy) * iy; t1 = (box[b + 4] - oy) * iy; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); t0 = (box[b + 2] - oz) * iz; t1 = (box[b + 5] - oz) * iz; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
    if (hi < Math.max(lo, 0) || lo > best) continue;
    const l = kid[n * 2], r = kid[n * 2 + 1]; if (l >= 0) { stack[sp++] = l; stack[sp++] = r; continue; }
    for (let k = 0; k < r; k++) {
      const id = list[-l - 1 + k], o = id * 9, ax = tri[o], ay = tri[o + 1], az = tri[o + 2], e1x = tri[o + 3] - ax, e1y = tri[o + 4] - ay, e1z = tri[o + 5] - az, e2x = tri[o + 6] - ax, e2y = tri[o + 7] - ay, e2z = tri[o + 8] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-10) continue; const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t > 1e-3 && t < best) { best = t; who = id; bu = u; bv = v; if (any) return true; }
    }
  }
  if (any) return false; hit.t = best; hit.tri = who; hit.u = bu; hit.v = bv; return who >= 0;
}
const vdc = (i, b) => { let r = 0, f = 1; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
// points spread over the hole
const holes = []; for (let i = 1; holes.length < SKY; i++) { const x = M.HOLE.x - 4.2 + vdc(i, 2) * 8.4, y = M.DAIS + vdc(i, 3) * 7.4; if (M.inHole(x, y, -0.1)) holes.push([x, y, M.FAR - 0.6]); }

if (!isMainThread) {
  const S = scene(), { from, to, dir, sun, open, at, uv, far } = workerData, m = S.m, D = new Float32Array(dir), Su = new Float32Array(sun), O = new Float32Array(open), H = new Int32Array(at), U = new Float32Array(uv);
  const area = 38 / SKY;
  const cx = new Float32Array(m.pos.length); m.occ.forEach(q => { const n = (q[7] + 1) * (q[8] + 1), c = [0, 0, 0]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[k] += m.pos[(q[6] + i) * 3 + k] / n; for (let i = 0; i < n; i++) cx.set(c, (q[6] + i) * 3); });
  for (let i = from; i < to; i++) {
    const nx = m.nor[i * 3], ny = m.nor[i * 3 + 1], nz = m.nor[i * 3 + 2]; let px = m.pos[i * 3], py = m.pos[i * 3 + 1], pz = m.pos[i * 3 + 2];
    const tx0 = cx[i * 3] - px, ty0 = cx[i * 3 + 1] - py, tz0 = cx[i * 3 + 2] - pz, tl = Math.hypot(tx0, ty0, tz0) || 1, inn = Math.min(0.09, tl * 0.3) / tl; px += tx0 * inn + nx * 0.03; py += ty0 * inn + ny * 0.03; pz += tz0 * inn + nz * 0.03;
    let e = 0; for (const h of holes) { const dx = h[0] - px, dy = h[1] - py, dz = h[2] - pz, r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2), c = (dx * nx + dy * ny + dz * nz) / r, l = -dz / r; if (c <= 0 || l <= 0) continue; if (!cast(S, px, py, pz, dx / r, dy / r, dz / r, r, true)) e += c * l / (r2 + 0.4) * area; }
    D[i] = e;
    const s = SUN[0] * nx + SUN[1] * ny + SUN[2] * nz; if (s > 0) { const k = (M.FAR - pz) / SUN[2]; if (M.inHole(px + SUN[0] * k, py + SUN[1] * k, 0) && !cast(S, px, py, pz, SUN[0], SUN[1], SUN[2], 60, true)) Su[i] = s; }
    const hy = Math.abs(ny) < 0.9 ? [0, 1, 0] : [1, 0, 0]; let ax = hy[1] * nz - hy[2] * ny, ay = hy[2] * nx - hy[0] * nz, az = hy[0] * ny - hy[1] * nx; const al = Math.hypot(ax, ay, az); ax /= al; ay /= al; az /= al; const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
    let o = 0; const turn = (i * 0.61803) % 1; for (let k = 0; k < RAYS; k++) { const u = (k + 0.5) / RAYS, v = (vdc(k + 1, 2) + turn) % 1, r = Math.sqrt(u), th = v * Math.PI * 2, a = r * Math.cos(th), b = r * Math.sin(th), c = Math.sqrt(1 - u), dx = ax * a + bx * b + nx * c, dy = ay * a + by * b + ny * c, dz = az * a + bz * b + nz * c;
      const j = i * RAYS + k; if (cast(S, px, py, pz, dx, dy, dz, 60, false)) { const t = hit.tri, first = !(t & 1); let u1 = hit.u, v1 = hit.v; H[j] = S.own[t]; U[j * 2] = first ? u1 + v1 : u1; U[j * 2 + 1] = first ? v1 : u1 + v1; o += 1 - Math.exp(-hit.t / 3.2); } else { H[j] = -1; o += 1; } }
    O[i] = o / RAYS;
  }
  parentPort.postMessage('done'); return;
}

// writes the pixels as a PNG
function crc(b) { let c, r = ~0; for (let i = 0; i < b.length; i++) { c = (r ^ b[i]) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; r = (r >>> 8) ^ c; } return (~r) >>> 0; }
function chunk(t, d) { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }
const png = (w, h, rgba) => { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); };

(async () => {
  const t0 = Date.now(), m = M.build(), V = m.pos.length / 3, sab = n => new SharedArrayBuffer(n * 4), dir = sab(V), sun = sab(V), open = sab(V), at = sab(V * RAYS), uv = sab(V * RAYS * 2), W = Math.max(2, Math.min(8, os.cpus().length - 3)), step = Math.ceil(V / (W * 6));
  const jobs = []; for (let i = 0; i < V; i += step) jobs.push([i, Math.min(V, i + step)]);
  await Promise.all(Array.from({ length: W }, async () => { while (jobs.length) { const [from, to] = jobs.shift(); await new Promise((r, j) => { const w = new Worker(__filename, { workerData: { from, to, dir, sun, open, at, uv } }); w.on('message', () => { w.terminate(); r(); }); w.on('error', j); }); } }));
  const D = new Float32Array(dir), Su = new Float32Array(sun), O = new Float32Array(open), H = new Int32Array(at), U = new Float32Array(uv), art = A.make(), L = A.names.map((_, i) => { let s = 0, n = 0; const z = A.size * A.size; for (let p = 0; p < z; p++) { const k = (i * z + p) * 4; if (art[k + 3]) { s += Math.pow((art[k] * 0.3 + art[k + 1] * 0.6 + art[k + 2] * 0.1) / 255, 2.2); n++; } } return s / n; });
  let B = new Float32Array(V);
  for (let pass = 0; pass < 4; pass++) { const X = new Float32Array(V); for (let i = 0; i < V; i++) { let s = 0; for (let k = 0; k < RAYS; k++) { const j = i * RAYS + k, q = H[j]; if (q < 0) continue; const o = m.occ[q], b = o[6], nu = o[7], nv = o[8], u = U[j * 2] * nu, v = U[j * 2 + 1] * nv, x = Math.min(nu - 1, u | 0), y = Math.min(nv - 1, v | 0), fu = u - x, fv = v - y, c = b + y * (nu + 1) + x, g = p => D[p] + Su[p] * 1.1 + B[p]; s += L[o[5]] * ((g(c) * (1 - fu) + g(c + 1) * fu) * (1 - fv) + (g(c + nu + 1) * (1 - fu) + g(c + nu + 2) * fu) * fv); } X[i] = s / RAYS; } B = X; }
  const pct = (a, p) => { const s = Float32Array.from(a).sort(); return +s[Math.floor(p * (s.length - 1))].toFixed(3); };
  console.log('verts', V, 'direct', pct(D, 0.5), pct(D, 0.95), pct(D, 1), 'bounce', pct(B, 0.5), pct(B, 0.95), pct(B, 1), 'open', pct(O, 0.05), pct(O, 0.5), pct(O, 1), 'ms', Date.now() - t0);
  const w = 160, h = Math.ceil(V / w), px = new Uint8Array(w * h * 4).fill(255), enc = v => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255);
  for (let i = 0; i < V; i++) { px[i * 4] = enc(D[i] / 4); px[i * 4 + 1] = enc(B[i] / 2); px[i * 4 + 2] = enc(O[i]); }
  fs.writeFileSync(OUT, png(w, h, px)); console.log(path.relative('.', OUT), fs.statSync(OUT).size, 'bytes');
})();
