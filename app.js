// App shell: routing, home, 3D pathfinding lessons, quizzes, XP, and interactive 3D Maze Sandbox.
import { LESSONS, HERO } from './lessons/index.js';
import { ALGO_META, ALGO_LIST, TRACERS, makePresetGrid, parseKey } from './algorithms.js';

const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const KEY = 'px-v1';

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}
const S = Object.assign(
  { xp: 0, streak: 0, best: 0, seen: {}, guesses: {}, quiz: {}, badges: {}, sound: true, fix: {}, qxp: {} },
  loadState()
);
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
};

const byId = Object.fromEntries(LESSONS.map((M) => [M.id, M]));

let world = null;
let KITS = null;
let kit = null;
let kitFor = null;
let heroTimer = null;
let sbTimer = null;
let replayTimer = null;
let cur = {};

const engineReady = import('./engine.js').then((m) => {
  KITS = m.KITS;
  world = new m.World();
  world.onFrame = drawWire;
});

const loaded = {};
function loadLesson(id) {
  return (loaded[id] ??= import(`./lessons/${id}.js`).then((m) => {
    const { steps: n, ...meta } = byId[id];
    const L = { ...meta, ...m.default };
    if (L.steps.length !== n) console.warn(`lessons/index.js says ${id} has ${n} steps, but its file has ${L.steps.length}`);
    return L;
  }));
}

// ── helpers ──────────────────────────────────────────────────────
const val = (v, fix) => (typeof v === 'function' ? v(fix) : v);
const fixOf = (L) => !!(L.toggle && S.fix[L.id]);
const stateOf = (L, i, fix) => (i < 0 ? {} : val(L.steps[i].state, fix) || {});
const isDynGuess = (g) => g && (typeof g.q === 'function' || typeof g.opts === 'function' || typeof g.a === 'function');
const gkey = (L, i, fix) => `${L.id}:${i}${isDynGuess(L.steps[i].guess) ? `:${fix ? 1 : 0}` : ''}`;
const seenOf = (L) => S.seen[L.id] || [];
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const go = (h) => { location.hash = h; };
const clearReplay = () => { clearTimeout(replayTimer); replayTimer = null; };

let ac;
function beep(kind) {
  if (!S.sound) return;
  try { ac ??= new AudioContext(); } catch { return; }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const seq = {
    right: [[660, 0], [880, 0.09]],
    wrong: [[220, 0], [165, 0.12]],
    badge: [[523, 0], [659, 0.1], [784, 0.2], [1046, 0.3]],
  }[kind];
  if (!seq) return;
  const t0 = ac.currentTime;
  seq.forEach(([f, t]) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = kind === 'wrong' ? 'sawtooth' : 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + t);
    g.gain.exponentialRampToValueAtTime(0.1, t0 + t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.16);
    o.connect(g).connect(ac.destination);
    o.start(t0 + t);
    o.stop(t0 + t + 0.18);
  });
}

function playStepTone(r, c, rows, cols, isFound = false) {
  if (!S.sound) return;
  try { ac ??= new AudioContext(); } catch { return; }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const t0 = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = isFound ? 'triangle' : 'sine';
  const frac = (r + c) / Math.max(1, rows + cols - 2);
  o.frequency.value = isFound ? 784 : 260 + frac * 520;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(isFound ? 0.08 : 0.032, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + (isFound ? 0.18 : 0.065));
  o.connect(g).connect(ac.destination);
  o.start(t0);
  o.stop(t0 + (isFound ? 0.2 : 0.075));
}

let confettiP;
const confetti = (o = {}) =>
  (confettiP ??= import('https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/+esm').then((m) => m.default))
    .then((f) => f({ particleCount: 90, spread: 70, origin: { y: 0.7 }, ...o }))
    .catch(() => {});

function header() {
  $('#xp').textContent = S.xp;
  $('#lvl').textContent = 1 + Math.floor(S.xp / 100);
  $('#lvlfill').style.width = `${S.xp % 100}%`;
  $('#streak').textContent = S.streak;
  $('#sound').textContent = S.sound ? '🔊' : '🔇';
  $('#nav-sandbox').classList.toggle('active', cur.view === 'sandbox');
}

function addXp(n, el) {
  S.xp += n;
  save();
  header();
  if (!el) return;
  const r = el.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = 'floatxp';
  f.textContent = `+${n} XP`;
  f.style.left = `${r.left + r.width / 2 - 26}px`;
  f.style.top = `${r.top - 6}px`;
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1000);
}

function streak(ok) {
  S.streak = ok ? S.streak + 1 : 0;
  S.best = Math.max(S.best, S.streak);
  save();
  header();
  if (ok && S.streak >= 3) {
    const p = $('#streakpill');
    p.classList.remove('hot');
    void p.offsetWidth;
    p.classList.add('hot');
  }
}

