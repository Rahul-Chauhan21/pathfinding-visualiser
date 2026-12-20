// Pure pathfinding algorithms (BFS, DFS, Dijkstra, A*, Greedy Best-First, Bidirectional BFS)
// with deterministic immutable trace generation for the 3D Sandbox and unit tests.
// Cell values in grid[r][c]: 0 = open (cost 1), 1 = wall, 5 = mud/heavy terrain (cost 5).

export const ALGO_META = {
  astar: {
    id: 'astar',
    name: 'A* Search',
    short: 'A*',
    emoji: '⭐',
    time: 'O((V+E) log V)',
    optimal: 'Yes (weighted)',
    weighted: true,
    lessonId: 'a-star',
    code: [
      'function aStar(grid, start, goal) {',
      '  const pq = [[h(start, goal), 0, start]]',
      '  const g = { [start]: 0 }, prev = {}',
      '  while (pq.length) {',
      '    const [, dist, u] = popMin(pq)',
      '    if (u === goal) return tracePath(prev, goal)',
      '    if (dist > g[u]) continue',
      '    for (const v of neighbors(grid, u)) {',
      '      const nd = dist + weight(grid, v)',
      '      if (nd < (g[v] ?? Infinity)) {',
      '        g[v] = nd; prev[v] = u',
      '        pq.push([nd + h(v, goal), nd, v])',
      '      }',
      '    }',
      '  }',
      '  return null',
      '}',
    ],
  },
  dijkstra: {
    id: 'dijkstra',
    name: "Dijkstra's Algorithm",
    short: 'Dijkstra',
    emoji: '⚖️',
    time: 'O((V+E) log V)',
    optimal: 'Yes (weighted)',
    weighted: true,
    lessonId: 'dijkstra',
    code: [
      'function dijkstra(grid, start, goal) {',
      '  const pq = [[0, start]]',
      '  const dist = { [start]: 0 }, prev = {}',
      '  while (pq.length) {',
      '    const [d, u] = popMin(pq)',
      '    if (u === goal) return tracePath(prev, goal)',
      '    if (d > dist[u]) continue',
      '    for (const v of neighbors(grid, u)) {',
      '      const nd = d + weight(grid, v)',
      '      if (nd < (dist[v] ?? Infinity)) {',
      '        dist[v] = nd; prev[v] = u',
      '        pq.push([nd, v])',
      '      }',
      '    }',
      '  }',
      '  return null',
      '}',
    ],
  },
  bfs: {
    id: 'bfs',
    name: 'Breadth-First Search',
    short: 'BFS',
    emoji: '🌊',
    time: 'O(V + E)',
    optimal: 'Unweighted only',
    weighted: false,
    lessonId: 'bfs',
    code: [
      'function bfs(grid, start, goal) {',
      '  const queue = [start]',
      '  const seen = new Set([start]), prev = {}',
      '  while (queue.length) {',
      '    const u = queue.shift()',
      '    if (u === goal) return tracePath(prev, goal)',
      '    for (const v of neighbors(grid, u)) {',
      '      if (!seen.has(v)) {',
      '        seen.add(v); prev[v] = u',
      '        queue.push(v)',
      '      }',
      '    }',
      '  }',
      '  return null',
      '}',
    ],
  },
  bibfs: {
    id: 'bibfs',
    name: 'Bidirectional BFS',
    short: 'Bi-BFS',
    emoji: '🤝',
    time: 'O(b^(d/2))',
    optimal: 'Unweighted only',
    weighted: false,
    lessonId: 'bidirectional-bfs',
    code: [
      'function biBfs(grid, start, goal) {',
      '  let qA = [start], qB = [goal]',
      '  const pA = { [start]: null }, pB = { [goal]: null }',
      '  while (qA.length && qB.length) {',
      '    const hit = expandLayer(grid, qA, pA, pB)',
      '    if (hit) return joinPaths(pA, pB, hit)',
      '    const hit2 = expandLayer(grid, qB, pB, pA)',
      '    if (hit2) return joinPaths(pA, pB, hit2)',
      '  }',
      '  return null',
      '}',
    ],
  },
  greedy: {
    id: 'greedy',
    name: 'Greedy Best-First',
    short: 'Greedy',
    emoji: '🧲',
    time: 'O((V+E) log V)',
    optimal: 'No',
    weighted: false,
    lessonId: 'greedy-bfs',
    code: [
      'function greedyBestFirst(grid, start, goal) {',
      '  const pq = [[h(start, goal), start]]',
      '  const seen = new Set([start]), prev = {}',
      '  while (pq.length) {',
      '    const [, u] = popMin(pq)',
      '    if (u === goal) return tracePath(prev, goal)',
      '    for (const v of neighbors(grid, u)) {',
      '      if (!seen.has(v)) {',
      '        seen.add(v); prev[v] = u',
      '        pq.push([h(v, goal), v])',
      '      }',
      '    }',
      '  }',
      '  return null',
      '}',
    ],
  },
  dfs: {
    id: 'dfs',
    name: 'Depth-First Search',
    short: 'DFS',
    emoji: '🕳️',
    time: 'O(V + E)',
    optimal: 'No',
    weighted: false,
    lessonId: 'dfs',
    code: [
      'function dfs(grid, start, goal) {',
      '  const stack = [start]',
      '  const seen = new Set(), prev = {}',
      '  while (stack.length) {',
      '    const u = stack.pop()',
      '    if (seen.has(u)) continue',
      '    seen.add(u)',
      '    if (u === goal) return tracePath(prev, goal)',
      '    for (const v of neighbors(grid, u)) {',
      '      if (!seen.has(v)) { prev[v] = u; stack.push(v) }',
      '    }',
      '  }',
      '  return null',
      '}',
    ],
  },
};

