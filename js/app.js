// 한 문제씩 푸는 게임 화면. 문제는 data/ch*.js 의 window.QUIZ 에 있다.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 모든 문제에 장 이름(ch)을 붙여서 한 줄로 모은다
const ALL = [];
for (const c of window.QUIZ) for (const q of c.qs) ALL.push(Object.assign({ ch: c.short }, q));
const BY_ID = {};
for (const q of ALL) BY_ID[q.id] = q;

const MC = ALL.filter(q => q.t === 'mc'), SHORT = ALL.filter(q => q.t === 'short');
const STAGES = [
  ['mock', '실전 모의고사', '전 범위에서 객관식 25 + 영어 단답형 5, 매번 새로 뽑아요', () => shuf(MC).slice(0, 25).concat(shuf(SHORT).slice(0, 5))],
];
for (const c of window.QUIZ) {
  const nm = c.qs.filter(q => q.t === 'mc').length, ns = c.qs.length - nm;
  STAGES.push([c.id, c.title, `객관식 ${nm} · 단답형 ${ns}`, () => shuf(ALL.filter(q => q.ch === c.short))]);
}
STAGES.push(['jb', '기출 유형', '지난 시험 후기에 나온 문제만 모았어요', () => shuf(ALL.filter(q => q.jb))]);
STAGES.push(['lec', '강의 설명', '강의 녹음에서 교수님이 말로만 설명한 내용 (PPT 에는 없음)', () => shuf(ALL.filter(q => q.lec))]);
STAGES.push(['short', '영어 단답형', '시험에 5개쯤 나오는 영어 단답형만', () => shuf(SHORT)]);
const stageOf = id => STAGES.find(s => s[0] === id);

const KEY = 'cs-final-game-v1';
let save = { best: {}, wrong: [] };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
save.wrong = save.wrong.filter(id => BY_ID[id]);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } };

const GM = document.getElementById('p-game');
let st = null;

// 단답형 채점: 대소문자·공백·기호 무시
const norm = s => String(s).toLowerCase().replace(/[\s_\-·.,()'"/]/g, '');

function home() {
  st = null;
  GM.innerHTML = `<div class="stats"><span><b>${ALL.length}</b>문제</span><span><b>${Object.keys(save.best).length}</b>/${STAGES.length} 스테이지 기록</span><span><b>${save.wrong.length}</b>오답노트</span></div>
  <div class="grid">${STAGES.map(([id, nm, d, make], i) => {
    const b = save.best[id];
    const n = id === 'mock' ? 30 : make().length;
    return `<button class="stage${id === 'mock' ? ' boss' : ''}" data-s="${id}"><span class="n">${id === 'mock' ? 'FINAL' : 'STAGE ' + i} · ${n}문제</span><h3>${esc(nm)}</h3><span>${d}</span><span class="best"><span>${b ? `최고 ${b.right}/${b.n} 정답` : '아직 기록 없음'}</span><span class="rk">${b ? b.rank : '–'}</span></span></button>`;
  }).join('')}</div>
  <p class="sub">객관식은 숫자 1~4 키로도 고를 수 있어요. 단답형은 영어로 쓰고 Enter (대소문자·띄어쓰기는 안 봐요). 보기 순서는 매번 바뀌어요.</p>`;
}

function start(id, list) {
  const name = id === 'retry' ? '오답 다시 풀기' : stageOf(id)[1];
  st = { id, name, qs: list || stageOf(id)[3](), i: 0, score: 0, combo: 0, max: 0, right: 0, wrong: [], done: false, order: [] };
  show();
}

function tags(q) {
  // 강의 녹음 시간(예: "강의 29:02")은 보여 주지 않고, PPT 쪽수만 보여 준다
  let t = `<span class="qtag">${q.ch}</span>`;
  if (/^p\d/.test(q.src)) t += `<span class="qtag ghost">${esc(q.src)}</span>`;
  if (q.jb) t += '<span class="qtag jb">기출</span>';
  if (q.lec) t += '<span class="qtag lec">강의 설명</span>';
  if (q.t === 'short') t += '<span class="qtag ghost">단답형</span>';
  return t;
}

function show() {
  const q = st.qs[st.i];
  st.done = false;
  let body;
  if (q.t === 'mc') {
    st.order = shuf(q.o.map((_, k) => k));
    body = `<div class="opts">${st.order.map((k, n) => `<button class="opt" data-k="${k}"><kbd>${n + 1}</kbd><span>${esc(q.o[k])}</span></button>`).join('')}</div>`;
  } else {
    body = `<input class="in" id="ans" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="영어로 쓰고 Enter">
    <div class="row"><button class="btn" id="grade">채점</button><button class="btn ghost sm" id="give">모르겠다 · 답 보기</button></div>`;
  }
  GM.innerHTML = `<div class="hud"><span><b>${st.score}</b>점</span><span>콤보 <b>${st.combo}</b></span><span class="sub">${esc(st.name)} · ${st.i + 1}/${st.qs.length}</span><span class="quit"><button class="btn ghost sm" id="home">그만하기</button></span></div>
  <div class="bar"><i style="width:${st.i / st.qs.length * 100}%"></i></div>
  <div class="box" id="card"><div class="tags">${tags(q)}</div><p class="q">${esc(q.q)}</p>${body}<div class="fb" id="fb"></div></div>`;
  const f = document.getElementById('ans');
  if (f) f.focus({ preventScroll: true });
}

function pickOpt(k) {
  if (!st || st.done) return;
  const q = st.qs[st.i];
  GM.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    const v = +b.dataset.k;
    b.classList.add(v === q.a ? 'right' : v === k ? 'wrong' : 'dim');
  });
  finish(k === q.a);
}

