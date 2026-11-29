import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, MODULES, SOURCES, MODULE_ORDER, validateBank } from '../src/questions.js';

test('the bank is structurally sound', () => {
  assert.deepEqual(validateBank(QUESTIONS), []);
});

test('the bank is large enough to be useful', () => {
  assert.ok(QUESTIONS.length >= 120, `only ${QUESTIONS.length} questions`);
});

test('every module carries its weight', () => {
  for (const module of MODULE_ORDER) {
    const count = QUESTIONS.filter((q) => q.module === module).length;
    assert.ok(count >= 25, `${module} has only ${count}`);
  }
});

test('there are enough key questions to be a real trap', () => {
  const keys = QUESTIONS.filter((q) => q.key);
  assert.ok(keys.length >= 8, `only ${keys.length} key questions`);
});

test('ids are unique across the whole bank', () => {
  const ids = QUESTIONS.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('every source is a real citation with a URL', () => {
  for (const [key, source] of Object.entries(SOURCES)) {
    assert.ok(source.label, `${key} has no label`);
    assert.match(source.url, /^https:\/\//, `${key} has no https url`);
  }
});

test('every module has a name and a blurb', () => {
  for (const module of MODULE_ORDER) {
    assert.ok(MODULES[module].name);
    assert.ok(MODULES[module].blurb);
  }
});

test('the validator catches a broken question', () => {
  const broken = [
    { id: 'x-1', module: 'regulatory', q: 'Broken?', options: ['a', 'b'], answer: 9, source: 'NOPE', key: 'yes' },
  ];
  const problems = validateBank(broken);
  assert.ok(problems.some((p) => p.includes('4 options')));
  assert.ok(problems.some((p) => p.includes('answer must be')));
  assert.ok(problems.some((p) => p.includes('unknown module') || p.includes('unknown source')));
  assert.ok(problems.some((p) => p.includes('key must be')));
});

test('no question repeats an option inside itself', () => {
  for (const q of QUESTIONS) {
    assert.equal(new Set(q.options).size, q.options.length, `${q.id} repeats an option`);
  }
});
