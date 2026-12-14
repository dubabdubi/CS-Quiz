// 퀴즈 화면 그리기와 채점
const $ = s => document.querySelector(s);
const PARTS = { all: '전체', mc: '객관식', short: '단답형', jb: '족보 유형', lec: '강의 설명', wrong: '틀린 문제' };
const GUIDE = {
  all: '객관식은 보기를 누르면 바로 채점됩니다. 단답형은 영어로 쓰고 Enter 또는 [확인]. 대소문자·띄어쓰기·하이픈은 무시합니다.',
  mc: '4지선다입니다. 보기 순서는 [새로 섞기]를 누를 때마다 바뀝니다.',
  short: '시험에 약 5문제 나오는 단답형입니다. 영어 용어로 쓰세요. 대소문자·띄어쓰기는 무시합니다.',
  jb: '선배들 후기에 나온 문제 유형만 모았습니다. PPT 에 없고 강의에서 말로만 나온 내용도 있습니다.',
  lec: '강의 녹음에서 교수님이 말로만 설명한 내용입니다 (PPT 에는 없음). 지금은 Ch6, Ch7, Ch8, Ch9(앞부분) 강의가 들어 있습니다.',
  wrong: '틀린 문제만 모았습니다. [초기화]를 누르면 다시 풀 수 있습니다.',
  exam: '실제 시험처럼 객관식 25문제 + 단답형 5문제를 전 범위에서 뽑았습니다. [새 모의고사]로 다시 뽑을 수 있습니다.',
};
const EXAM = { mc: 25, short: 5 };