function gradeShort(give) {
  if (!st || st.done) return;
  const q = st.qs[st.i], el = document.getElementById('ans');
  const ok = !give && el.value.trim() !== '' && q.a.some(a => norm(a) === norm(el.value));
  el.disabled = true;
  el.classList.add(ok ? 'ok' : 'no');
  GM.querySelectorAll('#grade,#give').forEach(b => b.disabled = true);
  finish(ok);
}

function answerText(q) {
  return q.t === 'mc' ? esc(q.o[q.a]) : esc(q.a.join(' / '));
}

function finish(ok) {
  st.done = true;
  const q = st.qs[st.i];
  if (ok) {
    st.combo++; st.max = Math.max(st.max, st.combo); st.right++;
    st.score += 100 + Math.min(st.combo - 1, 9) * 20;
    save.wrong = save.wrong.filter(id => id !== q.id);
  } else {
    st.combo = 0; st.wrong.push(q);
    if (!save.wrong.includes(q.id)) save.wrong.unshift(q.id);
  }
  store();
  const hb = GM.querySelectorAll('.hud b');
  hb[0].textContent = st.score; hb[1].textContent = st.combo;
  const card = document.getElementById('card');
  card.classList.remove('shake', 'pop'); void card.offsetWidth; card.classList.add(ok ? 'pop' : 'shake');
  const last = st.i === st.qs.length - 1, fb = document.getElementById('fb');
  fb.innerHTML = `<span class="stamp ${ok ? 'ok' : 'no'}">${ok ? '정답!' : '땡!'}</span>${ok && st.combo > 1 ? `<span class="combo">${st.combo} COMBO</span>` : ''}
   ${!ok ? `<p class="right-ans">정답: <b>${answerText(q)}</b></p>` : ''}
   <div class="why">${esc(q.e || '')}</div>
   <div class="row"><button class="btn" id="next">${last ? '결과 보기' : '다음 문제'} ↵</button></div>`;
  fb.classList.add('on');
  document.getElementById('next').focus({ preventScroll: true });
  fb.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

function next() {
  if (!st || !st.done) return;
  if (st.i === st.qs.length - 1) return result();
  st.i++; show(); window.scrollTo(0, 0);
}

function result() {
  const n = st.qs.length, pct = Math.round(st.right / n * 100);
  const rank = pct >= 90 ? 'S' : pct >= 75 ? 'A' : pct >= 60 ? 'B' : 'C';
  if (stageOf(st.id)) {
    const b = save.best[st.id];
    if (!b || st.right / n > b.right / b.n) save.best[st.id] = { right: st.right, n, rank };
  }
  store();
  GM.innerHTML = `<div class="box res"><p class="rank">${rank}</p><div><h2 class="h2" style="margin:0 0 6px">${esc(st.name)} 결과</h2>
   <p>정답 ${st.right}/${n} (${pct}%) · 점수 ${st.score} · 최대 콤보 ${st.max}</p>
   <div class="row">${st.id !== 'retry' ? `<button class="btn" data-s="${st.id}">다시 풀기</button>` : ''}${st.wrong.length ? '<button class="btn ghost" id="redo">이번 오답만 다시</button>' : ''}<button class="btn ghost" id="home">처음으로</button></div></div></div>
   ${st.wrong.length ? `<h2 class="h2">이번에 틀린 문제</h2><ul class="wl">${st.wrong.map(wli).join('')}</ul>` : ''}`;
}

const wli = q => `<li><div class="tags">${tags(q)}</div><div class="qq">${esc(q.q)}</div><div class="aa">정답: <b>${answerText(q)}</b></div><div class="why">${esc(q.e || '')}</div></li>`;

function wrongs() {
  const W = document.getElementById('p-wrongs');
  W.innerHTML = save.wrong.length
    ? `<div class="row" style="margin:0 0 14px"><button class="btn" id="wplay">오답 ${save.wrong.length}문제 다시 풀기</button><button class="btn ghost sm" id="wclear">비우기</button></div><ul class="wl">${save.wrong.map(id => wli(BY_ID[id])).join('')}</ul>`
    : '<div class="box"><h2 class="h2" style="margin:0">오답노트가 비어 있어요</h2><p class="sub">틀린 문제가 정답·해설과 함께 여기 모이고, 다시 맞히면 빠져요.</p></div>';
}

function tab(p) {
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.p === p));
  document.querySelectorAll('.panel').forEach(x => x.classList.toggle('on', x.id === 'p-' + p));
  if (p === 'wrongs') wrongs();
  if (p === 'game' && !st) home();
}

