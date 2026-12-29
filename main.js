'use strict';
{
// 何県かな？ … 何県か当てる クイズと、日本地図の パズル

// ===== ここを かえると あそびかたが かわる =====
const ROUND = 5;          // クイズは 1回 なん問か
const CLEAR = 4;          // なん問 正解したら レベルクリアか
const NEXT_WAIT = 1.2;    // 正解してから つぎの 問題まで 何秒か
const SNAP = 1;           // ピースが すいつく 強さ（大きいほど かんたん）
const HOLD_WAIT = 2.5;    // ピースを 持ったまま 何秒 まよったら、置く場所が 光るか
const IDLE_WAIT = 6;      // なにも しないで 何秒 たったら、置く場所が 光るか
const KIRA = 60;          // 正解した ときの キラキラの 数
const CAMERA = 8;         // 地図が うごく はやさ
// クイズの レベル。pool＝出る県、n＝えらぶ 数
// kinds＝問題の しゅるい： map 光った県 / find 地図を さわる / goods 有名な もの / shape 形だけ / area 何地方か
const area = (...as) => PREFS.filter(p => as.includes(p.area)).map(p => p.i);
const ALL = PREFS.map(p => p.i);
const QUIZ = [
  { name: '有名な県', pool: [0, 3, 12, 13, 21, 22, 25, 26, 27, 33, 39, 46], n: 2, kinds: ['map', 'goods'] },
  { name: '北海道・東北', pool: area(0, 1), n: 2, kinds: ['map', 'find', 'goods'] },
  { name: '関東', pool: area(2), n: 2, kinds: ['map', 'find', 'goods'] },
  { name: '九州・沖縄', pool: area(7), n: 3, kinds: ['map', 'find', 'goods'] },
  { name: '近畿', pool: area(4), n: 3, kinds: ['map', 'find', 'goods'] },
  { name: '中国・四国', pool: area(5, 6), n: 3, kinds: ['map', 'find', 'goods'] },
  { name: '中部', pool: area(3), n: 3, kinds: ['map', 'find', 'goods'] },
  { name: '何地方かな？', pool: ALL.slice(1), n: 3, kinds: ['area'] },
  { name: '形で当てる', pool: ALL, n: 3, kinds: ['shape'] },
  { name: '日本ぜんぶ', pool: ALL, n: 4, kinds: ['map', 'find', 'goods', 'shape'] },
];
// パズルの レベル。stages＝じゅんばんに 出てくる ばめん（地方の 番号）。plain＝県の 線も 名前も なし
const PUZZLE = [
  { name: '四国', stages: [[6]] }, { name: '中国地方', stages: [[5]] }, { name: '北海道・東北', stages: [[0, 1]] }, { name: '関東', stages: [[2]] },
  { name: '近畿', stages: [[4]] }, { name: '九州・沖縄', stages: [[7]] }, { name: '中部', stages: [[3]] },
  { name: '日本の地方', areas: true },
  { name: '日本ぜんぶ', stages: [[0, 1], [2], [3], [4], [5], [6], [7]] },
  { name: '線なし日本', stages: [[0, 1], [2], [3], [4], [5], [6], [7]], plain: true },
];
// =============================================

const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const INK = '#17213f', FONT = '"Mochiy Pop One","Hiragino Maru Gothic ProN",sans-serif';
const ruby = p => `<ruby>${p.stem}<rt>${p.yomi}</rt></ruby>${p.tail}`;
const areaName = a => AREAS[a][0] + (a ? '地方' : '');
const color = i => AREAS[PREFS[i].area][2];

// ----- きろく（この ブラウザの 中にだけ のこる） -----
const KEY = 'iori-nanken';
let save = { got: {}, q: {}, p: {}, last: [], japan: false, mute: false };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* のこせなくても あそべる */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* なにもしない */ } };
const count = () => ALL.filter(i => save.got[i]).length;

// ----- 音 -----
let ac, out, talking, speaker;
const clips = {};
function wake() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.connect(ac.destination); out.gain.value = save.mute ? 0 : 1; }
  if (ac.state !== 'running') ac.resume();
}
// 声を 出す。まえの 声が のこっていたら とめる
async function say(name, delay = 0) {
  if (!ac || !VOICE[name]) return;
  const my = talking = {};
  if (!clips[name]) clips[name] = ac.decodeAudioData(Uint8Array.from(atob(VOICE[name]), c => c.charCodeAt(0)).buffer);
  const buf = await clips[name];
  if (talking !== my) return;
  if (speaker) speaker.stop();
  speaker = ac.createBufferSource(); speaker.buffer = buf; speaker.connect(out); speaker.start(ac.currentTime + delay);
}
// 音を 1つ ならす（高さ、いつ、長さ、かたち、大きさ、さいごの 高さ）
function tone(f, at = 0, len = .15, type = 'triangle', vol = .2, to = f) {
  if (!ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(vol, t + .01); a.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(a).connect(out); o.start(t); o.stop(t + len + .02);
}
const SCALE = [523, 587, 659, 698, 784, 880, 988, 1047, 1175];
const sfx = {
  tap() { tone(620, 0, .06, 'triangle', .15); },
  fly() { tone(260, 0, .35, 'sine', .1, 620); },
  ok() { tone(988, 0, .12, 'triangle', .22); tone(1319, .1, .35, 'triangle', .22); for (let i = 0; i < 5; i++) tone(1800 + rnd(1600), .15 + i * .07, .16, 'sine', .04); },
  ng() { tone(210, 0, .16, 'square', .06, 170); tone(160, .14, .24, 'square', .06, 120); },
  pick() { tone(420, 0, .07, 'sine', .15, 640); },
  back() { tone(300, 0, .16, 'sine', .16, 190); },
  snap(n) { const f = SCALE[n % 9]; tone(f, 0, .2); tone(f * 2, .05, .22, 'sine', .1); },
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone(f, i * .11, i === 5 ? .6 : .14, 'triangle', .2); tone(f / 2, i * .11, .16, 'square', .035); }); },
};

