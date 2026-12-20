// 3D engine ported from Android, X-rayed (Three.js 0.170, orthographic isometric,
// toon shading with ink outlines, CSS2D labels, subtle grid floor, soft shadows).
// Scene kits for Pathfinding, X-rayed:
//   grid    – 3D isometric tile board with walls, mud weights, expanding waves, path ribbon & click-to-edit raycasting
//   compare – 6 side-by-side 3D metric towers comparing all 6 pathfinding algorithms
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { C } from './colors.js';

export { C };

const FACE = Math.PI / 4;
const AZ = FACE + 0.32;
export const W = (u, v, y = 0) =>
  new THREE.Vector3(u * Math.cos(AZ) + v * Math.sin(AZ), y, -u * Math.sin(AZ) + v * Math.cos(AZ));

const ramp = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;
const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, transparent: true, ...o });
const inkMat = () => new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide, transparent: true });

const EM_RED = new THREE.Color(C.red);
const EM_PURPLE = new THREE.Color('#6a3fc0');
const EM_NONE = new THREE.Color(0x000000);

function label(html, cls = 'lbl') {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  const o = new CSS2DObject(d);
  o.el = d;
  return o;
}

function showL(o, on) {
  o.userData.hide = !on;
  o.visible = on && (o.userData.opv ?? true);
}

function block(w, h, d, color, { r = 0.1, outline = true } = {}) {
  const g = new THREE.Group();
  const mat = toon(color);
  const rad = Math.min(r, h / 2 - 0.001, w / 2 - 0.001, d / 2 - 0.001);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.max(0.01, rad)), mat);
  m.position.y = h / 2;
  m.castShadow = true;
  g.add(m);
  if (outline) {
    const pad = Math.min(0.07, w * 0.15);
    const ol = new THREE.Mesh(new RoundedBoxGeometry(w + pad, h + pad, d + pad, 2, Math.max(0.01, rad)), inkMat());
    ol.position.y = h / 2;
    g.add(ol);
  }
  g.userData.mat = mat;
  g.userData.mesh = m;
  return g;
}

function flat(w, d, color, h = 0.16) {
  const b = block(w, h, d, color, { r: 0.05, outline: false });
  b.rotation.y = AZ;
  b.children[0].receiveShadow = true;
  b.children[0].castShadow = false;
  return b;
}

function makeTileMesh(bodyGeo, olGeo, sharedInk, pad, color, onHeight = null) {
  const g = new THREE.Group();
  const mat = toon(color);
  const body = new THREE.Mesh(bodyGeo, mat);
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.sharedGeo = true;
  const ol = new THREE.Mesh(olGeo, sharedInk);
  ol.userData.sharedGeo = true;
  ol.userData.sharedMat = true;
  const holder = new THREE.Group();
  holder.rotation.y = AZ;
  holder.add(body);
  holder.add(ol);
  g.add(holder);
  g.userData.mat = mat;
  g.userData.mesh = body;
  g.userData.h = 0.2;
  g.userData.setH = (h) => {
    const ch = Math.max(0.14, h);
    g.userData.h = ch;
    body.scale.y = ch;
    body.position.y = ch / 2;
    ol.scale.y = ch + pad;
    ol.position.y = ch / 2;
    if (onHeight) onHeight(ch);
  };
  g.userData.setH(0.2);
  return g;
}

function applyOp(o, op) {
  o.traverse((c) => {
    if (c.isCSS2DObject) {
      c.el.style.opacity = op;
      c.userData.opv = op > 0.04;
      c.visible = c.userData.opv && !c.userData.hide;
    } else if (c.material && !c.userData.keep && !c.userData.sharedMat) {
      const m = c.material;
      if (m.userData.base == null) m.userData.base = m.opacity;
      m.opacity = m.userData.base * op;
      c.visible = op > 0.02;
    }
  });
}

function to(o, t) {
  const T = o.userData.T;
  if (t.pos) T.pos = t.pos.isVector3 ? t.pos : W(...t.pos);
  if (t.scale != null) T.scale = t.scale;
  if (t.op != null) T.op = t.op;
  if (t.color) T.color = new THREE.Color(t.color);
  if (t.h != null) T.h = t.h;
  if (t.now) {
    if (T.pos) o.position.copy(T.pos);
    if (T.scale != null) o.scale.setScalar(T.scale);
    if (T.op != null) {
      o.userData.op = T.op;
      applyOp(o, T.op);
    }
    if (T.color && o.userData.mat) o.userData.mat.color.copy(T.color);
    if (T.h != null && o.userData.setH) o.userData.setH(T.h);
  }
}

