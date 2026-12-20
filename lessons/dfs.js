// Lesson 2: Depth-First Search (DFS)
const MAZE = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 1, 1, 1, 0, 1, 0],
  [0, 0, 0, 0, 0, 1, 0],
  [0, 1, 0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
];

const dfs = {
  lang: 'JavaScript',
  toggle: { label: 'Compare BFS shortest path on same grid' },
  files: { main: 'dfs.js', fixed: 'bfs.js' },
  learn: [
    'How changing queue.shift() to stack.pop() flips BFS into DFS',
    'Why DFS snakes deep down one branch before trying closer tiles',
    'Why DFS gives NO guarantee of finding the shortest path',
    'Where DFS actually shines: maze generation, cycle checks, reachability',
  ],
  codes: {
    main: [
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
    fixed: [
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
  scene: { kit: 'grid', boardLabel: '5×7 corridor grid' },
  steps: [
    {
      title: (fix) => (fix ? 'BFS uses a FIFO queue instead' : 'One line changes everything: stack.pop()'),
      tag: 'concept',
      hl: [2, 5],
      at: 'c:2,0',
      body: (fix) =>
        fix
          ? `<p>With BFS toggled on, <code>queue.shift()</code> expands level by level so the direct row-2 corridor is checked immediately.</p>`
          : `<p>Compare this code to BFS. The only structural change is replacing the FIFO queue with a <b>LIFO stack</b>.</p>
            <p>Instead of popping the oldest neighbor, DFS always pops the <b>most recently pushed</b> neighbor — diving deeper before looking sideways.</p>`,
      key: { type: 'idea', text: 'Queue (FIFO) = wide rings (BFS). Stack (LIFO) = deep tunnels (DFS).' },
      state: (fix) => ({
        grid: MAZE,
        start: [2, 0],
        goal: [2, 4],
        frontier: ['2,0'],
        metrics: { Structure: fix ? 'FIFO Queue' : 'LIFO Stack', Start: '(2,0)' },
      }),
    },
    {
      title: (fix) => (fix ? 'BFS ripples into row 2 right away' : 'Dive up the first open corridor'),
      tag: 'concept',
      hl: [5, 10],
      at: (fix) => (fix ? 'c:2,1' : 'c:0,2'),
      body: (fix) =>
        fix
          ? `<p>BFS expands all distance-1 neighbors — including <code>(2,1)</code> heading straight down the direct hallway toward Goal.</p>`
          : `<p>From <code>S(2,0)</code>, DFS pushes neighbors and immediately pops the top direction (Up). It commits to row 0 and marches all the way across the top hallway — ignoring the direct row-2 lane right beside Start!</p>`,
      state: (fix) =>
        fix
          ? {
              grid: MAZE,
              start: [2, 0],
              goal: [2, 4],
              visited: ['2,0', '1,0', '2,1', '3,0'],
              frontier: ['0,0', '2,2', '4,0'],
              current: '2,1',
              metrics: { Ring: 'd = 1', 'Direct lane': 'active ✓' },
            }
          : {
              grid: MAZE,
              start: [2, 0],
              goal: [2, 4],
              visited: ['2,0', '1,0', '0,0', '0,1', '0,2'],
              frontier: ['2,1', '3,0', '0,3'],
              current: '0,2',
              metrics: { Depth: '4', 'Direct lane': 'ignored!' },
            },
    },
    {
      title: (fix) => (fix ? 'BFS marches straight down row 2' : 'Keep plunging until a dead end or wall'),
      tag: 'concept',
      hl: (fix) => (fix ? [5, 10] : [5, 7, 10]),
      at: (fix) => (fix ? 'c:2,3' : 'c:0,6'),
      guess: {
        q: 'DFS reaches (0,4). It can go Right to (0,5) or Down toward Goal at (1,4). If Right is popped first, what happens?',
        opts: [
          'It checks both branches equally in parallel',
          'It keeps going right until it hits a dead end',
          'It reverses because Goal sits directly below',
        ],
        a: 1,
        why: 'DFS has zero awareness of Goal direction and always follows the latest popped branch to its end before backtracking.',
      },
      body: (fix) =>
        fix
          ? `<p>While DFS would shoot into the far-right corner, BFS steps straight across <code>(2,2) → (2,3)</code> on its way to Goal.</p>`
          : `<p>DFS shoots past column 4 all the way into column 6, turns down the far right alley, and snakes along the bottom before curving back up.</p>`,
      state: (fix) =>
        fix
          ? {
              grid: MAZE,
              start: [2, 0],
              goal: [2, 4],
              visited: ['2,0', '1,0', '2,1', '3,0', '0,0', '2,2', '4,0'],
              frontier: ['0,1', '2,3', '3,2', '4,1'],
              current: '2,2',
              metrics: { Ring: 'd = 3', Next: '(2,3)' },
            }
          : {
              grid: MAZE,
              start: [2, 0],
              goal: [2, 4],
              visited: ['2,0', '1,0', '0,0', '0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '1,6', '2,6'],
              frontier: ['2,1', '3,0', '1,4', '3,6'],
              current: '2,6',
              metrics: { Depth: '10', Detour: 'far right' },
            },
    },
    {
      title: (fix) => (fix ? 'BFS takes the 4-hop direct lane' : 'DFS finds Goal — via a 14-hop scenic detour'),
      tag: (fix) => (fix ? 'fix' : 'problem'),
      hl: (fix) => (fix ? [6] : [8]),
      hlType: (fix) => (fix ? 'good' : 'bad'),
      at: 'c:2,4',
      body: (fix) =>
        fix
          ? `<p>With BFS toggled on, the FIFO wave walks straight along row 2 from <code>(2,0)</code> to <code>(2,4)</code> in just <b>4 hops</b> — 3.5× shorter than DFS!</p>`
          : `<p>DFS reaches <code>G</code> after wrapping all the way around the outer perimeter: <b>14 hops</b> instead of 4. Flip the toggle on the left to compare BFS on the exact same maze.</p>`,
      key: { type: 'warn', text: 'Never use DFS when you need the shortest path. It returns whichever valid route its branch order stumbles onto first.' },
      state: (fix) =>
        fix
          ? {
              grid: MAZE,
              start: [2, 0],
              goal: [2, 4],
              visited: ['2,0', '1,0', '2,1', '3,0', '0,0', '2,2', '4,0', '0,1', '2,3', '3,2', '4,1'],
              path: ['2,0', '2,1', '2,2', '2,3', '2,4'],
              metrics: { 'BFS hops': '4 (optimal)', Savings: '10 hops!' },
            }
          : {
              grid: MAZE,
              start: [2, 0],
              goal: [2, 4],
              visited: ['2,0', '1,0', '0,0', '0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '1,6', '2,6', '3,6', '3,5', '3,4'],
              path: ['2,0', '1,0', '0,0', '0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '1,6', '2,6', '3,6', '3,5', '3,4', '2,4'],
              metrics: { 'DFS hops': '14 (!)', 'Shortest is': '4' },
            },
    },
    {
      title: 'When DFS actually beats BFS',
      tag: 'deep',
      hl: [2, 5, 10],
      at: 'c:1,4',
      guess: {
        q: 'If DFS does not find shortest paths, why is it still one of the most used graph algorithms?',
        opts: [
          'It handles negative edge weights automatically',
          'It finds weighted shortest paths faster than A*',
          'It carves mazes, spots cycles, and keeps small stacks',
        ],
        a: 2,
        why: 'DFS only stores the current branch on the stack (O(depth) vs BFS\'s wide frontier) and excels at topological sort, cycles, and carving mazes.',
      },
      body: `<p>DFS is unbeatable for <b>reachability</b> ("can I get there at all?"), <b>cycle detection</b>, <b>topological sorting</b>, and <b>carving random mazes</b>.</p>
        <p>And on wide branching trees, its stack stays tiny compared to BFS's massive ring frontier.</p>`,
      state: {
        grid: MAZE,
        start: [2, 0],
        goal: [2, 4],
        visited: ['2,0', '1,0', '0,0', '0,1', '0,2', '0,3', '0,4', '1,4'],
        path: ['2,0', '1,0', '0,0', '0,1', '0,2', '0,3', '0,4', '1,4', '2,4'],
        metrics: { Time: 'O(V + E)', BestFor: 'Mazes & Cycles' },
      },
    },
    {
      title: (fix) => (fix ? 'BFS vs DFS summary' : 'DFS summary'),
      tag: 'recap',
      hl: (fix) => (fix ? [5, 6] : [5, 7, 8]),
      hlType: 'good',
      at: 'c:2,4',
      body: (fix) =>
        fix
          ? `<p>BFS guarantees the 4-hop unweighted shortest path here, whereas DFS trades optimality for deep branch traversal.</p>`
          : `<p>Swap a queue for a stack and you trade shortest-path guarantees for deep, corridor-following exploration.</p>
            <p>Next up: what happens when tiles have different terrain costs? Time for <b>Dijkstra's Algorithm</b>.</p>`,
      key: { type: 'idea', text: 'DFS: O(V + E) time, NOT optimal for shortest paths, ideal for connectivity, cycles, and maze carving.' },
      state: (fix) => ({
        grid: MAZE,
        start: [2, 0],
        goal: [2, 4],
        path: fix
          ? ['2,0', '2,1', '2,2', '2,3', '2,4']
          : ['2,0', '1,0', '0,0', '0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '1,6', '2,6', '3,6', '3,5', '3,4', '2,4'],
        metrics: { Optimal: fix ? 'Yes (BFS)' : 'No (DFS)', Space: 'O(V)' },
      }),
    },
  ],
  quiz: [
    {
      q: 'What single change turns an iterative BFS loop into iterative DFS?',
      opts: ['Pop from a stack instead of shifting a queue', 'Sort neighbors by distance before pushing', 'Store edge weights in a separate lookup map', 'Skip marking tiles seen until hitting Goal'],
      a: 0,
      why: 'LIFO stack order plunges down the newest branch instead of finishing the current distance ring.',
      scene: 0,
    },
    {
      q: 'Why can DFS return a 14-hop path when a 4-hop path exists right next to Start?',
      opts: ['It follows its first popped branch to a dead end', 'It deliberately avoids straight horizontal rows', 'It treats open grass as weight-5 mud terrain', 'It erases shorter paths from the prev[] table'],
      a: 0,
      why: 'DFS follows whichever neighbor is popped first all the way until a dead end or the goal.',
      scene: 3,
    },
    {
      q: 'Which problem is a strong fit for DFS?',
      opts: ['Detecting cycles or carving a random maze', 'Finding the fastest GPS route with traffic', 'Finding minimum hops in a social network', 'Guaranteeing shortest paths in a game map'],
      a: 0,
      why: 'DFS naturally tracks active recursion paths (cycles) and carves winding corridors.',
      scene: 4,
    },
    {
      q: 'In iterative DFS, why is `if (seen.has(u)) continue` needed after `stack.pop()`?',
      opts: ['A tile can be pushed twice before popping', 'Stacks automatically duplicate every item', 'Walls get pushed into the stack each step', 'The goal tile must be popped twice to end'],
      a: 0,
      why: 'Because seen is checked on pop in iterative DFS, two neighbors can push the same unvisited tile onto the stack.',
      scene: 0,
    },
    {
      q: 'What is DFS\'s worst-case time complexity on a grid with V tiles and E edges?',
      opts: ['O(V + E)', 'O(V log V)', 'O(V²)', 'O(E² log V)'],
      a: 0,
      why: 'Each tile is expanded once and each edge is inspected a constant number of times.',
      scene: 5,
    },
  ],
};

export default dfs;
