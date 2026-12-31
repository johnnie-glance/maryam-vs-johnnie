{
const $ = id => document.getElementById(id);
/* ---------- rules ---------- */
const NOISE_MAX = 8, BATCH = 3, OPENING = 5, ALL = [0, 1], CLS = ['m', 'j'], KEYS = ['asdf', 'hjkl'], LET = 'ABCD';
const need = open => open ? OPENING : BATCH;
function makeBoard(L) {
  const cells = []; for (let c = 1; c < L; c++) for (let r = 0; r < rowsIn(c); r++) cells.push([c, r]);
  const bag = []; for (const t in TOPICS) for (let i = 0; i < Math.round(cells.length * TOPICS[t].share / 100); i++) bag.push(t);
  while (bag.length < cells.length) bag.push(pick(['Culture', 'Celebrity', 'Art'])); bag.length = cells.length; bag.sort(() => Math.random() - .5);
  const b = {}; cells.forEach(([c, r], i) => b[c + ',' + r] = bag[i]);
  const near = ([c, r]) => [[c, r - 1], [c, r + 1], ...(c % 2 ? [[c + 1, r], [c + 1, r + 1], [c - 1, r], [c - 1, r + 1]] : [[c + 1, r - 1], [c + 1, r], [c - 1, r - 1], [c - 1, r]])];
  const cost = k => near(k).filter(n => b[n] === b[k]).length;
  for (let i = 0; i < 5000; i++) { const x = pick(cells), y = pick(cells), o = cost(x) + cost(y);[b[x], b[y]] = [b[y], b[x]]; if (cost(x) + cost(y) > o) [b[x], b[y]] = [b[y], b[x]]; }
  return b;
}
const blank = () => Object.fromEntries(Object.keys(TOPICS).map(t => [t, 0]));
const fresh = (L, how) => ({ v: 1, how, phase: 'score', L, board: makeBoard(L), paths: START.map(r => [r]), noise: 0, q: 0, round: 0, topic: 'General', used: blank(), draft: [null, null], right: [0, 0], chooser: 0, why: 0, final: false, winner: null, quiz: null, gid: Date.now().toString(36), seed: 0 });
let S = fresh(12, 'screen'), undo = [], playing = false;
const KEY = 'maryam-vs-johnnie', read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const save = () => { if (!net.on) write(KEY, { S, undo: undo.slice(-12) }); else if (net.host) { write(KEY + '-two', S); net.push(); } }, pos = i => S.paths[i].length - 1;

/* ---------- questions. Ones already asked, in this or an earlier game, go to the back of the queue ---------- */
let seen = read(KEY + '-seen') || [];
function deal(topic, n) {
  const ids = QUESTIONS[topic].map((_, i) => topic + ':' + i).sort(() => Math.random() - .5).sort((a, b) => seen.lastIndexOf(a) - seen.lastIndexOf(b)).slice(0, n);
  return { ids, order: ids.map(() => [1, 2, 3, 4].sort(() => Math.random() - .5)), i: 0, picks: [null, null], got: [0, 0], shown: false };
}
const ask = id => { const [t, i] = id.split(':'); return QUESTIONS[t][i]; };
let dice = 1; // the walk uses its own dice, so that two devices show the same one
const roll = a => { dice = dice + 0x6D2B79F5 | 0; let t = Math.imul(dice ^ dice >>> 15, 1 | dice); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return a[((t ^ t >>> 14) >>> 0) % a.length]; };
function startQuiz(n) { S.quiz = deal(S.topic, n); save(); }
function answer(i, v) {
  const Q = S.quiz; if (!Q || Q.shown || Q.i >= Q.ids.length || !['score', 'sudden'].includes(S.phase)) return;
  if (net.on && !net.host) { Q.picks[i] = v; FX.tap(); net.act(net.key(), v); return questionPanel(); }
  if (!net.on || i == net.me) { audio(); FX.tap(); } Q.picks[i] = v;
  if (Q.picks.every(p => p != null)) {
    Q.shown = true; const ok = ALL.map(j => Q.order[Q.i][Q.picks[j]] == 1); ok.forEach((o, j) => { if (o) { Q.got[j]++; S.right[j]++; } });
    const id = Q.ids[Q.i]; seen = seen.filter(x => x != id); seen.push(id); write(KEY + '-seen', seen);
    cheer(ok);
  }
  save(); questionPanel();
}
const cheer = ok => { FX[['none', 'one', 'both'][ok[0] + ok[1]]](); heroes.forEach((h, j) => h.cheer = ok[j] ? 1.2 : 0); };
function onward() {
  const Q = S.quiz; if (!Q?.shown) return;
  if (net.on && !net.host) return net.act(net.key() + '|next', 1);
  if (S.phase == 'sudden') { const ok = ALL.map(j => Q.order[Q.i][Q.picks[j]] == 1); if (ok[0] != ok[1]) return finish(ok[0] ? 0 : 1); startQuiz(1); return questionPanel(); }
  Q.i++; Q.picks = [null, null]; Q.shown = false;
  if (Q.i < Q.ids.length) { save(); return questionPanel(); }
  S.draft = Q.got.slice(); save(); play();
}
function questionPanel() {
  const Q = S.quiz, n = Q.ids.length, q = ask(Q.ids[Q.i]), ord = Q.order[Q.i], pin = $('pin'), T = TOPICS[S.topic], sud = S.phase == 'sudden';
  $('panel').hidden = false; pin.className = 'quiz';
  const pad = i => { const p = Q.picks[i], away = net.on && i != net.me && !Q.shown, good = Q.shown && ord[p] == 1;
    return `<section class="pad ${CLS[i]}${p != null ? ' in' : ''}" style="--k:${P[i].c}"><header>${P[i].n}<small>${sud ? '' : Q.got[i] + ' right'}</small></header>` + (away ? `<p class="say" style="flex:1">${p != null ? 'Locked in' : 'Thinking...'}</p>` : Q.shown ? `<p class="say" style="flex:1">${good ? pick(YES) : pick(NO)}</p>` : p != null ? `<div>${[...LET].map((l, v) => `<button data-a="${i}${v}" aria-label="${P[i].n} change to ${l}">${l}</button>`).join('')}</div><small style="text-align:center">Locked in. Tap to change</small>` : `<div>${[...LET].map((l, v) => `<button data-a="${i}${v}" aria-label="${P[i].n} answers ${l}">${l}</button>`).join('')}</div>`) + '</section>'; };
  pin.innerHTML = pad(0) + `<div class="q" style="--k:${T.c}"><div class="t"><span>${S.topic}</span>${sud ? 'Sudden death' : `Question ${Q.i + 1} of ${n}`}</div><h2></h2><ol class="ans">${ord.map((o, v) => `<li class="${Q.shown ? o == 1 ? 'yes' : 'no' : ''}"><b>${LET[v]}</b><span></span>${Q.shown ? ALL.filter(i => Q.picks[i] == v).map(i => `<i class="dot" style="--k:${P[i].c}">${P[i].n[0]}</i>`).join('') : ''}</li>`).join('')}</ol></div>` + pad(1) + (Q.shown ? `<div class="nx"><button class="go" id="next">${sud ? 'Go on' : Q.i + 1 < n ? 'Next question' : S.round ? 'Now tiptoe' : 'Set off'}</button></div>` : '');
  pin.querySelector('h2').textContent = q[0]; pin.querySelectorAll('.ans li>span').forEach((e, v) => e.textContent = q[ord[v]]);
  frame(sud ? 'over' : 'quiz');
}
const YES = ['Yes!', 'Got it', 'Smug nod', 'Silent fist pump', 'Correct'], NO = ['Nope', 'Oh dear', 'Not even close', 'Bold guess', 'Wrong, quietly'];

/* ---------- two rooms. One device hosts: it runs the game and shows its state to the other through the page's
   live room. The other shows that state, plays the same walk, and sends back only what its player pressed ---------- */
const WEB = typeof WebRoom == 'undefined' ? null : WebRoom; // only the web version has this
const net = {
  on: false, host: false, me: null, room: null, busy: false, n: 0, seenN: 0, state: 'idle', since: 0, lostAt: 0,
  key: () => `${S.gid}|${S.phase}|${S.q}|${S.round}|${S.quiz?.ids[S.quiz.i] || ''}`,
  other() { return this.room?.peers().filter(p => !p.sameTab && p.presence.seat === 1 - this.me).sort((a, b) => b.updatedAt - a.updatedAt)[0]; },
  tell(o) { this.room?.presence(o).then(() => { this.err = null; }, e => { this.err = e?.code || 'unknown'; this.lobby(); }); },
  act(k, v) { this.tell({ act: { k, v } }); },
  async open() {
    this.state = this.room ? 'ready' : 'connecting'; $('title').hidden = true; $('lobby').hidden = false; this.lobby(); if (this.room) return;
    const slow = setTimeout(() => { if (!this.room) { this.state = 'failed'; this.lobby(); } }, 20000);
    let r = null; try { r = await (WEB ? WEB.open() : window.claude?.use('room')); } catch {}
    clearTimeout(slow); if (!r) { this.state = 'failed'; return this.lobby(); }
    const bad = () => { this.state = 'failed'; this.room = null; this.lobby(); this.watch(); };
    this.room = r; this.state = r.connected() ? 'ready' : 'connecting'; r.onConnection(c => { if (this.state != 'failed') this.state = c ? 'ready' : 'connecting'; this.lobby(); }, bad); r.onPeers(() => this.sync(), bad); this.lobby();
  },
  sit(i) { this.me = i; this.satAt = Date.now(); setTimeout(() => this.lobby(), 15500); this.tell({ seat: i, look: LOOKS[i], g: null, act: null }); this.sync(); },
  lobby() {
    if ($('lobby').hidden) return; const box = $('lobbox'), back = '<button id="lback">Back</button>', live = this.state == 'ready';
    const head = '<h2>Play from two rooms</h2>';
    if (this.state == 'failed') box.innerHTML = head + `<p>This device can't join a live game. ${WEB ? 'Check the internet connection.' : 'Check that you are signed in to Claude, and that the page was shared with your account by invite, as a public link is not enough.'} Then refresh and try again.</p><div class="row">${back}</div>`;
    else if (this.me == null) { const taken = i => this.room?.peers().some(p => !p.sameTab && p.presence.seat === i);
      box.innerHTML = head + `<p>Open this same page on both devices. Who is holding this one?</p><div class="row">${ALL.map(i => `<button class="topic" data-seat="${i}" style="--k:${P[i].c}" ${!live || taken(i) ? 'disabled' : ''}>${P[i].n}</button>`).join('')}</div><p>${live ? ALL.some(taken) ? `${P[taken(0) ? 0 : 1].n} is already here` : '' : 'Connecting...'}</p><div class="row">${back}</div>`; }
    else { const o = this.other(), old = read(KEY + '-two');
      box.innerHTML = head + ALL.map(i => { const here = i == this.me ? live : !!o; return `<div class="seat${here ? '' : ' off'}" style="--k:${P[i].c}">${P[i].n}<small>${i == this.me ? live ? 'This device' : 'Connecting...' : here ? 'Here and ready' : 'Not here yet'}</small></div>`; }).join('') + `<p>${o ? 'Both here. Either of you can start.' : `Waiting for ${P[1 - this.me].n} to ${WEB ? 'open your link and pick a name' : 'open this page and tap Play from two rooms'}.`}</p>${!o && Date.now() - this.satAt > 15000 ? `<p><b>Not linked yet.</b> ${this.room?.peers().length > 1 ? 'Another device is here, but has not picked a name.' : 'No other device can be seen from here.'}${this.err ? ` (Fault: ${String(this.err).replace(/[^a-z_]/g, '')})` : ''} ${WEB ? 'Check that both show the same code.' : 'If the other screen says this too, use the web version, which needs no sign in: <a href="https://johnnie-glance.github.io/maryam-vs-johnnie/" target="_blank" rel="noopener">johnnie-glance.github.io/maryam-vs-johnnie</a>'}</p>` : ''}<div class="row"><button class="go" id="lgo" ${o && live ? '' : 'disabled'}>Start</button>${old && old.phase != 'over' ? `<button id="lcarry" ${o && live ? '' : 'disabled'}>Carry on last game</button>` : ''}${back}</div>`; }
  },
  start(host) { this.on = true; this.host = host; this.busy = false; this.seenN = 0; this.since = host ? Date.now() : 0; $('lobby').hidden = $('title').hidden = true; try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {} },
  begin() { this.start(true); begin(); },
  carryOn() { const s = read(KEY + '-two'); if (!s) return; this.start(true); run++; S = s; if (S.phase == 'moving') S.phase = 'score'; undo = []; playing = true; this.scene(); arrange(true); settle(); },
  scene() { banner(); calmRoom(); buildWorld(S.L, S.board); },
  leave() { if (this.room) this.tell({ seat: null, g: null, act: null }); this.on = this.host = this.busy = false; this.me = null; $('lobby').hidden = $('gone').hidden = true; },
  // the host's state, made small. The host's own answer stays hidden until both are in
  push(phase) {
    if (!this.on || !this.host || S.phase == 'moving') return; this.n = Math.max(this.n + 1, Date.now()); const names = Object.keys(TOPICS), Q = S.quiz;
    this.tell({ g: { n: this.n, since: this.since, id: S.gid, ph: phase || S.phase, L: S.L, b: Object.values(S.board).map(t => names.indexOf(t)).join(''), p: S.paths, z: S.noise, q: S.q, r: S.round, t: S.topic, d: S.draft, w: S.right, c: S.chooser, y: S.why, f: S.final, x: S.winner, s: S.seed, u: Object.values(S.used),
      Q: Q && { ids: Q.ids, o: Q.order, i: Q.i, k: Q.picks.map((p, i) => p == null ? null : Q.shown || i != this.me ? p : -1), g: Q.got, h: Q.shown } } });
  },
  unpack(g) { // everything from the other device is checked before it is used
    const names = Object.keys(TOPICS), num = (v, a, b) => { if (!Number.isInteger(v) || v < a || v > b) throw 0; return v; }, two = f => [f(0), f(1)], s = fresh(num(g.L, 4, 20), 'screen');
    s.gid = String(g.id); s.phase = g.ph; if (!['score', 'choose', 'sudden', 'over', 'play'].includes(g.ph)) throw 0;
    let i = 0; for (const k in s.board) s.board[k] = names[num(+g.b[i++], 0, 6)];
    s.paths = two(j => g.p[j].map((r, c) => num(r, 0, rowsIn(Math.min(c, s.L - 1))))); s.noise = num(g.z, 0, 20); s.q = num(g.q, 0, 1e4); s.round = num(g.r, 0, 1e4); if (!names.includes(g.t)) throw 0; s.topic = g.t; s.draft = two(j => g.d[j] == null ? null : num(g.d[j], 0, 5)); s.right = two(j => num(g.w[j], 0, 1e4)); s.chooser = num(g.c, 0, 1); s.why = num(g.y, 0, 2); s.final = !!g.f; s.winner = g.x == null ? null : num(g.x, 0, 1); s.seed = num(g.s, 0, 1e9); names.forEach((t, j) => s.used[t] = num(g.u[j], 0, 1e4));
    if (g.Q) { const Q = g.Q; s.quiz = { ids: Q.ids.slice(0, 5).map(String), order: Q.o.map(o => [0, 1, 2, 3].map(j => num(o[j], 1, 4))), i: num(Q.i, 0, 5), picks: two(j => Q.k[j] == null ? null : num(Q.k[j], -1, 3)), got: two(j => num(Q.g[j], 0, 5)), shown: !!Q.h }; s.quiz.ids.forEach(q => { if (ask(q).length != 5) throw 0; }); }
    return s;
  },
  sync() { // runs whenever anyone's state changes
    if (this.me != null) { const o = this.other(), l = o?.presence.look, mine = LOOKS[1 - this.me];
      if (l && Object.keys(mine).some(k => l[k] !== mine[k]) && [['skin', 6], ['tint', 6], ['top', 6]].every(([k, n]) => Number.isInteger(l[k]) && l[k] >= 0 && l[k] < n) && CHOICES.hair.includes(l.hair) && CHOICES.extra.includes(l.extra)) { for (const k in mine) mine[k] = l[k]; makeHeroes(); }
      const g = o?.presence.g; if (g && (!this.on || this.host && !(this.since < g.since || this.since == g.since))) { this.start(false); playing = true; this.tell({ g: null }); }
      if (this.on && this.host) this.obey(o?.presence.act); else if (this.on && g && !this.busy && g.n > this.seenN) this.follow(g);
    }
    this.lobby(); this.watch();
  },
  obey(a) { // the other player pressed something
    if (!a || this.busy || S.phase == 'moving') return; const who = 1 - this.me, k = this.key(), Q = S.quiz;
    if (a.k === S.gid + '|again') { if (S.phase == 'over') this.begin(); }
    else if (a.k === k && S.phase == 'choose') { if (S.chooser == who && [hexTopic(who), 'General'].includes(a.v)) setTopic(a.v); }
    else if (a.k === k && Q && !Q.shown && [0, 1, 2, 3].includes(a.v)) { if (Q.picks[who] !== a.v) answer(who, a.v); }
    else if (a.k === k + '|next' && Q?.shown) onward();
  },
  follow(g) { // the host moved on, so catch up
    let s; try { s = this.unpack(g); } catch { return; } this.seenN = g.n; if (s.phase == 'score' && s.quiz && s.quiz.i >= s.quiz.ids.length) return;
    const was = S, same = playing && was.gid == s.gid && roomL == s.L && world, pick0 = same && was.quiz && !was.quiz.shown && s.quiz && !s.quiz.shown && was.phase == s.phase && was.quiz.ids[was.quiz.i] === s.quiz.ids[s.quiz.i] ? was.quiz.picks[this.me] : null;
    S = s; playing = true; undo = []; if (pick0 != null) s.quiz.picks[this.me] = pick0; if (!same || !$('hud').offsetHeight) { run++; this.scene(); arrange(true); } else arrange();
    if (s.phase == 'play') { s.phase = 'score'; render0(); return void play(); }
    if (same && was.phase == 'choose' && s.phase == 'score') { run++; return void topicCard(s.topic); }
    if (s.phase == 'over' && !(same && was.phase == 'over')) return finish(s.winner);
    render(); if (s.quiz?.shown && !(same && was.quiz?.shown)) cheer(ALL.map(j => s.quiz.order[s.quiz.i][s.quiz.picks[j]] == 1));
  },
  done() { this.busy = false; say(`<h2>Waiting for ${P[1 - this.me].n}...</h2>`); this.sync(); },
  watch() { // say so when the other device has gone quiet
    const lost = this.on && (!this.room || !this.room.connected() || !this.other()); if (!lost) this.lostAt = 0; else this.lostAt ||= Date.now();
    const show = lost && Date.now() - this.lostAt > 2500; $('gone').hidden = !show; if (show) $('gone').textContent = !this.room || !this.room.connected() ? 'This device has lost its connection. Trying again...' : `${P[1 - this.me].n} has dropped out. The game will wait.`;
    if (this.on && !this.host && this.busy) { const g = this.other()?.presence.g; if (g && g.n > this.seenN) { this.behind ||= Date.now(); if (Date.now() - this.behind > 9000) { this.behind = 0; run++; banner(); calmRoom(); heroes.forEach(h => h.busy = false); this.busy = false; this.sync(); } } } else this.behind = 0;
  } };
setInterval(() => net.watch(), 1000);
const render0 = () => { $('title').hidden = true; $('hud').hidden = false; meter(); info(); tag(); };

/* ---------- animation clock. A new run id abandons whatever was in progress ---------- */
let run = 0, anims = [], clock = 0, last = 0, tens = 0, bright = 0, brightGoal = 0, shake = 0, nextHeart = 0, pulse = 0;
const tween = (d, f = () => {}) => new Promise(res => anims.push({ t: 0, d, f, res, id: run })), wait = s => tween(s), ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

/* ---------- camera ---------- */
let shot = { x: 8, y: 0, z: 0, d: 34, el: 1, yaw: 0 }, snapCam = true, fitCache, mode = 'title', star = 0, offY = 0;
const camDir = (el, yaw) => V(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
const pad = () => [playing ? $('hud').offsetHeight : 0, $('panel').hidden ? !$('looks').hidden ? $('lookbox').offsetHeight : !$('title').hidden ? $('opts').offsetHeight + 10 : 0 : $('pin').offsetHeight + 20];
function overview() { // the closest camera that still shows the whole board between the bars
  const w = innerWidth, h = innerHeight, [t, b] = pad(), key = [w, h, t, b, S.L].join(); if (fitCache?.key == key) return fitCache.v;
  const x0 = -7, x1 = HX(S.L) + 4.4, el = 1.03, c = new T3.PerspectiveCamera(33, w / h, .5, 200), pts = []; for (const x of [x0, x1]) for (const z of [-6.6, 6.9]) pts.push([x, z < 0 ? 2 : 0, z]);
  let best; for (let d = 14; d < 120 && !best; d += .5) for (const z of [-1, -.5, 0, .5, 1]) {
    const tg = V((x0 + x1) / 2, 0, z); c.position.copy(camDir(el, 0)).multiplyScalar(d).add(tg); c.lookAt(tg); c.updateMatrixWorld(); const mid = (b - t) / h;
    if (pts.every(p => { const q = V(...p).project(c); return Math.abs(q.x) < .985 && q.y + mid < 1 - 2 * t / h - .01 && q.y + mid > -1 + 2 * b / h + .01; })) { best = { x: tg.x, y: 0, z, d, el, yaw: 0 }; break; }
  }
  fitCache = { key, v: best || { x: 8, y: 0, z: 0, d: 60, el, yaw: 0 } }; return fitCache.v;
}
function frame(m, i = 0) { mode = m; star = i; }
function aim() {
  const nar = Math.max(1, 1.25 / (innerWidth / innerHeight)), [t, b] = pad(), free = Math.max(.22, 1 - (t + b) / innerHeight);
  if (mode == 'title') return $('looks').hidden ? { x: .1, y: 2.1, z: .4, d: 13 * nar, el: .3 + Math.sin(clock * .3) * .02, yaw: .62 + Math.sin(clock * .2) * .06 } : { x: .3, y: 1.3, z: .3, d: 6.5 / free, el: .2, yaw: .62 };
  if (mode == 'hero') { const p = heroes[star].position; return { x: p.x + .6, y: .8, z: p.z, d: 15 * nar, el: .88, yaw: -.06 }; }
  if (mode == 'cot') { const p = leo.position; return { x: p.x + .4, y: 1.7, z: p.z, d: 12 * nar, el: .62, yaw: .14 }; }
  if (mode == 'win') { const p = heroes[star].position; return { x: p.x, y: 1.5, z: p.z, d: 10.5 * nar, el: .4, yaw: -.45 + Math.sin(clock * .4) * .15 }; }
  if (mode == 'quiz' && (innerWidth < innerHeight || innerHeight < 560)) return { x: leo.position.x, y: 1.9, z: -.6, d: 5.2 / free, el: .6, yaw: .1 };
  return overview();
}
/* ---------- placement ---------- */
const spot = (i, k) => k >= S.L ? V(HX(S.L) + .2 + (k - S.L) * 1.45, .13, (i - .5) * 3) : V(HX(k), k ? .39 : .14, HZ(k, S.paths[i][k]));
function arrange(snap) {
  heroes.forEach((h, i) => { const k = pos(i), g = spot(i, k), o = 1 - i; if (k < S.L && pos(o) == k && S.paths[o][k] == S.paths[i][k]) { g.x += i ? .48 : -.48; g.z += i ? .15 : -.05; } h.goal.copy(g); if (snap) { h.position.copy(g); h.busy = false; h.mood = 'idle'; h.yawGoal = .15; } });
}

/* ---------- render loop ---------- */
const bits = [];
function burst(p, cols, n, up = 5) { for (let i = 0; i < n; i++) { const m = mesh(box(.16, .16, .05), new T3.MeshBasicMaterial({ color: pick(cols) }), [p.x, p.y, p.z], scene, { shadow: false }); m.userData = { v: V((Math.random() - .5) * 5, up * (.6 + Math.random() * .7), (Math.random() - .5) * 5), life: 1.6 + Math.random() }; bits.push(m); } }
const k2 = (dt, r) => 1 - Math.exp(-dt * r);
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; clock += dt;
  for (const a of anims.splice(0)) { if (a.id != run) continue; a.t += dt; const k = Math.min(1, a.t / a.d); a.f(k); k < 1 ? anims.push(a) : a.res(); }
  heroes.forEach((h, i) => {
    const b = Math.sin(clock * 2.2 + h.off); h.cheer = Math.max(0, (h.cheer || 0) - dt);
    if (!h.busy) {
      h.position.lerp(h.goal, k2(dt, 8));
      const win = h.mood == 'win', dance = win || h.cheer > 0, hush = h.mood == 'hush', fear = h.mood == 'fear' || hush, shiver = playing && !dance ? tens * .05 * Math.sin(clock * 38 + i) : 0;
      h.lean.position.y = dance ? Math.abs(Math.sin(clock * (win ? 6 : 9))) * (win ? .7 : .3) : 0; h.lean.rotation.set(0, win ? Math.sin(clock * 3) * .6 : 0, b * .03 + shiver); h.lean.scale.set(1 - b * .012, 1 + b * .018, 1 - b * .012);
      h.legs[0].rotation.x = h.legs[1].rotation.x = 0; h.arms.forEach((a, s) => { const q = s ? 1 : -1; a.rotation.set(hush ? -2.25 : fear ? -2.6 : playing && !dance ? -.5 - tens * 1.1 : 0, 0, dance ? q * (2.5 + Math.sin(clock * 12) * .3) : hush ? q * -.42 : fear ? q * .5 : q * (.35 + b * .05 - tens * .3)); });
      const peek = playing && !dance ? Math.max(0, Math.sin(clock * .9 + h.off * 1.7) - .25) * 1.35 * (.45 + tens * .55) : 0; h.head.rotation.set(-.3, hush ? 0 : fear ? Math.sin(clock * 22) * .12 : Math.sin(clock * .7 + h.off) * .15 - peek, 0);
    }
    const worry = h.mood == 'win' || h.cheer > 0 ? 0 : h.busy || h.mood != 'idle' ? 1 : playing ? tens : 0; h.grit.visible = worry > .45; h.smile.visible = !h.grit.visible;
    h.brows.forEach(([s, m]) => { m.rotation.z = s * (-.1 * (1 - worry) - .5 * worry); m.position.y = .235 + worry * .05; });
    h.sweat.forEach((m, j) => { m.visible = worry > .6; const k = (clock * .8 + j * .5 + i * .3) % 1; m.position.y = .28 - k * .4; });
    h.rotation.y += ((h.yawGoal ?? .15) - h.rotation.y) * k2(dt, 10);
  });
  { const c = leo; c.wake += (c.wakeGoal - c.wake) * k2(dt, 7); const w = c.wake, b = Math.sin(clock * 1.5), restless = S.noise / NOISE_MAX;
    c.b.rotation.x = -1.12 * (1 - w) - .12 * w; c.b.position.set(0, 1.15 + w * .35, .1 - w * .5); c.bk.scale.y = 1 + b * .05; c.eye.visible = c.peek; c.lids[1].visible = !c.peek; c.asleep.visible = w < .45; c.awake.visible = !c.asleep.visible;
    c.hd.rotation.set(w > .5 ? -.12 + Math.sin(clock * 11) * .07 : 0, 0, (1 - w) * Math.sin(clock * (1 + restless * 3)) * (.05 + restless * .16)); c.dummy.scale.setScalar(1 + Math.max(0, Math.sin(clock * 4)) * .12);
    c.hands.forEach((h, s) => { const q = s ? 1 : -1; h.position.set(q * (.8 + w * .35), .3 + w * (.9 + Math.sin(clock * 14 + s * 2) * .3), .45); });
    c.tears.forEach((t, j) => { const k = (clock * 1.5 + j / 3) % 1, q = j < 3 ? -1 : 1; t.position.set(q * (.5 + k * 1.1), .1 + k * .9 - k * k * 2, .8 + k * .4); t.scale.setScalar(1.2 - k * .5); });
    c.zs.forEach((z, j) => { const k = (clock * .32 + j / 3) % 1; z.visible = w < .3 && !c.peek && !c.held; z.position.set(.9 + k * .9 + Math.sin(k * 7) * .2, 2.4 + k * 2.2, -1.7); z.scale.setScalar(.35 + k * .75); z.material.opacity = Math.sin(k * Math.PI); }); }
  if (mobile) mobile.rotation.y = clock * .4;
  for (let i = bits.length; i--;) { const m = bits[i], u = m.userData; u.life -= dt; u.v.y -= 9 * dt; m.position.addScaledVector(u.v, dt); m.rotation.x += dt * 7; m.rotation.y += dt * 5; if (m.position.y < .1) { m.position.y = .1; u.v.set(0, 0, 0); } if (u.life < 0) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); bits.splice(i, 1); } }
  if (playing && S.phase == 'over' && Math.random() < dt * 5 && !calm) burst(heroes[S.winner].position.clone().add(V((Math.random() - .5) * 4, 4, (Math.random() - .5) * 3)), Object.values(TOPICS).map(t => t.c), 6, 1);
  const live = playing && !['over', 'sudden'].includes(S.phase); tens += ((live ? Math.min(1, S.noise / NOISE_MAX) : 0) - tens) * k2(dt, 3); tension = tens; bright += (brightGoal - bright) * k2(dt, 22);
  sky.intensity = 1 + bright * 1.3; sun.intensity = 1.1 + bright * 1.5; sky.color.lerpColors(NIGHT.sky, DAY.sky, bright); sun.color.lerpColors(NIGHT.sun, DAY.sun, bright);
  const at = mode == 'hero' || mode == 'win' ? heroes[star].position : mode == 'cot' || mode == 'quiz' ? leo.position : mode == 'title' ? V(0, 0, 0) : null;
  lamp.intensity += ((at ? mode == 'title' ? 26 : mode == 'hero' || mode == 'win' ? 30 : 16 : 0) * (1 - bright) - lamp.intensity) * k2(dt, 5); if (at) { lamp.target.position.lerp(at, k2(dt, 9)); lamp.position.copy(lamp.target.position).add(V(-1.5, 13, 7)); }
  $('dark').style.opacity = 1 - bright;
  if (live && S.noise >= 4 && clock > nextHeart) { nextHeart = clock + 1.35 - tens * .7; FX.heart(.2 + tens * .4); pulse = 1; }
  pulse *= Math.exp(-dt * 3.5); $('red').style.opacity = brightGoal ? .5 + (calm ? 0 : Math.sin(clock * 9) * .2) : Math.max(0, tens - .35) * (calm ? .6 : .4 + pulse * .7); shake *= Math.exp(-dt * 6);
  const want = aim(), k = snapCam || calm ? 1 : k2(dt, 3.2); snapCam = false; for (const p in shot) shot[p] += (want[p] - shot[p]) * k;
  const tg = V(shot.x, shot.y, shot.z); cam.position.copy(camDir(shot.el, shot.yaw)).multiplyScalar(shot.d).add(tg); cam.lookAt(tg); if (shake > .01 && !calm) { cam.position.x += Math.sin(clock * 70) * shake; cam.position.y += Math.cos(clock * 83) * shake; }
  const w = innerWidth, h = innerHeight, [tp, bt] = pad(); offY += ((bt - tp) / 2 - offY) * (calm ? 1 : k2(dt, 6)); cam.setViewOffset(w, h, 0, offY, w, h); renderer.render(scene, cam);
  const pts = heroes.map(o => { const p = o.position.clone().add(V(0, 2.65, 0)).project(cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; }); if (Math.abs(pts[0][0] - pts[1][0]) < 95 && Math.abs(pts[0][1] - pts[1][1]) < 28) pts[pts[0][1] < pts[1][1] ? 0 : 1][1] -= 28;
  tags.forEach((e, i) => { e.hidden = !playing; e.style.transform = `translate(${pts[i][0]}px,${pts[i][1]}px) translate(-50%,-100%)`; });
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fitCache = null; }
const tags = P.map(p => { const e = document.createElement('div'); e.className = 'tag'; e.style.background = p.c; e.hidden = true; $('tags').append(e); return e; });