export const ALGO_LIST = Object.values(ALGO_META);

export const keyOf = (r, c) => `${r},${c}`;
export const parseKey = (k) => k.split(',').map(Number);
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];

export function manhattan(a, b) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
}

export function cellWeight(grid, r, c) {
  return grid[r][c] === 5 ? 5 : 1;
}

function getNeighbors(grid, r, c) {
  const rows = grid.length;
  const cols = grid[0].length;
  const out = [];
  for (const [dr, dc] of DIRS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] !== 1) {
      out.push([nr, nc]);
    }
  }
  return out;
}

function reconstruct(prev, endKey) {
  const path = [];
  let cur = endKey;
  while (cur != null) {
    path.push(cur);
    cur = prev[cur] ?? null;
  }
  path.reverse();
  return path;
}

export function pathCost(grid, path) {
  if (!path || path.length <= 1) return 0;
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const [r, c] = parseKey(path[i]);
    total += cellWeight(grid, r, c);
  }
  return total;
}

function makeRecorder(grid, start, goal, initExtra = {}) {
  const startK = keyOf(...start);
  const goalK = keyOf(...goal);
  const steps = [];
  const push = (extra) => {
    steps.push({
      grid,
      start,
      goal,
      visited: [],
      frontier: [],
      visitedB: [],
      frontierB: [],
      current: null,
      path: [],
      cost: null,
      found: null,
      line: 1,
      hlType: 'hl',
      note: '',
      ...extra,
    });
  };
  push({
    line: 1,
    frontier: [startK],
    note: `Ready: search from S(${start[0]},${start[1]}) to G(${goal[0]},${goal[1]}).`,
    ...initExtra,
  });
  return { startK, goalK, steps, push };
}