// ═════════════════════════════════════════════════════════════════
export class World {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'labels';
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f3ede2');
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 400);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.08,
      enablePan: false,
      minZoom: 0.65,
      maxZoom: 2.5,
      minPolarAngle: 0.42,
      maxPolarAngle: 1.25,
      minAzimuthAngle: AZ - 0.9,
      maxAzimuthAngle: AZ + 0.9,
    });
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xe6d9c6, 1.55));
    const sun = new THREE.DirectionalLight(0xffffff, 1.55);
    sun.position.set(-8, 22, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 70 });
    sun.shadow.bias = -0.0008;
    sun.shadow.radius = 4;
    this.scene.add(sun);
    const grid = new THREE.GridHelper(140, 140, '#ddd2c1', '#ddd2c1');
    grid.position.y = -0.01;
    this.scene.add(grid);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.ShadowMaterial({ opacity: 0.11 }));
    sp.rotation.x = -Math.PI / 2;
    sp.receiveShadow = true;
    this.scene.add(sp);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.items = [];
    this.ticks = [];
    this.snaps = [];
    this.disposables = [];
    this.pickables = [];
    this.onTileClick = null;
    this.time = 0;
    this.clock = new THREE.Clock();
    this.view = { half: 7.8, minHalfW: 9.6, center: [0, 0], y: 0.8 };
    this.ro = new ResizeObserver(() => this.resize());

    // Primary-button tap-to-pick raycasting (distinguishes quick click < 6px from OrbitControls drag & multi-touch)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let down = null;
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      if (e.isPrimary && e.button === 0) down = { id: e.pointerId, x: e.clientX, y: e.clientY };
      else down = null;
    });
    dom.addEventListener('pointercancel', () => { down = null; });
    dom.addEventListener('pointerup', (e) => {
      if (!down || e.pointerId !== down.id || e.button !== 0) {
        down = null;
        return;
      }
      const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (dist > 6 || !this.onTileClick || !this.pickables.length) return;
      const rect = dom.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, this.camera);
      const hits = raycaster.intersectObjects(this.pickables, false);
      if (hits.length && hits[0].object.userData.cell) {
        const [r, c] = hits[0].object.userData.cell;
        this.onTileClick(r, c);
      }
    });

    this.renderer.setAnimationLoop(() => this.frame());
  }

  mount(host) {
    if (this.host === host) return;
    this.host = host;
    host.appendChild(this.renderer.domElement);
    host.appendChild(this.labels.domElement);
    this.ro.disconnect();
    this.ro.observe(host);
    this.resize();
  }

  setView(v) {
    this.view = { half: 7.8, minHalfW: 9.6, center: [0, 0], y: 0.8, ...v };
    this.resetView();
  }

  resetView() {
    const { center, y } = this.view;
    const c = W(center[0], center[1], y);
    this.controls.target.copy(c);
    this.camera.position.copy(c).add(new THREE.Vector3(Math.sin(AZ), 1.25, Math.cos(AZ)).normalize().multiplyScalar(60));
    this.camera.zoom = 1;
    this.resize();
  }

  resize() {
    if (!this.host) return;
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.labels.domElement.style.setProperty('--ls', Math.min(1, Math.max(0.78, Math.min(w, h) / 580)).toFixed(3));
    const a = w / h;
    const hh = Math.max(this.view.half, this.view.minHalfW / a);
    Object.assign(this.camera, { left: -hh * a, right: hh * a, top: hh, bottom: -hh });
    this.camera.updateProjectionMatrix();
  }

  clear() {
    this.root.traverse((o) => {
      if (o.isCSS2DObject) o.el.remove();
      if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
      if (o.material && !o.userData.sharedMat) o.material.dispose();
    });
    for (const d of this.disposables) d.dispose();
    this.root.clear();
    this.items = [];
    this.ticks = [];
    this.snaps = [];
    this.disposables = [];
    this.pickables = [];
    this.onTileClick = null;
  }

  add(o, parent = this.root) {
    parent.add(o);
    return o;
  }

  anim(o, parent = this.root) {
    o.userData.T = {};
    o.userData.op = 1;
    this.items.push(o);
    parent.add(o);
    return o;
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.host || !this.host.isConnected) return;
    this.time += dt;
    const k = 1 - Math.exp(-dt * 10);
    for (const o of this.items) {
      const T = o.userData.T;
      if (T.pos) o.position.lerp(T.pos, k);
      if (T.scale != null) o.scale.setScalar(o.scale.x + (T.scale - o.scale.x) * k);
      if (T.op != null && Math.abs(T.op - o.userData.op) > 0.002) {
        o.userData.op += (T.op - o.userData.op) * k;
        applyOp(o, o.userData.op);
      }
      if (T.color && o.userData.mat) o.userData.mat.color.lerp(T.color, k);
      if (T.h != null && o.userData.setH && Math.abs(T.h - o.userData.h) > 0.004) {
        o.userData.setH(o.userData.h + (T.h - o.userData.h) * k);
      }
    }
    for (const f of this.ticks) f(this.time, dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    if (this.onFrame) this.onFrame();
  }

  screenOf(o, lift = 0) {
    if (!o || o.userData.op < 0.3) return null;
    const p = new THREE.Vector3();
    o.getWorldPosition(p);
    p.y += lift;
    p.project(this.camera);
    const x = ((p.x + 1) / 2) * this.host.clientWidth;
    const y = ((1 - p.y) / 2) * this.host.clientHeight;
    if (x < -12 || x > this.host.clientWidth + 12 || y < -12 || y > this.host.clientHeight + 12) return null;
    return { x, y };
  }

  settle() {
    for (const o of this.items) to(o, { now: true });
    for (const f of this.snaps) f();
  }
}