/* ---------- moving ---------- */
async function hop(i, to, n, back) {
  const h = heroes[i], a = h.position.clone(), sd = n % 2; h.busy = true; h.yawGoal = back ? -1.15 : 1.15 + (to.z > a.z ? -.35 : .25);
  await tween(back ? .42 : .56, k => { const s = Math.sin(k * Math.PI); h.position.lerpVectors(a, to, ease(k)); h.position.y += s * .42; h.lean.rotation.set(back ? -.2 * s : .22 * s + .06, 0, (sd ? 1 : -1) * .1 * s); h.lean.scale.set(1 - s * .06, 1 + s * .1, 1 - s * .06); h.legs[sd].rotation.x = -1.15 * s; h.legs[1 - sd].rotation.x = .55 * s; h.arms.forEach((m, j) => m.rotation.set(-1.5 - .3 * s * (j == sd ? 1 : -1), 0, (j ? 1 : -1) * .25)); h.head.rotation.set(-.2, Math.sin(k * Math.PI * 2) * .22, 0); });
  back ? FX.back() : FX.step(n);
}
async function walk(i, steps) {
  frame('hero', i); if (!steps) { say(`<h2>${P[i].n} is going nowhere</h2>`); await wait(.9); }
  for (let s = 0; s < steps; s++) {
    const p = S.paths[i], c = pos(i); say(`<h2>${P[i].n} tiptoes ${steps} ${steps > 1 ? 'steps' : 'step'}</h2>`);
    p.push(c + 1 < S.L ? roll(ahead(c, p[c])) : p[c]); await hop(i, spot(i, pos(i)), s); tag();
    if (pos(i) == S.L) { burst(heroes[i].position.clone().add(V(0, 2, 0)), ['#ffc928', '#ff5fa8', '#35c9f0', '#fff'], 40); FX.card(); }
  }
  heroes[i].busy = false; heroes[i].yawGoal = .15; arrange();
}
const NOISES = [['Creak', 'Steps on the one creaky floorboard'], ['Squeak', 'Stands on a squeaky giraffe'], ['Crunch', 'Bare foot, Lego, silent scream'], ['Crunch', 'Opens a bag of crisps. Now?'], ['Creak', 'Knee goes off like a gunshot'], ['Squeak', 'Kicks a toy that starts singing'], ['Crunch', 'Drops a phone face down'], ['Creak', 'Leans on the cot. The cot disagrees']];
async function racket(i, n) { for (let k = 0; k < n; k++) { const [f, t] = roll(NOISES); FX[f](); S.noise++; meter(); shake = .16; heroes.forEach(h => h.mood = 'hush'); burst(heroes[i].position.clone().add(V(0, .6, 0)), ['#ffffff', '#ffd84a'], 7, 2.5); say(`<h2>${P[i].n}: ${n} wrong</h2><p>${t}</p>`); await wait(.95); } heroes.forEach(h => h.mood = 'idle'); }
async function stir() { // a near miss
  const left = NOISE_MAX - S.noise; heroes.forEach(h => { h.mood = 'hush'; h.yawGoal = -1.1; }); frame('cot'); leo.held = true; say('<h2>Leonie is stirring...</h2><p>Nobody move</p>'); await wait(1.1); leo.peek = true; FX.gasp(); shake = .12; await wait(1.9);
  leo.peek = false; say(`<h2>Phew. Still asleep.</h2><p>${left} more noise${left > 1 ? 's' : ''} and Leonie is up</p>`); FX.phew(); heroes.forEach(h => { h.mood = 'idle'; h.yawGoal = .15; }); await wait(1.7); leo.held = false;
}
const calmRoom = () => { brightGoal = 0; leo.wakeGoal = 0; leo.peek = leo.held = false; };