// ── JavaScript syntax highlighting ───────────────────────────────
const TOK = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(\d+)\b|\b(function|let|const|var|for|while|if|else|return|continue|of|new|null|true|false|Infinity)\b|([A-Za-z_]\w*)(?=\s*\()/g;
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function hiLine(t) {
  let o = '';
  let last = 0;
  t.replace(TOK, (m, cm, st, nu, kw, fn, idx) => {
    o += esc(t.slice(last, idx)) + `<span class="${cm ? 'cm' : st ? 'st' : nu ? 'nu' : kw ? 'kw' : 'fn'}">${esc(m)}</span>`;
    last = idx + m.length;
    return m;
  });
  return o + esc(t.slice(last));
}

let renderedCodeKey = '';
function renderCodeLines(lines, { hlLines = [], type = 'hl', lang = 'JavaScript', badge = 'algorithm', badgeCls = '', cacheKey = '' } = {}) {
  const pane = $('#code');
  if (!pane) return;
  const hl = new Set(hlLines || []);
  const cn = $('#codename');
  if (cn) {
    cn.textContent = badge;
    cn.className = badgeCls;
  }
  const lg = $('#lang');
  if (lg) lg.textContent = lang;

  if (cacheKey && cacheKey === renderedCodeKey && pane.children.length === lines.length) {
    for (let j = 0; j < lines.length; j++) {
      pane.children[j].className = `ln ${hl.has(j + 1) ? type : hl.size ? 'dim' : ''}`;
    }
    return;
  }
  renderedCodeKey = cacheKey;
  pane.innerHTML = lines
    .map((ln, j) => `<div class="ln ${hl.has(j + 1) ? type : hl.size ? 'dim' : ''}"><span class="no">${j + 1}</span><span>${hiLine(ln) || ' '}</span></div>`)
    .join('');
  fitCode();
}

function renderCode(L, i, fix, { hl: showHl = true, neutral = false } = {}) {
  const s = L.steps[i] || {};
  const k = val(s.code, fix) || (fix && L.codes.fixed ? 'fixed' : 'main');
  const hlLines = showHl ? val(s.hl, fix) || [] : [];
  const type = neutral ? 'hl' : val(s.hlType, fix) || 'hl';
  const badge = (L.files || {})[k] || { main: 'your code', fixed: '✓ variant', mistake: '✗ mistake' }[k];
  renderCodeLines(L.codes[k], {
    hlLines,
    type,
    lang: L.lang || 'JavaScript',
    badge,
    badgeCls: L.files ? '' : k,
  });
}

function fitCode() {
  const pane = $('#code');
  if (!pane || !pane.clientHeight) return;
  const fits = () => pane.scrollHeight <= pane.clientHeight + 1 && pane.scrollWidth <= pane.clientWidth - 2;
  const wide = () => pane.scrollWidth > pane.clientWidth - 2;
  let fs = 11.5;
  let lh = 1.8;
  const set = () => {
    pane.style.fontSize = fs + 'px';
    pane.style.lineHeight = lh;
  };
  pane.classList.remove('wrap');
  set();
  while (!fits() && lh > 1.48) { lh = +(lh - 0.05).toFixed(2); set(); }
  while (!fits() && fs > 10) { fs -= 0.25; set(); }
  if (wide()) pane.classList.add('wrap');
  while (!fits() && fs > 8.5) { fs -= 0.25; set(); }
}
new ResizeObserver(() => fitCode()).observe(document.body);

// ── 3D scene & SVG wire ──────────────────────────────────────────
function ensureKit(key, sceneCfg, host) {
  if (!world || !host) return;
  world.mount(host);
  if (kitFor === key) return;
  world.clear();
  kit = KITS[sceneCfg.kit](world, sceneCfg);
  kitFor = key;
  world.setView(kit.view);
}

function show(st, { now = false, skipFit = false } = {}) {
  if (kit) {
    kit.update(st);
    if (now) world.settle();
  }
  const sc = $('#scard');
  if (sc) {
    sc.innerHTML = st.card || '';
    sc.classList.toggle('on', !!st.card);
  }
  const el = $('#metrics');
  if (el) {
    const entries = Object.entries(st.metrics || {});
    if (skipFit && el.children.length === entries.length) {
      entries.forEach(([k, v], idx) => {
        const node = el.children[idx];
        node.firstChild.textContent = k;
        node.lastChild.textContent = v;
      });
    } else {
      el.innerHTML = entries.map(([k, v]) => `<div class="metric"><span>${k}</span><b>${v}</b></div>`).join('');
      if (!skipFit) fitCode();
    }
  } else if (!skipFit) {
    fitCode();
  }
}

let link = null;
function linkFor(L, i, fix) {
  const s = L.steps[i];
  const hl = val(s.hl, fix) || [];
  if (!hl.length) return null;
  const at = val(s.at, fix);
  return at ? { at, type: val(s.hlType, fix) || 'hl' } : null;
}

function drawWire() {
  const svg = $('#wire');
  if (!svg) return;
  document.querySelectorAll('.linked').forEach((e) => e.classList.remove('linked', 'hl', 'bad', 'good'));
  const ln = link && $('#code .ln.hl, #code .ln.bad, #code .ln.good');
  const hit = ln && kit?.find && kit.find(link.at);
  const end = hit && world.screenOf(hit[0], hit[1]);
  const tagEl = end && hit[2] && hit[2].offsetParent ? hit[2] : null;
  svg.classList.toggle('on', !!end);
  if (!end) return;
  const S0 = $('#stage').getBoundingClientRect();
  const P = $('#code').getBoundingClientRect();
  const H = $('#host').getBoundingClientRect();
  const R = ln.getBoundingClientRect();
  if (P.right > H.left + 20) {
    svg.classList.remove('on');
    return;
  }
  const sx = P.right - S0.left;
  const sy = Math.min(Math.max(R.top + R.height / 2, P.top + 12), P.bottom - 12) - S0.top;
  let ex = end.x + H.left - S0.left;
  let ey = end.y + H.top - S0.top;
  if (tagEl) {
    tagEl.classList.add('linked', link.type);
    const T = tagEl.getBoundingClientRect();
    ex = T.left - S0.left - 4;
    ey = T.top + T.height / 2 - S0.top;
  }
  const dx = Math.max(40, ex - sx);
  const d = `M${sx},${sy} C${sx + dx * 0.5},${sy} ${ex - dx * 0.5},${ey} ${ex},${ey}`;
  svg.setAttribute('class', `wire on ${link.type}`);
  svg.querySelector('.w0').setAttribute('d', d);
  svg.querySelector('.w1').setAttribute('d', d);
  svg.querySelector('.a').setAttribute('cx', sx);
  svg.querySelector('.a').setAttribute('cy', sy);
  svg.querySelector('.b').setAttribute('cx', ex);
  svg.querySelector('.b').setAttribute('cy', ey);
}

function stageHTML(toggleLabel = null, toggleOn = false, hintText = 'Drag to rotate · scroll to zoom') {
  return `<div class="stage card" id="stage"><svg class="wire" id="wire"><path class="w0"/><path class="w1"/><circle class="a" r="4"/><circle class="b" r="4.5"/></svg>
    <div class="codepane"><div class="codehead"><span id="lang">JavaScript</span><b id="codename"></b></div>
      ${toggleLabel ? `<button type="button" role="switch" aria-checked="${toggleOn}" class="toggle ${toggleOn ? 'on' : ''}" id="toggle" title="Toggle variant"><span class="sw"></span><span>${toggleLabel}</span></button>` : ''}<pre class="code" id="code" style="position:relative"></pre><div class="scard" id="scard"></div><div class="metrics" id="metrics"></div></div>
    <div class="scenewrap"><div class="scene-host" id="host"></div>
      <div class="hint">${hintText}</div>
      <div class="sctl"><button class="iconbtn" id="replay" title="Replay">↻</button><button class="iconbtn" id="recenter" title="Reset camera">⌖</button></div>
      <div class="guessveil" id="veil"><div>🤔 Make your guess, then watch</div></div>
    </div></div>`;
}

function wireStage(L, rerender, replay) {
  $('#recenter').onclick = () => world?.resetView();
  $('#replay').onclick = replay;
  const t = $('#toggle');
  if (t && L) {
    t.onclick = () => {
      S.fix[L.id] = !S.fix[L.id];
      save();
      t.classList.toggle('on', S.fix[L.id]);
      t.setAttribute('aria-checked', String(S.fix[L.id]));
      rerender();
    };
  }
}

const titleRow = (L, extra = '') => `<div class="lhead"><div class="crumbs"><a href="#/">Lessons</a> / ${L.title}${extra}</div>
  <div class="titlerow"><span class="temoji" style="--c:${L.color};width:42px;height:42px;font-size:21px">${L.emoji}</span><h1>${L.title}</h1><span class="chip c1">⏱ ${L.minutes} min</span><span class="chip c4">${L.level}</span><a class="btn sm" href="${L.algoId ? `#/sandbox/${L.algoId}` : '#/sandbox'}">🎛 Try live →</a></div>
  <p class="sub">${L.subtitle}</p></div>`;

// ── lesson player ────────────────────────────────────────────────
function renderLesson(L, i) {
  renderedCodeKey = '';
  if (cur.view !== 'lesson' || cur.id !== L.id) {
    view.innerHTML = `<div class="lesson"><div class="lmain">${titleRow(L)}${stageHTML(L.toggle?.label, fixOf(L))}<div class="stepper card" id="stepper"></div></div>
      <div class="side"><div class="panel card" id="panel"></div><div class="learn card" id="learn"></div></div></div>`;
    cur = { view: 'lesson', id: L.id };
    header();
    ensureKit(L.id, L.scene, $('#host'));
    wireStage(L, () => step(L, cur.i), () => step(L, cur.i, { replay: true }));
    scrollTo(0, 0);
    const nx = LESSONS[LESSONS.findIndex((M) => M.id === L.id) + 1];
    if (nx) setTimeout(() => loadLesson(nx.id), 1500);
  }
  cur.i = i;
  step(L, i);
}

function step(L, i, { replay = false } = {}) {
  clearReplay();
  const ticket = routeTicket;
  const fix = fixOf(L);
  const s = L.steps[i];
  const pending = !!s.guess && S.guesses[gkey(L, i, fix)] == null;
  const prev = i > 0 ? stateOf(L, i - 1, fix) : null;
  const now = stateOf(L, i, fix);
  cur.scene = () => show(pending && prev ? prev : now, { now: true });
  if (pending && prev) show(prev, { now: replay });
  else if (replay && prev) {
    show(prev, { now: true });
    replayTimer = setTimeout(() => {
      if (ticket !== routeTicket || cur.view !== 'lesson' || cur.id !== L.id || cur.i !== i) return;
      show(now);
    }, 350);
  } else show(now, { now: replay });
  $('#veil').classList.toggle('on', pending);
  link = pending ? null : linkFor(L, i, fix);
  renderCode(L, i, fix, { neutral: pending });
  if (!seenOf(L).includes(i)) {
    S.seen[L.id] = [...seenOf(L), i];
    addXp(2);
  }
  panel(L, i, pending);
  stepper(L, i);
  learn(L);
}

const TAGS = { concept: 'CONCEPT', problem: 'PROBLEM', fix: 'FIX', deep: 'DEEP DIVE', recap: 'RECAP' };
const KEYS = { idea: ['💡', 'KEY IDEA'], know: ['📌', 'GOOD TO KNOW'], warn: ['⚠️', 'WATCH OUT'] };
const titleOf = (L, j) => val(L.steps[j].title, fixOf(L));
const tagOf = (L, j) => val(L.steps[j].tag, fixOf(L));

function pendingTitle(L, j) {
  const s = L.steps[j];
  return s.guess && S.guesses[gkey(L, j, fixOf(L))] == null ? '🤔 Guess what happens' : titleOf(L, j);
}

function panel(L, i, pending) {
  const s = L.steps[i];
  const fix = fixOf(L);
  const n = L.steps.length;
  const g = s.guess;
  let gh = '';
  if (g) {
    const ans = S.guesses[gkey(L, i, fix)];
    const right = val(g.a, fix);
    const opts = val(g.opts, fix);
    gh = `<div class="guessbox"><div class="gq">🤔 ${val(g.q, fix)}</div><div class="opts">${opts
      .map(
        (o, j) =>
          `<button class="opt ${ans == null ? '' : j === right ? 'right' : j === ans ? 'wrong' : 'dim'}" data-g="${j}" ${ans != null ? 'disabled' : ''}><kbd>${j + 1}</kbd><span>${o}</span></button>`
      )
      .join('')}</div>
      ${ans != null ? `<div class="explain" style="margin:10px 0 0"><b>${ans === right ? '✓ Right!' : '✗ Not quite.'}</b> ${val(g.why, fix)}</div>` : ''}</div>`;
  }
  const key =
    s.key && !pending
      ? `<div class="key k-${s.key.type}"><span class="ki">${KEYS[s.key.type][0]}</span><div><div class="kl">${KEYS[s.key.type][1]}</div>${s.key.text}</div></div>`
      : '';
  const next = i < n - 1 ? `<small>Next</small>${pendingTitle(L, i + 1)}` : '<small>Steps done</small>Take the quiz →';
  const tg = tagOf(L, i);
  const optCount = g ? val(g.opts, fix).length : 0;
  $('#panel').innerHTML = `<div class="fadein"><div class="sphead"><span>STEP ${i + 1} / ${n}</span><span class="tag2 ${pending ? 't-guess' : `t-${tg}`}">${pending ? 'GUESS FIRST' : TAGS[tg]}</span></div>
    <h2>${pending ? 'What happens next?' : titleOf(L, i)}</h2>${gh}${pending ? '' : `<div class="pbody">${val(s.body, fix)}</div>`}${key}
    <div class="nav"><button class="btn" id="prev" ${i === 0 ? 'disabled' : ''}>← Back</button><button class="btn primary nextbtn" id="next" ${pending ? 'disabled' : ''}>${next}</button></div>
    <div class="keys"><kbd>←</kbd><kbd>→</kbd> move${g ? ` · <kbd>1</kbd>–<kbd>${optCount}</kbd> answer` : ''}${pending ? ' · answer to continue' : ''}</div></div>`;
  $('#prev').onclick = () => go(`#/l/${L.id}/${i - 1}`);
  $('#next').onclick = () => go(i < n - 1 ? `#/l/${L.id}/${i + 1}` : `#/l/${L.id}/quiz`);
  $('#panel')
    .querySelectorAll('[data-g]')
    .forEach((b) => (b.onclick = () => answerGuess(L, i, +b.dataset.g, b)));
}

