// Lesson 3: Dijkstra's Algorithm
const FLAT_GRID = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
];

const MUD_GRID = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 5, 5, 5, 0, 0],
  [0, 0, 5, 5, 5, 0, 0],
  [0, 0, 5, 5, 5, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
];

const dijkstra = {
  lang: 'JavaScript',
  toggle: { label: 'Remove mud weights (all cost 1)' },
  learn: [
    'Why hop count fails when terrain has weighted costs',
    'How a min-priority queue always pops the cheapest settled distance',
    'What edge relaxation (nd < dist[v]) does to update cheaper detours',
    'Why Dijkstra requires non-negative edge weights',
  ],
  codes: {
    main: [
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
  scene: { kit: 'grid', boardLabel: '5×7 weighted terrain' },
  steps: [
    {
      title: (fix) => (fix ? 'All flat grass: Dijkstra acts just like BFS' : 'A heavy mud swamp blocks the shortcut'),
      tag: 'concept',
      hl: [2, 3],
      at: 'c:2,1',
      body: (fix) =>
        fix
          ? `<p>With mud removed, every tile costs <b>1</b>. Dijkstra's priority queue pops tiles in exact hop-distance order — identical to BFS.</p>`
          : `<p>The raised amber block in the center is <b>mud (cost ×5)</b>. Walking straight across 3 mud tiles costs <code>5 + 5 + 5 + 1 = 16</code>.</p>
            <p>Going around on flat grass takes more hops, yet costs half as much. Dijkstra tracks true cumulative cost in <code>dist[]</code>.</p>`,
      key: { type: 'idea', text: 'Dijkstra replaces BFS\'s FIFO queue with a min-priority queue ordered by total cost so far.' },
      state: (fix) => ({
        grid: fix ? FLAT_GRID : MUD_GRID,
        start: [2, 1],
        goal: [2, 5],
        frontier: ['2,1'],
        metrics: fix ? { Terrain: 'All cost 1', Mode: 'Same as BFS' } : { Mud: 'cost 5', Grass: 'cost 1' },
      }),
    },
    {
      title: (fix) => (fix ? 'All four neighbors get cost 1' : 'Grass costs 1; stepping into mud costs 5'),
      tag: 'concept',
      hl: [9, 10, 11, 12],
      at: 'c:2,2',
      body: (fix) =>
        fix
          ? `<p>Popping <code>S</code> relaxes all four neighbors to cost <code>1</code>. Every neighbor ties for minimum in the priority queue.</p>`
          : `<p>Pop <code>S</code> (cost 0). Neighbors <code>(1,1)</code>, <code>(3,1)</code>, and <code>(2,0)</code> enter the priority queue at cost <b>1</b>, while mud tile <code>(2,2)</code> enters at cost <b>5</b>.</p>
            <p>Because <code>popMin(pq)</code> picks the smallest number, the mud tile waits at the back while grass tiles expand first!</p>`,
      state: (fix) => ({
        grid: fix ? FLAT_GRID : MUD_GRID,
        start: [2, 1],
        goal: [2, 5],
        visited: ['2,1'],
        frontier: ['1,1', '2,2', '3,1', '2,0'],
        current: '2,1',
        labels: fix
          ? { '1,1': '1', '2,2': '1', '3,1': '1', '2,0': '1' }
          : { '1,1': '1', '2,2': '5!', '3,1': '1', '2,0': '1' },
        metrics: fix ? { 'Next min': '1' } : { 'Grass cost': '1', 'Mud cost': '5' },
      }),
    },
    {
      title: (fix) => (fix ? 'Wave expands evenly to cost 2' : 'Grass detour races ahead while mud waits'),
      tag: 'deep',
      hl: [5, 9, 12],
      at: (fix) => (fix ? 'c:2,3' : 'c:0,2'),
      guess: {
        q: (fix) =>
          fix
            ? 'With all tiles costing 1, what cost will Dijkstra pop next after all cost-1 tiles finish?'
            : 'The priority queue holds grass tile (0,2) at cost 3 and mud tile (2,2) at cost 5. Which one does Dijkstra expand first?',
        opts: (fix) =>
          fix
            ? ['Cost 2 — expanding evenly ring by ring', 'Cost 4 — jumping straight to the goal', 'Cost 0 — re-expanding the start tile']
            : [
                'Grass tile (0,2) because total cost 3 < 5',
                'Mud tile (2,2) because it sits nearer Goal',
                'Both tiles pop in parallel on one step',
              ],
        a: 0,
        why: (fix) =>
          fix
            ? 'A min-priority queue on equal weights always finishes cost 1 before popping any cost 2 tile.'
            : 'popMin() always picks the lowest cumulative distance. Even though (2,2) is 1 hop from S, its cost 5 loses to a 3-hop grass detour of cost 3.',
      },
      body: (fix) =>
        fix
          ? `<p>The frontier advances smoothly at cost 2 across open grass.</p>`
          : `<p>Look at row 0 and row 4: grass tiles at cost 2, 3, and 4 all expand before the search ever touches a single mud tile at cost 5!</p>`,
      state: (fix) =>
        fix
          ? {
              grid: FLAT_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '2,2', '3,1', '2,0'],
              frontier: ['0,1', '1,2', '2,3', '3,2', '4,1', '1,0', '3,0'],
              current: '2,2',
              labels: { '0,1': '2', '2,3': '2', '4,1': '2' },
              metrics: { 'Popped d': '1', Frontier: 'd = 2' },
            }
          : {
              grid: MUD_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '3,1', '2,0', '0,1', '4,1', '1,0', '3,0'],
              frontier: ['0,2', '4,2', '2,2', '1,2', '3,2', '0,0', '4,0'],
              current: '0,1',
              labels: { '0,2': '3', '4,2': '3', '2,2': '5' },
              metrics: { 'Grass ring': 'd = 3', 'Mud waits': 'd = 5' },
            },
    },
    {
      title: 'Edge relaxation updates shorter discoveries',
      tag: 'concept',
      hl: [10, 11, 12],
      at: (fix) => (fix ? 'c:2,4' : 'c:0,4'),
      body: `<p>Line 10 (<code>if (nd &lt; dist[v])</code>) is called <b>relaxation</b>. Whenever you find a cheaper route to tile <code>v</code>, you overwrite <code>dist[v]</code> and <code>prev[v]</code> and push the improved pair into <code>pq</code>.</p>
        <p>Line 7 (<code>if (d &gt; dist[u]) continue</code>) cleanly skips outdated entries left behind in the priority queue.</p>`,
      state: (fix) =>
        fix
          ? {
              grid: FLAT_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '2,2', '3,1', '2,0', '0,1', '1,2', '2,3', '3,2', '4,1', '1,0', '3,0'],
              frontier: ['0,2', '1,3', '2,4', '3,3', '4,2', '0,0', '4,0'],
              current: '2,3',
              labels: { '2,4': '3', '0,4': '' },
              metrics: { 'Popped d': '2', Relaxed: 'cost 3' },
            }
          : {
              grid: MUD_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '3,1', '2,0', '0,1', '4,1', '1,0', '3,0', '0,2', '4,2', '0,0', '4,0', '0,3', '4,3'],
              frontier: ['0,4', '4,4', '2,2', '1,2', '3,2'],
              current: '0,3',
              labels: { '0,4': '5', '4,4': '5', '2,2': '5' },
              metrics: { 'Top grass': 'd = 5', 'Mud edge': 'still d = 5' },
            },
    },
    {
      title: (fix) => (fix ? 'Straight 4-cost path reaches Goal' : 'Skirts the swamp for cost 8 instead of 16'),
      tag: 'fix',
      hl: [6],
      hlType: 'good',
      at: 'c:2,5',
      body: (fix) =>
        fix
          ? `<p><code>G</code> pops at cost <b>4</b>. On unweighted terrain, Dijkstra and BFS agree 100%.</p>`
          : `<p><code>G</code> pops via the top grass rim at total cost <b>8</b> — cutting the naive BFS mud-shortcut cost (16) right in half!</p>
            <p>Because every remaining entry in <code>pq</code> has cost ≥ 8 and weights are non-negative, no cheaper route can exist.</p>`,
      state: (fix) =>
        fix
          ? {
              grid: FLAT_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '2,2', '3,1', '2,0', '0,1', '1,2', '2,3', '3,2', '4,1', '1,0', '3,0', '0,2', '1,3', '2,4', '3,3', '4,2'],
              path: ['2,1', '2,2', '2,3', '2,4', '2,5'],
              metrics: { 'Total cost': '4', Optimal: 'Yes ✓' },
            }
          : {
              grid: MUD_GRID,
              start: [2, 1],
              goal: [2, 5],
              visited: ['2,1', '1,1', '3,1', '2,0', '0,1', '4,1', '1,0', '3,0', '0,2', '4,2', '0,0', '4,0', '0,3', '4,3', '0,4', '4,4', '0,5', '4,5', '1,5', '3,5', '2,2'],
              path: ['2,1', '1,1', '0,1', '0,2', '0,3', '0,4', '0,5', '1,5', '2,5'],
              metrics: { 'Dijkstra cost': '8', 'BFS through mud': '16!' },
            },
    },
    {
      title: 'Guaranteed optimal — for non-negative weights',
      tag: 'recap',
      hl: [5, 7, 10],
      hlType: 'good',
      at: 'c:2,1',
      guess: {
        q: 'Why does Dijkstra\'s optimality guarantee break if a graph contains negative edge weights?',
        opts: [
          'Priority queues cannot sort negative integers',
          'A later negative edge could shrink a path to a tile already settled',
          'Negative weights cause infinite loops only in BFS',
        ],
        a: 1,
        why: 'Dijkstra assumes popping the smallest distance locks that tile forever. A negative edge downstream could make a longer route suddenly cheaper.',
      },
      body: `<p>With a binary heap, Dijkstra runs in <b>O((V + E) log V)</b>. Its only blind spot: like BFS, it still expands evenly in every direction away from Start.</p>
        <p>In the next lesson, <b>A*</b> adds a compass so you stop wasting work searching away from the goal.</p>`,
      key: { type: 'warn', text: 'Dijkstra requires edge weights ≥ 0. For negative weights, use Bellman-Ford.' },
      state: (fix) => ({
        grid: fix ? FLAT_GRID : MUD_GRID,
        start: [2, 1],
        goal: [2, 5],
        path: fix ? ['2,1', '2,2', '2,3', '2,4', '2,5'] : ['2,1', '1,1', '0,1', '0,2', '0,3', '0,4', '0,5', '1,5', '2,5'],
        metrics: { Time: 'O((V+E) log V)', Weights: '≥ 0' },
      }),
    },
  ],
  quiz: [
    {
      q: 'What does Dijkstra\'s priority queue order tiles by?',
      opts: ['Lowest cumulative cost from Start so far', 'Smallest straight-line distance to Goal', 'Most recently discovered neighbor tile', 'Lowest wall count around the tile'],
      a: 0,
      why: 'Dijkstra always expands the unsettled tile with the smallest known dist[u] from Start.',
      scene: 1,
    },
    {
      q: 'What happens during edge relaxation (`if (nd < dist[v])`)?',
      opts: ['Update dist[v] and prev[v] with the cheaper route', 'Delete tile v permanently from the grid', 'Swap Start and Goal coordinates in place', 'Add a penalty weight to already visited tiles'],
      a: 0,
      why: 'Relaxation records a better path whenever reaching v via u beats the previous best cost.',
      scene: 3,
    },
    {
      q: 'Why does Dijkstra beat BFS on a grid with weight-5 mud tiles?',
      opts: ['Dijkstra accounts for terrain weights, not just hop count', 'BFS cannot navigate around solid wall tiles', 'Dijkstra uses a stack instead of a queue', 'BFS skips all tiles in the center column'],
      a: 0,
      why: 'BFS would step across 3 mud tiles (4 hops, cost 16) while Dijkstra detours on grass for total cost 8.',
      scene: 4,
    },
    {
      q: 'Why does line 7 (`if (d > dist[u]) continue`) exist in heap-based Dijkstra?',
      opts: ['To skip stale priority-queue entries after a cheaper path was found', 'To stop the algorithm from visiting mud tiles', 'To limit the path to at most 10 hops', 'To prevent checking neighbors of the Start tile'],
      a: 0,
      why: 'Pushing a new better pair leaves the old worse pair in the heap; checking d > dist[u] discards it in O(1).',
      scene: 3,
    },
    {
      q: 'When does Dijkstra lose its shortest-path guarantee?',
      opts: ['When edges can have negative weights', 'When some edges have weight 0', 'When two paths tie for the same total cost', 'When the grid has more columns than rows'],
      a: 0,
      why: 'Negative weights allow an unexpanded path to drop below an already-settled distance.',
      scene: 5,
    },
  ],
};

export default dijkstra;