/* ---------- flow ---------- */
const checkpoint = () => undo.push(structuredClone(S));
async function play() { // scores are in: whoever is behind moves first
  if (S.draft.some(d => d == null)) return; if (!net.on || net.host) { S.seed = rnd(1e9); audio(); save(); net.push('play'); } net.busy = true; dice = S.seed; checkpoint(); run++;
  const n0 = S.noise, sc = S.draft.slice(), open = S.round == 0, n = need(open); S.phase = 'moving'; S.q += n; S.used[S.topic] += n; $('undo').disabled = true; info();
  if (S.how == 'host') sc.forEach((s, i) => S.right[i] += s);
  for (const i of [0, 1].sort((a, b) => pos(a) - pos(b) || sc[a] - sc[b])) { await walk(i, sc[i]); if (!open && !S.final) await racket(i, n - sc[i]); await wait(.25); }
  const far = Math.max(pos(0), pos(1)); S.quiz = null; const guest = net.on && !net.host; if (!guest) net.busy = false;
  if (far >= S.L || S.final) { frame('over'); if (guest) return net.done(); if (pos(0) != pos(1)) return finish(pos(0) == far ? 0 : 1); S.phase = 'sudden'; S.topic = 'General'; if (S.how == 'screen') startQuiz(1); return settle(); }
  if (S.noise >= NOISE_MAX) await wakeUp(); else if ((n0 < 4 && S.noise >= 4) || (n0 < 6 && S.noise >= 6)) await stir();
  if (guest) return net.done();
  S.round++; choose(sc); S.draft = [null, null]; S.phase = 'choose'; settle();
}
async function wakeUp() {
  frame('cot'); heroes.forEach(h => { h.mood = 'hush'; h.yawGoal = -1.1; }); leo.held = true; say('<h2>Oh no...</h2><p>Leonie heard that</p>'); await wait(.9); leo.peek = true; FX.gasp(); await wait(1.3);
  leo.peek = leo.held = false; FX.click(); brightGoal = 1; shake = .3; leo.wakeGoal = 1; FX.cry(); heroes.forEach(h => { h.mood = 'fear'; h.yawGoal = -1; }); banner('<h2>Leonie is awake!</h2><p>The lion roars. Both back one step</p>', '#ffc75a', true); await wait(3.4);
  banner(); frame('over'); say('<h2>Back, back, back!</h2>'); await wait(.7); heroes.forEach(h => h.mood = 'idle');
  await Promise.all(ALL.map(async i => { if (!pos(i)) return; await wait(.01 + i * .18); S.paths[i].pop(); await hop(i, spot(i, pos(i)), i, true); heroes[i].busy = false; }));
  heroes.forEach(h => h.yawGoal = .15); arrange(); tag(); FX.shh(); S.noise = 0; meter(); calmRoom(); say('<h2>Shhh...</h2><p>Leonie is nodding off again</p>'); await wait(1.5);
}
function choose(sc) {
  if (pos(0) != pos(1)) { S.chooser = pos(0) < pos(1) ? 0 : 1; S.why = 0; }
  else if (sc[0] != sc[1]) { S.chooser = sc[0] < sc[1] ? 0 : 1; S.why = 1; }
  else { S.chooser = rnd(2); S.why = 2; }
}
const WHY = ['You are behind, so you choose', 'Level, but you had the worse round, so you choose', 'Dead level, so we tossed a coin'];
const hexTopic = i => pos(i) ? S.board[pos(i) + ',' + S.paths[i][pos(i)]] : 'General';
async function setTopic(t) {
  checkpoint(); run++; S.topic = t; S.phase = 'score'; S.draft = [null, null]; if (S.how == 'screen') startQuiz(BATCH); save(); await topicCard(t); }