function answerGuess(L, i, j, btn) {
  const fix = fixOf(L);
  const k = gkey(L, i, fix);
  if (S.guesses[k] != null) return;
  S.guesses[k] = j;
  save();
  const ok = j === val(L.steps[i].guess.a, fix);
  beep(ok ? 'right' : 'wrong');
  streak(ok);
  if (ok) addXp(5, btn);
  step(L, i);
}

function stepper(L, i) {
  const n = L.steps.length;
  const fix = fixOf(L);
  const seen = seenOf(L);
  const cap = (j) => `${j + 1}. ${pendingTitle(L, j)}`;
  $('#stepper').innerHTML = `<div class="sh"><span>Steps</span><span>${seen.length} / ${n} done · <a href="#/l/${L.id}/quiz">quiz →</a></span></div>
    <div class="dots"><i class="fill" style="width:calc(${i / Math.max(1, n - 1)} * (100% - 28px))"></i>${L.steps
      .map((s, j) => {
        const a = s.guess ? S.guesses[gkey(L, j, fix)] : null;
        const r = a == null ? '' : a === val(s.guess.a, fix) ? 'ok' : 'bad';
        return `<button class="dot ${j === i ? 'cur' : seen.includes(j) ? 'done' : ''} ${s.guess ? 'guess' : ''} ${j !== i ? r : ''}" data-j="${j}"><b>${j + 1}</b></button>`;
      })
      .join('')}</div><div class="dotcap" id="dotcap">${cap(i)}</div>`;
  const dc = $('#dotcap');
  $('#stepper')
    .querySelectorAll('.dot')
    .forEach((d) => {
      const j = +d.dataset.j;
      d.onclick = () => go(`#/l/${L.id}/${j}`);
      d.onmouseenter = () => { dc.textContent = cap(j); dc.classList.toggle('peek', j !== i); };
      d.onmouseleave = () => { dc.textContent = cap(i); dc.classList.remove('peek'); };
    });
}

