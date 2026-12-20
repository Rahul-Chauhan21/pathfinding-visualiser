// Lesson 1: Breadth-First Search (BFS)
const OPEN_GRID = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
];

const WALL_GRID = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
];

const bfs = {
  lang: 'JavaScript',
  toggle: { label: 'Place wall in front of goal' },
  learn: [
    'Why a FIFO queue explores tiles strictly in order of hop distance',
    'How the seen set stops infinite loops between neighbor tiles',
    'How parent pointers reconstruct the shortest path backward',
    'Why BFS is optimal only when every step has equal cost',
  ],
  codes: {
    main: [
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
  scene: { kit: 'grid', boardLabel: '5×7 unweighted grid' },
  steps: [
    {
      title: 'Seed the queue with Start',
      tag: 'concept',
      hl: [2, 3],
      at: 'c:2,1',
      body: `<p>BFS puts <code>start</code> into a <b>first-in, first-out queue</b> and marks it <code>seen</code> immediately.</p>
        <p>Every open tile costs 1 step to enter. Your goal is to reach the purple <code>G</code> tile in the fewest hops.</p>`,
      key: { type: 'idea', text: 'A FIFO queue ensures every tile at distance d is visited before any tile at distance d + 1.' },
      state: (fix) => ({
        grid: fix ? WALL_GRID : OPEN_GRID,
        start: [2, 1],
        goal: [2, 5],
        frontier: ['2,1'],
        metrics: { Queue: '1 tile', Distance: '0' },
      }),
    },
    {
      title: 'Distance 1: enqueue the four neighbors',
      tag: 'concept',
      hl: [5, 7, 9, 10],
      at: 'c:2,2',
      body: `<p>Pop <code>S</code> from the front of the queue and inspect its four orthogonal neighbors. Each unseen neighbor joins the back of the queue at distance <b>1</b>.</p>
        <p>Notice <code>seen.add(v)</code> happens <b>on enqueue</b>, not on pop — otherwise the same tile gets queued twice.</p>`,
      state: (fix) => ({
        grid: fix ? WALL_GRID : OPEN_GRID,
        start: [2, 1],
        goal: [2, 5],
        visited: ['2,1'],
        frontier: ['1,1', '2,2', '3,1', '2,0'],
        current: '2,1',
        labels: { '1,1': '1', '2,2': '1', '3,1': '1', '2,0': '1' },
        metrics: { Ring: 'd = 1', Frontier: '4 tiles' },
      }),
    },
    {
      title: (fix) => (fix ? 'Distance 2 hits the stone wall' : 'Distance 2 widens the diamond ring'),
      tag: (fix) => (fix ? 'problem' : 'concept'),
      hl: [5, 7, 10],
      hlType: (fix) => (fix ? 'bad' : 'hl'),
      at: (fix) => (fix ? 'c:1,2' : 'c:2,3'),
      body: (fix) =>
        fix
          ? `<p>The wave reaches column 2 and runs straight into the wall at column 3. Walls are skipped by <code>neighbors()</code>, so the frontier curls around the top and bottom edges.</p>`
          : `<p>Every tile at distance 1 pops next, pushing their unseen neighbors into ring <b>2</b>. On an open grid, BFS ripples outward like a diamond wave.</p>`,
      state: (fix) => ({
        grid: fix ? WALL_GRID : OPEN_GRID,
        start: [2, 1],
        goal: [2, 5],
        visited: ['2,1', '1,1', '2,2', '3,1', '2,0'],
        frontier: fix ? ['0,1', '1,2', '3,2', '4,1', '1,0', '3,0'] : ['0,1', '1,2', '2,3', '3,2', '4,1', '1,0', '3,0'],
        current: '2,2',
        labels: fix
          ? { '0,1': '2', '1,2': '2', '3,2': '2', '4,1': '2' }
          : { '0,1': '2', '1,2': '2', '2,3': '2', '3,2': '2', '4,1': '2' },
        metrics: fix ? { Ring: 'd = 2', Blocked: 'col 3' } : { Ring: 'd = 2', Frontier: '7 tiles' },
      }),
    },
    {
      title: (fix) => (fix ? 'Waves bend cleanly around the wall' : 'BFS expands in all directions equally'),
      tag: 'deep',
      hl: [4, 5, 10],
      at: (fix) => (fix ? 'c:0,3' : 'c:2,4'),
      guess: {
        q: (fix) =>
          fix
            ? 'With the 3-tile wall blocking column 3, what is the shortest hop count from S(2,1) to G(2,5)?'
            : 'Why is the very first path BFS finds to G guaranteed to be the shortest unweighted path?',
        opts: (fix) =>
          fix
            ? ['4 hops straight through', '8 hops around the top or bottom gap', '12 hops hugging the outer edge']
            : [
                'Because BFS checks goal neighbors before start neighbors',
                'Because FIFO order explores all shorter distances first',
                'Because walls force every path to have the same length',
              ],
        a: 1,
        why: (fix) =>
          fix
            ? 'Going up 2 rows to row 0, crossing column 3 at (0,3), and stepping back down to G(2,5) takes 2 + 4 + 2 = 8 hops.'
            : 'Since every distance-d tile pops before any distance-(d+1) tile, no shorter route can remain undiscovered when G is reached.',
      },
      body: (fix) =>
        fix
          ? `<p>The wave slips through the open corners at <code>(0,3)</code> and <code>(4,3)</code> simultaneously. BFS explores both detours fairly until one reaches <code>G</code>.</p>`
          : `<p>Notice a downside too: BFS has no idea <code>G</code> lies to the right, so it expands leftward and vertically just as eagerly as rightward.</p>`,
      state: (fix) =>
        fix
          ? {
              grid: WALL_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '2,2', '3,1', '2,0', '0,1', '1,2', '3,2', '4,1', '1,0', '3,0', '0,2', '4,2', '0,0', '4,0'],
              frontier: ['0,3', '4,3'],
              current: '0,2',
              labels: { '0,3': '4', '4,3': '4' },
              metrics: { Ring: 'd = 4', Gaps: 'row 0 & 4' },
            }
          : {
              grid: OPEN_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '2,2', '3,1', '2,0', '0,1', '1,2', '2,3', '3,2', '4,1', '1,0', '3,0'],
              frontier: ['0,2', '1,3', '2,4', '3,3', '4,2', '0,0', '4,0'],
              current: '2,3',
              labels: { '2,4': '3', '1,3': '3', '3,3': '3' },
              metrics: { Ring: 'd = 3', Visited: '12' },
            },
    },
    {
      title: 'Trace prev[] pointers backward to Start',
      tag: 'fix',
      hl: [6, 9],
      hlType: 'good',
      at: 'c:2,5',
      body: (fix) =>
        fix
          ? `<p>The wave wraps around row 0 and touches <code>G</code> at hop <b>8</b>. Walking <code>prev[v]</code> backward from <code>G</code> to <code>S</code> produces the glowing green shortest path.</p>`
          : `<p>Ring 4 touches <code>G</code>. Because every enqueue recorded <code>prev[v] = u</code>, following pointers back from <code>G</code> to <code>S</code> reconstructs the exact <b>4-hop</b> shortest path.</p>`,
      state: (fix) =>
        fix
          ? {
              grid: WALL_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '2,2', '3,1', '2,0', '0,1', '1,2', '3,2', '4,1', '1,0', '3,0', '0,2', '4,2', '0,0', '4,0', '0,3', '4,3', '0,4', '4,4', '0,5', '1,4', '3,4', '4,5', '1,5', '3,5'],
              path: ['2,1', '1,1', '0,1', '0,2', '0,3', '0,4', '0,5', '1,5', '2,5'],
              metrics: { Hops: '8 (optimal)', Visited: '26' },
            }
          : {
              grid: OPEN_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '2,2', '3,1', '2,0', '0,1', '1,2', '2,3', '3,2', '4,1', '1,0', '3,0', '0,2', '1,3', '2,4', '3,3', '4,2', '0,0', '4,0'],
              path: ['2,1', '2,2', '2,3', '2,4', '2,5'],
              metrics: { Hops: '4 (optimal)', Visited: '20' },
            },
    },
    {
      title: 'Optimal on unweighted grids, blind to weights',
      tag: 'recap',
      hl: [2, 5, 6],
      hlType: 'good',
      at: 'c:2,1',
      guess: {
        q: 'Suppose mud tiles cost 5 instead of 1. Will plain BFS still guarantee the cheapest path?',
        opts: [
          'Yes, if you use a larger queue',
          'Yes, because BFS checks every tile',
          'No — BFS only minimizes hop count, not edge weight',
        ],
        a: 2,
        why: 'BFS assumes every edge costs 1. A 2-hop path through mud (cost 10) beats a 4-hop grass path (cost 4) in BFS even though it costs more.',
      },
      body: `<p>BFS runs in <b>O(V + E)</b> time and <b>O(V)</b> space — visiting each reachable tile and edge at most once.</p>
        <p>Use BFS whenever all moves cost the same. When terrain has weights, reach for Dijkstra or A*.</p>`,
      key: { type: 'know', text: 'BFS: O(V + E) time, O(V) space, guaranteed shortest path on unweighted graphs.' },
      state: (fix) => ({
        grid: fix ? WALL_GRID : OPEN_GRID,
        start: [2, 1],
        goal: [2, 5],
        path: fix ? ['2,1', '1,1', '0,1', '0,2', '0,3', '0,4', '0,5', '1,5', '2,5'] : ['2,1', '2,2', '2,3', '2,4', '2,5'],
        metrics: { Time: 'O(V + E)', Optimal: 'Unweighted' },
      }),
    },
  ],
  quiz: [
    {
      q: 'Which data structure gives BFS its level-by-level expansion?',
      opts: ['A FIFO queue (first-in, first-out)', 'A LIFO stack (last-in, first-out)', 'A max-heap ordered by row index', 'A hash map sorted by tile color'],
      a: 0,
      why: 'Enqueuing neighbors at the back and popping from the front guarantees all distance-d tiles finish before distance-(d+1).',
      scene: 0,
    },
    {
      q: 'When should you mark a neighbor tile as seen in BFS?',
      opts: ['The moment you push it into the queue', 'Only after popping it from the queue', 'Only after reaching the goal tile', 'Never — queues reject duplicates automatically'],
      a: 0,
      why: 'Marking seen on enqueue stops multiple neighbors in the same ring from pushing the same tile over and over.',
      scene: 1,
    },
    {
      q: 'How does BFS reconstruct the path once it pops the goal?',
      opts: ['Walk prev[] pointers backward from goal to start', 'Return every tile currently left in the queue', 'Sort the seen set by row and column index', 'Re-run BFS starting from the nearest wall'],
      a: 0,
      why: 'Each tile stores the parent that discovered it, so following prev[] backward traces the exact shortest chain.',
      scene: 4,
    },
    {
      q: 'What is the worst-case time complexity of BFS on a graph with V tiles and E edges?',
      opts: ['O(V + E)', 'O(V²)', 'O(log V)', 'O(V · E)'],
      a: 0,
      why: 'Each tile is enqueued at most once and each edge is inspected at most twice.',
      scene: 5,
    },
    {
      q: 'When does BFS fail to return the cheapest path?',
      opts: ['When edges or tiles have different weights', 'When a wall blocks the straight horizontal line', 'When Start is on the right side of Goal', 'When the grid has an odd number of rows'],
      a: 0,
      why: 'BFS minimizes number of steps, ignoring terrain costs like 5× mud tiles.',
      scene: 5,
    },
  ],
};

export default bfs;