export function traceBFS(grid, start, goal) {
  const r = makeRecorder(grid, start, goal);
  const q = [r.startK];
  const seen = new Set([r.startK]);
  const visited = [];
  const prev = { [r.startK]: null };

  while (q.length) {
    const u = q.shift();
    visited.push(u);
    if (u === r.goalK) {
      const path = reconstruct(prev, u);
      const cost = pathCost(grid, path);
      r.push({
        visited: visited.slice(),
        frontier: q.slice(),
        current: u,
        path,
        cost,
        found: true,
        line: 6,
        hlType: 'good',
        at: `c:${u}`,
        note: `Reached G in ${path.length - 1} hops (terrain cost ${cost}) after visiting ${visited.length} tiles.`,
      });
      return r.steps;
    }
    const [ur, uc] = parseKey(u);
    for (const [nr, nc] of getNeighbors(grid, ur, uc)) {
      const vk = keyOf(nr, nc);
      if (!seen.has(vk)) {
        seen.add(vk);
        prev[vk] = u;
        q.push(vk);
      }
    }
    r.push({
      visited: visited.slice(),
      frontier: q.slice(),
      current: u,
      line: 10,
      hlType: 'hl',
      at: `c:${u}`,
      note: `Pop (${ur},${uc}) from queue; frontier holds ${q.length} tile${q.length === 1 ? '' : 's'}.`,
    });
  }

  r.push({
    visited: visited.slice(),
    found: false,
    line: 14,
    hlType: 'bad',
    note: `No path exists — explored all ${visited.length} reachable tiles.`,
  });
  return r.steps;
}

export function traceDFS(grid, start, goal) {
  const r = makeRecorder(grid, start, goal);
  const stack = [r.startK];
  const seen = new Set();
  const visited = [];
  const prev = { [r.startK]: null };

  while (stack.length) {
    const u = stack.pop();
    if (seen.has(u)) continue;
    seen.add(u);
    visited.push(u);
    if (u === r.goalK) {
      const path = reconstruct(prev, u);
      const cost = pathCost(grid, path);
      const frontier = [...new Set(stack.filter((k) => !seen.has(k)))];
      r.push({
        visited: visited.slice(),
        frontier,
        current: u,
        path,
        cost,
        found: true,
        line: 8,
        hlType: 'good',
        at: `c:${u}`,
        note: `Found G with a ${path.length - 1}-step path (cost ${cost}) after visiting ${visited.length} tiles.`,
      });
      return r.steps;
    }
    const [ur, uc] = parseKey(u);
    const nbrs = getNeighbors(grid, ur, uc).reverse();
    for (const [nr, nc] of nbrs) {
      const vk = keyOf(nr, nc);
      if (!seen.has(vk)) {
        prev[vk] = u;
        stack.push(vk);
      }
    }
    const frontier = [...new Set(stack.filter((k) => !seen.has(k)))];
    r.push({
      visited: visited.slice(),
      frontier,
      current: u,
      line: 10,
      hlType: 'hl',
      at: `c:${u}`,
      note: `Pop (${ur},${uc}) off stack; plunging deeper (${frontier.length} queued).`,
    });
  }

  r.push({
    visited: visited.slice(),
    found: false,
    line: 13,
    hlType: 'bad',
    note: `No path exists — DFS exhausted all ${visited.length} reachable tiles.`,
  });
  return r.steps;
}

function popMinIdx(pq) {
  let best = 0;
  for (let i = 1; i < pq.length; i++) {
    if (pq[i][0] < pq[best][0] || (pq[i][0] === pq[best][0] && pq[i][1] < pq[best][1])) {
      best = i;
    }
  }
  const item = pq[best];
  pq.splice(best, 1);
  return item;
}

export function traceDijkstra(grid, start, goal) {
  const r = makeRecorder(grid, start, goal);
  const pq = [[0, 0, r.startK]];
  const dist = { [r.startK]: 0 };
  const prev = { [r.startK]: null };
  const closed = new Set();
  const visited = [];
  let seq = 1;

  while (pq.length) {
    const [d, , u] = popMinIdx(pq);
    if (closed.has(u) || d > dist[u]) continue;
    closed.add(u);
    visited.push(u);

    if (u === r.goalK) {
      const path = reconstruct(prev, u);
      const cost = pathCost(grid, path);
      r.push({
        visited: visited.slice(),
        frontier: [...new Set(pq.map((e) => e[2]).filter((k) => !closed.has(k)))],
        current: u,
        path,
        cost,
        found: true,
        line: 6,
        hlType: 'good',
        at: `c:${u}`,
        note: `Optimal path found! Total cost ${cost} (${path.length - 1} steps) after ${visited.length} expansions.`,
      });
      return r.steps;
    }

    const [ur, uc] = parseKey(u);
    for (const [nr, nc] of getNeighbors(grid, ur, uc)) {
      const vk = keyOf(nr, nc);
      const nd = d + cellWeight(grid, nr, nc);
      if (nd < (dist[vk] ?? Infinity)) {
        dist[vk] = nd;
        prev[vk] = u;
        pq.push([nd, seq++, vk]);
      }
    }

    r.push({
      visited: visited.slice(),
      frontier: [...new Set(pq.map((e) => e[2]).filter((k) => !closed.has(k)))],
      current: u,
      line: 12,
      hlType: 'hl',
      at: `c:${u}`,
      note: `Expand cheapest tile (${ur},${uc}) at cost ${d}.`,
    });
  }

  r.push({
    visited: visited.slice(),
    found: false,
    line: 16,
    hlType: 'bad',
    note: `No path exists — Dijkstra explored ${visited.length} reachable tiles.`,
  });
  return r.steps;
}