function learn(L) {
  const seen = seenOf(L).length;
  const n = L.steps.length;
  $('#learn').innerHTML = `<h3>You'll learn</h3>${L.learn
    .map((t, k) => {
      const on = seen >= Math.ceil(((k + 1) * n) / L.learn.length);
      return `<label class="${on ? 'on' : ''}"><span class="cb">${on ? '✓' : ''}</span>${t}</label>`;
    })
    .join('')}`;
}

// ── quiz ─────────────────────────────────────────────────────────
function renderQuiz(L) {
  clearReplay();
  renderedCodeKey = '';
  const ticket = routeTicket;
  view.innerHTML = `<div class="lesson"><div class="lmain">${titleRow(L, ' / quiz')}${stageHTML()}</div>
    <div class="side"><div class="panel card" id="panel"></div></div></div>`;
  link = null;
  cur = {
    view: 'quiz',
    id: L.id,
    qi: 0,
    score: 0,
    ans: null,
    qs: L.quiz.map((q, k) => ({ ...q, k, perm: shuffle([...q.opts.keys()]) })),
  };
  header();
  ensureKit(L.id, L.scene, $('#host'));
  const sceneFor = () => (cur.ans == null ? L.steps.length - 1 : cur.qs[cur.qi]?.scene ?? L.steps.length - 1);
  const draw = (opts) => {
    const j = sceneFor();
    show(stateOf(L, j, false), opts);
    renderCode(L, j, false, { hl: cur.ans != null });
  };
  wireStage(
    null,
    () => draw(),
    () => {
      clearReplay();
      const j = sceneFor();
      if (j <= 0) { draw({ now: true }); return; }
      show(stateOf(L, j - 1, false), { now: true });
      replayTimer = setTimeout(() => {
        if (ticket !== routeTicket || cur.view !== 'quiz' || cur.id !== L.id) return;
        draw();
      }, 350);
    }
  );
  cur.scene = () => draw({ now: true });
  draw();
  quizPanel(L, draw);
  scrollTo(0, 0);
}

function quizPanel(L, draw) {
  const n = cur.qs.length;
  if (cur.qi >= n) return quizResult(L);
  const q = cur.qs[cur.qi];
  const ans = cur.ans;
  const opts = q.perm
    .map(
      (o, d) =>
        `<button class="opt ${ans == null ? '' : o === q.a ? 'right' : o === ans ? 'wrong' : 'dim'}" data-q="${d}" ${ans != null ? 'disabled' : ''}><kbd>${d + 1}</kbd><span>${q.opts[o]}</span></button>`
    )
    .join('');
  $('#panel').innerHTML = `<div class="fadein"><div class="sphead"><span>QUESTION ${cur.qi + 1} / ${n}</span><span class="tag2 t-guess">QUIZ</span></div>
    <h2>${q.q}</h2><div class="opts">${opts}</div>
    ${ans != null ? `<div class="explain"><b>${ans === q.a ? '✓ Right!' : '✗ Not quite.'}</b> ${q.why}<span class="seeit">👀 The scene now shows step ${q.scene + 1}: ${titleOf(L, q.scene)}</span></div>` : ''}
    <div class="nav"><button class="btn primary" id="qnext" ${ans == null ? 'disabled' : ''}>${cur.qi < n - 1 ? 'Next question →' : 'See my score →'}</button></div>
    <div class="keys"><kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>→</kbd> next</div></div>`;
  $('#panel')
    .querySelectorAll('[data-q]')
    .forEach((b) => (b.onclick = () => {
      if (cur.ans != null) return;
      cur.ans = q.perm[+b.dataset.q];
      const ok = cur.ans === q.a;
      beep(ok ? 'right' : 'wrong');
      streak(ok);
      if (ok) {
        cur.score++;
        const qk = `${L.id}:${q.k}`;
        if (!S.qxp[qk]) { S.qxp[qk] = true; addXp(S.streak >= 3 ? 15 : 10, b); } else save();
      }
      draw();
      quizPanel(L, draw);
    }));
  $('#qnext').onclick = () => { cur.qi++; cur.ans = null; draw(); quizPanel(L, draw); };
}