async function topicCard(t) {
  const id = run; FX.card(); frame('over'); $('panel').hidden = true;
  banner(`${svg(t)}<h2>${t}</h2><p>${S.how == 'screen' ? 'Same three questions for both of you' : `Three ${t} questions, please`}</p>`, TOPICS[t].c); await wait(1.7); if (id == run) { banner(); render(); }
}
function finish(i) { S.winner = i; S.phase = 'over'; settle(); FX.win(); banner(`<h2>${P[i].n} wins!</h2><p>${S.final && pos(i) < S.L ? 'Furthest across the room' : 'Out of the door, and Leonie never knew'}</p>`, P[i].c); const id = run; setTimeout(() => { if (id == run) banner(); }, 4200); }
const settle = () => { save(); render(); };
function stepBack() { if (!undo.length) return; run++; S = undo.pop(); banner(); calmRoom(); if (roomL != S.L) buildWorld(S.L, S.board); arrange(true); settle(); }

/* ---------- interface ---------- */
function banner(html, k, low) { const b = $('banner'); b.className = low ? 'low' : ''; if (low) $('panel').hidden = true; b.hidden = !html; b.innerHTML = html ? `<div style="--k:${k || '#fff'}">${html}</div>` : ''; }
function say(html) { $('panel').hidden = false; $('pin').className = ''; $('pin').innerHTML = `<div style="text-align:center">${html}</div>`; }
const tag = () => tags.forEach((e, i) => e.textContent = `${P[i].n} ${pos(i)}`);
function meter() { const n = Math.min(S.noise, NOISE_MAX); if (!$('segs').children.length) $('segs').innerHTML = '<i></i>'.repeat(NOISE_MAX); [...$('segs').children].forEach((e, i) => { e.style.setProperty('--k', i < 4 ? '#6bdc4b' : i < 6 ? '#ffc928' : '#ff5a4a'); e.classList.toggle('on', i < n); }); $('meter').classList.toggle('hot', n >= 6); $('mood').textContent = n >= 8 ? 'Awake!' : n >= 6 ? 'Eyelids twitching' : n >= 4 ? 'Stirring' : n >= 2 ? 'A bit wriggly' : 'Fast asleep'; }
function info() { $('info').innerHTML = S.phase == 'over' ? `<b>${S.q}</b>questions` : S.round == 0 ? '<b>Opening round</b>No noise yet' : `<b>${S.final ? 'Final round' : 'Round ' + S.round}</b>${S.L} steps to the door`; }
const face = i => `<img class="face" alt="" src="${faces[i]}" style="background:${P[i].c}">`;
function scorePanel() { // someone else is reading the questions and types in how many each got
  const open = S.round == 0, n = need(open), a = S.used[S.topic] + 1;
  $('pin').className = ''; $('pin').innerHTML = `<div><h2>${open ? 'General knowledge' : S.topic}</h2><p>${open ? 'Ask five questions' : `${S.topic} questions ${a} to ${a + n - 1}`}. How many right?</p></div>` + P.map((p, i) => `<div class="who" style="--k:${p.c}"><img alt="" src="${faces[i]}"><div><b>${p.n}</b><div class="nums" role="group" aria-label="${p.n} correct answers">${Array.from({ length: n + 1 }, (_, v) => `<button data-p="${i}" data-v="${v}" aria-pressed="${S.draft[i] === v}">${v}</button>`).join('')}</div></div></div>`).join('') + `<button class="go" id="gob" ${S.draft.some(d => d == null) ? 'disabled' : ''}>Go</button>`;
}
function choosePanel() { const i = S.chooser, t = hexTopic(i); if (net.on && i != net.me) return void ($('pin').innerHTML = `${face(i)}<div><h2>${P[i].n} is picking the topic</h2><p>${t == 'General' ? 'It has to be General' : t + ' or General'}</p></div>`); $('pin').innerHTML = `${face(i)}<div><h2>${t == 'General' ? `${P[i].n} hasn't left the start` : `${P[i].n}, pick the topic`}</h2><p>${t == 'General' ? 'So it has to be General' : WHY[S.why] || ''}</p></div>` + (t == 'General' ? [t] : [t, 'General']).map(x => `<button class="topic" data-t="${x}" style="--k:${TOPICS[x].c}">${svg(x)}${x}</button>`).join(''); }
function render() {
  $('title').hidden = playing; $('hud').hidden = !playing; $('panel').hidden = !playing; $('undo').hidden = S.how == 'screen'; $('undo').disabled = !undo.length; if (!playing) { frame('title'); return; }
  meter(); info(); tag(); $('pin').className = ''; heroes.forEach((h, i) => h.mood = S.phase == 'over' && S.winner == i ? 'win' : 'idle');
  if (S.phase == 'score') { if (S.how == 'screen') { if (!S.quiz) startQuiz(need(S.round == 0)); if (S.quiz.i >= S.quiz.ids.length) { S.draft = S.quiz.got.slice(); return void play(); } questionPanel(); } else { frame('over'); scorePanel(); } }
  if (S.phase == 'choose') { frame('hero', S.chooser); choosePanel(); }
  if (S.phase == 'sudden') { if (S.how == 'screen') questionPanel(); else $('pin').innerHTML = `<div><h2>Sudden death!</h2><p>Dead level. Ask one more. Who got it?</p></div>` + ALL.map(i => `<button class="topic" data-w="${i}" style="--k:${P[i].c}">${P[i].n}</button>`).join(''); }
  if (S.phase == 'over') { frame('win', S.winner); $('pin').innerHTML = [S.winner, 1 - S.winner].map((i, k) => `<div class="who" style="--k:${P[i].c}"><img alt="" src="${faces[i]}"><div><b>${k ? 'On night feeds' : 'Winner'}: ${P[i].n}</b>${pos(i)} steps, ${S.right[i]} right</div></div>`).join('') + '<button class="go" id="again">Rematch</button>'; }
  if (net.on && net.host) net.sync();
}
function begin() { audio(); run++; undo = []; S = fresh(+$('len').value, net.on ? 'screen' : $('how').value); playing = true; buildWorld(S.L, S.board); calmRoom(); banner(); arrange(true); if (S.how == 'screen') startQuiz(OPENING); settle(); }
function toTitle() {
  net.leave(); run++; if (S.phase == 'moving') S = undo.pop() || S; playing = false; banner(); calmRoom(); $('resume').hidden = S.phase == 'over' || !read(KEY);
  heroes.forEach((h, i) => { h.busy = false; h.mood = 'idle'; h.cheer = 0; const s = (i - .5) * 2.1; h.position.set(1.5 + s * .81, .1, 1.7 - s * .58); h.goal.copy(h.position); h.yawGoal = .62; }); render();
}
function resume() { const s = read(KEY); if (!s?.S) return; audio(); run++; S = s.S; undo = s.undo || []; playing = true; buildWorld(S.L, S.board); arrange(true); settle(); }
function openMenu(v) { $('menu').hidden = !v; if (!v) return; $('used').innerHTML = Object.entries(S.used).map(([t, n]) => `<span style="--k:${TOPICS[t].c}">${t} ${n}</span>`).join(''); $('final').disabled = net.on && !net.host || S.round == 0 || !['score', 'choose'].includes(S.phase); $('final').textContent = S.final ? 'Cancel final round' : 'Make this the final round'; $('close').focus(); }
function setWhisper(v) { whisper = v; write(KEY + '-whisper', v); setVolume(); for (const b of ['whisper', 'whisper2']) { $(b).textContent = 'Whisper mode: ' + (v ? 'on' : 'off'); $(b).setAttribute('aria-pressed', v); } }
function looksPanel() {
  $('lookbox').innerHTML = `<div class="two">${ALL.map(i => { const sw = (k, n) => `<label>${n}<span>${CHOICES[k].map((c, v) => `<button class="sw" style="--s:${c}" data-l="${i} ${k} ${v}" aria-label="${P[i].n} ${n} ${v + 1}" aria-pressed="${LOOKS[i][k] == v}"></button>`).join('')}</span></label>`, sel = (k, n) => `<label>${n}<select id="lk-${k}-${i}" data-l="${i} ${k}">${CHOICES[k].map(o => `<option value="${o}" ${LOOKS[i][k] == o ? 'selected' : ''}>${{ none: 'Nothing', both: 'Glasses and beard' }[o] || o[0].toUpperCase() + o.slice(1)}</option>`).join('')}</select></label>`; return `<div class="p" style="--k:${P[i].c}"><b>${P[i].n}</b>${sw('skin', 'Skin')}${sel('hair', 'Hair')}${sw('tint', 'Colour')}${sw('top', 'Pyjamas')}${sel('extra', 'Extras')}</div>`; }).join('')}</div><div class="row" style="justify-content:center"><button class="go" id="lookdone">Done</button></div>`;
}
const setLook = (s, v) => { const [i, k, n] = s.split(' '); LOOKS[i][k] = n == null ? v : +n; write(KEY + '-looks', LOOKS); makeHeroes(); looksPanel(); };

$('pin').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.a) { if (!net.on || +d.a[0] == net.me) answer(+d.a[0], +d.a[1]); } else if (b.id == 'next') onward(); else if (d.v != null) { S.draft[+d.p] = +d.v; FX.tap(); save(); scorePanel(); }
  else if (b.id == 'gob') play(); else if (b.id == 'again') net.on ? net.host ? net.begin() : net.act(S.gid + '|again', 1) : toTitle(); else if (d.t) net.on && !net.host ? net.act(net.key(), d.t) : setTopic(d.t); else if (d.w != null) { checkpoint(); run++; finish(+d.w); } };
