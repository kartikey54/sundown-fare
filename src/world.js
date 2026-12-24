// SUNDOWN FARE: the city of Port Halcyon. Roads, districts, buildings,
// parks, landmarks, the traffic graph and path finding. Pure code.
(function (root) {
  'use strict';
  const SF = root.SF;

  const T = 48;              // tile size in world pixels
  const W = 96, H = 72;      // map size in tiles
  const LAND = 0, ROAD = 1, WATER = 2, SAND = 3, PARK = 4, PIER = 5;

  // Avenues run north-south, streets east-west. Each road is two tiles wide.
  const AVES = [2, 10, 18, 26, 34, 42, 50, 58, 66, 74, 82];
  const STREETS = [2, 9, 16, 23, 30, 37, 44, 51, 58];
  const BOARDWALK = 58;
  const AVE_NAMES = ['Seagrape', 'Coral', 'Mango', 'Palmetto', 'Flamingo', 'Heron', 'Tarpon', 'Mangrove', 'Pelican', 'Ibis', 'Bayfront'];
  const STREET_NAMES = ['Hill Rd', '1st St', '2nd St', '3rd St', '4th St', '5th St', '6th St', 'Dune St', 'Boardwalk'];

  const aveX = (a) => (a + 1) * T;   // centre line of avenue starting at tile column a
  const streetY = (s) => (s + 1) * T;

  // Road segments taken out for variety: pocket parks and one big central park.
  const REMOVED = [
    { ave: 50, y0: 25, y1: 36 },          // Central Park
    { street: 30, x0: 44, x1: 57 },       // Central Park
    { street: 30, x0: 12, x1: 17 },       // Old Town plaza
    { ave: 26, y0: 11, y1: 15 },          // Botanical Garden lane
    { ave: 58, y0: 4, y1: 8 },            // Palm Hills
    { ave: 74, y0: 11, y1: 15 },          // Palm Hills
    { street: 44, x0: 68, x1: 73 },       // Heron Heights green
  ];

  function district(tx, ty) {
    if (ty >= 53 && tx >= 26) return 'boardwalk';
    if (tx < 26 && ty >= 44) return 'harbor';
    if (ty < 16) return 'palmhills';
    if (tx < 34) return 'oldtown';
    if (tx >= 66) return 'heights';
    return 'downtown';
  }

  const DISTRICT_NAMES = {
    boardwalk: 'The Boardwalk', harbor: 'Harbor', palmhills: 'Palm Hills',
    oldtown: 'Old Town', heights: 'Heron Heights', downtown: 'Downtown',
  };

  const PALETTES = {
    downtown: { roof: ['#7f93b5', '#8aa6c9', '#6d7fa3', '#9bb0cf', '#5f6f8f'], wall: '#3d4a66', h: [70, 160], inset: 6 },
    oldtown: { roof: ['#d98b5f', '#e6a36f', '#c97a55', '#efc590', '#d6946b'], wall: '#8a4f38', h: [20, 38], inset: 5 },
    palmhills: { roof: ['#f2b8a2', '#f6d7a7', '#bfe0d0', '#f4c6cf', '#d9c7f0'], wall: '#9c7d77', h: [14, 22], inset: 16 },
    harbor: { roof: ['#8d8f8a', '#a39e93', '#7c8580', '#b3a58c'], wall: '#55534e', h: [24, 34], inset: 6 },
    boardwalk: { roof: ['#ff8fa3', '#ffd166', '#6ee7d8', '#9ad0ff', '#ffa86b'], wall: '#b0566a', h: [12, 20], inset: 5 },
    heights: { roof: ['#9fd6d2', '#b5d9ee', '#8cc7c0', '#c9e4de', '#a7c4e0'], wall: '#4f7b85', h: [40, 80], inset: 7 },
  };

  const LANDMARKS = [
    { id: 'depot', name: 'Halcyon Cabs', x: aveX(18), y: 27 * T, icon: 'cab', color: '#ffd23f' },
    { id: 'chapel', name: 'Old Town Chapel', x: 6 * T, y: streetY(23), icon: 'bell', color: '#f2a65a' },
    { id: 'marina', name: 'Marina', x: 7 * T, y: 66 * T, icon: 'boat', color: '#5ec8f2' },
    { id: 'ferry', name: 'Ferry Terminal', x: 17 * T, y: 67 * T, icon: 'anchor', color: '#4fa3ff' },
    { id: 'market', name: 'Night Market', x: 46 * T, y: streetY(BOARDWALK), icon: 'lantern', color: '#ff7a59' },
    { id: 'aquarium', name: 'Aquarium', x: 62 * T, y: streetY(BOARDWALK), icon: 'fish', color: '#3fd1c3' },
    { id: 'rink', name: 'Roller Rink', x: 78 * T, y: streetY(BOARDWALK), icon: 'star', color: '#ff5fa2' },
    { id: 'diner', name: 'Starlight Diner', x: 30 * T, y: streetY(51), icon: 'cup', color: '#ff4f6d' },
    { id: 'museum', name: 'Art Museum', x: 46 * T, y: streetY(16), icon: 'frame', color: '#c59bff' },
    { id: 'hotel', name: 'Grand Hotel', x: aveX(58), y: 20 * T, icon: 'key', color: '#ffcf6e' },
    { id: 'tower', name: 'Radio Tower', x: aveX(74), y: 34 * T, icon: 'wave', color: '#ff6b6b' },
    { id: 'hospital', name: 'City Hospital', x: 38 * T, y: streetY(37), icon: 'cross', color: '#7ee081' },
    { id: 'station', name: 'Train Station', x: 14 * T, y: streetY(9), icon: 'train', color: '#9ab6ff' },
    { id: 'lookout', name: 'Palm Hills Lookout', x: 62 * T, y: streetY(2), icon: 'eye', color: '#a6e3a1' },
    { id: 'garden', name: 'Botanical Garden', x: 30 * T, y: streetY(9), icon: 'leaf', color: '#6fd08c' },
    { id: 'skate', name: 'Skate Park', x: aveX(2), y: 40 * T, icon: 'board', color: '#ffb347' },
    { id: 'lighthouse', name: 'Lighthouse Point', x: 93 * T, y: streetY(23), icon: 'beacon', color: '#fff3b0' },
    { id: 'heights', name: 'Heron Heights', x: aveX(82), y: 47 * T, icon: 'bird', color: '#8fd3ff' },
  ];

  function build(seed) {
    const rnd = SF.rng(seed || 7);
    const tiles = new Uint8Array(W * H);
    const idx = (x, y) => y * W + x;
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[idx(x, y)] = v; };

    // Water and sand first.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = LAND;
      if (y >= 63 || (x < 26 && y >= 60) || x >= 88) v = WATER;
      else if (x >= 26 && y >= 60) v = SAND;
      if (y < 2 || x < 2) v = v === WATER ? WATER : PARK;
      tiles[idx(x, y)] = v;
    }
    // Roads.
    for (const a of AVES) for (let y = 2; y <= 59; y++) { set(a, y, ROAD); set(a + 1, y, ROAD); }
    for (const s of STREETS) {
      const x1 = s === BOARDWALK ? 87 : 83;
      for (let x = 2; x <= x1; x++) { set(x, s, ROAD); set(x, s + 1, ROAD); }
    }
    // Removed segments become pocket parks.
    for (const r of REMOVED) {
      if (r.ave != null) for (let y = r.y0; y <= r.y1; y++) { set(r.ave, y, PARK); set(r.ave + 1, y, PARK); }
      else for (let x = r.x0; x <= r.x1; x++) { set(x, r.street, PARK); set(x, r.street + 1, PARK); }
    }
    // Piers into the harbor, and the causeway to the lighthouse.
    for (let y = 60; y <= 68; y++) { set(6, y, PIER); set(7, y, PIER); set(16, y, PIER); set(17, y, PIER); }
    for (let x = 84; x <= 91; x++) { set(x, 23, PIER); set(x, 24, PIER); }
    for (let y = 20; y <= 27; y++) for (let x = 92; x <= 94; x++) set(x, y, PARK);
    set(92, 23, ROAD); set(92, 24, ROAD); set(93, 23, ROAD); set(93, 24, ROAD);

    // Blocks between roads.
    const buildings = [], trees = [], parks = [], decor = [], ponds = [];
    const xs = [];
    for (let i = 0; i < AVES.length; i++) xs.push([AVES[i] + 2, (AVES[i + 1] != null ? AVES[i + 1] : 88) - 1]);
    const ys = [];
    for (let j = 0; j < STREETS.length - 1; j++) ys.push([STREETS[j] + 2, STREETS[j + 1] - 1]);

    const isPark = (bx0, by0) =>
      (bx0 === 44 && (by0 === 25 || by0 === 32)) || (bx0 === 52 && (by0 === 25 || by0 === 32)) || // Central Park
      (bx0 === 28 && by0 === 11) || (bx0 === 20 && by0 === 11) ||                                // Botanical Garden
      (bx0 === 60 && by0 === 4) ||
      (bx0 === 68 && by0 === 46);

    for (const [x0, x1] of xs) for (const [y0, y1] of ys) {
      if (x1 < x0 || y1 < y0) continue;
      const dname = district(x0, y0);
      const pal = PALETTES[dname];
      const park = isPark(x0, y0) || (dname === 'palmhills' && rnd() < 0.18);
      const rx = x0 * T, ry = y0 * T, rw = (x1 - x0 + 1) * T, rh = (y1 - y0 + 1) * T;
      if (park) {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, PARK);
        parks.push({ x: rx, y: ry, w: rw, h: rh });
        continue;
      }
      // Split the block into lots.
      const cols = dname === 'downtown' || dname === 'heights' || dname === 'palmhills' ? 2 : dname === 'harbor' ? 1 : 3;
      const rows = dname === 'boardwalk' ? 1 : 2;
      const sw = 10; // sidewalk
      const bx = rx + sw, by = ry + sw, bw = rw - sw * 2, bh = rh - sw * 2;
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        const lw = bw / cols, lh = bh / rows;
        const ins = pal.inset + rnd() * 4;
        const b = {
          x: bx + c * lw + ins, y: by + r * lh + ins, w: lw - ins * 2, h: lh - ins * 2,
          height: Math.round(SF.lerp(pal.h[0], pal.h[1], rnd())),
          roof: rnd.pick(pal.roof), wall: pal.wall, district: dname, seed: rnd.int(1e6),
        };
        if (dname === 'harbor' && rnd() < 0.5) {
          // container stacks instead of one shed
          const n = 3 + rnd.int(3);
          for (let k = 0; k < n; k++) {
            buildings.push({ x: b.x + k * (b.w / n) + 2, y: b.y + 6, w: b.w / n - 4, h: b.h * 0.45,
              height: 10 + rnd.int(2) * 9, roof: rnd.pick(['#d1495b', '#2e86ab', '#edae49', '#3c8d5a', '#8e6c8a']),
              wall: '#333', district: dname, seed: rnd.int(1e6), container: true });
          }
          continue;
        }
        buildings.push(b);
        if (dname === 'palmhills') {
          trees.push({ x: b.x - ins * 0.5, y: b.y - ins * 0.5, r: 7, crown: 18, palm: true });
          if (rnd() < 0.6) trees.push({ x: b.x + b.w + ins * 0.5, y: b.y + b.h + ins * 0.5, r: 7, crown: 16, palm: true });
        }
      }
    }
    // Trees in parks (kept off the old road lines so the lanes stay open).
    const pocket = (x, y) => REMOVED.some((r) => r.ave != null
      ? (x === r.ave || x === r.ave + 1) && y >= r.y0 && y <= r.y1
      : (y === r.street || y === r.street + 1) && x >= r.x0 && x <= r.x1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (tiles[idx(x, y)] !== PARK) continue;
      if (pocket(x, y)) { if (rnd() < 0.15) decor.push({ type: 'bench', x: (x + 0.5) * T, y: (y + 0.5) * T }); continue; }
      if (rnd() < 0.42) trees.push({ x: (x + 0.2 + rnd() * 0.6) * T, y: (y + 0.2 + rnd() * 0.6) * T, r: 7, crown: 16 + rnd() * 12, palm: rnd() < 0.3 });
    }
    // A pond in Central Park.
    for (let y = 28; y <= 30; y++) for (let x = 46; x <= 49; x++) set(x, y, WATER);
    ponds.push({ x: 46 * T, y: 28 * T, w: 4 * T, h: 3 * T });
    // Beach decor: umbrellas, palms and towels on the sand.
    for (let x = 27; x < 87; x += 3) {
      if (rnd() < 0.6) decor.push({ type: 'umbrella', x: (x + rnd()) * T, y: (60.6 + rnd() * 1.6) * T, color: rnd.pick(['#ff5f6d', '#ffc371', '#4ecdc4', '#ffffff', '#a18cd1']) });
      if (rnd() < 0.35) trees.push({ x: (x + 1.5) * T, y: 60.3 * T, r: 6, crown: 20, palm: true });
    }
    // Drop trees that sit in water or on roads.
    const clean = trees.filter((t) => {
      const tx = Math.floor(t.x / T), ty = Math.floor(t.y / T);
      const v = tiles[idx(SF.clamp(tx, 0, W - 1), SF.clamp(ty, 0, H - 1))];
      return v === PARK || v === LAND || v === SAND;
    });

    // Spatial hash of solid things per tile.
    const solid = new Array(W * H);
    const addSolid = (o, x0, y0, x1, y1) => {
      for (let y = Math.max(0, Math.floor(y0 / T)); y <= Math.min(H - 1, Math.floor(y1 / T)); y++)
        for (let x = Math.max(0, Math.floor(x0 / T)); x <= Math.min(W - 1, Math.floor(x1 / T)); x++)
          (solid[idx(x, y)] || (solid[idx(x, y)] = [])).push(o);
    };
    for (const b of buildings) addSolid(b, b.x, b.y, b.x + b.w, b.y + b.h);
    for (const t of clean) addSolid(t, t.x - t.r, t.y - t.r, t.x + t.r, t.y + t.r);

    const world = {
      T, W, H, tiles, buildings, trees: clean, parks, ponds, decor, solid, landmarks: LANDMARKS,
      aves: AVES, streets: STREETS, boardwalk: BOARDWALK,
      width: W * T, height: H * T,
    };
    world.tile = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H ? WATER : tiles[idx(tx, ty)]);
    world.tileAt = (px, py) => world.tile(Math.floor(px / T), Math.floor(py / T));
    world.drivable = (v) => v === ROAD || v === PIER;
    world.district = (px, py) => district(Math.floor(px / T), Math.floor(py / T));
    world.districtName = (px, py) => DISTRICT_NAMES[world.district(px, py)];
    world.onBoardwalk = (px, py) => {
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      return tx >= 26 && ty >= BOARDWALK - 1 && ty <= BOARDWALK + 3 && world.tile(tx, ty) !== WATER;
    };
    world.solidNear = (px, py) => {
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      const out = [];
      for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const l = solid[idx(x, y)];
        if (l) for (const o of l) if (out.indexOf(o) < 0) out.push(o);
      }
      return out;
    };
    world.landmark = (id) => LANDMARKS.find((l) => l.id === id);
    world.placeName = function (px, py) {
      // nearest crossing as "Coral Ave & 3rd St"
      let ai = 0, si = 0, bd = 1e9, bs = 1e9;
      AVES.forEach((a, i) => { const d = Math.abs(aveX(a) - px); if (d < bd) { bd = d; ai = i; } });
      STREETS.forEach((s, i) => { const d = Math.abs(streetY(s) - py); if (d < bs) { bs = d; si = i; } });
      return AVE_NAMES[ai] + ' Ave & ' + STREET_NAMES[si];
    };
    world.T_TYPES = { LAND, ROAD, WATER, SAND, PARK, PIER };
    world.aveX = aveX; world.streetY = streetY;

    buildGraph(world);
    return world;
  }

  // Traffic graph: nodes at road crossings and road ends, edges along roads.
  function buildGraph(world) {
    const { T } = world;
    const isRoad = (tx, ty) => world.drivable(world.tile(tx, ty));
    const nodes = [], key = {};
    const addNode = (a, s) => {
      const k = a + ',' + s;
      if (key[k] != null) return key[k];
      key[k] = nodes.length;
      nodes.push({ id: nodes.length, x: aveX(a), y: streetY(s), a, s, edges: [], light: (a * 7 + s * 13) % 10 });
      return key[k];
    };
    // crossings that exist on the map
    for (const a of AVES) for (const s of STREETS) if (isRoad(a, s) && isRoad(a + 1, s + 1)) addNode(a, s);
    const link = (n1, n2) => { nodes[n1].edges.push(n2); nodes[n2].edges.push(n1); };
    // vertical links
    for (const a of AVES) {
      let prev = null;
      for (const s of STREETS) {
        const k = key[a + ',' + s];
        if (k == null) continue;
        if (prev != null) {
          let ok = true;
          for (let y = nodes[prev].s + 2; y < s; y++) if (!isRoad(a, y)) { ok = false; break; }
          if (ok) link(prev, k);
        }
        prev = k;
      }
    }
    for (const s of STREETS) {
      let prev = null;
      for (const a of AVES) {
        const k = key[a + ',' + s];
        if (k == null) continue;
        if (prev != null) {
          let ok = true;
          for (let x = nodes[prev].a + 2; x < a; x++) if (!isRoad(x, s)) { ok = false; break; }
          if (ok) link(prev, k);
        }
        prev = k;
      }
    }
    for (const n of nodes) n.lit = n.edges.length >= 3; // traffic light at real crossings
    world.nodes = nodes;
  }

  // A* over drivable tiles. Returns a list of tile-centre points, or null.
  SF.findPath = function (world, sx, sy, gx, gy) {
    const { T, W, H } = world;
    const start = [Math.floor(sx / T), Math.floor(sy / T)];
    const goal = [Math.floor(gx / T), Math.floor(gy / T)];
    const ok = (x, y) => world.drivable(world.tile(x, y));
    const snap = (p) => {
      if (ok(p[0], p[1])) return p;
      for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
        if (ok(p[0] + dx, p[1] + dy)) return [p[0] + dx, p[1] + dy];
      return null;
    };
    const s = snap(start), g = snap(goal);
    if (!s || !g) return null;
    const N = W * H, gScore = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1);
    // binary heap of [f, index]
    const open = [], closed = new Uint8Array(N);
    const push = (it) => { open.push(it); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => {
      const top = open[0], last = open.pop();
      if (open.length) { open[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i;
        if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r;
        if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } }
      return top;
    };
    const si = s[1] * W + s[0], gi = g[1] * W + g[0];
    gScore[si] = 0;
    push([Math.abs(s[0] - g[0]) + Math.abs(s[1] - g[1]), si]);
    while (open.length) {
      const cur = pop()[1];
      if (cur === gi) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % W, cy = (cur / W) | 0;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of nb) {
        const nx = cx + dx, ny = cy + dy;
        if (!ok(nx, ny)) continue;
        const ni = ny * W + nx;
        const ng = gScore[cur] + 1;
        if (ng < gScore[ni]) {
          gScore[ni] = ng; came[ni] = cur;
          push([ng + Math.abs(nx - g[0]) + Math.abs(ny - g[1]), ni]);
        }
      }
    }
    if (came[gi] < 0 && gi !== si) return null;
    const pts = [];
    for (let c = gi; c >= 0; c = came[c]) { pts.push({ x: (c % W + 0.5) * T, y: (((c / W) | 0) + 0.5) * T }); if (c === si) break; }
    pts.reverse();
    return pts;
  };

  SF.pathLength = function (pts) {
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return L;
  };

  SF.World = { build, T, W, H, LAND, ROAD, WATER, SAND, PARK, PIER, LANDMARKS, district, DISTRICT_NAMES, aveX, streetY };
  if (typeof module !== 'undefined' && module.exports) module.exports = SF.World;
})(typeof globalThis !== 'undefined' ? globalThis : this);