// ═════════════════════════════════════════════════════════════════
// KIT: grid — 3D isometric tile board with walls, mud weights, waves, and shortest-path ribbon
const TILE_STYLE = {
  open: { col: C.card, h: 0.2 },
  mud: { col: C.mud, h: 0.44 },
  wall: { col: C.wall, h: 1.28 },
  visited: { col: C.blue, h: 0.3 },
  frontier: { col: C.amber, h: 0.46 },
  visitedB: { col: C.teal, h: 0.3 },
  frontierB: { col: C.pink, h: 0.46 },
  current: { col: C.leak, h: 0.66 },
  path: { col: C.green, h: 0.68 },
  start: { col: C.green, h: 0.72 },
  goal: { col: C.purple, h: 0.72 },
};

function gridKit(w, cfg = {}) {
  const boardGroup = new THREE.Group();
  w.add(boardGroup);
  const pathGroup = new THREE.Group();
  w.add(pathGroup);

  let builtRows = 0;
  let builtCols = 0;
  let tiles = {};
  let sharedResources = [];
  let lastPathKey = '';
  let boardLabel = null;

  function clearGroup(grp) {
    grp.traverse((o) => {
      if (o.isCSS2DObject) o.el.remove();
      if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
      if (o.material && !o.userData.sharedMat) o.material.dispose();
    });
    grp.clear();
  }

  function disposeShared() {
    for (const r of sharedResources) {
      r.dispose();
      const idx = w.disposables.indexOf(r);
      if (idx !== -1) w.disposables.splice(idx, 1);
    }
    sharedResources = [];
  }

  function rebuild(rows, cols) {
    const oldSet = new Set(Object.values(tiles).map((t) => t.g));
    w.items = w.items.filter((it) => !oldSet.has(it));
    clearGroup(boardGroup);
    clearGroup(pathGroup);
    disposeShared();
    lastPathKey = '';
    tiles = {};
    w.pickables = [];
    builtRows = rows;
    builtCols = cols;

    const maxDim = Math.max(rows, cols);
    const boardSpan = Math.min(11.4, Math.max(7.6, maxDim * 1.15));
    const step = boardSpan / maxDim;
    const tileSize = step * 0.84;
    const spanU = cols * step;
    const spanV = rows * step;

    // Share one body geometry, one outline geometry, and one ink material across the entire board
    const pad = Math.min(0.065, tileSize * 0.11);
    const rad = Math.min(0.08, tileSize * 0.12);
    const bodyGeo = new RoundedBoxGeometry(tileSize, 1, tileSize, 2, Math.max(0.015, rad));
    const olGeo = new RoundedBoxGeometry(tileSize + pad, 1, tileSize + pad, 2, Math.max(0.015, rad));
    const sharedInk = inkMat();
    sharedResources = [bodyGeo, olGeo, sharedInk];
    w.disposables.push(bodyGeo, olGeo, sharedInk);

    const base = flat(spanU + 1.0, spanV + 1.0, '#e6dac6', 0.18);
    base.position.copy(W(0, 0, 0));
    boardGroup.add(base);

    boardLabel = label(cfg.boardLabel || 'grid world', 'lbl zone');
    boardLabel.position.copy(W(0, spanV / 2 + 1.15, 0.22));
    boardGroup.add(boardLabel);

    const u0 = -spanU / 2 + step / 2;
    const v0 = -spanV / 2 + step / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = `${r},${c}`;
        const pos = W(u0 + c * step, v0 + r * step, 0.18);
        const L = label('', 'lbl msg');
        showL(L, false);
        const g = makeTileMesh(bodyGeo, olGeo, sharedInk, pad, C.card, (h) => { L.position.y = h + 0.36; });
        g.position.copy(pos);
        g.userData.mesh.userData.cell = [r, c];
        w.pickables.push(g.userData.mesh);
        w.anim(g, boardGroup);
        L.position.set(0, 0.56, 0);
        g.add(L);
        tiles[k] = { g, L, pos, st: 'open', lit: false };
      }
    }
  }

  function renderPathRibbon(path) {
    const key = (path || []).join('|');
    if (key === lastPathKey) return;
    lastPathKey = key;
    clearGroup(pathGroup);
    if (!path || path.length < 2) return;
    const pts = [];
    for (const k of path) {
      const T = tiles[k];
      // Elevated cleanly above raised mud path tiles (0.82) and Start/Goal pedestals (0.72)
      if (T) pts.push(T.pos.clone().add(new THREE.Vector3(0, 0.98, 0)));
    }
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.15);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(24, pts.length * 10), 0.095, 8, false),
      toon(C.greenD)
    );
    tube.castShadow = true;
    pathGroup.add(tube);
  }

  w.ticks.push((t) => {
    const pulse = 0.14 + 0.12 * Math.sin(t * 7);
    for (const k in tiles) {
      const T = tiles[k];
      if (T.st === 'current' || T.st === 'goal') {
        T.g.userData.mat.emissive.copy(T.st === 'current' ? EM_RED : EM_PURPLE);
        T.g.userData.mat.emissiveIntensity = pulse;
        T.lit = true;
      } else if (T.lit) {
        T.g.userData.mat.emissive.copy(EM_NONE);
        T.g.userData.mat.emissiveIntensity = 0;
        T.lit = false;
      }
    }
  });

  return {
    find(id) {
      if (!id) return null;
      const key = id.startsWith('c:') ? id.slice(2) : id;
      const T = tiles[key];
      return T ? [T.g, T.g.userData.h + 0.35, T.L.el.offsetParent ? T.L.el : null] : null;
    },
    update(s = {}) {
      const grid = s.grid;
      if (!grid || !grid.length || !grid[0].length) return;
      const rows = grid.length;
      const cols = grid[0].length;
      const firstBuild = rows !== builtRows || cols !== builtCols;
      if (firstBuild) rebuild(rows, cols);

      if (boardLabel) {
        boardLabel.el.textContent = s.boardLabel || cfg.boardLabel || `${rows}×${cols} grid`;
      }

      const startK = s.start ? `${s.start[0]},${s.start[1]}` : '';
      const goalK = s.goal ? `${s.goal[0]},${s.goal[1]}` : '';
      const visited = new Set(s.visited || []);
      const frontier = new Set(s.frontier || []);
      const visitedB = new Set(s.visitedB || []);
      const frontierB = new Set(s.frontierB || []);
      const pathSet = new Set(s.path || []);
      const labels = s.labels || {};
      const dense = Math.max(rows, cols) > 8;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const k = `${r},${c}`;
          const T = tiles[k];
          const cell = grid[r][c];
          let st = 'open';
          if (k === startK) st = 'start';
          else if (k === goalK) st = 'goal';
          else if (cell === 1) st = 'wall';
          else if (pathSet.has(k)) st = 'path';
          else if (k === s.current) st = 'current';
          else if (frontier.has(k)) st = 'frontier';
          else if (frontierB.has(k)) st = 'frontierB';
          else if (visited.has(k)) st = 'visited';
          else if (visitedB.has(k)) st = 'visitedB';
          else if (cell === 5) st = 'mud';

          T.st = st;
          const sty = TILE_STYLE[st];
          const extraMudH = cell === 5 && st !== 'wall' && st !== 'mud' && st !== 'start' && st !== 'goal' ? 0.14 : 0;
          to(T.g, {
            color: sty.col,
            h: sty.h + extraMudH,
            now: firstBuild,
          });

          let txt = labels[k];
          let cls = 'lbl msg';
          if (txt == null) {
            if (k === startK) { txt = 'S'; cls = 'tag ok'; }
            else if (k === goalK) { txt = 'G'; cls = 'tag purple'; }
            else if (cell === 5 && !dense) { txt = '×5'; cls = 'lbl ref'; }
          }
          if (txt) {
            T.L.el.textContent = txt;
            T.L.el.className = cls;
            showL(T.L, true);
          } else {
            showL(T.L, false);
          }
        }
      }

      renderPathRibbon(s.path);
    },
    view: { half: 7.9, minHalfW: 9.2, center: [0, 0.3], y: 0.7, ...cfg.view },
  };
}

