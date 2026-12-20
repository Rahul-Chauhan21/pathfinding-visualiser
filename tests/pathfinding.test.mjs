import test from 'node:test';
import assert from 'node:assert/strict';
import { ALGO_LIST, ALGO_META, TRACERS, makePresetGrid, parseKey, keyOf, pathCost } from '../algorithms.js';
import { LESSONS, HERO } from '../lessons/index.js';

function verifyPathValid(grid, start, goal, path) {
  assert.ok(Array.isArray(path) && path.length >= 1, 'path should be non-empty');
  assert.equal(path[0], keyOf(...start), 'path starts at Start');
  assert.equal(path[path.length - 1], keyOf(...goal), 'path ends at Goal');
  for (let i = 0; i < path.length; i++) {
    const [r, c] = parseKey(path[i]);
    assert.ok(r >= 0 && r < grid.length && c >= 0 && c < grid[0].length, 'tile in bounds');
    assert.notEqual(grid[r][c], 1, 'path must never cross a wall');
    if (i > 0) {
      const [pr, pc] = parseKey(path[i - 1]);
      assert.equal(Math.abs(r - pr) + Math.abs(c - pc), 1, 'adjacent orthogonal step');
    }
  }
}

for (const algo of ALGO_LIST) {
  test(`${algo.name}: finds valid path across all presets and emits valid line numbers`, () => {
    for (const preset of ['clear', 'utrap', 'mud', 'spiral', 'random']) {
      const { grid, start, goal } = makePresetGrid(9, preset);
      const trace = TRACERS[algo.id](grid, start, goal);
      assert.ok(trace.length >= 2);
      const last = trace[trace.length - 1];
      assert.equal(last.found, true, `${algo.id} should solve preset ${preset}`);
      verifyPathValid(grid, start, goal, last.path);
      assert.equal(last.cost, pathCost(grid, last.path), 'reported cost must match terrain sum');
      for (const frame of trace) {
        if (frame.line != null) {
          assert.ok(
            frame.line >= 1 && frame.line <= ALGO_META[algo.id].code.length,
            `line ${frame.line} out of bounds for ${algo.id}`
          );
        }
      }
    }
  });

  test(`${algo.name}: handles start === goal cleanly with 0 cost`, () => {
    const { grid } = makePresetGrid(7, 'clear');
    const trace = TRACERS[algo.id](grid, [3, 3], [3, 3]);
    const last = trace[trace.length - 1];
    assert.equal(last.found, true);
    assert.deepEqual(last.path, ['3,3']);
    assert.equal(last.cost, 0);
  });

  test(`${algo.name}: cleanly reports unreachable goal`, () => {
    const grid = [
      [0, 1, 0, 0, 0],
      [0, 1, 0, 0, 0],
      [0, 1, 0, 0, 0],
      [0, 1, 0, 0, 0],
      [0, 1, 0, 0, 0],
    ];
    const trace = TRACERS[algo.id](grid, [2, 0], [2, 4]);
    const last = trace[trace.length - 1];
    assert.equal(last.found, false);
    assert.equal(last.path.length, 0);
  });
}

test('Optimality: A* and Dijkstra agree on weighted mud shortcut and beat BFS across all sandbox sizes', () => {
  for (const sz of [7, 9, 11, 13]) {
    const { grid, start, goal } = makePresetGrid(sz, 'mud');
    const astarLast = TRACERS.astar(grid, start, goal).at(-1);
    const dijkLast = TRACERS.dijkstra(grid, start, goal).at(-1);
    const bfsLast = TRACERS.bfs(grid, start, goal).at(-1);
    assert.equal(astarLast.cost, dijkLast.cost, `size ${sz}: A* and Dijkstra must match`);
    assert.ok(astarLast.cost < bfsLast.cost, `size ${sz}: weighted optimal (${astarLast.cost}) should beat BFS (${bfsLast.cost})`);
  }
});

test('Optimality: Bi-BFS matches BFS shortest hop count across U-Trap and 30 random mazes', () => {
  for (const sz of [7, 9, 11, 13]) {
    const { grid, start, goal } = makePresetGrid(sz, 'utrap');
    const costs = ['bfs', 'bibfs', 'dijkstra', 'astar'].map((id) => TRACERS[id](grid, start, goal).at(-1).path.length - 1);
    assert.equal(new Set(costs).size, 1, `expected identical optimal hop count on ${sz}×${sz}, got ${costs}`);
  }
  for (let t = 0; t < 30; t++) {
    const { grid, start, goal } = makePresetGrid(9, 'random');
    // Unweight mud cells to verify pure unweighted Bi-BFS vs BFS parity
    const unw = grid.map((row) => row.map((v) => (v === 1 ? 1 : 0)));
    const bfsHops = TRACERS.bfs(unw, start, goal).at(-1).path.length - 1;
    const biHops = TRACERS.bibfs(unw, start, goal).at(-1).path.length - 1;
    assert.equal(biHops, bfsHops, `Bi-BFS (${biHops}) must equal BFS (${bfsHops}) on random grid ${t}`);
  }
});

test('All lessons match metadata, hl bounds, at targets, and quiz bounds', async () => {
  assert.equal(LESSONS.length, 7);
  assert.ok(LESSONS.some((l) => l.id === HERO.lesson), 'HERO lesson exists');
  const evalVal = (v, fix) => (typeof v === 'function' ? v(fix) : v);

  for (const meta of LESSONS) {
    const mod = await import(`../lessons/${meta.id}.js`);
    const L = mod.default;
    assert.equal(L.steps.length, meta.steps, `step count mismatch for ${meta.id}`);
    assert.ok(L.learn.length >= 3);
    assert.ok(L.quiz.length >= 5);

    for (const [idx, s] of L.steps.entries()) {
      for (const fix of [false, true]) {
        const st = evalVal(s.state, fix);
        assert.ok(st && typeof st === 'object');
        const codeKey = evalVal(s.code, fix) || (fix && L.codes.fixed ? 'fixed' : 'main');
        const lines = L.codes[codeKey];
        assert.ok(Array.isArray(lines) && lines.length > 0);
        for (const ln of evalVal(s.hl, fix) || []) {
          assert.ok(ln >= 1 && ln <= lines.length, `hl ${ln} out of bounds in ${meta.id} step ${idx}`);
        }
        const at = evalVal(s.at, fix);
        if (at) {
          if (L.scene.kit === 'grid') {
            const [r, c] = parseKey(at.replace(/^c:/, ''));
            assert.ok(r >= 0 && r < st.grid.length && c >= 0 && c < st.grid[0].length, `at ${at} out of bounds in ${meta.id}`);
          } else if (L.scene.kit === 'compare') {
            assert.ok(st.bars && st.bars[at], `at ${at} missing in compare bars of ${meta.id}`);
          }
        }
        if (s.guess) {
          const opts = evalVal(s.guess.opts, fix);
          const ans = evalVal(s.guess.a, fix);
          assert.ok(ans >= 0 && ans < opts.length);
        }
      }
    }

    for (const [qi, q] of L.quiz.entries()) {
      assert.ok(q.a >= 0 && q.a < q.opts.length, `quiz answer out of bounds in ${meta.id} q${qi}`);
      assert.ok(q.scene >= 0 && q.scene < L.steps.length, `quiz scene out of bounds in ${meta.id} q${qi}`);
    }
  }
});
