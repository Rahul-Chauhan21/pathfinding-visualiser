// Lesson 4: A* Search
const GRID = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
];

const aStar = {
  lang: 'JavaScript',
  toggle: { label: 'Drop g(n) → Greedy Best-First' },
  files: { main: 'aStar.js', fixed: 'greedy.js' },
  learn: [
    'How f(n) = g(n) + h(n) combines true cost and remaining estimate',
    'How Manhattan distance guides A* toward Goal without expanding backward',
    'What an admissible heuristic is and why it guarantees optimality',
    'What happens when you drop g(n) or overestimate h(n)',
  ],
  codes: {
    main: [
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
    fixed: [
      'function greedy(grid, start, goal) {',
      '  const pq = [[h(start, goal), start]]',
      '  const seen = new Set([start]), prev = {}',
      '  while (pq.length) {',
      '    const [, u] = popMin(pq)',
      '    if (u === goal) return tracePath(prev, goal)',
      '    for (const v of neighbors(grid, u)) {',
      '      if (!seen.has(v)) {',
      '        seen.add(v); prev[v] = u',
      '        pq.push([h(v, goal), v]) // g(n) dropped!',
      '      }',
      '    }',
      '  }',
      '  return null',
      '}',
    ],
  },
  scene: { kit: 'grid', boardLabel: '5×7 grid · f = g + h' },
  steps: [
    {
      title: (fix) => (fix ? 'Score every tile by h(n) alone' : 'Score every tile with f = g + h'),
      tag: 'concept',
      hl: (fix) => (fix ? [2, 10] : [2, 12]),
      at: 'c:2,1',
      body: (fix) =>
        fix
          ? `<p>With <code>g(n)</code> dropped, Greedy scores tiles purely by Manhattan distance <code>h(n) = |dr| + |dc|</code> to <code>G</code>.</p>
            <p>Start sits 4 steps from <code>G</code>, so <code>h = 4</code>.</p>`
          : `<p>A* is Dijkstra with one extra term: <code>f(n) = g(n) + h(n)</code>. Here <code>g(n)</code> is exact cost from Start, and <code>h(n)</code> is the Manhattan distance estimate left to Goal.</p>
            <p>At <code>S(2,1)</code>, <code>g = 0</code> and <code>h = |2-2| + |5-1| = 4</code>, so <code>f = 4</code>.</p>`,
      key: { type: 'idea', text: 'g(n) anchors you to true cost; h(n) acts as a compass pulling the frontier toward Goal.' },
      state: (fix) => ({
        grid: GRID,
        start: [2, 1],
        goal: [2, 5],
        frontier: ['2,1'],
        labels: { '2,1': fix ? 'h=4' : 'f=4' },
        metrics: fix ? { Score: 'h only', 'h(S)': '4' } : { 'g(S)': '0', 'h(S)': '4', 'f(S)': '4' },
      }),
    },
    {
      title: (fix) => (fix ? 'Greedy sprints straight toward smaller h' : 'Stepping away from Goal costs more in f(n)'),
      tag: 'concept',
      hl: (fix) => (fix ? [10] : [9, 12]),
      at: 'c:2,2',
      body: (fix) =>
        fix
          ? `<p>Stepping right to <code>(2,2)</code> drops <code>h</code> to <b>3</b>, while stepping left to <code>(2,0)</code> raises <code>h</code> to <b>5</b>. Greedy pops <code>(2,2)</code> right away.</p>`
          : `<p>Look at the four neighbors of <code>S</code>. Stepping right to <code>(2,2)</code> gives <code>g=1, h=3 → f=4</code>. Stepping left to <code>(2,0)</code> gives <code>g=1, h=5 → f=6</code>!</p>
            <p>A* ignores the leftward tile completely — saving huge amounts of work compared to Dijkstra and BFS.</p>`,
      state: (fix) => ({
        grid: GRID,
        start: [2, 1],
        goal: [2, 5],
        visited: ['2,1'],
        frontier: ['1,1', '2,2', '3,1', '2,0'],
        current: '2,1',
        labels: fix
          ? { '2,2': 'h=3', '1,1': 'h=5', '3,1': 'h=5', '2,0': 'h=5' }
          : { '2,2': 'f=4', '1,1': 'f=6', '3,1': 'f=6', '2,0': 'f=6' },
        metrics: fix ? { 'Right (2,2)': 'h = 3', 'Left (2,0)': 'h = 5' } : { 'Right (2,2)': 'f = 4', 'Left (2,0)': 'f = 6' },
      }),
    },
    {
      title: 'Hit the wall, then pivot cleanly upward',
      tag: 'concept',
      hl: (fix) => (fix ? [5, 10] : [5, 12]),
      at: 'c:1,2',
      body: (fix) =>
        fix
          ? `<p>Popping <code>(2,2)</code> reveals the stone wall at <code>(2,3)</code>. Greedy expands <code>(1,2)</code> next because <code>h = 4</code> beats <code>(1,1)</code> at <code>h = 5</code>.</p>`
          : `<p>Popping <code>(2,2)</code> reveals the stone wall at <code>(2,3)</code>. Its open neighbors <code>(1,2)</code> and <code>(3,2)</code> have <code>g=2, h=4 → f=6</code>.</p>
            <p>The search hugs the wall upward toward the gap at row 0 — never touching column 0 at all.</p>`,
      state: (fix) => ({
        grid: GRID,
        start: [2, 1],
        goal: [2, 5],
        visited: ['2,1', '2,2'],
        frontier: ['1,2', '3,2', '1,1', '3,1', '2,0'],
        current: '2,2',
        labels: fix ? { '1,2': 'h=4', '3,2': 'h=4' } : { '1,2': 'f=6', '3,2': 'f=6' },
        metrics: { 'Col 0 visited': '0 tiles!', Next: '(1,2)' },
      }),
    },
    {
      title: 'Clear the gap and lock onto Goal',
      tag: 'deep',
      hl: (fix) => (fix ? [5, 10] : [5, 12]),
      at: 'c:0,3',
      guess: {
        q: 'Why must A*\'s heuristic h(n) NEVER overestimate the true remaining distance (stay admissible)?',
        opts: [
          'Overestimating h(n) makes Manhattan math slower to run',
          'Overestimating h(n) can skip a shorter optimal route',
          'Overestimating h(n) turns A* into Breadth-First Search',
        ],
        a: 1,
        why: 'If h(n) inflates the estimate of a tile on the true optimal route, A* may pop Goal along a worse detour first.',
      },
      body: (fix) =>
        fix
          ? `<p>Once Greedy rounds <code>(0,2)</code> into <code>(0,3)</code>, <code>h</code> drops 4 → 3 → 2 → 1 → 0 straight into Goal. On this simple wall Greedy gets lucky — on a U-trap or mud map, dropping <code>g(n)</code> breaks optimality.</p>`
          : `<p>Once A* rounds <code>(0,2)</code> into <code>(0,3)</code>, every step right lowers <code>h</code> by 1 while raising <code>g</code> by 1 — keeping <code>f = 8</code> flat straight into the goal.</p>
            <p>Because Manhattan distance on a 4-way grid with cost ≥ 1 never overestimates true cost, it is <b>admissible</b>.</p>`,
      key: { type: 'know', text: 'If h(n) = 0 everywhere, A* becomes Dijkstra. If g(n) = 0 everywhere, A* becomes Greedy Best-First.' },
      state: (fix) => ({
        grid: GRID,
        start: [2, 1],
        goal: [2, 5],
        visited: ['2,1', '2,2', '1,2', '0,2', '0,3'],
        frontier: ['0,4', '3,2', '1,1', '3,1', '0,1', '2,0'],
        current: '0,3',
        labels: fix ? { '0,4': 'h=3' } : { '0,4': 'f=8' },
        metrics: { 'Visited so far': '5', 'BFS needed': '15+' },
      }),
    },
    {
      title: (fix) => (fix ? 'Greedy reaches Goal fast — without guaranteeing optimal' : 'Optimal 8-hop path with half the visited tiles'),
      tag: (fix) => (fix ? 'problem' : 'fix'),
      hl: [6],
      hlType: (fix) => (fix ? 'bad' : 'good'),
      at: 'c:2,5',
      body: (fix) =>
        fix
          ? `<p>Greedy finishes in <b>9 expansions</b> here because this wall is straight. Because it ignored <code>g(n)</code>, it gives zero optimality guarantee on mud or U-traps.</p>`
          : `<p>A* reaches <code>G</code> with the exact optimal <b>8-hop</b> path after visiting roughly <b>half as many tiles</b> as BFS/Dijkstra on this same wall!</p>
            <p>Notice the entire left edge (column 0) and bottom corridor stayed untouched white paper.</p>`,
      state: (fix) => ({
        grid: GRID,
        start: [2, 1],
        goal: [2, 5],
        visited: fix
          ? ['2,1', '2,2', '1,2', '0,2', '0,3', '0,4', '0,5', '1,5']
          : ['2,1', '2,2', '1,2', '0,2', '0,3', '0,4', '0,5', '1,5', '1,4', '3,2'],
        path: ['2,1', '2,2', '1,2', '0,2', '0,3', '0,4', '0,5', '1,5', '2,5'],
        metrics: fix ? { 'Greedy visited': '9', Optimal: 'Not guaranteed' } : { 'A* visited': '11', 'BFS visited': '26' },
      }),
    },
    {
      title: (fix) => (fix ? 'Greedy is fast, but A* keeps optimality' : 'Why A* is the gold standard in games and maps'),
      tag: 'recap',
      hl: (fix) => (fix ? [5, 10] : [5, 12]),
      hlType: (fix) => (fix ? 'hl' : 'good'),
      at: 'c:2,1',
      guess: {
        q: 'You add weight-5 mud tiles to a 4-way grid (minimum tile cost is still 1). Is Manhattan distance still admissible for A*?',
        opts: [
          'Yes — every step costs >= 1, so it never overestimates',
          'No — mud breaks Manhattan distance on every grid',
          'Only if you multiply Manhattan distance by 5 first',
        ],
        a: 0,
        why: 'Admissible means h(n) <= true cost. Since every step costs at least 1 (and mud costs 5), Manhattan distance stays a valid lower bound!',
      },
      body: (fix) =>
        fix
          ? `<p>Greedy drops <code>g(n)</code> to chase <code>h(n)</code> alone. Turn off the toggle above to restore <code>g(n) + h(n)</code> and A*'s weighted optimality guarantee.</p>`
          : `<p>A* combines the best of both worlds: Dijkstra's <b>exact weighted optimality</b> plus a heuristic compass that prunes useless branches.</p>
            <p>Next: see what breaks when you drop <code>g(n)</code> on a concave wall in <b>Greedy Best-First Search</b>.</p>`,
      key: { type: 'idea', text: 'A*: optimal with any admissible h(n), handles weighted terrain, and expands far fewer tiles than Dijkstra.' },
      state: (fix) => ({
        grid: GRID,
        start: [2, 1],
        goal: [2, 5],
        path: ['2,1', '2,2', '1,2', '0,2', '0,3', '0,4', '0,5', '1,5', '2,5'],
        metrics: fix ? { Optimal: 'No', Weighted: 'No' } : { Optimal: 'Yes ✓', Weighted: 'Yes ✓' },
      }),
    },
  ],
  quiz: [
    {
      q: 'What does f(n) = g(n) + h(n) represent in A*?',
      opts: ['Cost spent so far plus estimated cost left to Goal', 'Estimated cost from Start minus distance from Goal', 'Wall count around n plus visited neighbor count', 'Depth of the recursion stack plus board width'],
      a: 0,
      why: 'g(n) is the exact known cost from Start; h(n) estimates the remaining cost from n to Goal.',
      scene: 0,
    },
    {
      q: 'What makes a heuristic h(n) admissible?',
      opts: ['It never overestimates the true remaining cost', 'It always equals twice the Manhattan distance', 'It returns zero only on weighted mud tiles', 'It ignores walls and doubles the hop count'],
      a: 0,
      why: 'As long as h(n) <= true remaining cost everywhere, A* is guaranteed to pop Goal with an optimal path.',
      scene: 3,
    },
    {
      q: 'What algorithm do you get if you set h(n) = 0 for every tile in A*?',
      opts: ["Dijkstra's Algorithm", 'Depth-First Search', 'Greedy Best-First', 'Bidirectional BFS'],
      a: 0,
      why: 'With h(n) = 0, f(n) = g(n), which orders the priority queue purely by true cost from Start — Dijkstra.',
      scene: 3,
    },
    {
      q: 'Why does A* visit fewer tiles than BFS/Dijkstra on a grid with walls?',
      opts: ['Tiles stepping away from Goal get higher f(n) and wait', 'A* jumps directly over single-tile stone walls', 'A* stops expanding after 10 tiles automatically', 'BFS visits every tile on the board twice by design'],
      a: 0,
      why: 'Stepping away from Goal increases both g(n) and h(n), pushing backward tiles to the back of the priority queue.',
      scene: 1,
    },
    {
      q: 'On a 4-way grid with cost-1 grass and cost-5 mud, is Manhattan distance admissible?',
      opts: ['Yes, because every move costs at least 1', 'No, because mud tiles cost 5 instead of 1', 'Only when no mud sits between S and G', 'Only if you divide Manhattan distance by 5'],
      a: 0,
      why: 'True cost is always >= Manhattan distance since every move costs at least 1.',
      scene: 5,
    },
  ],
};

export default aStar;