// ----- 地図の 形 -----
const PATH = SHAPES.map(rs => { const p = new Path2D(); for (const r of rs) { p.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]); p.closePath(); } return p; });
const JAPAN = new Path2D(); PATH.forEach(p => JAPAN.addPath(p));
const boxOf = is => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const i of is) for (const r of SHAPES[i]) for (let k = 0; k < r.length; k += 2) { a = Math.min(a, r[k]); c = Math.max(c, r[k]); b = Math.min(b, r[k + 1]); d = Math.max(d, r[k + 1]); } return [a, b, c, d]; };
const BOX = ALL.map(i => boxOf([i])), WHOLE = boxOf(ALL);
WHOLE[0] -= 90; WHOLE[3] += 60;                // 沖縄の わくの ぶん
const inRing = (r, x, y) => { let f = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) f = !f; return f; };
// 名前を かく 場所：いちばん 大きい 島の、海や となりの 県から いちばん はなれた ところ
const MID = SHAPES.map((rs, i) => {
  const r = rs[0], holes = rs.slice(1).filter(h => inRing(r, h[0], h[1])), bx = boxOf([i]); let best = [0, 0, -1];
  for (let u = 1; u < 18; u++) for (let v = 1; v < 18; v++) {
    const x = bx[0] + (bx[2] - bx[0]) * u / 18, y = bx[1] + (bx[3] - bx[1]) * v / 18;
    if (!inRing(r, x, y) || holes.some(h => inRing(h, x, y))) continue;
    let d = 1e9; for (const q of [r, ...holes]) for (let k = 0; k < q.length; k += 2) d = Math.min(d, (q[k] - x) ** 2 + ((q[k + 1] - y) * 1.6) ** 2);
    if (d > best[2]) best = [x, y, d];
  }
  return best;
});

// ----- 画面と カメラ -----
const cv = $('cv'), g = cv.getContext('2d');
let W, H, D, scr = 'title', time = 0;
const cam = { x: 1600, y: 1700, s: .1 }; let goal = null;
function size() { D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; aim(); if (pz) trayLayout(); }
const sx = x => (x - cam.x) * cam.s + W / 2, sy = y => (y - cam.y) * cam.s + H / 2;
const wx = x => (x - W / 2) / cam.s + cam.x, wy = y => (y - H / 2) / cam.s + cam.y;
// 地図の b の はんいが、el の 場所に ちょうど 入る カメラ
let look = null;
function lookAt(b, el, pad = 1.08, jump) { look = [b, el, pad]; aim(); if (jump || calm) Object.assign(cam, goal); }
function aim() {
  if (!look) return;
  const [b, el, pad] = look, r = el === 'title' ? titleRect() : $(el).getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return;
  const s = Math.min(r.width / (b[2] - b[0]), r.height / (b[3] - b[1])) / pad;
  goal = { s, x: (b[0] + b[2]) / 2 - (r.left + r.width / 2 - W / 2) / s, y: (b[1] + b[3]) / 2 - (r.top + r.height / 2 - H / 2) / s };
}
function titleRect() {
  if (W > H) return { left: W * .5, top: 10, width: W * .48, height: H - 20 };
  const t = $('title').children[0].getBoundingClientRect().bottom - 30, b = $('menu').getBoundingClientRect().top;
  return { left: 0, top: t, width: W, height: b - t };
}
const grow = (b, k) => { const w = (b[2] - b[0]) * k, h = (b[3] - b[1]) * k; return [b[0] - w, b[1] - h, b[2] + w, b[3] + h]; };

function show(name) {
  scr = name;
  for (const s of document.querySelectorAll('section')) s.hidden = s.id !== name;
  $('bar').hidden = name === 'title'; $('info').innerHTML = ''; $('card').hidden = true;
  if (name !== 'play') q = null;
  if (name !== 'puzzle') { drag = null; if (name !== 'result') pz = null; }
}
let run = 0, timer;                       // run：やめた あとの タイマーを 無視する ための 番号
const later = (sec, f) => { const my = run; clearTimeout(timer); timer = setTimeout(() => my === run && f(), sec * 1000); };
const stop = () => { run++; clearTimeout(timer); };

// ----- タイトル -----
function title() {
  stop(); show('title');
  $('goBook').textContent = `集めた県 ${count()}/47`;
  lookAt(WHOLE, 'title', 1.02);
}

