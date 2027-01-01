/*
 * Curve shortening on unit squares and hexagons. A point {t, x, y} is local
 * to tile t. Pointers are [x, y] in the plane of the whole board.
 * make(fromComplex(complex)) uses active tile indices and a map from
 * "tile:side" to {t, s, f}, where f=1 identifies the two starting corners.
 * pen.close() returns {curve, sides} with cyclically reduced outgoing side
 * keys, or null if the stroke needs to continue.
 */
(function(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SurfaceLoops = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';

  const TAU = 2 * Math.PI;
  const RHO = 0.35;
  const H1 = 1 / 12;
  const STEP = 0.03;
  const key = (t, s) => t + ':' + s;
  const clamp = (x, max) => Math.min(max, Math.max(0, x));
  const mix = (a, b, u) => [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])];
  const angle = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);

  function fromComplex({ lattice, rows, cols, sideToEdge }) {
    const tiles = new Set();
    const first = new Map();
    const glue = new Map();
    for (const [id, { edge, sign }] of sideToEdge) {
      const [t, s] = id.split(':').map(Number);
      tiles.add(t);
      const other = first.get(edge);
      if (!other) {
        first.set(edge, { t, s, sign });
        continue;
      }
      const f = Number(sign === other.sign);
      glue.set(id, { t: other.t, s: other.s, f });
      glue.set(key(other.t, other.s), { t, s, f });
    }
    return { lattice, rows, cols, tiles: [...tiles].sort((a, b) => a - b), glue };
  }

  function coneDistance(r, s, h) {
    return h >= Math.PI ? r + s : Math.hypot(r - s * Math.cos(h), s * Math.sin(h));
  }

  // Flat cone distance, even when the metric used for shortening is smooth.
  function flat(beta, a, b) {
    return coneDistance(Math.hypot(...a) ** beta, Math.hypot(...b) ** beta, beta * Math.abs(angle(a, b)));
  }

  // A boundary star has polar coordinates [r, theta] with NO wrap at either
  // end. It can span a full turn or more, e.g. at the tip of a slit.
  function sectorDistance([r, a], [s, b]) {
    return coneDistance(r, s, Math.abs(b - a));
  }

  function sectorPoint(T, [r, a], [s, b], u) {
    if (r === 0) return [u * s, b];
    if (s === 0 || a === b) return [Math.max(0, r + u * (s - r)), a];
    const h = b - a;
    if (Math.abs(h) >= Math.PI) {
      // The shortest path consists of the two radii meeting at the corner.
      const d = u * (r + s) - r;
      return d < 0 ? [-d, a] : [d, b];
    }
    const x = (1 - u) * r + u * s * Math.cos(h);
    const y = u * s * Math.sin(h);
    return [Math.hypot(x, y), clamp(a + Math.atan2(y, x), T)];
  }

  function cap(T, boundary) {
    if (boundary) return { boundary: true };
    const b = T / TAU;
    const s = RHO ** (1 / b);
    const q = (b - 1) / (b + 1);
    return { boundary: false, b, s, k: q / (s * s), c: b * s ** (b - 1) * (1 - q) };
  }

  function midpoint({ b, s, k }, w, A, B) {
    if (b === 1) return mix(A, B, 0.5);
    const r = Math.hypot(...w);
    const ra = Math.hypot(...A);
    const rb = Math.hypot(...B);
    if (r >= s && ra >= s && rb >= s) {
      // Develop the cone, bisect the chord and map back to the disc.
      const h = b * angle(A, B);
      const lengthB = rb ** b;
      const x = (ra ** b + lengthB * Math.cos(h)) / 2;
      const y = lengthB * Math.sin(h) / 2;
      const radius = Math.hypot(x, y) ** (1 / b);
      const theta = Math.atan2(A[1], A[0]) + Math.atan2(y, x) / b;
      return [radius * Math.cos(theta), radius * Math.sin(theta)];
    }
    // In the disc and across the rim, add Gamma(w) * ((B - A)/2)^2 / 2
    // to the coordinate midpoint. Gamma is f times the conjugate of w.
    const f = r < s ? 2 * k / (1 - k * r * r) : (b - 1) / (r * r);
    const dx = (B[0] - A[0]) / 2;
    const dy = (B[1] - A[1]) / 2;
    const re = dx * dx - dy * dy;
    const im = 2 * dx * dy;
    return [
      (A[0] + B[0] + f * (w[0] * re + w[1] * im)) / 2,
      (A[1] + B[1] + f * (w[0] * im - w[1] * re)) / 2
    ];
  }

  function make({ lattice, rows, cols, tiles, glue }) {
    const m = lattice === 'hexagonal' ? 6 : 4;
    const H = m === 4 ? Math.PI / 2 : TAU / 3;
    // Side s starts at corner s. Hexagon coordinates are relative to the centre.
    const C = m === 4 ? [[1, 0], [1, 1], [0, 1], [0, 0]] :
      Array.from({ length: 6 }, (_, i) => {
        const a = (i - 0.5) * TAU / 6;
        return [Math.cos(a), Math.sin(a)];
      });
    const U = C.map(([x, y], i) => [C[(i + 1) % m][0] - x, C[(i + 1) % m][1] - y]);
    function origin(t) {
      const r = Math.floor(t / cols);
      const c = t % cols;
      return m === 4 ? [c, r] : [Math.sqrt(3) * (c + (r % 2) / 2), 1.5 * r];
    }

    // Offset shared ports in the orientation of the first side, then
    // transport that parameter to its partner. Cubic tangents meet the
    // sides normally, including on orientation-reversing seams.
    function strands(generators) {
      const ports = new Map();
      for (const {arcs} of generators) for (const a of arcs) {
        const id = key(a.index, a.toDir), opposite = inverse(id);
        const port = id < opposite ? id : opposite;
        if (!ports.has(port)) ports.set(port, []);
        ports.get(port).push({a, id, port});
      }
      const offsets = new Map();
      for (const entries of ports.values()) entries.forEach(({a,id,port}, i) => {
        const u = (i - (entries.length - 1) / 2) * Math.min(.13, .6 / entries.length);
        offsets.set(a, .5 + (id === port || glue.get(id).f ? u : -u));
      });
      const side = (s,u) => mix(C[s], C[(s+1)%m], u);
      return generators.map(({arcs}) => arcs.flatMap(({index:t,fromDir:a,toDir:b},i) => {
        const u = offsets.get(arcs.at(i-1));
        const start = side(a,glue.get(key(t,a)).f ? u : 1-u), end = side(b,offsets.get(arcs[i]));
        const length = Math.hypot(start[0]-end[0],start[1]-end[1]);
        const h = length * (Math.abs(a-b) === m/2 ? 1/3 : .39);
        const p = [start[0]-h*U[a][1],start[1]+h*U[a][0]];
        const q = [end[0]-h*U[b][1],end[1]+h*U[b][0]];
        const count = Math.ceil(length/H1);
        return Array.from({length:count}, (_,j) => {
          const s = j/count, r = 1-s;
          const coord = k => r*r*r*start[k]+3*s*r*r*p[k]+3*s*s*r*q[k]+s*s*s*end[k];
          return {t,x:coord(0),y:coord(1)};
        });
      }));
    }

    // Walk the incident corners in order. x=1 means we entered the wedge
    // along the preceding side, so its local angle runs backwards.
    const at = new Map();
    const corners = [];
    const V = [];
    const list = [];
    const caps = [];
    function star(t, c, x, boundary) {
      if (corners[t][c]) return;
      const v = V.length;
      const wedges = [];
      while (!corners[t][c]) {
        const wedge = { v, t, c, x, a: wedges.length * H };
        wedges.push(wedge);
        at.set(key(t, c), wedge);
        corners[t][c] = wedge;
        const s = x ? c : (c + m - 1) % m;
        const g = glue.get(key(t, s));
        if (!g) break;
        const first = g.f ? c === s : c !== s;
        t = g.t;
        c = first ? g.s : (g.s + 1) % m;
        x = first ? 0 : 1;
      }
      list.push(wedges);
      V.push(wedges.length * H);
      caps.push(cap(V[v], boundary));
    }

    // Begin every open star at a free end before walking the closed stars.
    for (const t of tiles) corners[t] = [];
    for (const t of tiles) {
      for (let s = 0; s < m; s++) {
        if (glue.has(key(t, s))) continue;
        star(t, s, 0, true);
        star(t, (s + 1) % m, 1, true);
      }
    }
    for (const t of tiles) {
      for (let c = 0; c < m; c++) star(t, c, 0, false);
    }
    const cusps = V.map((T, v) => ({ v, a: T / Math.PI }))
      .filter(({ v, a }) => !caps[v].boundary && Math.abs(a - 2) > 1e-6)
      .sort((a, b) => b.a - a.a);

    // Closed stars use Cartesian disc coordinates w = r^(1/b) exp(i theta/b).
    function toW(p, c) {
      const { v, a, x } = corners[p.t][c];
      const dx = p.x - C[c][0];
      const dy = p.y - C[c][1];
      const u = U[c];
      const h = clamp(Math.atan2(u[0] * dy - u[1] * dx, u[0] * dx + u[1] * dy), H);
      const theta = a + (x ? H - h : h);
      const r = Math.hypot(dx, dy);
      if (caps[v].boundary) return [r, theta];
      const b = caps[v].b;
      const radius = r ** (1 / b);
      return [radius * Math.cos(theta / b), radius * Math.sin(theta / b)];
    }

    function fromW(v, w) {
      const { boundary, b } = caps[v];
      const r = boundary ? w[0] : Math.hypot(...w) ** b;
      let h = boundary ? clamp(w[1], V[v]) : Math.atan2(w[1], w[0]) * b;
      if (h < 0) h += V[v];
      const wedges = list[v];
      const { t, c, a, x } = wedges[Math.min(wedges.length - 1, Math.floor(h / H))];
      const q = x ? H - (h - a) : h - a;
      const dx = r * Math.cos(q);
      const dy = r * Math.sin(q);
      const u = U[c];
      return { t, x: C[c][0] + u[0] * dx - u[1] * dy, y: C[c][1] + u[1] * dx + u[0] * dy };
    }

    function near(p) {
      let best = 0;
      let min = Infinity;
      for (let c = 0; c < m; c++) {
        const d = (p.x - C[c][0]) ** 2 + (p.y - C[c][1]) ** 2;
        if (d < min) {
          best = c;
          min = d;
        }
      }
      return best;
    }

    function chart(p) {
      const c = near(p);
      return { v: corners[p.t][c].v, w: toW(p, c) };
    }

    // The same tile can occur several times in one star. Choose the copy
    // closest on the original cone, before smoothing or changing angles.
    function lift(v, w, p) {
      const { boundary, b } = caps[v];
      const wedges = corners[p.t];
      let best = null;
      let min;
      for (let c = 0; c < m; c++) {
        if (wedges[c].v !== v) continue;
        const z = toW(p, c);
        // Most tiles occur just once, so no distance calculation is needed.
        if (!best) {
          best = z;
          continue;
        }
        min ??= boundary ? sectorDistance(w, best) : flat(b, w, best);
        const d = boundary ? sectorDistance(w, z) : flat(b, w, z);
        if (d < min) {
          best = z;
          min = d;
        }
      }
      if (!best) throw new Error('Loop point outside the vertex star');
      return best;
    }

    function scale(v, w) {
      const { boundary, b, s, k, c } = caps[v];
      if (boundary || b === 1) return 1;
      const r = Math.hypot(...w);
      return r < s ? c / (1 - k * r * r) : b * r ** (b - 1);
    }

    function step(p, a, b, omega) {
      const { v, w } = chart(p);
      const A = lift(v, w, a);
      const B = lift(v, w, b);
      if (caps[v].boundary) {
        const mid = sectorPoint(V[v], A, B, 0.5);
        return fromW(v, sectorPoint(V[v], w, mid, omega));
      }
      return fromW(v, mix(w, midpoint(caps[v], w, A, B), omega));
    }

    function sub(p, q, count) {
      const { v, w } = chart(p);
      const z = lift(v, w, q);
      return Array.from({ length: count + 1 }, (_, i) => ({
        v, w: caps[v].boundary ? sectorPoint(V[v], w, z, i / count) : mix(w, z, i / count)
      }));
    }

    function dist(p, q) {
      const { v, w } = chart(p);
      const z = lift(v, w, q);
      if (caps[v].boundary) return sectorDistance(w, z);
      const d = Math.hypot(z[0] - w[0], z[1] - w[1]);
      if (caps[v].b === 1) return d;
      return d * (scale(v, mix(w, z, 0.25)) + scale(v, mix(w, z, 0.75))) / 2;
    }

    // A curve has a cyclic array p and a held index (-1 when released).
    function sweep({ p, held }, omega = 1) {
      let movement = 0;
      const n = p.length;
      for (let parity = 0; parity < 2; parity++) {
        for (let i = parity; i < n; i += 2) {
          if (i === held) continue;
          const old = p[i];
          const q = step(old, p[(i + n - 1) % n], p[(i + 1) % n], omega);
          movement = Math.max(movement, q.t === old.t ? Math.hypot(q.x - old.x, q.y - old.y) : dist(old, q));
          p[i] = q;
        }
      }
      return movement;
    }

    function split(curve, i) {
      const { p } = curve;
      const a = p[i];
      const b = p[(i + 1) % p.length];
      if (dist(a, b) <= 1.3 * H1) return false;
      const mid = sub(a, b, 2)[1];
      p.splice(i + 1, 0, fromW(mid.v, mid.w));
      if (curve.held > i) curve.held++;
      if (curve.mark > i) curve.mark++;
      return true;
    }

    function resample(curve) {
      const { p } = curve;
      for (let i = 0; i < p.length; i++) {
        if (split(curve, i)) i++;
      }
      for (let i = 0; i < p.length && p.length > 16; i++) {
        if (i === curve.held || i === curve.mark) continue;
        const a = p[(i + p.length - 1) % p.length];
        const b = p[(i + 1) % p.length];
        if (dist(a, p[i]) + dist(p[i], b) < 0.8 * H1) {
          p.splice(i, 1);
          if (curve.held > i) curve.held--;
          if (curve.mark > i) curve.mark--;
        }
      }
    }

    function local(curve) {
      const { p } = curve;
      if (curve.held < 0) return;
      split(curve, curve.held);
      split(curve, (curve.held + p.length - 1) % p.length);
      const n = p.length;
      for (let k = 1; k <= Math.min(10, n - 1); k++) {
        for (const dir of [1, -1]) {
          const i = (curve.held + dir * k + n) % n;
          p[i] = step(p[i], p[(i + n - 1) % n], p[(i + 1) % n], 1);
        }
      }
    }

    // Isometry [a,b,c,d,e,f] acts by (ax+by+e, cx+dy+f) in board coordinates.
    function apply(M, [x, y]) {
      return [M[0] * x + M[1] * y + M[4], M[2] * x + M[3] * y + M[5]];
    }

    function compose(A, B) {
      return [
        A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3],
        A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3],
        ...apply(A, [B[4], B[5]])
      ];
    }

    function crossing(t, s) {
      const g = glue.get(key(t, s));
      if (!g) return null;
      const [x, y] = origin(t);
      const [X, Y] = origin(g.t);
      const A = C[s];
      const P = C[g.f ? g.s : (g.s + 1) % m];
      const [u, v] = U[s];
      // Equal signs identify the starts, so the extension is a reflection.
      const k = g.f ? -1 : 1;
      const dx = -k * U[g.s][0];
      const dy = -k * U[g.s][1];
      const a = dx * u + k * dy * v;
      const b = dx * v - k * dy * u;
      const c = dy * u - k * dx * v;
      const d = dy * v + k * dx * u;
      const e = X + P[0] - a * (x + A[0]) - b * (y + A[1]);
      const f = Y + P[1] - c * (x + A[0]) - d * (y + A[1]);
      return { g, M: [a, b, c, d, e, f] };
    }

    // Carry the pointer through each seam along with the moving point.
    function toward(p, hold, pointer, len = STEP) {
      for (let guard = 0; guard < 8; guard++) {
        const [x, y] = origin(p.t);
        const target = apply(hold.F, pointer);
        const dx = target[0] - x - p.x;
        const dy = target[1] - y - p.y;
        const D = Math.hypot(dx, dy);
        if (D < 1e-9 || len < 1e-9) return { p, left: D };
        const ux = dx / D;
        const uy = dy / D;
        let best = Math.min(len, D);
        let side = -1;
        for (let s = 0; s < m; s++) {
          const nx = U[s][1];
          const ny = -U[s][0];
          const speed = ux * nx + uy * ny;
          if (speed <= 1e-12) continue;
          const d = Math.max(0, ((C[s][0] - p.x) * nx + (C[s][1] - p.y) * ny) / speed);
          if (d < best) {
            best = d;
            side = s;
          }
        }
        p = { t: p.t, x: p.x + ux * best, y: p.y + uy * best };
        if (side < 0) return { p, left: D - best };
        const seam = crossing(p.t, side);
        if (!seam) return { p, left: 0 };
        const { g, M } = seam;
        hold.log?.push(key(p.t, side));
        const q = apply(M, [x + p.x, y + p.y]);
        const o = origin(g.t);
        p = { t: g.t, x: q[0] - o[0], y: q[1] - o[1] };
        hold.F = compose(M, hold.F);
        len -= best;
      }
      return { p, left: len };
    }

    function towardW(p, v, target, len = STEP) {
      if (caps[v].boundary) return { p, left: 0 };
      let w = null;
      for (let c = 0; c < m; c++) {
        if (corners[p.t][c].v !== v) continue;
        const z = toW(p, c);
        if (!w || Math.hypot(...z) < Math.hypot(...w)) w = z;
      }
      if (!w) return { p, left: 0 };
      const d = Math.hypot(target[0] - w[0], target[1] - w[1]);
      if (d < 1e-6) return { p, left: 0 };
      const ahead = mix(w, target, Math.min(1, 0.05 / d));
      const step = Math.min(d, len / Math.max(scale(v, w), scale(v, ahead)));
      return { p: fromW(v, mix(w, target, step / d)), left: d - step };
    }

    // hold is {F, pointer} on the board or {v, w} in a cusp inset.
    function frame(curve, hold) {
      if (curve.held >= 0 && hold) {
        for (let i = 0; i < 40; i++) {
          const p = curve.p[curve.held];
          const move = hold.w ? towardW(p, hold.v, hold.w) : toward(p, hold, hold.pointer);
          curve.p[curve.held] = move.p;
          local(curve);
          if (i % 8 === 7) resample(curve);
          if (move.left < 1e-6) break;
        }
      }
      let movement = 0;
      for (let i = 0; i < 14; i++) movement = sweep(curve, curve.held >= 0 ? 1 : 1.6);
      resample(curve);
      return movement;
    }

    function inverse(id) {
      const g = glue.get(id);
      return key(g.t, g.s);
    }

    function reduce(log) {
      const sides = [];
      for (const id of log) {
        if (sides.at(-1) === inverse(id)) sides.pop();
        else sides.push(id);
      }
      let start = 0;
      while (sides.length > start + 1 && sides[start] === inverse(sides.at(-1))) {
        sides.pop();
        start++;
      }
      return sides.slice(start);
    }

    // One drawing per surface. An unsuccessful close leaves the tip ready
    // for a new stroke, with its pointer in the original board coordinates.
    const identity = [1, 0, 0, 1, 0, 0];
    const pen = { p: [], start, stroke, closing, close };

    function start(point) {
      pen.p = [point];
      pen.hand = { F: identity, log: [] };
    }

    function stroke(pointer) {
      for (let i = 0; i < 400 && pen.p.length; i++) {
        const tip = pen.p.at(-1);
        const { p, left } = toward(tip, pen.hand, pointer, 1 / 14);
        if (tip.t === p.t && Math.hypot(p.x - tip.x, p.y - tip.y) < 1e-9) break;
        pen.p.push(p);
        if (left < 1e-6) break;
      }
    }

    // Express the start in the tip's tile or across one adjacent seam.
    function closing() {
      if (!pen.p.length) return null;
      const tip = pen.p.at(-1);
      const q = pen.p[0];
      const [x, y] = origin(tip.t);
      const [X, Y] = origin(q.t);
      const start = [X + q.x, Y + q.y];
      let best = null;
      let min = 0.25;
      function consider(point) {
        const d = Math.hypot(point[0] - x - tip.x, point[1] - y - tip.y);
        if (d < min) {
          best = point;
          min = d;
        }
      }
      if (tip.t === q.t) consider(start);
      for (let s = 0; s < m; s++) {
        const g = glue.get(key(tip.t, s));
        if (g && g.t === q.t) consider(apply(crossing(g.t, g.s).M, start));
      }
      return best;
    }

    function close() {
      if (!pen.p.length) return null;
      pen.hand.F = identity;
      const end = closing();
      if (!end || pen.p.length < 12) return null;
      stroke(end);
      pen.p.pop(); // omit the duplicate start point
      const curve = { p: pen.p, held: -1 };
      pen.p = [];
      // Keep every sample of the stroke until the first shortening frame.
      return { curve, sides: reduce(pen.hand.log) };
    }

    return {
      lattice, rows, cols, tiles, glue, m, C, V, list, caps, at, cusps, key, TAU, RHO, H1,
      origin, crossing, apply, chart, near, lift, flat, sub, toW, fromW, scale, dist,
      strands, sweep, resample, local, toward, towardW, frame, pen
    };
  }

  return { make, fromComplex, RHO, H1 };
});
