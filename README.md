# Pathfinding, X-rayed · 3D

An interactive 3D pathfinding visualizer and lesson app built in the paper-and-ink Three.js architecture of [Android, X-rayed](https://android-visualiser.vercel.app/).

Zero build step: static ES modules + Three.js 0.170 loaded through an importmap.

## Algorithms Covered

- **A\* Search** — `f(n) = g(n) + h(n)` optimal weighted heuristic search
- **Dijkstra's Algorithm** — optimal weighted terrain shortest path
- **Breadth-First Search (BFS)** — optimal unweighted ring-by-ring search
- **Bidirectional BFS** — dual-wave collision search (`O(b^(d/2))`)
- **Greedy Best-First Search** — heuristic-only scout and concave U-trap pitfall
- **Depth-First Search (DFS)** — stack-driven tunnel diving and why it isn't optimal

## Features

- **7 Guided 3D Lessons** with synchronized code highlighting, animated SVG wires, guess-first checkpoints, quizzes, XP, streaks, and badges
- **Live 3D Maze Sandbox** (`#/sandbox`): tap any 3D tile to place/remove walls, weight-5 mud, Start, or Goal; load presets (`U-Trap`, `Mud ×5`, `Spiral`, `Random`, `Clear`); play, pause, scrub, or step backward/forward with live metrics and audio feedback

## Run Locally

```bash
npm start
# Open http://localhost:8736/
```

## Run Tests

```bash
npm test
```