let clearArmed = false;
document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.classList.contains('tab')) return tab(t.dataset.p);
  if (t.dataset.s) return start(t.dataset.s);
  if (t.classList.contains('opt')) return pickOpt(+t.dataset.k);
  if (t.id === 'grade' || t.id === 'give') return gradeShort(t.id === 'give');
  if (t.id === 'next') return next();
  if (t.id === 'home') return home();
  if (t.id === 'redo') return start('retry', shuf(st.wrong));
  if (t.id === 'wplay') { tab('game'); return start('retry', shuf(save.wrong.map(id => BY_ID[id]))); }
  if (t.id === 'wclear') {
    if (!clearArmed) { clearArmed = true; t.textContent = '한 번 더 누르면 비워져요'; return; }
    clearArmed = false; save.wrong = []; store(); return wrongs();
  }
});

document.addEventListener('keydown', e => {
  if (!st || !GM.classList.contains('on') || e.ctrlKey || e.altKey || e.metaKey) return;
  const q = st.qs[st.i];
  if (st.done) {
    if (e.key === 'Enter' && document.activeElement.id !== 'next') { e.preventDefault(); next(); }
    return;
  }
  if (q.t === 'short' && e.key === 'Enter' && document.activeElement.id === 'ans') { e.preventDefault(); gradeShort(false); }
  if (q.t === 'mc') {
    const n = +e.key;
    if (n >= 1 && n <= 4) pickOpt(st.order[n - 1]);
  }
});

home();