export function traceAStar(grid, start, goal) {
  const r = makeRecorder(grid, start, goal);
  const h0 = manhattan(start, goal);
  const pq = [[h0, h0, 0, 0, r.startK]];
  const gScore = { [r.startK]: 0 };
  const prev = { [r.startK]: null };
  const closed = new Set();
  const visited = [];
  let seq = 1;

  while (pq.length) {
    let best = 0;
    for (let i = 1; i < pq.length; i++) {
      if (
        pq[i][0] < pq[best][0] ||
        (pq[i][0] === pq[best][0] && pq[i][1] < pq[best][1]) ||
        (pq[i][0] === pq[best][0] && pq[i][1] === pq[best][1] && pq[i][3] < pq[best][3])
      ) {
        best = i;
      }
    }
    const [f, h, d, , u] = pq.splice(best, 1)[0];
    if (closed.has(u) || d > gScore[u]) continue;
    closed.add(u);
    visited.push(u);

    if (u === r.goalK) {
      const path = reconstruct(prev, u);
      const cost = pathCost(grid, path);
      r.push({
        visited: visited.slice(),
        frontier: [...new Set(pq.map((e) => e[4]).filter((k) => !closed.has(k)))],
        current: u,
        path,
        cost,
        found: true,
        line: 6,
        hlType: 'good',
        at: `c:${u}`,
        note: `Optimal path! Cost ${cost} (${path.length - 1} steps) after expanding only ${visited.length} tiles.`,
      });
      return r.steps;
    }

    const [ur, uc] = parseKey(u);
    for (const [nr, nc] of getNeighbors(grid, ur, uc)) {
      const vk = keyOf(nr, nc);
      const nd = d + cellWeight(grid, nr, nc);
      if (nd < (gScore[vk] ?? Infinity)) {
        gScore[vk] = nd;
        prev[vk] = u;
        const hv = manhattan([nr, nc], goal);
        pq.push([nd + hv, hv, nd, seq++, vk]);
      }
    }

    r.push({
      visited: visited.slice(),
      frontier: [...new Set(pq.map((e) => e[4]).filter((k) => !closed.has(k)))],
      current: u,
      line: 12,
      hlType: 'hl',
      at: `c:${u}`,
      note: `Expand (${ur},${uc}): f=${f} (g=${d} + h=${h}).`,
    });
  }

  r.push({
    visited: visited.slice(),
    found: false,
    line: 16,
    hlType: 'bad',
    note: `No path exists — A* exhausted ${visited.length} reachable tiles.`,
  });
  return r.steps;
}

