import { QUESTIONS, MODULE_ORDER } from './questions.js';

export const PASS_PERCENT = 80;
export const MOCK_SIZE = 40;

/** Deterministic-friendly Fisher-Yates. Pass a rng for tests. */
export function shuffle(list, rng = Math.random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The authored bank leans heavily on one option position, so every question is
 * shuffled before it is shown. The answer index moves with its option text.
 */
export function prepareQuestion(question, rng = Math.random) {
  const order = shuffle(
    question.options.map((_, i) => i),
    rng,
  );
  return {
    ...question,
    options: order.map((i) => question.options[i]),
    answer: order.indexOf(question.answer),
  };
}

/**
 * A mock is one paper across all four modules, because that is how the day
 * works: one multiple-choice test covering four module areas.
 */
export function pickMock(bank = QUESTIONS, { size = MOCK_SIZE, rng = Math.random } = {}) {
  const perModule = Math.floor(size / MODULE_ORDER.length);
  const picked = [];

  MODULE_ORDER.forEach((module) => {
    const pool = shuffle(
      bank.filter((q) => q.module === module),
      rng,
    );
    picked.push(...pool.slice(0, perModule));
  });

  return shuffle(picked, rng);
}

/**
 * responses[i] is the chosen option index for questions[i], or null if skipped.
 *
 * Each module is marked as its own test, the way the real day works: it passes
 * at 80% and only if none of its own key questions went the wrong way. The
 * paper passes when every module passes.
 */
export function score(questions, responses) {
  const byModule = {};
  const keyWrong = [];
  let correct = 0;

  questions.forEach((q, i) => {
    const chosen = responses[i];
    const right = chosen === q.answer;
    if (right) correct += 1;

    if (!byModule[q.module]) byModule[q.module] = { correct: 0, total: 0, keyWrong: [] };
    const m = byModule[q.module];
    m.total += 1;
    if (right) m.correct += 1;
    else if (q.key) {
      keyWrong.push(q.id);
      m.keyWrong.push(q.id);
    }
  });

  const total = questions.length;
  const percent = total === 0 ? 0 : Math.round((correct / total) * 100);

  Object.values(byModule).forEach((m) => {
    m.percent = Math.round((m.correct / m.total) * 100);
    m.passed = m.correct / m.total >= PASS_PERCENT / 100 && m.keyWrong.length === 0;
  });

  const modules = Object.values(byModule);

  return {
    total,
    correct,
    percent,
    keyWrong,
    byModule,
    moduleCount: modules.length,
    passedModules: modules.filter((m) => m.passed).length,
    passed: modules.length > 0 && modules.every((m) => m.passed),
  };
}

/**
 * The five-week shape, counted backwards from the test date.
 * Stage 1 is the widest (anything more than four weeks out).
 */
export function planStage(daysLeft) {
  if (daysLeft > 27) return 1;
  if (daysLeft > 20) return 2;
  if (daysLeft > 13) return 3;
  if (daysLeft > 6) return 4;
  return 5;
}

export const PLAN = {
  1: { module: 'safeguarding', title: 'Safeguarding', note: 'The highest-yield module. Start here.' },
  2: { module: 'equalities', title: 'Equalities and disability', note: 'Finite, specific, and full of absolute rules.' },
  3: { module: 'regulatory', title: 'Regulatory framework', note: 'The hardest module. Give it the most sessions.' },
  4: { module: 'professional', title: 'Professional standards', note: 'Fares, service and the vehicle.' },
  5: { module: null, title: 'The workbook, twice', note: 'Read the council workbook cover to cover, then again.' },
};

export function daysBetween(from, to) {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86400000);
}

/**
 * Weak first: anything last answered wrongly, then anything never seen,
 * then the rest. Returns a fresh ordering, not a mutation.
 */
export function weakFirst(bank, progress = {}, rng = Math.random) {
  const wrong = [];
  const unseen = [];
  const rest = [];

  bank.forEach((q) => {
    const p = progress[q.id];
    if (!p) unseen.push(q);
    else if (p.last === 'wrong') wrong.push(q);
    else rest.push(q);
  });

  return [...shuffle(wrong, rng), ...shuffle(unseen, rng), ...shuffle(rest, rng)];
}

export function accuracy(progress = {}) {
  const ids = Object.keys(progress);
  if (ids.length === 0) return { seen: 0, percent: 0 };
  const right = ids.filter((id) => progress[id].last === 'right').length;
  return { seen: ids.length, percent: Math.round((right / ids.length) * 100) };
}