$('two').onclick = () => { audio(); net.open(); };
$('lobbox').onclick = e => { const b = e.target.closest('button'); if (!b) return; audio(); if (b.dataset.seat) net.sit(+b.dataset.seat); else if (b.id == 'lgo') net.begin(); else if (b.id == 'lcarry') net.carryOn(); else if (b.id == 'lback') toTitle(); };
$('start').onclick = begin; $('resume').onclick = resume; $('undo').onclick = stepBack; $('mbtn').onclick = () => openMenu(true); $('close').onclick = () => openMenu(false);
$('quit').onclick = () => { openMenu(false); toTitle(); }; $('final').onclick = () => { S.final = !S.final; save(); info(); openMenu(false); };
$('whisper').onclick = $('whisper2').onclick = () => { audio(); setWhisper(!whisper); FX.card(); };
$('mus').onclick = () => { musicOn = !musicOn; $('mus').textContent = 'Music: ' + (musicOn ? 'on' : 'off'); }; $('snd').onclick = () => { soundOn = !soundOn; $('snd').textContent = 'Sound: ' + (soundOn ? 'on' : 'off'); };
$('full').onclick = () => { const d = document; (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.())?.catch?.(() => $('full').textContent = 'Full screen is blocked here'); };
$('looksb').onclick = () => { looksPanel(); $('title').hidden = true; $('looks').hidden = false; };
$('lookbox').onclick = e => { const b = e.target.closest('button'); if (b?.id == 'lookdone') { $('looks').hidden = true; $('title').hidden = false; } else if (b?.dataset.l) setLook(b.dataset.l); };
$('lookbox').onchange = e => { if (e.target.dataset.l) setLook(e.target.dataset.l, e.target.value); };
addEventListener('keydown', e => {
  if (!playing || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (!$('menu').hidden) { if (e.key == 'Escape') openMenu(false); return; }
  const k = e.key.toLowerCase(); if (S.how == 'screen' && S.quiz) { ALL.forEach(i => { const v = KEYS[i].indexOf(k); if (v >= 0) answer(net.on ? net.me : i, v); }); if ((k == ' ' || k == 'enter') && S.quiz?.shown && ['score', 'sudden'].includes(S.phase)) { e.preventDefault(); onward(); } }
});
addEventListener('resize', resize);

(async function boot() {
  await Promise.race([document.fonts.load('40px "Lilita One"').catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
  const l = read(KEY + '-looks'); if (l) LOOKS.forEach((o, i) => Object.assign(o, l[i])); setWhisper(read(KEY + '-whisper') ?? true);
  glow = .27; leo = cot(); glow = 0; makeHeroes(); resize(); const s = read(KEY); if (s?.S) S = s.S;
  buildWorld(S.L, S.board); toTitle(); if (WEB?.invited) net.open(); $('load').hidden = true; requestAnimationFrame(loop);
})();
if (location.hash == '#test' || window.TESTING) window.T = { get S() { return S; }, get quiz() { return S.quiz; }, net };
}