function quizResult(L) {
  const n = cur.qs.length;
  const pct = Math.round((cur.score / n) * 100);
  S.quiz[L.id] = Math.max(S.quiz[L.id] || 0, pct);
  const unlocked = pct >= 80 && !S.badges[L.id];
  if (unlocked) { S.badges[L.id] = true; addXp(50); beep('badge'); confetti(); }
  else if (pct >= 80) confetti({ particleCount: 40 });
  save();
  const nx = LESSONS[LESSONS.findIndex((M) => M.id === L.id) + 1];
  $('#panel').innerHTML = `<div class="result fadein"><div class="sphead"><span>RESULT</span><span class="tag2 t-recap">QUIZ DONE</span></div>
    <div class="ring" style="--p:${pct}"><div>${pct}%</div></div><b>${cur.score} of ${n} right</b>
    ${unlocked ? `<div class="unlock"><span class="be">${L.badge.emoji}</span><b>Badge unlocked: ${L.badge.name}</b><br><small>+50 XP</small></div>` : pct >= 80 ? `<p>${L.badge.emoji} You already hold <b>${L.badge.name}</b>.</p>` : '<p>Get 80% or more to earn the badge.</p>'}
    <div class="nav" style="margin-top:12px"><a class="btn" href="#/l/${L.id}/0">↺ Review steps</a><button class="btn" id="again">Try again</button></div>
    <div class="nav" style="margin-top:10px">${nx ? `<a class="btn primary" href="#/l/${nx.id}/0">Next: ${nx.emoji} ${nx.title} →</a>` : '<a class="btn primary" href="#/sandbox">Open 3D Sandbox →</a>'}</div></div>`;
  $('#again').onclick = () => renderQuiz(L);
}

// ── interactive 3D pathfinding sandbox ───────────────────────────
const initPreset = makePresetGrid(9, 'utrap');
const SB = {
  algo: 'astar',
  size: 9,
  speed: 70,
  preset: 'utrap',
  brush: 'wall',
  grid: initPreset.grid,
  start: initPreset.start,
  goal: initPreset.goal,
  trace: [],
  idx: 0,
  playing: false,
};

function stopPlayback() {
  SB.playing = false;
  clearTimeout(sbTimer);
  sbTimer = null;
}

function rebuildSandboxTrace({ newGrid = false } = {}) {
  stopPlayback();
  if (newGrid) {
    const p = makePresetGrid(SB.size, SB.preset);
    SB.grid = p.grid;
    SB.start = p.start;
    SB.goal = p.goal;
  }
  SB.trace = TRACERS[SB.algo](SB.grid, SB.start, SB.goal);
  SB.idx = 0;
}

function sandboxDelayMs() {
  return Math.round(520 * Math.pow(22 / 520, (SB.speed - 1) / 99));
}

function drawSandboxFrame({ sound = false, now = false, fast = false } = {}) {
  const frame = SB.trace[SB.idx] || SB.trace[0];
  const meta = ALGO_META[SB.algo];
  if (!frame) return;

  const visitedTotal = frame.visited.length + (frame.visitedB ? frame.visitedB.length : 0);
  const sceneState = {
    ...frame,
    boardLabel: `${SB.size}×${SB.size} grid · tap tile to edit`,
    metrics: {
      Visited: visitedTotal,
      'Path cost': frame.cost != null ? frame.cost : '–',
      Hops: frame.found ? frame.path.length - 1 : '–',
      Optimal: meta.optimal,
    },
  };
  show(sceneState, { now, skipFit: fast });

  renderCodeLines(meta.code, {
    hlLines: frame.line ? [frame.line] : [],
    type: frame.hlType || 'hl',
    lang: 'JavaScript',
    badge: `${meta.short} · ${meta.weighted ? 'weighted' : 'unweighted'}`,
    badgeCls: frame.found === true ? 'fixed' : frame.found === false ? 'mistake' : '',
    cacheKey: `sb:${SB.algo}`,
  });

  link = frame.line && frame.at && (!SB.playing || SB.speed < 45) ? { at: frame.at, type: frame.hlType || 'hl' } : null;

  const noteEl = $('#sb-note');
  if (noteEl) noteEl.textContent = frame.note || '';
  const stepEl = $('#sb-step-label');
  if (stepEl) stepEl.textContent = `Step ${SB.idx} / ${Math.max(0, SB.trace.length - 1)}`;
  const scrub = $('#sb-scrub');
  if (scrub) {
    scrub.max = Math.max(0, SB.trace.length - 1);
    scrub.value = SB.idx;
  }
  const playBtn = $('#sb-play');
  if (playBtn) {
    playBtn.textContent = SB.playing ? '⏸ Pause' : SB.idx >= SB.trace.length - 1 ? '↻ Replay' : '▶ Run';
    playBtn.classList.toggle('amber', SB.playing);
    playBtn.classList.toggle('primary', !SB.playing);
  }
  const prevBtn = $('#sb-prev');
  const nextBtn = $('#sb-next');
  if (prevBtn) prevBtn.disabled = SB.idx <= 0;
  if (nextBtn) nextBtn.disabled = SB.idx >= SB.trace.length - 1;

  if (sound && frame.current) {
    const [r, c] = parseKey(frame.current);
    playStepTone(r, c, SB.size, SB.size, frame.found === true);
  }
}

function tickSandbox() {
  if (!SB.playing || cur.view !== 'sandbox') return;
  if (SB.idx >= SB.trace.length - 1) {
    stopPlayback();
    const last = SB.trace[SB.trace.length - 1];
    drawSandboxFrame();
    beep(last?.found ? 'right' : 'wrong');
    return;
  }
  SB.idx++;
  drawSandboxFrame({ sound: true, fast: true });
  sbTimer = setTimeout(tickSandbox, sandboxDelayMs());
}

