import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shuffle,
  pickMock,
  score,
  planStage,
  daysBetween,
  weakFirst,
  accuracy,
  prepareQuestion,
  PASS_PERCENT,
  MOCK_SIZE,
} from '../src/quiz.js';
import { QUESTIONS, MODULE_ORDER } from '../src/questions.js';

const seeded = (seed = 1) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const q = (id, module, answer, key = false) => ({
  id,
  module,
  answer,
  key,
  q: `Question ${id}?`,
  options: ['a', 'b', 'c', 'd'],
  explain: 'because',
  source: 'POLICY',
});

test('shuffle returns a permutation and leaves the input alone', () => {
  const input = [1, 2, 3, 4, 5];
  const out = shuffle(input, seeded(7));
  assert.deepEqual(input, [1, 2, 3, 4, 5]);
  assert.deepEqual(out.slice().sort(), input.slice().sort());
});

test('a mock is the right size and covers every module evenly', () => {
  const mock = pickMock(QUESTIONS, { size: MOCK_SIZE, rng: seeded(3) });
  assert.equal(mock.length, MOCK_SIZE);
  assert.equal(new Set(mock.map((x) => x.id)).size, MOCK_SIZE);
  for (const module of MODULE_ORDER) {
    assert.equal(mock.filter((x) => x.module === module).length, MOCK_SIZE / MODULE_ORDER.length);
  }
});

test('a perfect paper passes', () => {
  const questions = [q('a', 'regulatory', 1), q('b', 'safeguarding', 2)];
  const result = score(questions, [1, 2]);
  assert.equal(result.percent, 100);
  assert.equal(result.passed, true);
  assert.deepEqual(result.keyWrong, []);
});

test('a high score still fails if one key question is wrong', () => {
  const questions = [
    q('a', 'regulatory', 1, true),
    q('b', 'safeguarding', 2),
    q('c', 'equalities', 0),
    q('d', 'professional', 3),
    q('e', 'professional', 1),
  ];
  const result = score(questions, [0, 2, 0, 3, 1]); // 80%, but key 'a' wrong
  assert.equal(result.percent, 80);
  assert.deepEqual(result.keyWrong, ['a']);
  assert.equal(result.passed, false);
});

test('exactly the pass mark passes, one below fails', () => {
  const five = (right) => {
    const questions = [1, 2, 3, 4, 5].map((n) => q(`q${n}`, 'regulatory', 0));
    const responses = questions.map((_, i) => (i < right ? 0 : 1));
    return score(questions, responses);
  };
  assert.equal(five(4).percent, PASS_PERCENT);
  assert.equal(five(4).passed, true);
  assert.equal(five(3).percent, 60);
  assert.equal(five(3).passed, false);
});

test('a paper above the pass mark still fails if one module is below it', () => {
  // 8/10 in three modules and 5/10 in the fourth: 29/40 is 73% overall, but
  // the point is the module rule, so use 9/10, 9/10, 9/10 and 5/10 = 80%.
  const questions = [];
  const responses = [];
  ['regulatory', 'professional', 'safeguarding'].forEach((module) => {
    for (let i = 0; i < 10; i++) {
      questions.push(q(`${module}-${i}`, module, 0));
      responses.push(i < 9 ? 0 : 1);
    }
  });
  for (let i = 0; i < 10; i++) {
    questions.push(q(`equalities-${i}`, 'equalities', 0));
    responses.push(i < 5 ? 0 : 1);
  }

  const result = score(questions, responses);
  assert.equal(result.percent, 80);
  assert.equal(result.keyWrong.length, 0);
  assert.equal(result.byModule.equalities.percent, 50);
  assert.equal(result.passed, false, 'one weak module fails the paper');
});

test('showing a question moves the answer with its option text', () => {
  const original = q('a', 'regulatory', 2);
  const rightText = original.options[2];
  const positions = new Set();

  for (let seed = 1; seed <= 30; seed++) {
    const shown = prepareQuestion(original, seeded(seed));
    assert.deepEqual(shown.options.slice().sort(), ['a', 'b', 'c', 'd']);
    assert.equal(shown.options[shown.answer], rightText, 'the answer index follows the text');
    positions.add(shown.answer);
  }

  assert.ok(positions.size > 1, 'the right answer is not always in the same place');
});

test('skipped questions count as wrong', () => {
  const questions = [q('a', 'regulatory', 1), q('b', 'regulatory', 1)];
  const result = score(questions, [1, null]);
  assert.equal(result.correct, 1);
  assert.equal(result.percent, 50);
});

test('the result breaks down by module', () => {
  const questions = [
    q('a', 'regulatory', 1),
    q('b', 'regulatory', 1),
    q('c', 'safeguarding', 1),
  ];
  const result = score(questions, [1, 0, 1]);
  assert.deepEqual(result.byModule.regulatory, {
    correct: 1,
    total: 2,
    percent: 50,
    keyWrong: [],
    passed: false,
  });
  assert.deepEqual(result.byModule.safeguarding, {
    correct: 1,
    total: 1,
    percent: 100,
    keyWrong: [],
    passed: true,
  });
  assert.equal(result.passedModules, 1);
  assert.equal(result.moduleCount, 2);
});

test('a key miss fails only its own module', () => {
  const questions = [
    q('reg-key', 'regulatory', 0, true),
    q('reg-2', 'regulatory', 0),
    q('saf-1', 'safeguarding', 0),
  ];
  const result = score(questions, [1, 0, 0]);
  assert.equal(result.percent, 67);
  assert.deepEqual(result.byModule.regulatory.keyWrong, ['reg-key']);
  assert.equal(result.byModule.regulatory.passed, false);
  assert.equal(result.byModule.safeguarding.passed, true);
  assert.equal(result.passedModules, 1);
  assert.equal(result.passed, false);
});

test('an empty paper does not explode', () => {
  const result = score([], []);
  assert.equal(result.total, 0);
  assert.equal(result.percent, 0);
  assert.equal(result.passed, false);
});

test('the plan counts backwards from the test date', () => {
  assert.equal(planStage(60), 1);
  assert.equal(planStage(28), 1);
  assert.equal(planStage(27), 2);
  assert.equal(planStage(21), 2);
  assert.equal(planStage(20), 3);
  assert.equal(planStage(14), 3);
  assert.equal(planStage(13), 4);
  assert.equal(planStage(7), 4);
  assert.equal(planStage(6), 5);
  assert.equal(planStage(0), 5);
});

test('daysBetween ignores the time of day', () => {
  const morning = new Date(2026, 0, 1, 7, 30);
  const evening = new Date(2026, 0, 8, 22, 15);
  assert.equal(daysBetween(morning, evening), 7);
});

test('weak questions come first, then unseen, then the rest', () => {
  const bank = [q('a', 'regulatory', 0), q('b', 'regulatory', 0), q('c', 'regulatory', 0), q('d', 'regulatory', 0)];
  const progress = {
    a: { last: 'right' },
    b: { last: 'wrong' },
  };
  const ordered = weakFirst(bank, progress, seeded(11));
  assert.equal(ordered[0].id, 'b', 'the wrong one leads');
  assert.deepEqual(
    ordered.map((x) => x.id).sort(),
    ['a', 'b', 'c', 'd'],
    'nothing is lost',
  );
});

test('accuracy counts what was last answered right', () => {
  assert.deepEqual(accuracy({}), { seen: 0, percent: 0 });
  assert.deepEqual(accuracy({ a: { last: 'right' }, b: { last: 'wrong' } }), { seen: 2, percent: 50 });
});
