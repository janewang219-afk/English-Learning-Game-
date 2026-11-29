import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_LEVELS, DEMO_THEMES } from '../src/lib/demo-data';
import questions from '../content/pep_grade3_first_term_question_bank.json';

test('all 150 textbook questions occur in exactly one five-question practice', () => {
  const ids = DEMO_LEVELS.flatMap(level => level.learningItemIds);
  assert.equal(DEMO_LEVELS.length, 30);
  assert.equal(new Set(ids).size, 150);
  assert.deepEqual([...ids].sort(), questions.map(q => q.id).sort());
  for (const level of DEMO_LEVELS) {
    assert.equal(level.learningItemIds.length, 5);
    const units = new Set(level.learningItemIds.map(id => questions.find(q => q.id === id)!.unit_no));
    assert.equal(units.size, 1);
  }
});
test('six textbook units have four practices each and final review has six', () => {
  assert.deepEqual(DEMO_THEMES.map(theme => theme.levelIds.length), [4, 4, 4, 4, 4, 4, 6]);
});