export function traceGreedy(grid, start, goal) {
  const r = makeRecorder(grid, start, goal);
  const pq = [[manhattan(start, goal), 0, r.startK]];
  const seen = new Set([r.startK]);
  const visited = [];
  const prev = { [r.startK]: null };
  let seq = 1;

  while (pq.length) {
    const [h, , u] = popMinIdx(pq);
    visited.push(u);
    if (u === r.goalK) {
      const path = reconstruct(prev, u);
      const cost = pathCost(grid, path);
      r.push({
        visited: visited.slice(),
        frontier: pq.map((e) => e[2]),
        current: u,
        path,
        cost,
        found: true,
        line: 6,
        hlType: 'good',
        at: `c:${u}`,
        note: `Reached G in ${visited.length} expansions (path cost ${cost}, ${path.length - 1} steps — not guaranteed shortest).`,
      });
      return r.steps;
    }
    const [ur, uc] = parseKey(u);
    for (const [nr, nc] of getNeighbors(grid, ur, uc)) {
      const vk = keyOf(nr, nc);
      if (!seen.has(vk)) {
        seen.add(vk);
        prev[vk] = u;
        pq.push([manhattan([nr, nc], goal), seq++, vk]);
      }
    }
    r.push({
      visited: visited.slice(),
      frontier: pq.map((e) => e[2]),
      current: u,
      line: 10,
      hlType: 'hl',
      at: `c:${u}`,
      note: `Pick closest-looking tile (${ur},${uc}) with h=${h}.`,
    });
  }

  r.push({
    visited: visited.slice(),
    found: false,
    line: 14,
    hlType: 'bad',
    note: `No path exists — Greedy explored ${visited.length} tiles.`,
  });
  return r.steps;
}

export function traceBiBFS(grid, start, goal) {
  const goalKInit = keyOf(...goal);
  const r = makeRecorder(grid, start, goal, { frontierB: [goalKInit] });
  if (r.startK === r.goalK) {
    r.push({
      visited: [r.startK],
      path: [r.startK],
      cost: 0,
      found: true,
      line: 6,
      hlType: 'good',
      at: `c:${r.startK}`,
      note: 'Start and goal are the same tile!',
    });
    return r.steps;
  }

  const qA = [r.startK];
  const qB = [r.goalK];
  const pA = { [r.startK]: null };
  const pB = { [r.goalK]: null };
  const visA = [];
  const visB = [];

  const joinPaths = (meet) => {
    const left = reconstruct(pA, meet);
    const right = reconstruct(pB, meet).reverse().slice(1);
    return [...left, ...right];
  };

  // True layer-by-layer bidirectional expansion (matches expandLayer() in displayed code)
  while (qA.length && qB.length) {
    let layerA = qA.length;
    while (layerA--) {
      const uA = qA.shift();
      visA.push(uA);
      const [ar, ac] = parseKey(uA);
      for (const [nr, nc] of getNeighbors(grid, ar, ac)) {
        const vk = keyOf(nr, nc);
        if (!(vk in pA)) {
          pA[vk] = uA;
          if (vk in pB) {
            const path = joinPaths(vk);
            const cost = pathCost(grid, path);
            r.push({
              visited: visA.slice(),
              frontier: qA.slice(),
              visitedB: visB.slice(),
              frontierB: qB.slice(),
              current: vk,
              path,
              cost,
              found: true,
              line: 6,
              hlType: 'good',
              at: `c:${vk}`,
              note: `Frontiers collided at (${nr},${nc})! Shortest unweighted path: ${path.length - 1} hops (cost ${cost}).`,
            });
            return r.steps;
          }
          qA.push(vk);
        }
      }
      r.push({
        visited: visA.slice(),
        frontier: qA.slice(),
        visitedB: visB.slice(),
        frontierB: qB.slice(),
        current: uA,
        line: 5,
        hlType: 'hl',
        at: `c:${uA}`,
        note: `Start layer expands (${ar},${ac}); ${visA.length + visB.length} total visited.`,
      });
    }

    if (!qA.length || !qB.length) break;

    let layerB = qB.length;
    while (layerB--) {
      const uB = qB.shift();
      visB.push(uB);
      const [br, bc] = parseKey(uB);
      for (const [nr, nc] of getNeighbors(grid, br, bc)) {
        const vk = keyOf(nr, nc);
        if (!(vk in pB)) {
          pB[vk] = uB;
          if (vk in pA) {
            const path = joinPaths(vk);
            const cost = pathCost(grid, path);
            r.push({
              visited: visA.slice(),
              frontier: qA.slice(),
              visitedB: visB.slice(),
              frontierB: qB.slice(),
              current: vk,
              path,
              cost,
              found: true,
              line: 8,
              hlType: 'good',
              at: `c:${vk}`,
              note: `Goal layer met Start layer at (${nr},${nc})! Path: ${path.length - 1} hops (cost ${cost}).`,
            });
            return r.steps;
          }
          qB.push(vk);
        }
      }
      r.push({
        visited: visA.slice(),
        frontier: qA.slice(),
        visitedB: visB.slice(),
        frontierB: qB.slice(),
        current: uB,
        line: 7,
        hlType: 'hl',
        at: `c:${uB}`,
        note: `Goal layer expands (${br},${bc}); ${visA.length + visB.length} total visited.`,
      });
    }
  }

  r.push({
    visited: visA.slice(),
    visitedB: visB.slice(),
    found: false,
    line: 10,
    hlType: 'bad',
    note: `No path exists — waves never met (${visA.length + visB.length} visited).`,
  });
  return r.steps;
}

