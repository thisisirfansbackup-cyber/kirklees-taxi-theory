import { QUESTIONS, MODULES, SOURCES, MODULE_ORDER } from './questions.js';
import {
  pickMock,
  score,
  planStage,
  PLAN,
  daysBetween,
  weakFirst,
  accuracy,
  prepareQuestion,
  PASS_PERCENT,
  MOCK_SIZE,
} from './quiz.js';

const DRILL_SIZE = 20;
const KEY = 'ktt.v1';

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ store */

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { testDate: null, progress: {}, mocks: [] };
    const parsed = JSON.parse(raw);
    const date = typeof parsed.testDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.testDate)
      ? parsed.testDate
      : null;
    return {
      testDate: date,
      progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
      mocks: Array.isArray(parsed.mocks) ? parsed.mocks : [],
    };
  } catch {
    return { testDate: null, progress: {}, mocks: [] };
  }
}

let store = load();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* private mode, nothing we can do */
  }
}

const state = {
  screen: 'home',
  session: null,
  result: null,
  resultKind: 'mock',
  planModule: null,
};

/* ------------------------------------------------------------------ utils */

const today = () => new Date();

function parseDate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function show(name) {
  state.screen = name;
  ['home', 'setup', 'drill', 'mock', 'result', 'review', 'progress'].forEach((s) => {
    const el = $(`screen-${s}`);
    if (el) el.hidden = s !== name;
  });
  document.body.classList.toggle('focus', name === 'drill' || name === 'mock');
  stopSpeech();
  window.scrollTo(0, 0);

  const heading = {
    home: 'home-title',
    setup: 'setup-title',
    drill: 'drill-q',
    mock: 'mock-q',
    result: 'res-heading',
    review: 'review-title',
    progress: 'progress-title',
  }[name];
  const target = heading && $(heading);
  if (target) target.focus({ preventScroll: true });
}

function stopSpeech() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function syncSaveDate() {
  const input = $('test-date');
  const button = $('save-date');
  if (input && button) button.disabled = !input.value;
}

function record(id, right) {
  const p = store.progress[id] || { right: 0, wrong: 0, last: null };
  if (right) p.right += 1;
  else p.wrong += 1;
  p.last = right ? 'right' : 'wrong';
  store.progress[id] = p;
}

