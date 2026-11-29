import { regulatory } from './bank/regulatory.js';
import { professional } from './bank/professional.js';
import { safeguarding } from './bank/safeguarding.js';
import { equalities } from './bank/equalities.js';
import { MODULES, SOURCES } from './bank/sources.js';

const tag = (list, module) => list.map((q) => ({ ...q, module }));

export const QUESTIONS = [
  ...tag(regulatory, 'regulatory'),
  ...tag(professional, 'professional'),
  ...tag(safeguarding, 'safeguarding'),
  ...tag(equalities, 'equalities'),
];

export { MODULES, SOURCES };

export const MODULE_ORDER = ['regulatory', 'professional', 'safeguarding', 'equalities'];

/**
 * Structural checks on the bank. Returns a list of human-readable problems;
 * an empty list means the bank is sound.
 */
export function validateBank(bank = QUESTIONS) {
  const problems = [];
  const seen = new Set();

  bank.forEach((q, i) => {
    const where = q.id || `item ${i}`;
    if (!q.id) problems.push(`${where}: missing id`);
    if (seen.has(q.id)) problems.push(`${where}: duplicate id`);
    seen.add(q.id);

    if (!q.q || typeof q.q !== 'string') problems.push(`${where}: missing question text`);
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      problems.push(`${where}: needs exactly 4 options`);
    } else if (new Set(q.options).size !== 4) {
      problems.push(`${where}: duplicate options`);
    }
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) {
      problems.push(`${where}: answer must be an index 0 to 3`);
    }
    if (!q.explain) problems.push(`${where}: missing explanation`);
    if (!MODULES[q.module]) problems.push(`${where}: unknown module ${q.module}`);
    if (!SOURCES[q.source]) problems.push(`${where}: unknown source ${q.source}`);
    if (typeof q.key !== 'boolean') problems.push(`${where}: key must be true or false`);
  });

  return problems;
}