export const TRACERS = {
  astar: traceAStar,
  dijkstra: traceDijkstra,
  bfs: traceBFS,
  bibfs: traceBiBFS,
  greedy: traceGreedy,
  dfs: traceDFS,
};

export function makePresetGrid(size, preset = 'utrap') {
  const n = Math.max(7, Math.min(13, size));
  const grid = Array.from({ length: n }, () => Array(n).fill(0));
  const mid = Math.floor(n / 2);
  let start = [mid, 1];
  let goal = [mid, n - 2];

  if (preset === 'clear') {
    return { grid, start, goal };
  }

  if (preset === 'utrap') {
    const wallCol = Math.min(n - 3, mid + 1);
    for (let r = 1; r <= n - 2; r++) grid[r][wallCol] = 1;
    for (let c = Math.max(2, wallCol - 3); c <= wallCol; c++) {
      grid[1][c] = 1;
      grid[n - 2][c] = 1;
    }
    start = [mid, 1];
    goal = [mid, n - 1];
    grid[start[0]][start[1]] = 0;
    grid[goal[0]][goal[1]] = 0;
    return { grid, start, goal };
  }

  if (preset === 'mud') {
    // Weighted mud swamp whose cost strictly exceeds going around the open bottom rim at ALL sizes (7..13)
    const mudHalf = Math.max(1, Math.floor(n / 4));
    for (let r = 1; r <= n - 2; r++) {
      for (let c = mid - mudHalf; c <= mid + mudHalf; c++) {
        if (c > 0 && c < n - 1) grid[r][c] = 5;
      }
    }
    grid[0][mid] = 1;
    grid[1][mid] = 1;
    start = [mid, 0];
    goal = [mid, n - 1];
    grid[start[0]][start[1]] = 0;
    grid[goal[0]][goal[1]] = 0;
    return { grid, start, goal };
  }

  if (preset === 'spiral') {
    for (let c = 1; c < n - 1; c++) grid[1][c] = 1;
    for (let r = 1; r < n - 1; r++) grid[r][n - 2] = 1;
    for (let c = 2; c < n - 1; c++) grid[n - 2][c] = 1;
    for (let r = 3; r < n - 2; r++) grid[r][2] = 1;
    grid[mid][n - 2] = 0;
    start = [0, 0];
    goal = [mid, mid];
    grid[start[0]][start[1]] = 0;
    grid[goal[0]][goal[1]] = 0;
    return { grid, start, goal };
  }

  // Random obstacle + mud maze with deterministic L-corridor fallback so it is always solvable
  start = [1, 1];
  goal = [n - 2, n - 2];
  let solvable = false;
  for (let attempt = 0; attempt < 25; attempt++) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const rnd = Math.random();
        grid[r][c] = rnd < 0.27 ? 1 : rnd < 0.37 ? 5 : 0;
      }
    }
    grid[start[0]][start[1]] = 0;
    grid[goal[0]][goal[1]] = 0;
    const testTrace = traceBFS(grid, start, goal);
    if (testTrace[testTrace.length - 1].found) {
      solvable = true;
      break;
    }
  }
  if (!solvable) {
    for (let c = start[1]; c <= goal[1]; c++) grid[start[0]][c] = 0;
    for (let r = start[0]; r <= goal[0]; r++) grid[r][goal[1]] = 0;
  }
  return { grid, start, goal };
}