function speak(text, button) {
  if (!('speechSynthesis' in window)) {
    button.hidden = true;
    return;
  }
  const stop = () => {
    window.speechSynthesis.cancel();
    button.textContent = 'Read aloud';
  };
  if (window.speechSynthesis.speaking) {
    stop();
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-GB';
  u.rate = 0.95;
  u.onend = stop;
  u.onerror = stop;
  button.textContent = 'Stop';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

/* ------------------------------------------------------------------ home */

function renderHome() {
  const chips = $('module-chips');
  chips.replaceChildren();

  MODULE_ORDER.forEach((module) => {
    const pool = QUESTIONS.filter((q) => q.module === module);
    const seen = pool.filter((q) => store.progress[q.id]).length;
    const btn = document.createElement('button');
    btn.className = 'btn chip';
    btn.type = 'button';
    btn.innerHTML = `<span class="n"></span><span class="c"></span>`;
    btn.querySelector('.n').textContent = MODULES[module].short;
    btn.querySelector('.c').textContent = `${seen} of ${pool.length} seen`;
    btn.addEventListener('click', () => startDrill(module));
    chips.append(btn);
  });

  const overall = accuracy(store.progress);
  $('home-bar').style.width = `${overall.percent}%`;
  $('home-stat').textContent =
    overall.seen === 0
      ? `None of the ${QUESTIONS.length} questions seen yet.`
      : `${overall.seen} of ${QUESTIONS.length} seen · ${overall.percent}% right last time`;

  if (!store.testDate) {
    state.planModule = null;
    $('go-drill').textContent = `Practise ${DRILL_SIZE} questions`;
    $('home-title').textContent = 'Ready when you are';
    $('home-note').textContent =
      'Twenty questions, one at a time, with the reason after each one. Add your test date and I will point you at the right module.';
    $('countdown').hidden = true;
    return;
  }

  const days = daysBetween(today(), parseDate(store.testDate));
  const stage = planStage(days);
  const plan = PLAN[stage];

  $('countdown').hidden = false;
  $('countdown').textContent = days >= 0 ? `${days} days` : 'Date passed';

  if (days < 0) {
    state.planModule = null;
    $('go-drill').textContent = `Practise ${DRILL_SIZE} questions`;
    $('home-title').textContent = 'Your test date has passed';
    $('home-note').textContent = 'Update it in Progress and the plan will re-pace itself.';
    return;
  }

  state.planModule = plan.module;
  $('go-drill').textContent = plan.module
    ? `Practise ${DRILL_SIZE} · ${MODULES[plan.module].short}`
    : `Practise ${DRILL_SIZE} questions`;

  $('home-title').textContent = days === 0 ? 'Test day' : days === 1 ? 'Tomorrow' : `${days} days to go`;
  $('home-note').textContent = `Week ${stage} · ${plan.title}. ${plan.note}`;
}

/* ------------------------------------------------------------------ setup */

function openSetup() {
  $('test-date').value = store.testDate || '';
  syncSaveDate();
  show('setup');
}

/* ------------------------------------------------------------------ drill */

function startDrill(module = null) {
  const pool = module ? QUESTIONS.filter((q) => q.module === module) : QUESTIONS;
  const queue = weakFirst(pool, store.progress)
    .slice(0, DRILL_SIZE)
    .map((q) => prepareQuestion(q));
  state.session = {
    mode: 'drill',
    module,
    queue,
    i: 0,
    responses: new Array(queue.length).fill(null),
    locked: false,
    correct: 0,
  };
  renderDrill();
  show('drill');
}

function renderDrill() {
  const s = state.session;
  const q = s.queue[s.i];
  stopSpeech();

  $('drill-count').textContent = `Question ${s.i + 1} of ${s.queue.length}`;
  $('drill-score').textContent = `${s.correct} right`;
  $('drill-bar').style.width = `${(s.i / s.queue.length) * 100}%`;
  $('drill-q').textContent = q.q;
  $('drill-feedback').replaceChildren();
  $('drill-next').hidden = true;

  const box = $('drill-options');
  box.replaceChildren();
  q.options.forEach((text, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'opt';
    b.dataset.i = String(i);
    b.innerHTML = `<span class="letter">${'ABCD'[i]}</span><span class="text"></span>`;
    b.querySelector('.text').textContent = text;
    b.addEventListener('click', () => answerDrill(i));
    box.append(b);
  });

  s.locked = false;
  $('drill-q').focus({ preventScroll: true });
}

function answerDrill(chosen) {
  const s = state.session;
  if (!s || s.locked) return;
  s.locked = true;

  const q = s.queue[s.i];
  const right = chosen === q.answer;
  s.responses[s.i] = chosen;
  if (right) s.correct += 1;
  record(q.id, right);
  save();

  $('drill-score').textContent = `${s.correct} right`;

  [...$('drill-options').children].forEach((b) => {
    const i = Number(b.dataset.i);
    b.disabled = true;
    if (i === q.answer) {
      b.classList.add('is-correct');
      b.setAttribute('aria-label', `${'ABCD'[i]} ${q.options[i]}, correct answer`);
    } else if (i === chosen) {
      b.classList.add('is-wrong');
      b.setAttribute('aria-label', `${'ABCD'[i]} ${q.options[i]}, your answer, wrong`);
    } else {
      b.classList.add('is-dim');
    }
  });

  const fb = $('drill-feedback');
  fb.replaceChildren();
  const card = document.createElement('div');
  card.className = `feedback ${right ? 'good' : 'bad'}`;

  const verdict = document.createElement('p');
  verdict.className = 'verdict';
  verdict.textContent = right ? 'Right' : 'Not quite';
  card.append(verdict);

  if (q.key) {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = 'I would treat this as a must-get-right question';
    card.append(tag);
  }

  const why = document.createElement('p');
  why.className = 'why';
  why.textContent = q.explain;
  card.append(why);

  const src = document.createElement('details');
  src.className = 'source';
  const sum = document.createElement('summary');
  sum.textContent = SOURCES[q.source].label;
  const link = document.createElement('a');
  link.href = SOURCES[q.source].url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Open the document';
  const body = document.createElement('p');
  body.className = 'small';
  body.style.marginTop = '0.35rem';
  body.append(link);
  src.append(sum, body);
  card.append(src);

  const speakBtn = document.createElement('button');
  speakBtn.type = 'button';
  speakBtn.className = 'btn btn-quiet speak';
  speakBtn.textContent = 'Read aloud';
  speakBtn.addEventListener('click', () =>
    speak(`${q.q} The answer is ${q.options[q.answer]}. ${q.explain}`, speakBtn),
  );
  card.append(speakBtn);

  fb.append(card);

  const next = $('drill-next');
  next.hidden = false;
  next.textContent = s.i === s.queue.length - 1 ? 'See how you did' : 'Next question';
  next.focus({ preventScroll: true });
}

function nextDrill() {
  const s = state.session;
  if (s.i === s.queue.length - 1) {
    finish('drill');
    return;
  }
  s.i += 1;
  renderDrill();
}

/* ------------------------------------------------------------------ mock */

function startMock() {
  const queue = pickMock(QUESTIONS, { size: MOCK_SIZE }).map((q) => prepareQuestion(q));
  state.session = {
    mode: 'mock',
    queue,
    i: 0,
    responses: new Array(queue.length).fill(null),
    chosen: null,
    startedAt: Date.now(),
  };
  renderMock();
  show('mock');
  startClock();
}

let clockTimer = null;

function startClock() {
  stopClock();
  clockTimer = setInterval(() => {
    const s = state.session;
    if (!s || s.mode !== 'mock') return stopClock();
    const secs = Math.floor((Date.now() - s.startedAt) / 1000);
    $('mock-clock').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  }, 1000);
}

function stopClock() {
  if (clockTimer) clearInterval(clockTimer);
  clockTimer = null;
}

function renderMock() {
  const s = state.session;
  const q = s.queue[s.i];
  s.chosen = s.responses[s.i];
  stopSpeech();

  $('mock-count').textContent = `Question ${s.i + 1} of ${s.queue.length}`;
  $('mock-bar').style.width = `${(s.i / s.queue.length) * 100}%`;
  $('mock-q').textContent = q.q;
  $('mock-hint').hidden = s.i !== 0;

  const box = $('mock-options');
  box.replaceChildren();
  q.options.forEach((text, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'opt';
    b.dataset.i = String(i);
    b.innerHTML = `<span class="letter">${'ABCD'[i]}</span><span class="text"></span>`;
    b.querySelector('.text').textContent = text;
    if (i === s.chosen) b.classList.add('is-chosen');
    b.setAttribute('aria-pressed', String(i === s.chosen));
    b.addEventListener('click', () => chooseMock(i));
    box.append(b);
  });

  $('mock-next').disabled = s.chosen === null;
  $('mock-next').textContent = s.i === s.queue.length - 1 ? 'Finish and see the score' : 'Next question';
  $('mock-q').focus({ preventScroll: true });
}

function chooseMock(i) {
  const s = state.session;
  s.chosen = i;
  s.responses[s.i] = i;
  [...$('mock-options').children].forEach((b) => {
    const on = Number(b.dataset.i) === i;
    b.classList.toggle('is-chosen', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('mock-next').disabled = false;
}

function nextMock() {
  const s = state.session;
  if (s.chosen === null) return;
  if (s.i === s.queue.length - 1) {
    finish('mock');
    return;
  }
  s.i += 1;
  renderMock();
}

/* ------------------------------------------------------------------ result */

function finish(kind) {
  const s = state.session;
  stopClock();
  const r = score(s.queue, s.responses);
  state.result = r;
  state.resultKind = kind;

  if (kind === 'mock') {
    s.queue.forEach((q, i) => {
      if (s.responses[i] !== null) record(q.id, s.responses[i] === q.answer);
    });
    store.mocks.unshift({ when: new Date().toISOString(), percent: r.percent, passed: r.passed });
    store.mocks = store.mocks.slice(0, 20);
    save();
  }

  renderResult();
  show('result');
}

function renderResult() {
  const r = state.result;
  const drill = state.resultKind === 'drill';
  const verdict = $('res-verdict');

  if (drill) {
    verdict.hidden = true;
    $('res-meta').textContent = 'Practice session';
  } else {
    verdict.hidden = false;
    verdict.className = `verdict-big ${r.passed ? 'pass' : 'fail'}`;
    verdict.textContent = r.passed ? 'Pass' : 'Fail';
    $('res-meta').textContent = `${r.passedModules} of ${r.moduleCount} modules passed`;
  }

  $('res-score').innerHTML = `${r.percent}<small>%</small>`;

  const failed = MODULE_ORDER.filter((m) => r.byModule[m] && !r.byModule[m].passed);
  const bits = [`${r.correct} of ${r.total} right.`];

  if (drill) {
    bits.push('The ones you missed are now first in the queue.');
  } else if (r.passed) {
    bits.push(
      `Every module cleared ${PASS_PERCENT}% with no must-get-right question wrong. That is the standard the real paper asks for.`,
    );
  } else {
    const reasons = failed.map((m) => {
      const mod = r.byModule[m];
      const name = MODULES[m].short;
      if (mod.keyWrong.length > 0) {
        return `${name} had a must-get-right question wrong`;
      }
      return `${name} was ${mod.percent}%`;
    });
    const list =
      reasons.length > 1
        ? `${reasons.slice(0, -1).join(', ')} and ${reasons[reasons.length - 1]}`
        : reasons[0];
    bits.push(
      `Each module is marked on its own and has to reach ${PASS_PERCENT}%. ${list}. Read the explanations for those, then go again.`,
    );
  }
  $('res-message').textContent = bits.join(' ');

  // Screen readers hear the same summary as the eye.
  $('res-heading').textContent = drill
    ? `Practice session: ${r.percent} per cent, ${r.correct} of ${r.total} right`
    : `Mock exam: ${r.passed ? 'pass' : 'fail'}, ${r.percent} per cent, ${r.passedModules} of ${r.moduleCount} modules passed`;

  const mods = $('res-modules');
  mods.replaceChildren();
  const head = document.createElement('p');
  head.className = 'kicker';
  head.textContent = drill ? 'By module' : 'Each module, marked on its own';
  mods.append(head);

  MODULE_ORDER.forEach((module) => {
    const m = r.byModule[module];
    if (!m) return;
    const row = document.createElement('div');
    row.className = 'mod-row';
    row.innerHTML = `
      <div class="top-line"><span></span><span class="val"></span></div>
      <div class="bar"><i></i></div>`;
    row.querySelector('.top-line span').textContent = MODULES[module].short;

    const val = row.querySelector('.val');
    if (drill) {
      val.textContent = `${m.percent}%`;
    } else {
      val.textContent = `${m.percent}% · ${m.passed ? 'pass' : 'fail'}`;
      val.style.color = m.passed ? 'var(--good)' : 'var(--bad)';
    }

    const fill = row.querySelector('.bar i');
    fill.style.width = `${m.percent}%`;
    fill.style.background = drill
      ? 'var(--accent)'
      : m.passed
        ? 'var(--good)'
        : 'var(--bad)';
    mods.append(row);
  });
}

/* ------------------------------------------------------------------ review */

function renderReview() {
  const s = state.session;
  const list = $('review-list');
  list.replaceChildren();

  s.queue.forEach((q, i) => {
    const chosen = s.responses[i];
    const right = chosen === q.answer;
    const card = document.createElement('div');
    card.className = 'card stack';
    card.style.gap = '0.4rem';

    const meta = document.createElement('p');
    meta.className = 'kicker';
    meta.textContent = `${MODULES[q.module].short} · ${right ? 'right' : 'wrong'}`;
    meta.style.color = right ? 'var(--good)' : 'var(--bad)';
    card.append(meta);

    const text = document.createElement('p');
    text.style.fontWeight = '620';
    text.style.fontSize = '0.95rem';
    text.textContent = `${i + 1}. ${q.q}`;
    card.append(text);

    const yours = document.createElement('p');
    yours.className = 'small';
    yours.textContent = `You chose: ${chosen === null ? 'nothing' : q.options[chosen]}`;
    card.append(yours);

    if (!right) {
      const correct = document.createElement('p');
      correct.className = 'small';
      correct.style.color = 'var(--good)';
      correct.textContent = `Correct: ${q.options[q.answer]}`;
      card.append(correct);
    }

    const why = document.createElement('p');
    why.className = 'small';
    why.style.color = 'var(--ink)';
    why.textContent = q.explain;
    card.append(why);

    list.append(card);
  });
}

/* ------------------------------------------------------------------ progress */

function renderProgress() {
  const overall = accuracy(store.progress);

  const summary = $('progress-summary');
  summary.replaceChildren();
  const kicker = document.createElement('p');
  kicker.className = 'kicker';
  kicker.textContent = 'Overall';
  const big = document.createElement('div');
  big.className = 'score';
  big.innerHTML = `${overall.percent}<small>%</small>`;
  const line = document.createElement('p');
  line.className = 'small';
  line.textContent = `${overall.seen} of ${QUESTIONS.length} questions answered, counting the last time you saw each one.`;
  summary.append(kicker, big, line);

  if (store.testDate) {
    const days = daysBetween(today(), parseDate(store.testDate));
    const stage = planStage(days);
    const p = document.createElement('p');
    p.className = 'small';
    p.textContent =
      days >= 0
        ? `Test on ${store.testDate} · ${days} days · week ${stage}, ${PLAN[stage].title}.`
        : `Test date ${store.testDate} has passed.`;
    summary.append(p);
  }

  const change = document.createElement('button');
  change.type = 'button';
  change.className = 'btn btn-quiet';
  change.style.paddingLeft = '0';
  change.style.textAlign = 'left';
  change.textContent = store.testDate ? 'Change the test date' : 'Add your test date';
  change.addEventListener('click', openSetup);
  summary.append(change);

  const mods = $('progress-modules');
  mods.replaceChildren();
  const mk = document.createElement('p');
  mk.className = 'kicker';
  mk.textContent = 'By module';
  mods.append(mk);

  MODULE_ORDER.forEach((module) => {
    const pool = QUESTIONS.filter((q) => q.module === module);
    const seenPool = pool.filter((q) => store.progress[q.id]);
    const right = seenPool.filter((q) => store.progress[q.id].last === 'right').length;
    const pct = seenPool.length ? Math.round((right / seenPool.length) * 100) : 0;

    const row = document.createElement('div');
    row.className = 'mod-row';
    row.innerHTML = `<div class="top-line"><span></span><span class="val"></span></div><div class="bar"><i></i></div>`;
    row.querySelector('.top-line span').textContent = MODULES[module].short;
    row.querySelector('.val').textContent =
      seenPool.length === 0 ? 'not started' : `${right}/${seenPool.length} right`;
    const fill = row.querySelector('.bar i');
    fill.style.width = `${pct}%`;
    fill.style.background = pct >= 80 ? 'var(--good)' : 'var(--accent)';
    mods.append(row);
  });

  const weak = $('progress-weak');
  weak.replaceChildren();
  const wk = document.createElement('p');
  wk.className = 'kicker';
  wk.textContent = 'Needs another look';
  weak.append(wk);

  const worst = Object.entries(store.progress)
    .filter(([, p]) => p.wrong > 0)
    .sort((a, b) => b[1].wrong - a[1].wrong || a[1].right - b[1].right)
    .slice(0, 5);

  if (worst.length === 0) {
    const p = document.createElement('p');
    p.className = 'small';
    p.textContent = 'Nothing yet. Answer some questions and the ones you miss will collect here.';
    weak.append(p);
  } else {
    worst.forEach(([id, p]) => {
      const q = QUESTIONS.find((x) => x.id === id);
      if (!q) return;
      const row = document.createElement('p');
      row.className = 'small';
      row.textContent = `${q.q} — wrong ${p.wrong} time${p.wrong === 1 ? '' : 's'}`;
      weak.append(row);
    });
  }

  const mocks = $('progress-mocks');
  mocks.replaceChildren();
  const mk2 = document.createElement('p');
  mk2.className = 'kicker';
  mk2.textContent = 'Mock exams';
  mocks.append(mk2);

  if (store.mocks.length === 0) {
    const p = document.createElement('p');
    p.className = 'small';
    p.textContent = 'None yet.';
    mocks.append(p);
  } else {
    store.mocks.forEach((m) => {
      const p = document.createElement('p');
      p.className = 'small';
      const when = new Date(m.when);
      p.textContent = `${when.toLocaleDateString('en-GB')} · ${m.percent}% · ${m.passed ? 'pass' : 'fail'}`;
      p.style.color = m.passed ? 'var(--good)' : 'var(--bad)';
      mocks.append(p);
    });
  }
}

/* ------------------------------------------------------------------ wiring */

function wire() {
  $('go-drill').addEventListener('click', () => startDrill(state.planModule));
  $('go-mock').addEventListener('click', startMock);
  $('go-progress').addEventListener('click', () => {
    renderProgress();
    show('progress');
  });

  $('go-mock').textContent = `Mock exam · ${MOCK_SIZE} questions`;

  const dateInput = $('test-date');
  const saveButton = $('save-date');
  dateInput.addEventListener('input', syncSaveDate);
  syncSaveDate();

  saveButton.addEventListener('click', () => {
    const value = dateInput.value;
    if (!value) return;
    store.testDate = value;
    save();
    renderHome();
    show('home');
  });

  $('skip-date').addEventListener('click', () => {
    renderHome();
    show('home');
  });

  $('drill-next').addEventListener('click', nextDrill);
  $('drill-quit').addEventListener('click', () => {
    renderHome();
    show('home');
  });

  $('mock-next').addEventListener('click', nextMock);
  $('mock-quit').addEventListener('click', () => {
    if (!confirm('Leave the exam? This paper will not be scored.')) return;
    stopClock();
    renderHome();
    show('home');
  });

  $('res-review').addEventListener('click', () => {
    renderReview();
    show('review');
  });
  $('res-home').addEventListener('click', () => {
    renderHome();
    show('home');
  });
  $('review-home').addEventListener('click', () => {
    renderHome();
    show('home');
  });
  $('progress-home').addEventListener('click', () => {
    renderHome();
    show('home');
  });

  $('reset-progress').addEventListener('click', () => {
    if (!confirm('Forget your answers and test date on this phone?')) return;
    store = { testDate: null, progress: {}, mocks: [] };
    save();
    renderHome();
    show('home');
  });

  document.addEventListener('keydown', (e) => {
    if (state.screen === 'drill' && !state.session?.locked && /^[1-4]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      const btn = $('drill-options').children[idx];
      if (btn) btn.click();
    }
  });
}

function init() {
  wire();
  renderHome();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  let seenBefore = false;
  try {
    seenBefore = localStorage.getItem(`${KEY}.seen`) === '1';
    localStorage.setItem(`${KEY}.seen`, '1');
  } catch {
    /* private mode: just show home */
  }

  if (!store.testDate && !seenBefore) {
    openSetup();
    return;
  }

  show('home');
}

init();