// ----- レベルを えらぶ -----
let mode = 'q', level = 0;
const list = () => mode === 'q' ? QUIZ : PUZZLE;
function levels(m) {
  stop(); mode = m; show('levels');
  $('info').textContent = m === 'q' ? 'クイズ' : 'パズル';
  const now = list().findIndex((l, i) => !save[m][i]);
  $('lvGrid').innerHTML = list().map((l, i) => {
    const a = m === 'q' ? (i > 0 && i < 7 ? PREFS[l.pool.at(-1)].area : 2) : l.stages && l.stages.length === 1 ? l.stages[0].at(-1) : 2, all = m === 'q' ? i === 0 || i > 6 : i > 6;
    const c = all ? '#fff' : AREAS[a][2];
    return `<button type="button" data-lv="${i}" class="${i === now ? 'now' : ''}" style="--c:${all ? INK : c}"><small>レベル${i + 1}</small>${l.name}${save[m][i] ? '<i aria-label="クリア">★</i>' : ''}</button>`;
  }).join('');
  lookAt(WHOLE, 'levels', 1);
}
$('lvGrid').onclick = e => { const b = e.target.closest('button'); if (b) start(+b.dataset.lv); };
function start(lv) { level = lv; wake(); sfx.tap(); say('go'); mode === 'q' ? quizStart() : puzzleStart(); }

// ===== クイズ =====
let qs, at, q = null, results, lock;
// さっき 出た 県は あとまわしに して、まだ 集めていない 県を さきに 出す
function choose(pool) {
  const w = i => (save.last.includes(i) ? 4 : 0) + (save.got[i] ? 1 : 0) + Math.random() * 1.5;
  return pool.map(i => [w(i), i]).sort((a, b) => a[0] - b[0]).slice(0, ROUND).map(a => a[1]);
}
const far = (a, b) => (MID[a][0] - MID[b][0]) ** 2 + (MID[a][1] - MID[b][1]) ** 2;
function quizStart() {
  stop();
  const L = QUIZ[level], kinds = []; while (kinds.length < ROUND) kinds.push(...shuffle(L.kinds));
  qs = shuffle(choose(L.pool)).map((i, n) => {
    const kind = kinds[n], o = { i, kind };
    if (kind === 'area') o.opts = shuffle([PREFS[i].area, ...shuffle([1, 2, 3, 4, 5, 6, 7].filter(a => a !== PREFS[i].area)).slice(0, L.n - 1)]);
    else if (kind !== 'find') {
      // むずかしい レベルでは、近くの 県と くらべる
      let c = level >= 8 ? ALL.filter(j => j !== i).sort((a, b) => far(a, i) - far(b, i)).slice(0, 7) : L.pool.filter(j => j !== i);
      o.opts = shuffle([i, ...shuffle(c).slice(0, L.n - 1)]);
    }
    return o;
  });
  save.last = qs.map(o => o.i); store();
  results = []; at = -1; show('play'); ask();
}
const dots = () => $('info').innerHTML = qs.map((_, i) => `<i class="${i < results.length ? (results[i] ? 'ok' : 'ng') : i === at ? 'now' : ''}"></i>`).join('');
// 地図に うつす はんい（その 地方）
const view = i => { const a = PREFS[i].area; return boxOf(level === 1 ? area(0, 1) : level === 5 ? area(5, 6) : area(a)); };
function ask() {
  at++; q = { ...qs[at], shown: false, t: time }; lock = true; dots();
  const p = PREFS[q.i], k = q.kind;
  $('fact').hidden = true; $('ask').hidden = $('ans').hidden = $('dunno').hidden = false; $('dunno').style.visibility = '';
  $('ask').innerHTML = k === 'find' ? `${ruby(p)}はどこ？` : k === 'area' ? `${ruby(p)}は何地方？` : k === 'goods' ? 'これが有名なのは何県？' : k === 'shape' ? 'この形は何県？' : '何県かな？';
  $('goods').hidden = k !== 'goods';
  // 答えが 名前に 入っている ときは ◯◯に かくす（秋田犬 → ◯◯犬）
  if (k === 'goods') $('goods').innerHTML = p.goods.map(([e, n]) => `<div><b>${e}</b>${n.replace(p.stem, '◯◯')}</div>`).join('');
  $('ans').className = 'n' + (q.opts ? q.opts.length : 0); $('ans').innerHTML = '';
  for (const o of q.opts || []) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.o = o;
    b.innerHTML = k === 'area' ? areaName(o) : ruby(PREFS[o]);
    if (k === 'area' && o === 7) b.classList.add('long');
    b.onclick = () => { if (!lock) answer(o === (k === 'area' ? p.area : q.i), o, b); };
    $('ans').append(b);
  }
  $('ctrl').className = k === 'find' ? 'slim' : '';                               // 地図を さわる 問題は、地図を 大きく
  if (k === 'find') say('p' + q.i, .15);
  sfx.fly();
  lookAt(k === 'shape' ? BOX[q.i] : k === 'goods' || k === 'area' ? WHOLE : view(q.i), 'scene', k === 'shape' ? 1.25 : 1.1, k === 'shape');
  const my = run; setTimeout(() => { if (my === run) lock = false; }, 180);        // つづけて さわった ときの まちがいを ふせぐ
}
function answer(ok, o, b) {
  lock = true; results.push(ok); dots(); q.shown = true; q.ok = ok; q.tap = o;
  $('goods').hidden = true; $('dunno').style.visibility = 'hidden';
  const p = PREFS[q.i], voice = q.kind === 'area' ? 'a' + p.area : 'p' + q.i;
  // 答えの 県に ぐっと 近づく（小さい 県でも、まわりが すこし 見える 大きさまで）
  const b0 = BOX[q.i], c = [(b0[0] + b0[2]) / 2, (b0[1] + b0[3]) / 2], hw = Math.max(260, (b0[2] - b0[0]) * .8), hh = Math.max(230, (b0[3] - b0[1]) * .8);
  lookAt(q.kind === 'area' ? view(q.i) : [c[0] - hw, c[1] - hh, c[0] + hw, c[1] + hh], 'scene', 1);
  if (ok) {
    if (b) b.classList.add('ok');
    save.got[q.i] = 1; store(); sfx.ok(); say(voice, .1); kira(KIRA); plane.loop = 1;
    later(NEXT_WAIT, next);
  } else {
    if (o === null) sfx.tap(); else { sfx.ng(); const s = $('play'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); plane.dizzy = 1; }
    say(voice, .35);
    $('ask').hidden = $('ans').hidden = $('dunno').hidden = true;
    $('factName').innerHTML = ruby(p) + (q.kind === 'area' ? `は<br>${areaName(p.area)}` : ''); $('factText').textContent = p.fact; $('fact').hidden = false;
    aim();                                                                        // 下の 大きさが かわるので、地図を 合わせなおす
  }
}
function next() { at + 1 < qs.length ? ask() : quizEnd(); }
$('dunno').onclick = () => { if (!lock) answer(false, null); };
$('next').onclick = () => { sfx.tap(); next(); };