// ═════════════════════════════════════════════════════════════════
// KIT: compare — 6 complexity/efficiency towers comparing all 6 pathfinders
const BAR_COL = {
  idle: C.blue,
  compare: C.amber,
  bad: C.leak,
  ok: C.green,
  dim: C.soft,
};

function makeBar(w, d, color, onHeight = null) {
  const g = new THREE.Group();
  const mat = toon(color);
  const pad = Math.min(0.075, w * 0.18);
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, 1, d, 2, 0.08), mat);
  body.castShadow = true;
  body.receiveShadow = true;
  const ol = new THREE.Mesh(new RoundedBoxGeometry(w + pad, 1, d + pad, 2, 0.08), inkMat());
  const holder = new THREE.Group();
  holder.rotation.y = AZ;
  holder.add(body);
  holder.add(ol);
  g.add(holder);
  g.userData.mat = mat;
  g.userData.h = 1;
  g.userData.setH = (h) => {
    const ch = Math.max(0.25, h);
    g.userData.h = ch;
    body.scale.y = ch;
    body.position.y = ch / 2;
    ol.scale.y = ch + pad;
    ol.position.y = ch / 2;
    if (onHeight) onHeight(ch);
  };
  g.userData.setH(1);
  return g;
}

function compareKit(w, cfg = {}) {
  const cols = cfg.cols || [
    { id: 'bfs', label: 'BFS', color: C.blue },
    { id: 'dfs', label: 'DFS', color: C.pink },
    { id: 'dijkstra', label: 'Dijkstra', color: C.amber },
    { id: 'astar', label: 'A*', color: C.green },
    { id: 'greedy', label: 'Greedy', color: C.peach },
    { id: 'bibfs', label: 'Bi-BFS', color: C.teal },
  ];
  const floor = flat(16.2, 4.4, '#ebe1cf', 0.16);
  floor.position.copy(W(0, 0));
  w.add(floor);
  const zoneL = label('pathfinder comparison', 'lbl zone');
  zoneL.position.copy(W(0, 2.85, 0.2));
  w.add(zoneL);

  const items = {};
  const u0 = -6.5;
  const step = 13.0 / (cols.length - 1);
  cols.forEach((c, i) => {
    const topL = label('', 'lbl');
    const g = makeBar(1.3, 1.3, c.color, (h) => { topL.position.y = h + 0.62; });
    g.position.copy(W(u0 + i * step, 0, 0.16));
    w.anim(g);
    topL.position.set(0, g.userData.h + 0.62, 0);
    g.add(topL);
    const botL = label(c.label, 'lbl');
    botL.position.copy(W(u0 + i * step, 1.55, 0.2));
    w.add(botL);
    items[c.id] = { g, topL, botL, defColor: c.color };
  });

  return {
    find: (id) => items[id] && [items[id].g, items[id].g.userData.h + 0.5, items[id].topL.el],
    update(s = {}) {
      if (!s.bars) return;
      zoneL.el.textContent = s.title || 'pathfinder comparison';
      const vals = s.bars;
      const maxH = Math.max(1, ...Object.values(vals).map((b) => b.h || 0.5));
      for (const id in items) {
        const it = items[id];
        const d = vals[id] || { h: 1, text: '–' };
        const h = 0.55 + (d.h / maxH) * 4.55;
        const col = d.st ? BAR_COL[d.st] || it.defColor : it.defColor;
        to(it.g, { h, color: col, op: d.st === 'dim' ? 0.4 : 1 });
        const tg = d.tag;
        const [tTxt, tCls] = Array.isArray(tg) ? tg : [tg, 'ink'];
        it.topL.el.innerHTML = `${d.text}${tTxt ? `<span class="tag ${tCls === 'bad' ? '' : tCls}">${tTxt}</span>` : ''}`;
      }
    },
    view: { half: 8.2, minHalfW: 11.4, center: [0, 0.5], y: 2.2, ...cfg.view },
  };
}

export const KITS = { grid: gridKit, compare: compareKit };