function handleSandboxTileClick(r, c) {
  if (cur.view !== 'sandbox') return;
  const isStart = r === SB.start[0] && c === SB.start[1];
  const isGoal = r === SB.goal[0] && c === SB.goal[1];
  if (SB.brush === 'wall') {
    if (isStart || isGoal) return;
    SB.grid[r][c] = SB.grid[r][c] === 1 ? 0 : 1;
  } else if (SB.brush === 'mud') {
    if (isStart || isGoal) return;
    SB.grid[r][c] = SB.grid[r][c] === 5 ? 0 : 5;
  } else if (SB.brush === 'start') {
    if (isGoal) return;
    SB.grid[r][c] = 0;
    SB.start = [r, c];
  } else if (SB.brush === 'goal') {
    if (isStart) return;
    SB.grid[r][c] = 0;
    SB.goal = [r, c];
  }
  SB.preset = 'custom';
  const pl = $('#sb-preset-lbl');
  if (pl) pl.textContent = 'custom';
  $('#sb-presets')?.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('on'));
  rebuildSandboxTrace({ newGrid: false });
  drawSandboxFrame({ fast: true });
}

function renderSandbox(algoParam) {
  stopPlayback();
  renderedCodeKey = '';
  if (algoParam && ALGO_META[algoParam]) SB.algo = algoParam;
  rebuildSandboxTrace({ newGrid: false });

  const meta = ALGO_META[SB.algo];
  cur = { view: 'sandbox', id: 'sandbox' };
  header();

  view.innerHTML = `<div class="lesson">
    <div class="lmain">
      <div class="lhead">
        <div class="crumbs"><a href="#/">Home</a> / Interactive 3D Sandbox</div>
        <div class="titlerow">
          <span class="temoji" style="--c:var(--green);width:42px;height:42px;font-size:21px">🎛</span>
          <h1>Live 3D Pathfinding Sandbox</h1>
          <span class="chip c2" id="sb-algo-chip">${meta.emoji} ${meta.name}</span>
          <a class="btn sm" id="sb-lesson-link" href="#/l/${meta.lessonId}/0">📖 Read lesson →</a>
        </div>
        <p class="sub">Tap any 3D tile to paint walls, weight-5 mud, or move Start &amp; Goal. Compare how all 6 pathfinders navigate the exact same board.</p>
      </div>
      ${stageHTML(null, false, 'Tap tile to edit · drag to rotate · scroll to zoom')}
      <div class="card sb-scrub">
        <div class="sb-lbl"><span>Timeline scrubber</span><b id="sb-step-label">Step 0 / 0</b></div>
        <input type="range" class="sb-range" id="sb-scrub" min="0" max="${Math.max(0, SB.trace.length - 1)}" value="0" aria-label="Step scrubber">
        <div class="sb-legend">
          <span><i style="background:var(--green)"></i>Start / Path</span>
          <span><i style="background:var(--purple)"></i>Goal</span>
          <span><i style="background:var(--wall)"></i>Wall</span>
          <span><i style="background:var(--mud)"></i>Mud ×5</span>
          <span><i style="background:var(--amber)"></i>Frontier</span>
          <span><i style="background:var(--blue)"></i>Visited</span>
          <span><i style="background:var(--teal)"></i>Wave B</span>
        </div>
      </div>
    </div>
    <div class="side">
      <div class="panel card">
        <div class="sphead"><span>CONTROLS</span><span class="tag2 t-fix">LIVE 3D</span></div>
        <div class="sb-group">
          <div class="sb-lbl"><span>Algorithm</span><b id="sb-cmplx">${meta.time}</b></div>
          <div class="sb-pills" id="sb-algos">${ALGO_LIST.map((a) => `<button class="sb-pill ${a.id === SB.algo ? 'on' : ''}" data-algo="${a.id}">${a.emoji} ${a.short}</button>`).join('')}</div>
        </div>
        <div class="sb-group">
          <div class="sb-lbl"><span>Maze preset</span><b id="sb-preset-lbl">${SB.preset}</b></div>
          <div class="sb-pills" id="sb-presets">${[
            ['utrap', 'U-Trap'],
            ['mud', 'Mud ×5'],
            ['spiral', 'Spiral'],
            ['random', 'Random'],
            ['clear', 'Clear'],
          ]
            .map(([id, lbl]) => `<button class="sb-pill preset ${id === SB.preset ? 'on' : ''}" data-preset="${id}">${lbl}</button>`)
            .join('')}</div>
        </div>
        <div class="sb-group">
          <div class="sb-lbl"><span>Tap 3D tile to place</span><b id="sb-brush-lbl">${SB.brush}</b></div>
          <div class="sb-pills" id="sb-brushes">${[
            ['wall', '🧱 Wall'],
            ['mud', '🟫 Mud ×5'],
            ['start', '🟢 Start'],
            ['goal', '🟣 Goal'],
          ]
            .map(([id, lbl]) => `<button class="sb-pill brush ${id === SB.brush ? 'on' : ''}" data-brush="${id}">${lbl}</button>`)
            .join('')}</div>
        </div>
        <div class="sb-group">
          <div class="sb-lbl"><span>Grid size</span><b id="sb-size-val">${SB.size}×${SB.size}</b></div>
          <div class="sb-pills" id="sb-sizes">${[7, 9, 11, 13]
            .map((sz) => `<button class="sb-pill ${sz === SB.size ? 'on' : ''}" data-size="${sz}">${sz}×${sz}</button>`)
            .join('')}</div>
        </div>
        <div class="sb-group">
          <div class="sb-lbl"><span>Speed</span><b id="sb-speed-val">${SB.speed}%</b></div>
          <input type="range" class="sb-range" id="sb-speed" min="1" max="100" value="${SB.speed}" aria-label="Playback speed">
        </div>
        <div class="sb-note" id="sb-note">Ready.</div>
        <div class="nav" style="margin-bottom:8px">
          <button class="btn primary" id="sb-play">▶ Run</button>
          <button class="btn" id="sb-gen">🎲 New Maze</button>
        </div>
        <div class="nav">
          <button class="btn sm" id="sb-prev">← Step</button>
          <button class="btn sm" id="sb-next">Step →</button>
          <button class="btn sm" id="sb-reset">↻ Reset</button>
        </div>
        <div class="keys"><kbd>Space</kbd> play/pause · <kbd>←</kbd><kbd>→</kbd> step · <kbd>R</kbd> new maze</div>
      </div>
    </div>
  </div>`;

  const mountSandboxKit = () => {
    ensureKit('sandbox:grid', { kit: 'grid', boardLabel: `${SB.size}×${SB.size} grid` }, $('#host'));
    if (world) world.onTileClick = handleSandboxTileClick;
    drawSandboxFrame({ now: true });
  };
  cur.scene = mountSandboxKit;
  mountSandboxKit();

  $('#recenter').onclick = () => world?.resetView();
  $('#replay').onclick = () => { stopPlayback(); SB.idx = 0; drawSandboxFrame({ now: true }); };

  $('#sb-algos').querySelectorAll('[data-algo]').forEach((btn) => {
    btn.onclick = () => {
      SB.algo = btn.dataset.algo;
      history.replaceState(null, '', `#/sandbox/${SB.algo}`);
      rebuildSandboxTrace({ newGrid: false });
      const m = ALGO_META[SB.algo];
      $('#sb-algo-chip').textContent = `${m.emoji} ${m.name}`;
      $('#sb-lesson-link').href = `#/l/${m.lessonId}/0`;
      $('#sb-cmplx').textContent = m.time;
      $('#sb-algos').querySelectorAll('[data-algo]').forEach((b) => b.classList.toggle('on', b.dataset.algo === SB.algo));
      drawSandboxFrame();
    };
  });

  $('#sb-presets').querySelectorAll('[data-preset]').forEach((btn) => {
    btn.onclick = () => {
      SB.preset = btn.dataset.preset;
      $('#sb-preset-lbl').textContent = SB.preset;
      $('#sb-presets').querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('on', b.dataset.preset === SB.preset));
      rebuildSandboxTrace({ newGrid: true });
      drawSandboxFrame();
    };
  });

  $('#sb-brushes').querySelectorAll('[data-brush]').forEach((btn) => {
    btn.onclick = () => {
      SB.brush = btn.dataset.brush;
      $('#sb-brush-lbl').textContent = SB.brush;
      $('#sb-brushes').querySelectorAll('[data-brush]').forEach((b) => b.classList.toggle('on', b.dataset.brush === SB.brush));
    };
  });

  $('#sb-sizes').querySelectorAll('[data-size]').forEach((btn) => {
    btn.onclick = () => {
      SB.size = +btn.dataset.size;
      $('#sb-size-val').textContent = `${SB.size}×${SB.size}`;
      $('#sb-sizes').querySelectorAll('[data-size]').forEach((b) => b.classList.toggle('on', +b.dataset.size === SB.size));
      rebuildSandboxTrace({ newGrid: true });
      drawSandboxFrame({ now: true });
    };
  });

  $('#sb-speed').oninput = (e) => {
    SB.speed = +e.target.value;
    $('#sb-speed-val').textContent = `${SB.speed}%`;
  };

  $('#sb-scrub').oninput = (e) => {
    stopPlayback();
    SB.idx = +e.target.value;
    drawSandboxFrame({ fast: true });
  };

  $('#sb-play').onclick = () => {
    if (SB.playing) { stopPlayback(); drawSandboxFrame(); return; }
    if (SB.idx >= SB.trace.length - 1) SB.idx = 0;
    SB.playing = true;
    drawSandboxFrame();
    sbTimer = setTimeout(tickSandbox, 40);
  };

  $('#sb-gen').onclick = () => {
    SB.preset = 'random';
    $('#sb-preset-lbl').textContent = 'random';
    $('#sb-presets').querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('on', b.dataset.preset === 'random'));
    rebuildSandboxTrace({ newGrid: true });
    drawSandboxFrame();
  };

  $('#sb-reset').onclick = () => { stopPlayback(); SB.idx = 0; drawSandboxFrame(); };
  $('#sb-prev').onclick = () => { stopPlayback(); if (SB.idx > 0) { SB.idx--; drawSandboxFrame({ sound: true, fast: true }); } };
  $('#sb-next').onclick = () => { stopPlayback(); if (SB.idx < SB.trace.length - 1) { SB.idx++; drawSandboxFrame({ sound: true, fast: true }); } };

  scrollTo(0, 0);
}