function quizEnd() {
  const n = results.filter(Boolean).length, clear = n >= CLEAR;
  if (clear) { save.q[level] = 1; store(); }
  show('result');
  $('resHead').textContent = n === ROUND ? '全問正解！' : clear ? `${n}問正解！クリア！` : n ? `${n}問正解！` : 'もう一回やってみよう！';
  $('resList').innerHTML = qs.map((o, i) => `<span class="${results[i] ? '' : 'ng'}" style="--c:${color(o.i)}">${results[i] ? '◯' : ''} ${PREFS[o.i].name}</span>`).join('');
  finish(clear, WHOLE);
  if (clear) { sfx.fanfare(); kira(KIRA * 2); say(n === ROUND ? 'all5' : 'lvup', .3); } else if (n) say('good' + rnd(8), .1);
}
// けっか（クイズと パズルで おなじ）
function finish(clear, b) {
  const more = clear && level + 1 < list().length;
  $('resGot').textContent = `集めた県 ${count()}/47`;
  $('again').textContent = more ? `レベル${level + 2}へ！` : 'もう一回！';
  $('again').onclick = () => start(more ? level + 1 : level);
  lookAt(b, 'resMap', 1.08);
  // はじめて 47ぜんぶ 集めた とき
  if (count() === 47 && !save.japan) { save.japan = true; store(); $('resHead').textContent = '全国制覇！'; later(1.6, () => { sfx.fanfare(); kira(KIRA * 4); say('japan', .2); plane.loop = 1; lookAt(WHOLE, 'resMap', 1.08); }); }
}
$('toLevels').onclick = () => { sfx.tap(); levels(mode); };

// ===== パズル =====
let pz = null, drag = null;
function puzzleStart() {
  stop(); show('puzzle');
  const L = PUZZLE[level];
  const make = is => ({ ids: is, box: boxOf(is), miss: 0, done: false, in: 0 });
  const stages = L.areas ? [AREAS.map((_, a) => ({ ...make(area(a)), name: areaName(a), voice: 'a' + a }))]
    : L.stages.map(as => area(...as).map(i => ({ ...make([i]), name: PREFS[i].name, voice: 'p' + i })));
  pz = { L, stages, st: -1, n: 0, total: stages.flat().length, idle: 0 };
  stage();
}
function stage() {
  pz.st++; pz.ps = shuffle(pz.stages[pz.st]); pz.idle = 0; pz.end = false; pz.t = time;
  info(); lookAt(boxOf(pz.ps.flatMap(p => p.ids)), 'board', 1.06); trayLayout(); if (pz.st) sfx.fly();
}
const info = () => $('info').textContent = `${pz.n}/${pz.total}`;
// 下（よこ長は 右）の おき場に、ピースを いちばん 大きく ならべられる 列の 数を さがす
function trayLayout() {
  const r = $('tray').getBoundingClientRect(), n = pz.ps.length; let best = 0;
  if (!r.width) return;
  for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), w = (r.width - 12) / c, h = (r.height - 10) / rows, k = Math.min(w, h * 1.05); if (k > best) { best = k; pz.grid = { c, rows, w, h }; } }
  const { c, w, h } = pz.grid;
  pz.ps.forEach((p, i) => { p.slot = [r.left + 6 + w * (i % c + .5), r.top + 4 + h * (Math.floor(i / c) + .5)]; });
  const name = pz.L.plain ? 0 : 20; pz.grid.name = name;
  for (const p of pz.ps) p.ts = Math.min((w - 14) / (p.box[2] - p.box[0]), (h - 16 - name) / (p.box[3] - p.box[1]), (goal ? goal.s : cam.s) * 1.5);
}
const mid = p => [(p.box[0] + p.box[2]) / 2, (p.box[1] + p.box[3]) / 2];
function drop() {
  const p = drag.p, [mx, my] = mid(p), tx = sx(mx), ty = sy(my), d = Math.hypot(drag.x - tx, drag.y - ty);
  const reach = Math.max(36, Math.min(p.box[2] - p.box[0], p.box[3] - p.box[1]) * cam.s * .5) * SNAP;
  p.from = [drag.x, drag.y, cam.s]; p.in = 0; drag = null; pz.idle = 0;
  if (d < reach) {
    p.done = true; pz.n++; info(); sfx.snap(pz.ps.filter(a => a.done).length); say(p.voice); burst(tx, ty, 14);
    if (!pz.L.areas) p.ids.forEach(i => { save.got[i] = 1; }); store();       // 地方の パズルでは、県は 集まらない
    if (pz.ps.every(a => a.done)) { pz.end = true; kira(KIRA); plane.loop = 1; later(pz.st + 1 < pz.stages.length ? 1 : 1.2, () => pz.st + 1 < pz.stages.length ? stage() : puzzleEnd()); }
  } else {
    // 地図の 上に おいたのに ちがっていたら、つぎは 光って 教える
    if (d < 1e9 && !inTray(p.from[0], p.from[1])) { p.miss++; sfx.back(); }
  }
}
const inTray = (x, y) => { const r = $('tray').getBoundingClientRect(); return x > r.left && y > r.top; };
function puzzleEnd() {
  save.p[level] = 1; store(); const b = boxOf(pz.stages.flat().flatMap(p => p.ids));
  show('result');
  $('resHead').textContent = `${pz.L.name} 完成！`; $('resList').innerHTML = '';
  finish(true, b); sfx.fanfare(); kira(KIRA * 2); say('done', .3);
}

