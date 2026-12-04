import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreAssessments } from '../src/state.ts';

test('assessment progress restores pre- and post-test independently and defaults for older sessions', () => {
  const restored = restoreAssessments({
    pretest: { currentTask: 2, answers: ['arrow', '12'], draft: 'draft answer', calculation: 'k * q1 * q2 / r^2', vector: null, submitted: false },
    posttest: { currentTask: 6, answers: ['a', 'b', 'c', 'd', 'e', 'f'], draft: '', vector: null, submitted: true },
  });
  assert.deepEqual(restored.pretest, { currentTask: 2, answers: ['arrow', '12'], draft: 'draft answer', calculation: 'k * q1 * q2 / r^2', vector: null, submitted: false });
  assert.deepEqual(restored.posttest, { currentTask: 6, answers: ['a', 'b', 'c', 'd', 'e', 'f'], draft: '', calculation: '', vector: null, submitted: true });
  assert.deepEqual(restoreAssessments(undefined), {
    pretest: { currentTask: 0, answers: [], draft: '', calculation: '', vector: null, submitted: false },
    posttest: { currentTask: 0, answers: [], draft: '', calculation: '', vector: null, submitted: false },
  });
});