// ── home ─────────────────────────────────────────────────────────
const resumeStep = (L) => {
  const s = seenOf(L);
  for (let j = 0; j < L.steps; j++) if (!s.includes(j)) return j;
  return 0;
};

function renderHome(ticket) {
  stopPlayback();
  link = null;
  cur = { view: 'home' };
  header();
  const steps = LESSONS.reduce((a, L) => a + seenOf(L).length, 0);
  const total = LESSONS.reduce((a, L) => a + L.steps, 0);
  const nextL = LESSONS.find((L) => !S.badges[L.id]) || LESSONS[0];
  const started = seenOf(nextL).length > 0;

  view.innerHTML = `<div class="hero card"><div class="hero-text"><div class="eyebrow">See inside graph search</div>
      <h1>Watch every wave &amp; route <mark>in 3D</mark>.</h1>
      <p>Every lesson pairs clean JavaScript with 3D tile boards, stone walls, weighted mud and glowing shortest-path ribbons. Guess what expands next, then paint your own 3D mazes.</p>
      <div class="row">
        <a class="btn primary" href="#/l/${nextL.id}/${resumeStep(nextL)}">▶ ${started ? 'Continue' : 'Start'}: ${nextL.emoji} ${nextL.title.split(':')[0]}</a>
        <a class="btn amber" href="#/sandbox">🎛 Open 3D Sandbox</a>
      </div>
      <div class="stats"><div class="stat"><b>${steps}/${total}</b><span>steps done</span></div><div class="stat"><b>${Object.keys(S.badges).length}/${LESSONS.length}</b><span>badges</span></div><div class="stat"><b>${S.best}</b><span>best streak</span></div></div></div>
    <div class="hero-stage"><div class="scene-host" id="host"></div></div></div>
    <h2 class="sec">Lessons <small>${LESSONS.length} ready · go in order or jump to any algorithm</small></h2>
    <div class="grid">${LESSONS.map((L, k) => {
      const seen = seenOf(L).length;
      const n = L.steps;
      const q = S.quiz[L.id];
      return `<a class="card tcard" href="#/l/${L.id}/${resumeStep(L)}" style="--c:${L.color}"><span class="temoji">${L.emoji}</span>${S.badges[L.id] ? `<span class="tbadge" title="${L.badge.name}">${L.badge.emoji}</span>` : ''}
        <h3>${k + 1}. ${L.title}</h3><p>${L.subtitle}</p><div class="prog"><i style="width:${(seen / n) * 100}%"></i></div>
        <div class="tfoot"><span>${seen}/${n} steps · quiz ${q != null ? `${q}%` : '–'}</span><span>${L.level} · ⏱ ${L.minutes}m</span></div></a>`;
    }).join('')}</div>
    <h2 class="sec">Badges <small>get 80% on a lesson quiz to earn one</small></h2>
    <div class="badges">${LESSONS.map((L) => `<div class="bdg ${S.badges[L.id] ? '' : 'locked'}"><span class="be">${L.badge.emoji}</span><div><b>${L.badge.name}</b><small>${L.title.split(':')[0]}</small></div></div>`).join('')}</div>
    <div class="homefoot">Drag any 3D scene to rotate · <kbd>←</kbd> <kbd>→</kbd> steps · <kbd>1</kbd>–<kbd>4</kbd> answers · <a href="https://github.com/Rahul-Chauhan21/pathfinding-visualiser" target="_blank" rel="noopener">GitHub</a></div>`;

  Promise.all([loadLesson(HERO.lesson), engineReady]).then(([L]) => {
    if (ticket !== routeTicket) return;
    ensureKit(`hero:${L.id}`, L.scene, $('#host'));
    let k = 0;
    show(stateOf(L, HERO.steps[k], false), { now: true });
    heroTimer = setInterval(() => {
      k = (k + 1) % HERO.steps.length;
      show(stateOf(L, HERO.steps[k], false));
    }, 2400);
  });
}