// ===== 図鑑 =====
let zoom = -1;                            // いま 大きく している 地方（-1 は 日本ぜんぶ）
function book() { stop(); show('book'); bookView(-1); }
function bookView(a) {
  zoom = a; $('wide').hidden = a < 0; $('info').textContent = `集めた県 ${count()}/47`;
  $('bookMsg').textContent = a < 0 ? '見たい所をタッチ！' : '県をタッチ！';
  lookAt(a < 0 ? WHOLE : boxOf(area(a)), 'bookMap', 1.1);
}
function card(i) {
  const p = PREFS[i]; say('p' + i);
  $('cardName').innerHTML = ruby(p); $('cardArea').textContent = `${p.area ? areaName(p.area) + '　' : ''}${i === 12 ? '都庁' : i ? (p.tail === '府' ? '府庁' : '県庁') : '道庁'}：${p.city}`;
  $('cardGoods').innerHTML = p.goods.map(([e, n]) => `<div><b>${e}</b>${n}</div>`).join(''); $('cardText').textContent = p.fact;
  $('card').hidden = false;
}
$('card').onclick = e => { if (e.target.id === 'card' || e.target.id === 'cardOk') { $('card').hidden = true; sfx.tap(); } };
$('wide').onclick = () => { sfx.tap(); bookView(-1); };

