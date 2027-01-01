/*
 * Integral cellular homology for glued square and hexagonal mosaic backgrounds.
 *
 * The module deliberately knows nothing about the DOM or canvas.  Mosaic
 * Calculator passes it a small topology snapshot, and the same code can run in
 * a Worker or under Node's test runner.
 */
(function(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.BackgroundHomology = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';

  const LATTICES = {
    square: {
      id: 'square',
      shape: 'square',
      sides: 4,
      opposite: [2, 3, 0, 1],
      dirNames: ['E', 'S', 'W', 'N']
    },
    hexagonal: {
      id: 'hexagonal',
      shape: 'hex',
      sides: 6,
      opposite: [3, 4, 5, 0, 1, 2],
      dirNames: ['E', 'SE', 'SW', 'W', 'NW', 'NE']
    }
  };

  function modulo(value, size) {
    return ((value % size) + size) % size;
  }

  function indexOf(row, col, cols) {
    return row * cols + col;
  }

  function latticeFor(snapshot) {
    const id = snapshot && snapshot.lattice;
    return LATTICES[id] || LATTICES.square;
  }

  function edgeKey(index, dir) {
    return `${index}:${dir}`;
  }

  function cutKey(left, right) {
    return left < right ? `${left}:${right}` : `${right}:${left}`;
  }

  function abs(value) {
    return value < 0n ? -value : value;
  }

  function normalizeSnapshot(source) {
    const input = source && typeof source === 'object' ? source : {};
    const lattice = latticeFor(input);
    const rows = Math.max(0, Math.trunc(Number(input.rows) || 0));
    const cols = Math.max(0, Math.trunc(Number(input.cols) || 0));
    const total = rows * cols;
    const tile = p => p?.row != null ? (p.row-1)*cols+p.col-1 : Number(p?.index ?? p);
    const removed = new Set((Array.isArray(input.removedTiles) ? input.removedTiles : [])
      .map(tile)
      .filter((value) => Number.isInteger(value) && value >= 0 && value < total));
    const active = Array.isArray(input.activeTiles)
      ? Array.from({ length: total }, (_, index) => !!input.activeTiles[index])
      : Array.from({ length: total }, (_, index) => !removed.has(index));
    const cuts = new Set();
    (Array.isArray(input.cutEdges) ? input.cutEdges : []).forEach((entry) => {
      if (typeof entry === 'string' && /^\d+:\d+$/.test(entry)) {
        cuts.add(entry);
        return;
      }
      const left = tile(entry?.leftIndex ?? entry?.left);
      const right = tile(entry?.rightIndex ?? entry?.right);
      if (Number.isInteger(left) && Number.isInteger(right) && left >= 0 && right >= 0 && left !== right) {
        cuts.add(cutKey(left, right));
      }
    });
    const normalizeBoundaryEdge = (edge) => {
      if (!edge || typeof edge !== 'object') return null;
      const index = tile(edge);
      const dir = Number(edge.dir);
      if (!Number.isInteger(index) || index < 0 || index >= total || !Number.isInteger(dir)) return null;
      return { index, dir: modulo(dir, lattice.sides) };
    };
    const gluedEdges = (Array.isArray(input.gluedEdges) ? input.gluedEdges : [])
      .map((pair) => {
        const first = normalizeBoundaryEdge(pair && pair.first);
        const second = normalizeBoundaryEdge(pair && pair.second);
        if (!first || !second || edgeKey(first.index, first.dir) === edgeKey(second.index, second.dir)) return null;
        return {
          first,
          second,
          reversed: !!(pair && (pair.reversed === true || pair.orientation === 'reversed')),
          group: Number.isInteger(Number(pair && pair.group)) ? Number(pair.group) : null
        };
      })
      .filter(Boolean);
    return { lattice, rows, cols, total, active, cuts, gluedEdges };
  }

  function offsetToAxial(row, col) {
    return { q: col - Math.floor(row / 2), r: row };
  }

  function neighbor(row, col, dir, rows, cols, lattice) {
    if (lattice.shape === 'square') {
      const offsets = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      const delta = offsets[dir];
      const nextRow = row + delta[0];
      const nextCol = col + delta[1];
      if (nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols) return null;
      return { row: nextRow, col: nextCol };
    }
    const deltas = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
    const axial = offsetToAxial(row, col);
    const delta = deltas[dir];
    const nextRow = axial.r + delta[1];
    const nextCol = axial.q + delta[0] + Math.floor(nextRow / 2);
    if (nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols) return null;
    return { row: nextRow, col: nextCol };
  }

  function orientedCorners(index, dir, lattice) {
    if (lattice.shape === 'square') {
      return { index, start: modulo(dir + 1, lattice.sides), end: modulo(dir + 2, lattice.sides) };
    }
    return { index, start: modulo(dir - 1, lattice.sides), end: modulo(dir, lattice.sides) };
  }

  function createDisjointSet(size) {
    const parent = Array.from({ length: size }, (_, index) => index);
    const rank = Array(size).fill(0);
    const find = (item) => {
      let node = item;
      while (parent[node] !== node) {
        parent[node] = parent[parent[node]];
        node = parent[node];
      }
      return node;
    };
    const union = (left, right) => {
      let a = find(left);
      let b = find(right);
      if (a === b) return false;
      if (rank[a] < rank[b]) [a, b] = [b, a];
      parent[b] = a;
      if (rank[a] === rank[b]) rank[a] += 1;
      return true;
    };
    return { parent, find, union };
  }

  function isBoundarySide(index, dir, normalized) {
    if (!normalized.active[index]) return false;
    const row = Math.floor(index / normalized.cols);
    const col = index % normalized.cols;
    const next = neighbor(row, col, dir, normalized.rows, normalized.cols, normalized.lattice);
    if (!next) return true;
    const nextIndex = indexOf(next.row, next.col, normalized.cols);
    return !normalized.active[nextIndex] || normalized.cuts.has(cutKey(index, nextIndex));
  }

  function buildCellComplex(source) {
    const normalized = normalizeSnapshot(source);
    const { lattice, rows, cols, total, active, cuts } = normalized;
    const cornerCount = total * lattice.sides;
    const corners = createDisjointSet(cornerCount);
    const cornerId = (index, vertex) => index * lattice.sides + modulo(vertex, lattice.sides);
    const unionSides = (left, right, reversed) => {
      const a = orientedCorners(left.index, left.dir, lattice);
      const b = orientedCorners(right.index, right.dir, lattice);
      corners.union(cornerId(a.index, a.start), cornerId(b.index, reversed ? b.start : b.end));
      corners.union(cornerId(a.index, a.end), cornerId(b.index, reversed ? b.end : b.start));
    };

    // A zero-cell starts as a tile-local corner (T, v).  Two such corners
    // represent the same quotient vertex only when the equivalence can be
    // generated by crossing a real internal side or an explicit glued side.
    // Screen coordinates are deliberately irrelevant here: around a removed
    // tile or a cut, two disconnected vertex-star sectors can occupy the same
    // pixel without being the same point of the surface.
    for (let index = 0; index < total; index += 1) {
      if (!active[index]) continue;
      const row = Math.floor(index / cols);
      const col = index % cols;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const next = neighbor(row, col, dir, rows, cols, lattice);
        if (!next) continue;
        const nextIndex = indexOf(next.row, next.col, cols);
        if (index >= nextIndex || !active[nextIndex] || cuts.has(cutKey(index, nextIndex))) continue;
        unionSides({ index, dir }, { index: nextIndex, dir: lattice.opposite[dir] }, false);
      }
    }

    const pairedSides = new Map();
    const attachSidePair = (first, second, reversed, kind, group = null) => {
      if (!first || !second || !isBoundarySide(first.index, first.dir, normalized) || !isBoundarySide(second.index, second.dir, normalized)) return;
      const firstKey = edgeKey(first.index, first.dir);
      const secondKey = edgeKey(second.index, second.dir);
      if (pairedSides.has(firstKey) || pairedSides.has(secondKey)) return;
      pairedSides.set(firstKey, { partner: { ...second }, reversed: !!reversed, kind, group });
      pairedSides.set(secondKey, { partner: { ...first }, reversed: !!reversed, kind, group });
      unionSides(first, second, reversed);
    };
    normalized.gluedEdges.forEach((pair) => attachSidePair(pair.first, pair.second, pair.reversed, 'glued', pair.group));

    const roots = new Map();
    const cornerToVertex = Array(cornerCount).fill(-1);
    for (let index = 0; index < total; index += 1) {
      if (!active[index]) continue;
      for (let vertex = 0; vertex < lattice.sides; vertex += 1) {
        const id = cornerId(index, vertex);
        const root = corners.find(id);
        if (!roots.has(root)) roots.set(root, []);
        roots.get(root).push({ index, vertex });
      }
    }
    const vertices = Array.from(roots.values())
      .sort((left, right) => {
        const a = left[0];
        const b = right[0];
        return a.index - b.index || a.vertex - b.vertex;
      })
      .map((vertexCorners, id) => ({ id, label: `V${id + 1}`, corners: vertexCorners }));
    vertices.forEach((vertex) => {
      vertex.corners.forEach((corner) => { cornerToVertex[cornerId(corner.index, corner.vertex)] = vertex.id; });
    });

    // Internal sides are a quotient edge too.  Add them after vertex
    // identification so one side lookup drives every face boundary below.
    const internalPairs = new Map();
    const addInternalPair = (first, second) => {
      const firstKey = edgeKey(first.index, first.dir);
      const secondKey = edgeKey(second.index, second.dir);
      if (internalPairs.has(firstKey) || internalPairs.has(secondKey)) return;
      internalPairs.set(firstKey, { partner: { ...second }, reversed: false, kind: 'internal', group: null });
      internalPairs.set(secondKey, { partner: { ...first }, reversed: false, kind: 'internal', group: null });
    };
    for (let index = 0; index < total; index += 1) {
      if (!active[index]) continue;
      const row = Math.floor(index / cols);
      const col = index % cols;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const next = neighbor(row, col, dir, rows, cols, lattice);
        if (!next) continue;
        const nextIndex = indexOf(next.row, next.col, cols);
        if (index >= nextIndex || !active[nextIndex] || cuts.has(cutKey(index, nextIndex))) continue;
        addInternalPair({ index, dir }, { index: nextIndex, dir: lattice.opposite[dir] });
      }
    }

    const sidePairs = new Map([...internalPairs, ...pairedSides]);
    const sideToEdge = new Map();
    const edges = [];
    const vertexForLocalCorner = (index, vertex) => cornerToVertex[cornerId(index, vertex)];
    const localSideEndpoints = (index, dir) => {
      const cornerInfo = orientedCorners(index, dir, lattice);
      return {
        start: vertexForLocalCorner(index, cornerInfo.start),
        end: vertexForLocalCorner(index, cornerInfo.end)
      };
    };

    for (let index = 0; index < total; index += 1) {
      if (!active[index]) continue;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const key = edgeKey(index, dir);
        if (sideToEdge.has(key)) continue;
        const side = { index, dir };
        const pair = sidePairs.get(key) || null;
        const endpoints = localSideEndpoints(index, dir);
        const edge = {
          id: edges.length,
          label: `e${edges.length + 1}`,
          source: endpoints.start,
          target: endpoints.end,
          kind: pair ? pair.kind : 'boundary',
          group: pair ? pair.group : null,
          sides: [{ ...side }]
        };
        edges.push(edge);
        sideToEdge.set(key, {
          edge: edge.id,
          sign: 1,
          localStart: endpoints.start,
          localEnd: endpoints.end
        });
        if (pair) {
          const partnerKey = edgeKey(pair.partner.index, pair.partner.dir);
          const partnerEndpoints = localSideEndpoints(pair.partner.index, pair.partner.dir);
          const sign = pair.reversed ? 1 : -1;
          edge.sides.push({ ...pair.partner });
          sideToEdge.set(partnerKey, {
            edge: edge.id,
            sign,
            localStart: partnerEndpoints.start,
            localEnd: partnerEndpoints.end
          });
        }
      }
    }

    const faces = [];
    for (let index = 0; index < total; index += 1) {
      if (!active[index]) continue;
      const chain = new Map();
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const side = sideToEdge.get(edgeKey(index, dir));
        if (!side) continue;
        chain.set(side.edge, (chain.get(side.edge) || 0n) + BigInt(side.sign));
      }
      faces.push({
        id: faces.length,
        tileIndex: index,
        chain: Array.from(chain.entries())
          .filter((entry) => entry[1] !== 0n)
          .map(([edge, coefficient]) => ({ edge, coefficient }))
      });
    }

    // Count boundary circles in the quotient. A reversed gluing can change
    // the local direction of a boundary walk midway around a circle.
    const rim = createDisjointSet(vertices.length), ends = [];
    for (const e of edges) if (e.kind === 'boundary') {
      rim.union(e.source, e.target);
      ends.push(e.source);
    }
    const components = graphComponentCount(vertices.length, edges);
    return {
      lattice: lattice.id,
      rows,
      cols,
      vertices,
      edges,
      faces,
      boundaryComponents: new Set(ends.map(rim.find)).size,
      cornerToVertex,
      sideToEdge,
      componentCount: components,
      activeTileCount: faces.length
    };
  }

  function graphComponentCount(vertexCount, edges) {
    if (!vertexCount) return 0;
    const dsu = createDisjointSet(vertexCount);
    edges.forEach((edge) => {
      if (edge.source >= 0 && edge.target >= 0) dsu.union(edge.source, edge.target);
    });
    const roots = new Set();
    for (let index = 0; index < vertexCount; index += 1) roots.add(dsu.find(index));
    return roots.size;
  }

  function zeroVector(length) {
    return Array(length).fill(0n);
  }

  function addScaled(target, source, scale) {
    if (scale === 0n) return target;
    for (let index = 0; index < target.length; index += 1) target[index] += source[index] * scale;
    return target;
  }

  // Contract a tree in the one-skeleton. On the remaining edges eliminate
  // face boundaries from the leaves of a dual tree, rooted outside if there
  // is a boundary. The last closed face has relation 0 or twice a primitive
  // vector. Each row below evaluates one integral coordinate on edge chains.
  function cellularCoordinates(complex) {
    const { vertices, edges, faces } = complex;
    const tree = createDisjointSet(vertices.length);
    const outside = complex.rows * complex.cols;
    const adj = Array.from({length: outside + 1}, () => []);
    const chords = edges.filter(e => !tree.union(e.source, e.target));
    for (const e of chords) {
      const a = e.sides[0].index, b = e.sides[1]?.index ?? outside;
      adj[a].push([b,e.id]);
      adj[b].push([a,e.id]);
    }
    const root = complex.boundaryComponents ? outside : faces[0].tileIndex;
    const order = [root], incoming = new Map([[root,-1]]), used = new Set();
    for (const t of order) for (const [u,id] of adj[t]) if (!incoming.has(u)) {
      order.push(u);
      incoming.set(u,id);
      used.add(id);
    }
    const faceAt = new Map(faces.map(f => [f.tileIndex,f.chain]));
    const columns = chords.filter(e => !used.has(e.id));
    const rows = columns.map(e => {
      const row = zeroVector(edges.length);
      row[e.id] = 1n;
      return row;
    });
    const sum = (t,row) => faceAt.get(t).reduce((s,e) => s + e.coefficient * row[e.edge], 0n);
    for (const t of order.reverse()) {
      if (t === root) continue;
      const id = incoming.get(t), sign = faceAt.get(t).find(e => e.edge === id).coefficient;
      for (const row of rows) row[id] = -sign * sum(t,row);
    }
    const relation = root === outside ? [] : rows.map(row => sum(root,row));
    const pivot = relation.findIndex(n => n !== 0n);
    if (pivot < 0) return {rows, freeRank: rows.length, torsion: []};
    const [last] = rows.splice(pivot,1), [d] = relation.splice(pivot,1);
    rows.forEach((row,i) => addScaled(row,last,-relation[i]/d));
    rows.push(last);
    return {rows, freeRank: rows.length-1, torsion: [abs(d)]};
  }

  // Push a midpoint to the source of its quotient edge. The prefix of a
  // face boundary up to that corner connects it to a fixed base corner.
  function spokes(complex) {
    const m = LATTICES[complex.lattice].sides, paths = new Map();
    for (const {tileIndex:t} of complex.faces) {
      const path = [];
      for (let s=0; s<m; s++) {
        const key = edgeKey(t,s), {edge,sign} = complex.sideToEdge.get(key);
        if (sign > 0) paths.set(key,path.slice());
        path.push({edge,sign:BigInt(sign)});
        if (sign < 0) paths.set(key,path.slice());
      }
    }
    return paths;
  }

  function arcChain(complex,paths,arcs) {
    const chain = zeroVector(complex.edges.length), ends = new Map();
    for (const {index,fromDir,toDir} of arcs) {
      if (fromDir === toDir) return null;
      for (const [dir,k] of [[fromDir,-1n],[toDir,1n]]) {
        const key = edgeKey(index,dir), path = paths.get(key);
        if (!path) return null;
        const {edge} = complex.sideToEdge.get(key);
        ends.set(edge,(ends.get(edge)||0n)+k);
        for (const e of path) chain[e.edge] += k*e.sign;
      }
    }
    return [...ends.values()].some(Boolean) ? null : chain;
  }

  function dualGraph(complex,paths,rows) {
    const adj = Array.from({length:complex.rows*complex.cols},()=>[]), edges = [];
    const half = ({index:t,dir:s}) => ({t,s,path:paths.get(edgeKey(t,s))});
    for (const edge of complex.edges) if (edge.sides.length === 2) {
      const [a,b] = edge.sides.map(half);
      const value = (p,row) => p.path.reduce((x,e)=>x+row[e.edge]*e.sign,0n);
      // A face has at most six sides and tree coefficients are small.
      a.delta = rows.map(row=>Number(value(a,row)-value(b,row)));
      b.delta = a.delta.map(x=>-x);
      a.back=b; b.back=a;
      adj[a.t].push(a); adj[b.t].push(b);
      edges.push(a);
    }
    for (const list of adj) list.sort((a,b)=>a.s-b.s);
    return {adj,edges};
  }

  const reverseWalk = walk => walk.slice().reverse().map(e=>e.back);
  const arcsOf = walk => walk.map((e,i)=>({index:e.t,fromDir:walk.at(i-1).back.s,toDir:e.s}));

  // One BFS per tile. Carry the crossing cochain so null cycles (including
  // all the little vertex stars) need no path reconstruction. A cycle with
  // a common stem will also be seen from its branching vertex.
  function shortCycles(complex,graph,n,freeRank) {
    const {adj,edges} = graph, parent = Array(adj.length), branch = Array(adj.length);
    const values = adj.map(()=>new Int32Array(n)), cycles = [], based = [];
    const least = new Int32Array(adj.length);
    const m = LATTICES[complex.lattice].sides;
    const path = t => {
      const result = [];
      for (let e=parent[t]; e; e=parent[e.t]) result.push(e);
      return result.reverse();
    };
    for (const {tileIndex:root} of complex.faces) {
      parent.fill(null);
      values[root].fill(0);
      branch[root]=null;
      least[root]=root;
      const queue = [root];
      for (const t of queue) for (const e of adj[t]) {
        const u=e.back.t;
        if (u===root || parent[u]) continue;
        parent[u]=e;
        branch[u]=branch[t] || e;
        least[u]=Math.min(least[t],u);
        for (let i=0;i<n;i++) values[u][i]=values[t][i]+e.delta[i];
        queue.push(u);
      }
      for (const e of edges) {
        const a=e.t, b=e.back.t;
        if (parent[b]===e || parent[a]===e.back) continue;
        const stem=branch[a] && branch[a]===branch[b];
        // Consider each simple cycle at its lowest numbered tile.
        if (root!==complex.faces[0].tileIndex && (stem || least[a]<root || least[b]<root)) continue;
        let nonzero=false;
        for (let i=0;i<n;i++) {
          const x=values[a][i]+e.delta[i]-values[b][i];
          if (i<freeRank ? x : x%2) { nonzero=true; break; }
        }
        if (!nonzero) continue;
        const cls=e.delta.map((x,i)=>BigInt(values[a][i]+x-values[b][i]));
        let walk=[...path(a),e,...reverseWalk(path(b))];
        if (root===complex.faces[0].tileIndex) based.push({walk,cls:cls.slice()});
        if (stem) continue;
        let x=0,y=0;
        for (const h of walk) {
          x+=Math.cos(h.s*2*Math.PI/m)-Math.cos(h.back.s*2*Math.PI/m);
          y+=Math.sin(h.s*2*Math.PI/m)-Math.sin(h.back.s*2*Math.PI/m);
        }
        if ((Math.abs(x)>Math.abs(y)?x:y)<0) {
          walk=reverseWalk(walk);
          cls.forEach((c,i)=>cls[i]=-c);
        }
        const turns=arcsOf(walk).filter(a=>Math.abs(a.fromDir-a.toDir)!==m/2).length;
        cycles.push({walk,cls,horizontal:Math.abs(x)>Math.abs(y),cost:walk.length+.4*turns});
      }
    }
    return {cycles:cycles.sort((a,b)=>a.cost-b.cost),based};
  }

  const dot = (a,b) => a.reduce((x,c,i)=>x+c*b[i],0n);
  // Euclidean elimination in the unused coordinates. A pivot of one
  // certifies that the chosen free classes extend to a Z-basis.
  function extend(rows,cls,k) {
    const v=rows.map(row=>dot(row,cls)), next=rows.map(row=>row.slice());
    for (let j=k+1;j<v.length;j++) while (v[j]) {
      const q=v[k]/v[j];
      addScaled(next[k],next[j],-q);
      [v[k],v[j]]=[v[j],v[k]%v[j]];
      [next[k],next[j]]=[next[j],next[k]];
    }
    if (abs(v[k])!==1n) return null;
    if (v[k]<0n) next[k]=next[k].map(x=>-x);
    for (let j=0;j<v.length;j++) if (j!==k) addScaled(next[j],next[k],-v[j]);
    return next;
  }

  // All fundamental walks at one root generate H1. In the exceptional
  // case that greedy selection stalls, take integral combinations there.
  function basedBasis(based,freeRank,torsion) {
    // Reduce multiplicities before expanding paths. Concatenating during
    // elimination can leave long detours even when coefficients cancel.
    const list=based.map(({cls},i)=>({cls,counts:based.map((_,j)=>BigInt(i===j))}));
    const cost=c=>c.counts.reduce((s,n,i)=>s+Number(abs(n))*based[i].walk.length,0);
    for (let k=0;k<freeRank;k++) {
      const byCost=(a,b)=>cost(a)-cost(b);
      const pivot=list.slice(k).filter(c=>abs(c.cls[k])===1n).sort(byCost)[0];
      if (pivot) {
        const j=list.indexOf(pivot);
        [list[k],list[j]]=[list[j],list[k]];
      } else {
        for (let j=k+1;j<list.length;j++) while (list[j].cls[k]) {
          const q=list[k].cls[k]/list[j].cls[k];
          addScaled(list[k].counts,list[j].counts,-q);
          addScaled(list[k].cls,list[j].cls,-q);
          [list[k],list[j]]=[list[j],list[k]];
        }
      }
      const c=list[k];
      if (abs(c.cls[k])!==1n) throw Error('Missing integral generator');
      if (c.cls[k]<0n) { c.cls=c.cls.map(x=>-x); c.counts=c.counts.map(x=>-x); }
      for (const other of list) if (other!==c) {
        const q=other.cls[k];
        addScaled(other.counts,c.counts,-q);
        addScaled(other.cls,c.cls,-q);
      }
    }
    const result=list.slice(0,freeRank);
    if (torsion.length) result.push(list.slice(freeRank).filter(c=>c.cls[freeRank]%2n).sort((a,b)=>cost(a)-cost(b))[0]);
    for (const c of result) {
      const walk=[];
      c.counts.forEach((q,j)=>{
        if (!q) return;
        const path=based[j].walk, tail=q<0n ? reverseWalk(path) : path;
        for (let i=0n;i<abs(q);i++) for (const e of tail) {
          if (walk.at(-1)===e.back) walk.pop(); else walk.push(e);
        }
      });
      let i=0;
      while (walk[i]===walk.at(-1-i).back) i++;
      c.walk=walk.slice(i,walk.length-i);
    }
    return result;
  }

  function chooseBasis(complex,paths,{rows,freeRank,torsion}) {
    const n=rows.length;
    if (!n) return {basis:[],rows};
    const graph=dualGraph(complex,paths,rows);
    const {cycles,based}=shortCycles(complex,graph,n,freeRank);
    const usage=graph.adj.map(()=>0), basis=[];
    const identity=()=>Array.from({length:freeRank},(_,i)=>rows.map((_,j)=>BigInt(i===j)));
    let change=identity();
    for (let k=0;k<n;k++) {
      let best, transform, limit=Infinity;
      for (const c of cycles) {
        if (c.cost>=limit) break;
        const cost=c.walk.reduce((s,e)=>s+.6*usage[e.t],c.cost);
        if (cost>=limit) continue;
        const next=k<freeRank ? extend(change,c.cls,k)
          : c.cls.slice(0,k).every(x=>!x) && c.cls[k]%2n && change;
        if (!next) continue;
        best=c; transform=next; limit=cost;
      }
      if (!best) {
        const fallback=basedBasis(based,freeRank,torsion);
        if (k===freeRank) basis.push(fallback[k]);
        else {
          basis.splice(0,basis.length,...fallback);
          change=identity();
        }
        break;
      }
      change=transform;
      basis.push(best);
      for (const e of best.walk) usage[e.t]++;
    }
    // Keep the familiar long horizontal/vertical pair first on the
    // twice-handled square. Apply the same permutation to the dual rows.
    const order=change.map((_,i)=>i).sort((i,j)=>basis[j].walk.length-basis[i].walk.length || Number(!!basis[j].horizontal)-Number(!!basis[i].horizontal));
    const output=order.map(i=>basis[i]);
    const dual=order.map(i=>change[i].reduce((r,x,j)=>addScaled(r,rows[j],x),zeroVector(complex.edges.length)));
    if (torsion.length) {
      const mod=rows[freeRank].slice();
      output.forEach((c,i)=>addScaled(mod,dual[i],-c.cls[freeRank]));
      dual.push(mod.map(x=>moduloBigInt(x,2n)));
      output.push(basis[freeRank]);
    }
    return {basis:output,rows:dual};
  }

  function analyzeCellComplex(complex) {
    if (complex.componentCount!==1) throw Error('A connected surface is required');
    const coordinates=cellularCoordinates(complex), {freeRank,torsion}=coordinates;
    const paths=spokes(complex);
    const {basis,rows}=chooseBasis(complex,paths,coordinates);
    const generators=basis.map(({walk},i)=>{
      const arcs=arcsOf(walk), free=i<freeRank;
      const edgeChain=arcChain(complex,paths,arcs);
      // Check the actual closed walks against the final cochains before
      // returning them to the panel, including the torsion coordinate.
      if (!edgeChain || rows.some((row,j)=>{
        const x=dot(row,edgeChain);
        return (j<freeRank ? x : moduloBigInt(x,2n))!==BigInt(i===j);
      })) throw Error('Invalid homology representative');
      return {id:'a'+(i+1),kind:free?'free':'torsion',order:free?null:2n,arcs,edgeChain};
    });
    return {complex,rows,generators,freeRank,torsion,group:formatGroup(freeRank,torsion)};
  }

  function analyze(source) {
    return analyzeCellComplex(buildCellComplex(source));
  }

  function classifyChain(analysis, sourceChain) {
    if (!analysis?.complex) return { valid: false, reason: 'compute homology first' };
    const chain=analysis.complex.edges.map((_,i)=>BigInt(sourceChain?.[i]||0));
    if (!isCycle(chain,analysis.complex)) return { valid: false, reason: 'the selected chain does not define a cellular cycle' };
    const coordinates=analysis.generators.map(({id,kind,order},i)=>{
      const x=dot(analysis.rows[i],chain);
      return {id,kind,order,coefficient:order?moduloBigInt(x,order):x};
    });
    return {valid:true,chain,coordinates,expression:formatExpression(coordinates)};
  }

  function classifyArcLoop(analysis, arcs) {
    if (!analysis?.complex) return { valid: false, reason: 'compute homology first' };
    const chain=arcs?.length && arcChain(analysis.complex,spokes(analysis.complex),arcs);
    if (!chain) return { valid:false,reason:'the selected knot component is not closed in the quotient' };
    return {...classifyChain(analysis,chain),arcLoop:arcs,quotientChain:chain};
  }

  function formatGroup(freeRank, torsion) {
    const terms = [];
    if (freeRank === 1) terms.push('Z');
    else if (freeRank > 1) terms.push(`Z^${freeRank}`);
    torsion.forEach((order) => terms.push(`Z/${order.toString()}`));
    return terms.length ? terms.join(' ⊕ ') : '0';
  }

  function isCycle(chain, complex) {
    const boundary = zeroVector(complex.vertices.length);
    chain.forEach((coefficient, edgeIndex) => {
      if (coefficient === 0n) return;
      const edge = complex.edges[edgeIndex];
      if (!edge) return;
      boundary[edge.source] -= coefficient;
      boundary[edge.target] += coefficient;
    });
    return boundary.every((value) => value === 0n);
  }

  function normalizePathStep(step, complex) {
    if (!step || typeof step !== 'object') return null;
    const index = Number(step.index);
    const dir = Number(step.dir);
    if (!Number.isInteger(index) || !Number.isInteger(dir)) return null;
    const side = complex.sideToEdge.get(edgeKey(index, modulo(dir, LATTICES[complex.lattice].sides)));
    if (!side) return null;
    const direction = step.direction === -1 || step.reverse === true ? -1 : 1;
    return {
      edge: side.edge,
      coefficient: BigInt(side.sign * direction),
      start: direction > 0 ? side.localStart : side.localEnd,
      end: direction > 0 ? side.localEnd : side.localStart,
      index,
      dir: modulo(dir, LATTICES[complex.lattice].sides),
      direction
    };
  }

  function classifyPath(analysis, path) {
    if (!analysis || !analysis.complex) return { valid: false, reason: 'compute homology first' };
    const steps = (Array.isArray(path) ? path : []).map((step) => normalizePathStep(step, analysis.complex));
    if (!steps.length || steps.some((step) => !step)) return { valid: false, reason: 'select one or more valid tile edges' };
    for (let index = 1; index < steps.length; index += 1) {
      if (steps[index - 1].end !== steps[index].start) return { valid: false, reason: 'the selected edges are not a continuous quotient path' };
    }
    if (steps[steps.length - 1].end !== steps[0].start) return { valid: false, reason: 'the selected path is not closed in the quotient' };
    const chain = zeroVector(analysis.complex.edges.length);
    steps.forEach((step) => { chain[step.edge] += step.coefficient; });
    const classified = classifyChain(analysis, chain);
    return classified.valid ? { ...classified, path: steps } : classified;
  }

  function moduloBigInt(value, modulus) {
    const result = value % modulus;
    return result < 0n ? result + modulus : result;
  }

  function formatExpression(coordinates) {
    const terms = coordinates
      .filter((entry) => entry.coefficient !== 0n)
      .map((entry) => {
        const value = entry.coefficient;
        if (value === 1n) return entry.id;
        if (value === -1n) return `-${entry.id}`;
        return `${value.toString()}${entry.id}`;
      });
    return terms.length ? terms.join(' + ').replace(/\+ -/g, '- ') : '0';
  }

  function serialize(value) {
    if (typeof value === 'bigint') return value.toString();
    if (Array.isArray(value)) return value.map(serialize);
    if (value && typeof value === 'object') {
      const result = {};
      Object.keys(value).forEach((key) => {
        if (key === 'sideToEdge') return;
        result[key] = serialize(value[key]);
      });
      return result;
    }
    return value;
  }

  return {
    LATTICES,
    buildCellComplex,
    analyzeCellComplex,
    analyze,
    classifyChain,
    classifyArcLoop,
    classifyPath,
    formatGroup,
    formatExpression,
    isCycle,
    serialize
  };
});
