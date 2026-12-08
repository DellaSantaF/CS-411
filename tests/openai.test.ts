import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openAIEvaluator, openAITutor } from '../server/ai/openai.ts';
import { physicsExcerpts } from '../server/ai/physics.ts';
import { providersFromEnvironment } from '../server/ai/providers.ts';
import { protectGuidance } from '../server/ai/guidance.ts';
import type { GuidanceContext } from '../server/ai/contracts.ts';

const context: GuidanceContext = { stage: 'formula', phase: 'exploration', target: 'slider-rho', drafts: { rho: 'I am unsure' }, outcomes: {}, parameters: { cl: .3, rho: 1.2, v: 8, area: .03 }, recentInteractions: [], elapsedMs: 60000, timeWithoutProgressMs: 60000, priorGuidance: [], checkedAnswers: [], condition: 'reactive', thinkingTime: 'balanced' };
function mock(value: unknown, status = 'completed') {
  const requests: Record<string, any>[] = [];
  const transport: typeof fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ id: 'resp_test', object: 'response', status, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: JSON.stringify(value), annotations: [] }] }] }), { headers: { 'content-type': 'application/json' } });
  };
  return { requests, options: { apiKey: 'test-key-never-sent', model: 'gpt-6-luna', physicsExcerpt: 'Reviewed test context', fetch: transport } };
}
test('Responses requests use requested model, low reasoning, bounded outputs, strict JSON, and no storage', async () => {
  const evaluator = mock({ accepted: false, diagnostics: ['Negates the required idea.'] });
  assert.equal((await openAIEvaluator(evaluator.options).evaluate({ field: 'cl', text: 'It does not change rotation.', revision: 1 })).accepted, false);
  const tutor = mock({ decision: 'help', target: 'slider-rho', message: 'Compare the lines before and after moving this slider. What changes?' });
  await openAITutor(tutor.options).assess(context, true);
  for (const request of [...evaluator.requests, ...tutor.requests]) {
    assert.equal(request.model, 'gpt-6-luna');
    assert.deepEqual(request.reasoning, { effort: 'low' });
    assert.equal(request.store, false);
    assert.ok(request.max_output_tokens <= 1000);
    assert.equal(request.text.format.strict, true);
    assert.equal('previous_response_id' in request, false);
  }
  assert.deepEqual(tutor.requests[0].text.format.schema.properties.target.enum, ['slider-rho']);
  assert.deepEqual(tutor.requests[0].text.format.schema.properties.decision.enum, ['help']);
  assert.match(tutor.requests[0].instructions, /move it and observe what changes/);
});
test('live tutor targets the unfinished treadmill explanation and prioritizes its draft', async () => {
  const draft = 'The path bends in the same direction as the treadmill.';
  const request = mock({ decision: 'help', target: 'explanation', message: 'Compare the path with the treadmill direction. Which way does it bend?' });
  const treadmillContext: GuidanceContext = { ...context, stage: 'treadmill', phase: 'exploration', target: 'explanation',
    drafts: { explanation: draft }, outcomes: { explanation: 'editable' }, condition: 'proactive' };
  await openAITutor(request.options).assess(treadmillContext, false);
  const body = JSON.parse(request.requests[0].input);
  assert.ok(request.requests[0].text.format.schema.properties.target.enum.includes('explanation'));
  assert.equal(body.context.drafts.explanation, draft);
  assert.match(request.requests[0].instructions, /unfinished draft for the selected target as primary evidence/);
  assert.match(request.requests[0].instructions, /reverses the path-versus-treadmill direction/);
});
test('live velocity rubric accepts air speed and guidance cannot reveal it for an unresolved slider', async () => {
  const request = mock({ accepted: true, diagnostics: [] });
  await openAIEvaluator(request.options).evaluate({ field: 'v', text: 'air speed', revision: 1 });
  const body = JSON.parse(request.requests[0].input);
  assert.equal(body.field, 'v');
  assert.match(body.rubric, /air speed/);
  assert.match(request.requests[0].instructions, /air speed is an accepted answer/);
  assert.match(request.requests[0].instructions, /distinguish forward motion or air speed from rotation/);

  const result = protectGuidance({ decision: 'help', target: 'slider-v', message: 'Think about air speed.' }, {
    ...context, target: 'slider-v', outcomes: { v: 'editable' },
  });
  assert.notEqual(result.message, 'Think about air speed.');
});
test('incomplete, malformed, out-of-scope and resolved-target replies are technical failures', async () => {
  for (const [value, status] of [[{ accepted: true, diagnostics: [] }, 'incomplete'], [{ accepted: 'yes', diagnostics: [] }, 'completed']] as const) {
    await assert.rejects(openAIEvaluator(mock(value, status).options).evaluate({ field: 'rho', text: 'air per volume', revision: 1 }));
  }
  await assert.rejects(openAITutor(mock({ decision: 'help', target: 'slider-area', message: 'Look here' }).options).assess(context, true));
  await assert.rejects(openAITutor(mock({ decision: 'help', target: 'slider-rho', message: 'Look here' }).options).assess({ ...context, outcomes: { rho: 'accepted' } }, false));
});
test('reactive guidance requires a nonblank hint while proactive assessments can wait', async () => {
  const wait = mock({ decision: 'wait', target: 'slider-rho', message: '' });
  await assert.rejects(openAITutor(wait.options).assess(context, true), /Invalid tutor result/);
  await assert.rejects(openAITutor(mock({ decision: 'help', target: 'slider-rho', message: '   ' }).options).assess(context, true), /Invalid tutor result/);
  assert.equal((await openAITutor(wait.options).assess({ ...context, condition: 'proactive' }, false)).decision, 'wait');
  assert.deepEqual(wait.requests[1].text.format.schema.properties.decision.enum, ['help', 'wait']);
});
test('provider errors are not automatically retried', async () => {
  let calls = 0;
  const options = mock({}).options;
  options.fetch = async () => { calls++; return new Response('{"error":{"message":"Rate limited"}}', { status: 429, headers: { 'content-type': 'application/json' } }); };
  await assert.rejects(openAIEvaluator(options).evaluate({ field: 'rho', text: 'air per volume', revision: 1 }));
  assert.equal(calls, 1);
});
test('physics excerpts exclude obsolete force-view controls', async () => {
  const excerpts = physicsExcerpts(await readFile(new URL('../magnus_effect_physics_reference.md', import.meta.url), 'utf8'));
  assert.match(excerpts.treadmill, /friction/);
  assert.match(excerpts.formula, /exactly four controls/);
  assert.doesNotMatch(excerpts.formula, /v_\{\\text\{ball\}\}/);
  assert.throws(() => physicsExcerpts('incomplete source'));
});
test('live activation fails without a key and development remains explicit', async t => {
  const previous = { mode: process.env.AI_MODE, key: process.env.OPENAI_API_KEY };
  t.after(() => {
    if (previous.mode === undefined) delete process.env.AI_MODE; else process.env.AI_MODE = previous.mode;
    if (previous.key === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous.key;
  });
  process.env.AI_MODE = 'live'; delete process.env.OPENAI_API_KEY;
  await assert.rejects(providersFromEnvironment(), /API key/);
  process.env.AI_MODE = 'invalid';
  await assert.rejects(providersFromEnvironment(), /AI_MODE/);
  process.env.AI_MODE = 'development'; process.env.OPENAI_API_KEY = 'unused-test-value';
  assert.equal((await providersFromEnvironment()).mode, 'development');
});