// ----- 地図を さわる -----
// さわった 県。海でも すぐ 近くなら その 県に する
function hit(x, y, ids, near = 20) {
  const a = wx(x), b = wy(y);
  for (const i of ids) if (SHAPES[i].reduce((f, r) => f !== inRing(r, a, b), false)) return i;
  let best = -1, bd = (near / cam.s) ** 2;
  for (const i of ids) for (const r of SHAPES[i]) for (let k = 0; k < r.length; k += 2) { const d = (r[k] - a) ** 2 + (r[k + 1] - b) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}
cv.onpointerdown = e => {
  wake(); const x = e.clientX, y = e.clientY;
  if (scr === 'play' && q.kind === 'find' && !lock && !q.shown) {
    const i = hit(x, y, level === 1 ? area(0, 1) : level === 5 ? area(5, 6) : area(PREFS[q.i].area)); if (i >= 0) answer(i === q.i, i);
  } else if (scr === 'book') {
    if (zoom < 0) { const i = hit(x, y, ALL, 40); if (i >= 0) { sfx.fly(); bookView(PREFS[i].area); } }
    else {
      const i = hit(x, y, area(zoom)); if (i < 0) return;
      if (save.got[i]) card(i); else { sfx.back(); $('bookMsg').textContent = 'まだ集めてない県だよ'; }
    }
  } else if (scr === 'puzzle' && !drag && !pz.end) {
    let best = null, bd = 1e9;
    for (const p of pz.ps) if (!p.done) { const dx = Math.abs(x - p.slot[0]) / pz.grid.w, dy = Math.abs(y - p.slot[1]) / pz.grid.h, d = Math.max(dx, dy); if (d < .56 && d < bd) { bd = d; best = p; } }
    if (!best) return;
    const up = e.pointerType === 'mouse' ? 0 : 38;                                 // 指で かくれないように、すこし 上に 持つ
    drag = { p: best, id: e.pointerId, up, x, y: y - up, s: best.ts, t: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* なくても うごく */ }
    sfx.pick(); if (pz.L.plain) say(best.voice);
  }
};
cv.onpointermove = e => { if (drag && e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY - drag.up; } };
cv.onpointerup = e => { if (drag && e.pointerId === drag.id) drop(); };
cv.onpointercancel = e => { if (drag && e.pointerId === drag.id) { drag.p.from = [drag.x, drag.y, cam.s]; drag.p.in = 0; drag = null; } };

// ----- ボタン -----
$('goQuiz').onclick = () => { wake(); sfx.tap(); levels('q'); };
$('goPuzzle').onclick = () => { wake(); sfx.tap(); levels('p'); };
$('goBook').onclick = () => { wake(); sfx.tap(); book(); };
$('toTitle').onclick = () => { sfx.tap(); title(); };
const muteLook = () => $('mute').setAttribute('aria-pressed', save.mute);
$('mute').onclick = () => { save.mute = !save.mute; store(); muteLook(); wake(); if (out) out.gain.value = save.mute ? 0 : 1; };
muteLook();
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

// ===== 絵を かく =====
let bits = [];
function kira(n) {
  if (calm) n = Math.round(n / 5);
  for (let i = 0; i < n; i++) bits.push({ x: Math.random() * W, y: -20 - Math.random() * H * .5, vx: 0, vy: H * (.55 + Math.random() * .6), a: 0, s: 7 + Math.random() * 13, r: Math.random() * 6, c: pick(['#ffd43b', '#fff3b0', '#fff', '#ffd43b', '#ff8fb1', '#8ff0d0']), l: 9 });
}
function burst(x, y, n) { if (calm) return; for (let i = 0; i < n; i++) { const a = i / n * 6.28, v = 130 + Math.random() * 150; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 300, s: 6 + Math.random() * 7, r: 0, c: pick(['#ffd43b', '#fff']), l: .6 }); } }
function text(s, x, y, size, col = '#fff', edge = INK, w = size * .3) {
  g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = w; g.strokeStyle = edge; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y);
}
const world = f => { g.save(); g.translate(W / 2, H / 2); g.scale(cam.s, cam.s); g.translate(-cam.x, -cam.y); g.lineJoin = 'round'; f(); g.restore(); };
const label = (i, size) => { const w = PREFS[i].name.length * size / 2 + 6; text(PREFS[i].name, Math.max(w, Math.min(W - w, sx(MID[i][0]))), sy(MID[i][1]), size); };
// 答えの 名前。県の 形が 見えるように、下に かく
const under = (i, size) => { const w = PREFS[i].name.length * size / 2 + 8, r = $('scene').getBoundingClientRect(); text(PREFS[i].name, Math.max(w, Math.min(W - w, sx(MID[i][0]))), Math.min(r.bottom - size * .7, sy(BOX[i][3]) + size * .8), size); };
const mixCol = (a, b, k) => { const p = s => [1, 3, 5].map(n => parseInt(s.slice(n, n + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k))})`; };

// 案内役の 飛行機
const plane = { x: -60, y: 200, a: 0, loop: 0, dizzy: 0, flip: 1 };
function drawPlane(dt) {
  let tx, ty;
  if (scr === 'title' || scr === 'levels') { const t = time * .5; tx = W * (.5 + .4 * Math.cos(t)); ty = sy(1700) + Math.min(W, H) * .3 * Math.sin(t * 2); }
  else if (scr === 'play' && (q.kind === 'map' || q.shown)) { tx = sx(BOX[q.i][2]) + 22; ty = sy(BOX[q.i][1]) - 18; }
  else if (scr === 'play') { const r = $('scene').getBoundingClientRect(); tx = r.left + 40; ty = r.top + 26; }
  else if (scr === 'puzzle') { const r = $('board').getBoundingClientRect(); tx = r.right - 34; ty = r.bottom - 22; }
  else { tx = W * (.5 + .38 * Math.cos(time * .7)); ty = 110 + 18 * Math.sin(time * 1.4); }
  tx = Math.max(34, Math.min(W - 34, tx)); ty = Math.max(100, ty);
  const k = 1 - Math.exp(-dt * 5), dx = (tx - plane.x) * k, dy = (ty - plane.y) * k;
  plane.x += dx; plane.y += dy; if (Math.abs(dx) > .4) plane.flip = dx > 0 ? 1 : -1;
  plane.loop = Math.max(0, plane.loop - dt * 1.3); plane.dizzy = Math.max(0, plane.dizzy - dt);
  const s = Math.min(1.25, Math.max(.85, Math.min(W, H) / 480));
  g.save(); g.translate(plane.x, plane.y + Math.sin(time * 3) * 4); g.scale(plane.flip * s, s);
  g.rotate(calm ? 0 : -plane.loop * 6.28 + Math.sin(plane.dizzy * 20) * plane.dizzy * .5 + Math.max(-.5, Math.min(.5, dy * .05)));
  g.lineWidth = 3; g.strokeStyle = INK; g.lineJoin = 'round';
  const shape = (c, f) => { g.beginPath(); f(); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); };
  shape('#ff5a4f', () => { g.moveTo(-24, -2); g.lineTo(-33, -19); g.lineTo(-21, -19); g.lineTo(-10, -5); });            // しっぽ
  shape('#fff', () => g.ellipse(0, 0, 29, 12.5, 0, 0, 7));                                                                  // からだ
  g.fillStyle = '#ff5a4f'; g.beginPath(); g.ellipse(0, 0, 27.5, 11, 0, .25, 2.9); g.fill();
  shape('#ffd43b', () => { g.moveTo(-1, 3); g.lineTo(-15, 20); g.lineTo(-4, 20); g.lineTo(13, 4); });                        // つばさ
  g.fillStyle = INK; g.beginPath(); g.arc(14, -4, 2.6, 0, 7); g.arc(21, -3, 2.6, 0, 7); g.fill();                              // 目
  g.lineWidth = 2; g.beginPath(); plane.dizzy > 0 ? g.arc(18, 5, 2.5, 3.4, 6) : g.arc(18, 1, 3, .3, 2.8); g.stroke();
  g.restore();
}

function drawSea() {
  g.fillStyle = '#1d63c9'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#3f83e2'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
  for (let y = 30, r = 0; y < H; y += 62, r++) for (let x = -60 + (r % 2) * 75; x < W; x += 150) { const p = x + (calm ? 0 : Math.sin(time + r) * 7); g.moveTo(p, y); g.quadraticCurveTo(p + 9, y - 8, p + 18, y); g.quadraticCurveTo(p + 27, y + 8, p + 36, y); }
  g.stroke();
}
// 地図を かく。col(i) が 県の 色（null なら かかない）
function drawMap(col, line = INK, lw = Math.min(1.8, .7 + cam.s * 5)) {
  world(() => {
    g.strokeStyle = '#6fb0f7'; g.lineWidth = 12 / cam.s; g.stroke(JAPAN);
    g.save(); g.translate(0, 5 / cam.s); g.fillStyle = INK; g.fill(JAPAN); g.restore();
    for (const i of ALL) { g.fillStyle = col(i); g.fill(PATH[i]); }
    g.strokeStyle = line; g.lineWidth = lw / cam.s; for (const i of ALL) g.stroke(PATH[i]);
    // 沖縄は ほんとうは もっと 遠いので、わくで かこむ
    const b = grow(BOX[46], .14); g.strokeStyle = '#fff'; g.lineWidth = 2 / cam.s; g.setLineDash([8 / cam.s, 7 / cam.s]); g.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); g.setLineDash([]);
  });
}
const glow = is => { const k = .5 + .5 * Math.sin(time * 8); world(() => { for (const i of is) { g.globalAlpha = .35 + .65 * k; g.fillStyle = '#fff3a0'; g.fill(PATH[i]); g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 4 / cam.s; g.stroke(PATH[i]); } }); };
const LAND = '#fff6df', DIM = '#b9cfee';

function drawQuiz() {
  const k = q.kind, a = PREFS[q.i].area, near = level === 1 ? [0, 1] : level === 5 ? [5, 6] : [a], beat = .5 + .5 * Math.sin((time - q.t) * 7);
  if (k === 'shape' && !q.shown) {          // 形だけ
    world(() => { const p = PATH[q.i]; g.strokeStyle = '#6fb0f7'; g.lineWidth = 14 / cam.s; g.stroke(p); g.translate(0, 7 / cam.s); g.fillStyle = INK; g.fill(p); g.translate(0, -7 / cam.s); g.fillStyle = '#ffd43b'; g.fill(p); g.strokeStyle = INK; g.lineWidth = 4 / cam.s; g.stroke(p); });
    return;
  }
  const on = q.shown || k === 'map' || k === 'area';
  drawMap(i => {
    if (i === q.i && on) return q.shown ? '#ffd43b' : mixCol('#ff5a4f', '#ffd43b', beat);
    if (k === 'area' && q.shown && PREFS[i].area === a) return color(i);
    if (q.shown && !q.ok && k === 'find' && i === q.tap) return '#8fa3c4';
    return k === 'goods' || k === 'area' || near.includes(PREFS[i].area) ? LAND : DIM;
  });
  if (on) world(() => { g.strokeStyle = INK; g.lineWidth = Math.min(4.5, .8 + cam.s * 12) / cam.s; g.stroke(PATH[q.i]); });
  if (q.shown) { if (!q.ok && k === 'find' && q.tap !== null) label(q.tap, 17); under(q.i, Math.min(36, Math.max(22, Math.min(W, H) * .065))); }
}

function drawPuzzle(dt) {
  const L = pz.L, later = new Set(pz.stages.slice(pz.st + 1).flat().flatMap(p => p.ids)), owner = {};
  for (const p of pz.ps) for (const i of p.ids) owner[i] = p;
  const past = new Set(pz.stages.slice(0, pz.st).flat().flatMap(p => p.ids));
  const hole = '#123f8c', holes = ['#123f8c', '#0a2759', '#123f8c', '#3f6fbf', '#123f8c', '#0a2759', '#3f6fbf', '#123f8c'], done = i => past.has(i) || (owner[i] && owner[i].done && owner[i].in >= 1);
  drawMap(i => done(i) ? color(i) : owner[i] ? (L.areas ? holes[PREFS[i].area] : hole) : DIM, 'transparent');
  world(() => {
    // あなの 線（plain の ときは かかない。地方の パズルでは こさを かえて 見わける）
    if (!L.plain && !L.areas) { g.strokeStyle = '#7fb4f5'; g.lineWidth = 2 / cam.s; for (const i in owner) if (!done(+i)) g.stroke(PATH[i]); }
    g.strokeStyle = INK; g.lineWidth = 1.6 / cam.s; for (const i of ALL) if (done(i)) g.stroke(PATH[i]);
  });
  // まよっていたら 置く場所を 光らせる
  if (drag) { drag.t += dt; pz.idle = 0; if (drag.t > HOLD_WAIT || drag.p.miss) glow(drag.p.ids); }
  else if (!pz.end) { pz.idle += dt; if (pz.idle > IDLE_WAIT) glow(pz.ps.find(p => !p.done).ids); }
  // 名前
  const fs = Math.min(20, Math.max(12, W * .034));
  if (L.areas) { for (const p of pz.ps) if (p.done && p.in >= 1) { const [x, y] = mid(p); text(p.name, Math.max(fs * 3, Math.min(W - fs * 3, sx(x))), sy(y), fs); } }
  else for (const p of pz.ps) if (p.done && p.in >= 1) label(p.ids[0], fs);
  // おき場
  const r = $('tray').getBoundingClientRect(); g.fillStyle = '#fff6df'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(r.left - (r.left ? 0 : 4), r.top, r.width + 8, r.height + 40, 24); g.fill(); g.stroke();
  const at = (p, x, y, s, lift) => { const [mx, my] = mid(p); g.save(); g.translate(x, y); g.scale(s, s); g.translate(-mx, -my); g.lineJoin = 'round';
    const col = i => color(i);
    if (lift) { g.save(); g.translate(0, 9 / s); g.globalAlpha = .3; g.fillStyle = INK; for (const i of p.ids) g.fill(PATH[i]); g.restore(); }
    g.strokeStyle = INK; g.lineWidth = 5 / s; for (const i of p.ids) g.stroke(PATH[i]);
    for (const i of p.ids) { g.fillStyle = col(i); g.fill(PATH[i]); if (p.ids.length > 1) { g.strokeStyle = '#17213f55'; g.lineWidth = 1 / s; g.stroke(PATH[i]); } }
    g.restore(); };
  pz.ps.forEach((p, n) => {
    if (drag && drag.p === p) return;
    if (p.from) p.in = Math.min(1, p.in + dt * (calm ? 99 : 7));
    const e = p.from ? 1 - (1 - p.in) ** 3 : 1;
    if (p.done) { if (p.in < 1) { const [mx, my] = mid(p); at(p, p.from[0] + (sx(mx) - p.from[0]) * e, p.from[1] + (sy(my) - p.from[1]) * e, cam.s, true); } return; }
    const wob = !calm && pz.idle > IDLE_WAIT && p === pz.ps.find(a => !a.done) ? Math.sin(time * 14) * 4 : 0;
    const x = p.slot[0] + wob, y = p.slot[1] - pz.grid.name / 2, born = calm ? 1 : Math.min(1, Math.max(.01, (time - pz.t - n * .03) * 6));
    at(p, p.from ? p.from[0] + (x - p.from[0]) * e : x, p.from ? p.from[1] + (y - p.from[1]) * e : y, (p.from ? p.from[2] + (p.ts - p.from[2]) * e : p.ts) * born);
    if (!L.plain && e === 1) text(p.name, p.slot[0], p.slot[1] + pz.grid.h / 2 - 13, Math.min(17, pz.grid.w / p.name.length * 1.05), INK, '#fff6df', 4);
  });
  if (drag) { drag.s += (cam.s - drag.s) * Math.min(1, dt * 20); at(drag.p, drag.x, drag.y, drag.s, true); }
}

let before = 0;
function frame(now) {
  const dt = Math.min(.05, (now - before) / 1000 || 0); before = now; time += dt;
  if (goal) { const k = 1 - Math.exp(-dt * CAMERA); cam.x += (goal.x - cam.x) * k; cam.y += (goal.y - cam.y) * k; cam.s *= (goal.s / cam.s) ** k; }
  g.setTransform(D, 0, 0, D, 0, 0); drawSea();
  if (scr === 'play') drawQuiz();
  else if (scr === 'puzzle') drawPuzzle(dt);
  else if (scr === 'title') drawMap(color);
  else {
    // 集めた 県だけ 色が つく
    const full = new Set(scr === 'result' && pz ? pz.stages.flat().flatMap(p => p.ids) : []);
    drawMap(i => save.got[i] || full.has(i) ? color(i) : LAND);
    if (scr === 'book' && zoom >= 0) for (const i of area(zoom)) text(save.got[i] ? PREFS[i].name : '？', sx(MID[i][0]), sy(MID[i][1]), Math.min(22, Math.max(13, W * .036)));
    if (scr === 'book' && zoom < 0) AREAS.forEach((a, n) => { const b = boxOf(area(n)); text(a[0], Math.max(60, Math.min(W - 60, sx((b[0] + b[2]) / 2))), sy((b[1] + b[3]) / 2), Math.min(24, Math.max(10, cam.s * 165))); });
  }
  if (scr !== 'levels' && !(scr === 'puzzle' && drag)) drawPlane(dt);
  bits = bits.filter(b => b.y < H + 30 && b.l > 0);
  for (const b of bits) { b.l -= dt; b.vy += b.a * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += 4 * dt; g.fillStyle = b.c; g.strokeStyle = '#17213f66'; g.lineWidth = 1; g.beginPath(); const s = b.s * (.75 + .25 * Math.sin(b.r * 3)); for (let i = 0; i < 8; i++) { const t = b.r * .4 + i * Math.PI / 4, m = i % 2 ? s * .35 : s; g.lineTo(b.x + Math.cos(t) * m, b.y + Math.sin(t) * m); } g.closePath(); g.fill(); g.stroke(); }
  requestAnimationFrame(frame);
}
addEventListener('resize', size);
// ボタンの 大きさなどが かわったら、地図を 合わせなおす
const ro = new ResizeObserver(() => { aim(); if (pz && scr === 'puzzle') trayLayout(); });
for (const id of ['title', 'menu', 'scene', 'board', 'tray', 'resMap', 'bookMap']) ro.observe($(id));
size(); title(); Object.assign(cam, goal);
if (document.fonts) document.fonts.load(`20px "Mochiy Pop One"`, '県').then(aim, () => {});
requestAnimationFrame(frame);
}