// 저장소를 못 쓰는 환경에서도 동작하도록
const ls = {
  get: (k, s = localStorage) => { try { return s.getItem(k); } catch (e) { return null; } },
  set: (k, v, s = localStorage) => { try { s.setItem(k, v); } catch (e) { /* 저장 불가 */ } },
};
const KEY = 'csquiz';
const store = JSON.parse(ls.get(KEY) || '{}');
const save = () => ls.set(KEY, JSON.stringify(store));
const rec = id => (store[id] = store[id] || {});
const norm = s => String(s).toLowerCase().replace(/[\s_\-·.,()'"/]/g, '');
const same = (v, answers) => answers.some(a => norm(a) === norm(v));

const ALL = [];
for (const c of QUIZ) for (const q of c.qs) { q.ch = c.short; ALL.push(q); }

let lec = ls.get(KEY + '-lec') || QUIZ[0].id;
if (lec !== 'exam' && !QUIZ.some(x => x.id === lec)) lec = QUIZ[0].id;
let part = ls.get(KEY + '-part') || 'all';
let seed = +(ls.get(KEY + '-seed') || Date.now() % 100000);
ls.set(KEY + '-seed', seed);
let resetArmed = false;

// 같은 seed 면 같은 순서로 섞이게
function shuffled(arr, s) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function hash(str) { let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 100000; return h; }
// 보기 순서: 화면 위치 → 원래 번호
function order(q) { return shuffled(q.o.map((_, i) => i), (hash(q.id) + seed) % 233280); }

function questions() {
  if (lec === 'exam') {
    const mc = shuffled(ALL.filter(q => q.t === 'mc'), seed).slice(0, EXAM.mc);
    const sh = shuffled(ALL.filter(q => q.t === 'short'), seed + 1).slice(0, EXAM.short);
    return mc.concat(sh);
  }
  const qs = QUIZ.find(x => x.id === lec).qs;
  if (part === 'mc' || part === 'short') return qs.filter(q => q.t === part);
  if (part === 'jb') return qs.filter(q => q.jb);
  if (part === 'lec') return qs.filter(q => q.lec);
  if (part === 'wrong') return qs.filter(q => (store[q.id] || {}).r === 'no');
  return qs;
}

/* ---------- 탭 ---------- */
function tabs() {
  const list = QUIZ.map(x => [x.id, x.title]).concat([['exam', '실전 모의고사']]);
  $('#lecTabs').innerHTML = list.map(([id, t]) => `<button data-lec="${id}" class="${id === lec ? 'on' : ''}">${t}</button>`).join('');
  $('#partTabs').innerHTML = lec === 'exam' ? '' :
    Object.entries(PARTS).map(([k, v]) => `<button data-part="${k}" class="${k === part ? 'on' : ''}">${v}</button>`).join('');
  $('#partTabs').hidden = lec === 'exam';
  $('#shuffle').hidden = false;
  $('#shuffle').textContent = lec === 'exam' ? '새 모의고사' : '보기 새로 섞기';
  $('#guide').textContent = GUIDE[lec === 'exam' ? 'exam' : part];
}

function score() {
  const qs = questions();
  let done = 0, ok = 0;
  for (const q of qs) { const r = store[q.id]; if (r && r.r) { done++; if (r.r === 'ok') ok++; } }
  const pct = done ? Math.round((ok / done) * 100) : 0;
  $('#score').textContent = `${done}/${qs.length} 풀이 · 맞음 ${ok} (${pct}%)`;
}

/* ---------- 카드 HTML ---------- */
function body(q) {
  const r = store[q.id] || {};
  if (q.t === 'mc') {
    return `<div class="opts">${order(q).map((oi, k) => {
      let cls = '';
      if (r.r) { if (oi === q.a) cls = 'right'; else if (oi === r.v) cls = 'wrong'; }
      return `<button class="btn ${cls}" data-act="pick" data-v="${oi}" ${r.r ? 'disabled' : ''}>${'①②③④⑤'[k]} ${q.o[oi]}</button>`;
    }).join('')}</div>`;
  }
  const cls = r.r ? (r.r === 'ok' ? 'right' : 'wrong') : '';
  return `<div class="row"><input type="text" class="${cls}" value="${(r.v || '').replace(/"/g, '&quot;')}" placeholder="영어로 답" ${r.r ? 'disabled' : ''}>
    <button class="btn main" data-act="check" ${r.r ? 'disabled' : ''}>확인</button>
    ${r.r ? '' : '<button class="btn ghost" data-act="giveup">모르겠음</button>'}</div>`;
}

function feedback(q) {
  const r = store[q.id];
  if (!r || !r.r) return '';
  const ans = q.t === 'mc' ? q.o[q.a] : q.a[0];
  const head = r.r === 'ok' ? '<b class="ok">정답</b>' : `<b class="no">오답</b> · 정답: ${ans}`;
  return `<div class="exp">${head}${q.e ? `<div>${q.e}</div>` : ''}</div>`;
}

function card(q, n) {
  const r = store[q.id] || {};
  const tags = [lec === 'exam' ? q.ch : '', q.src || '', q.jb ? '족보 유형' : '', q.lec ? '강의 설명' : '', q.t === 'short' ? '단답형' : '']
    .filter(Boolean).map(t => `<span class="tag ${t === '족보 유형' ? 'jb' : t === '강의 설명' ? 'lec' : ''}">${t}</span>`).join('');
  return `<article class="card ${r.r || ''}" data-id="${q.id}">
    <div class="qhead"><span class="qnum">${n}.</span>${tags}</div>
    <div class="q">${q.q}</div>${body(q)}${feedback(q)}</article>`;
}

function render() {
  tabs();
  const qs = questions();
  $('#list').innerHTML = qs.length ? qs.map((q, i) => card(q, i + 1)).join('') :
    `<p class="empty">${part === 'wrong' ? '틀린 문제가 없습니다.' : '문제가 없습니다.'}</p>`;
  score();
}

function rerenderCard(el, q) {
  const n = el.querySelector('.qnum').textContent.replace('.', '');
  el.outerHTML = card(q, n);
  score();
}

/* ---------- 이벤트 ---------- */
const find = id => ALL.find(q => q.id === id);

function check(el, q) {
  const v = el.querySelector('input[type=text]').value.trim();
  if (!v) return;
  const r = rec(q.id);
  r.v = v; r.r = same(v, q.a) ? 'ok' : 'no';
  save(); rerenderCard(el, q);
}

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.lec) { lec = t.dataset.lec; ls.set(KEY + '-lec', lec); window.scrollTo(0, 0); return render(); }
  if (t.dataset.part) { part = t.dataset.part; ls.set(KEY + '-part', part); return render(); }
  if (t.id === 'shuffle') {
    seed = Date.now() % 100000; ls.set(KEY + '-seed', seed);
    if (lec === 'exam') questions().forEach(q => delete store[q.id]);
    save(); return render();
  }
  if (t.id === 'reset') {
    // 확인창(confirm)이 막힌 환경이 있어 두 번 누르기로 확인
    if (!resetArmed) {
      resetArmed = true; t.textContent = '한 번 더 누르면 초기화';
      setTimeout(() => { resetArmed = false; t.textContent = '초기화'; }, 3000);
      return;
    }
    resetArmed = false; t.textContent = '초기화';
    questions().forEach(q => delete store[q.id]);
    save(); return render();
  }
  const el = t.closest('.card');
  if (!el || !t.dataset.act) return;
  const q = find(el.dataset.id), r = rec(q.id);
  if (t.dataset.act === 'pick') { r.v = +t.dataset.v; r.r = r.v === q.a ? 'ok' : 'no'; save(); rerenderCard(el, q); }
  else if (t.dataset.act === 'check') check(el, q);
  else if (t.dataset.act === 'giveup') { r.v = ''; r.r = 'no'; save(); rerenderCard(el, q); }
});

document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.type !== 'text') return;
  const el = e.target.closest('.card');
  check(el, find(el.dataset.id));
});

render();