// ── drawer, router, keyboard ─────────────────────────────────────
function drawer() {
  $('#sheet').innerHTML = `<div class="dcat">Playground</div><div class="dlist">
      <a href="#/sandbox" class="${cur.view === 'sandbox' ? 'cur' : ''}"><span>🎛</span><span class="dt">Live 3D Maze Sandbox</span><span class="dn">6 algos</span></a>
    </div>
    <div class="dcat">Lessons</div><div class="dlist">${LESSONS.map(
      (L) =>
        `<a href="#/l/${L.id}/${resumeStep(L)}" class="${cur.id === L.id ? 'cur' : ''}"><span>${L.emoji}</span><span class="dt">${L.title.split(':')[0]}</span><span class="dn">${S.badges[L.id] ? L.badge.emoji : `${seenOf(L).length}/${L.steps}`}</span></a>`
    ).join('')}</div>
    <div class="dcat">Progress</div><button class="btn" id="reset" style="width:100%">Reset all progress</button>`;
  $('#sheet')
    .querySelectorAll('a')
    .forEach((a) => (a.onclick = () => $('#drawer').classList.remove('open')));
  $('#reset').onclick = () => {
    if (confirm('Erase all XP, badges and answers? This cannot be undone.')) {
      try { localStorage.removeItem(KEY); } catch {}
      location.hash = '#/';
      location.reload();
    }
  };
}

let routeTicket = 0;
async function route() {
  clearInterval(heroTimer);
  clearReplay();
  stopPlayback();
  if (world) world.onTileClick = null;
  const ticket = ++routeTicket;
  $('#drawer').classList.remove('open');
  const h = location.hash.slice(1);

  const sbMatch = h.match(/^\/sandbox(?:\/([\w-]+))?$/);
  if (sbMatch) {
    renderSandbox(sbMatch[1]);
    if (!world) {
      engineReady.then(() => {
        if (ticket !== routeTicket) return;
        cur.scene?.();
      });
    }
    return;
  }

  const m = h.match(/^\/l\/([\w-]+)\/(quiz|\d+)$/);
  if (!m || !byId[m[1]]) return renderHome(ticket);
  const L = await loadLesson(m[1]);
  if (ticket !== routeTicket) return;
  if (m[2] === 'quiz') renderQuiz(L);
  else renderLesson(L, Math.min(+m[2], L.steps.length - 1));
  if (!world) {
    engineReady.then(() => {
      if (ticket !== routeTicket) return;
      ensureKit(L.id, L.scene, $('#host'));
      cur.scene?.();
    });
  }
}

$('#menu').onclick = () => { drawer(); $('#drawer').classList.add('open'); };
$('#drawer .scrim').onclick = () => $('#drawer').classList.remove('open');
$('#sound').onclick = () => { S.sound = !S.sound; save(); header(); };

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (e.key === 'Escape') { $('#drawer').classList.remove('open'); return; }
  if ($('#drawer').classList.contains('open')) return;
  const click = (sel) => $(sel)?.click();
  if (cur.view === 'lesson') {
    if (e.key === 'ArrowRight') click('#next');
    else if (e.key === 'ArrowLeft') click('#prev');
    else if (/^[1-4]$/.test(e.key)) click(`[data-g="${+e.key - 1}"]`);
  } else if (cur.view === 'quiz') {
    if (e.key === 'ArrowRight') click('#qnext');
    else if (e.key === 'Enter') {
      const focused = e.target?.closest?.('button, a');
      if (!focused || focused.id === 'qnext') {
        e.preventDefault();
        click('#qnext');
      }
    } else if (/^[1-4]$/.test(e.key)) click(`[data-q="${+e.key - 1}"]`);
  } else if (cur.view === 'sandbox') {
    if (e.key === ' ') { e.preventDefault(); click('#sb-play'); }
    else if (e.key === 'ArrowRight') click('#sb-next');
    else if (e.key === 'ArrowLeft') click('#sb-prev');
    else if (e.key === 'r' || e.key === 'R') click('#sb-gen');
  }
});

addEventListener('hashchange', route);
header();
route();

window.__dbg = {
  get world() { return world; },
  S,
  get kit() { return kit; },
  LESSONS,
  load: loadLesson,
  sandbox: SB,
};
