import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { BlobsServer } from '@netlify/blobs/server';
import { createActivityHandler } from '../server/activity.ts';
import { blobStorage, memoryStorage } from '../server/storage.ts';
import type { Storage } from '../server/storage.ts';
import { csv, eventColumns, sessionColumns } from '../src/shared/research-csv.ts';
import type { Providers } from '../server/ai/providers.ts';
import type { GuidanceContext } from '../server/ai/contracts.ts';
import { requestQueue } from '../src/request-queue.ts';

const secret = 'test-only-researcher-password';
const mapping = [
  { key: '00427', condition: 'reactive' },
  { key: '93165', condition: 'proactive' },
];
const snapshot = { stage: 'formula', phase: 'exploration', target: 'formula-scene', drafts: {}, outcomes: {}, parameters: {}, recentInteractions: [], elapsedMs: 100000, timeWithoutProgressMs: 100000 };
const mock = (contexts: GuidanceContext[] = []): Providers => ({
  mode: 'live', evaluator: () => ({ async evaluate() { return { accepted: false, diagnostics: ['PRIVATE_DIAGNOSTIC'], feedback: 'What is moving?' }; } }),
  tutor: () => ({ async assess(context, requested) {
    contexts.push(context);
    return requested
      ? { decision: 'help', target: context.target, message: 'Move this slider and watch the lines. How does that compare with what you saw using the first slider?' }
      : { decision: 'wait', target: context.target, message: '' };
  } }),
});
async function fixture(storage: Storage, providers = mock(), cap = 2) {
  // Deliberately construct a fresh handler for EVERY request, as separate functions do.
  return async (path: string, token = '', data?: unknown) => {
    const handler = await createActivityHandler({ storage, providers, developerEnabled: false, adminSecret: secret, maxLiveCalls: cap });
    return handler(new Request(`http://activity.test/api/${path}`, { method: data === undefined ? 'GET' : 'POST', headers: { authorization: `Bearer ${token}` }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) }));
  };
}

test('Blobs adapter persists fresh-instance authentication, isolated overlapping participants, context and exports', async t => {
  const root = resolve('test-results'); await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'blobs-'));
  const emulator = new BlobsServer({ directory, token: 'emulator-only', logger: () => {} });
  const { port } = await emulator.start();
  t.after(async () => { await emulator.stop(); assert.ok(resolve(directory).startsWith(root + sep)); await rm(directory, { recursive: true }); });
  const options = { apiURL: `http://127.0.0.1:${port}`, edgeURL: `http://127.0.0.1:${port}`, uncachedEdgeURL: `http://127.0.0.1:${port}`, siteID: 'local-fixture', token: 'emulator-only' };
  const contexts: GuidanceContext[] = [];
  const call = async (path: string, token = '', data?: unknown) => (await fixture(blobStorage(options), mock(contexts)))(path, token, data);
  assert.equal((await call('admin/import', '', { participants: mapping })).status, 401);
  assert.equal((await call('admin/import', secret, { participants: mapping })).status, 200);
  assert.equal((await call('admin/import', secret, { participants: mapping.map(p => ({ condition: p.condition, key: p.key })) })).status, 200);
  assert.equal((await call('admin/import', secret, { participants: [{ ...mapping[0], condition: 'proactive' }] })).status, 409);
  assert.equal((await call('session', '', { key: 'DEMO-R7K2' })).status, 400);
  // The SDK emulator checks file existence before writing and does not emulate atomic concurrent creates.
  // Exercise real SDK conditional rejection here; overlapping starts are checked against atomic storage below.
  const [r, p] = await Promise.all(['00427', '93165'].map(async key => (await call('session', '', { key, condition: 'ignored' })).json()));
  assert.equal((await call('admin/import', secret, { participants: mapping })).status, 200);
  assert.notEqual(r.session.sessionId, p.session.sessionId);
  assert.equal(r.session.condition, 'reactive'); assert.equal(p.session.condition, 'proactive');
  assert.equal(r.session.participantKey, '00427'); assert.equal(p.session.participantKey, '93165');
  assert.equal(r.session.developerEnabled, false); assert.equal(p.session.developerEnabled, false);
  assert.equal((await call('session', '', { key: '00427' })).status, 409);
  const restoredSession = await call('session', r.token);
  assert.equal(restoredSession.status, 200);
  assert.equal((await restoredSession.json()).developerEnabled, false);
  assert.equal((await call('session', `${r.session.sessionId}.wrong-secret`)).status, 401);
  assert.equal((await call('admin/events.csv', r.token)).status, 401);
  assert.equal((await call('developer', r.token)).status, 404);
  const text = '=HYPERLINK("bad"),\nsecond line';
  const responses = await Promise.all([
    call('evaluate', r.token, { field: 'rho', text, revision: 1 }),
    call('evaluate', p.token, { field: 'cl', text: 'P answer', revision: 1 }),
  ]);
  for (const response of responses) { assert.equal(response.status, 200); assert.equal((await response.text()).includes('PRIVATE_DIAGNOSTIC'), false); }
  await call('evaluate', r.token, { field: 'rho', text, revision: 2 }); // cached, free
  const help = await call('tutor', r.token, { requested: true, context: {
    ...snapshot, target: 'slider-rho', drafts: { rho: 'Something about the lines' }, exploredControls: ['slider-cl'],
  } });
  assert.equal(help.status, 200);
  assert.deepEqual(await help.json(), {
    decision: 'help', target: 'slider-rho',
    message: 'Move this slider and watch the lines. How does that compare with what you saw using the first slider?',
  });
  assert.deepEqual(contexts[0].exploredControls, ['slider-cl']);
  assert.equal(contexts[0].drafts.rho, 'Something about the lines');
  assert.equal((await blobStorage(options).get<any>('sessions', r.session.sessionId)).calls, 2);
  const wait = await call('tutor', p.token, { requested: false, context: { ...snapshot, drafts: { cl: 'P answer' } } });
  assert.equal(wait.status, 200);
  assert.equal((await wait.json()).decision, 'wait');
  assert.equal(contexts[1].checkedAnswers[0].text, 'P answer');
  assert.equal(JSON.stringify(contexts[1]).includes('HYPERLINK'), false);
  const stored = await blobStorage(options).get<any>('sessions', p.session.sessionId);
  assert.equal(stored.calls, 2); assert.equal(stored.limitReached, true); assert.ok(stored.limitReachedAt);
  assert.equal(await blobStorage(options).get('sessions', p.token), null, 'raw bearer tokens are not lookup keys');
  assert.equal((await call('evaluate', p.token, { field: 'v', text: 'new', revision: 1 })).status, 429);
  const sessions = await (await call('admin/sessions.csv', secret)).text();
  assert.equal((await (await call('admin/sessions', secret)).json()).length, 2);
  const events = (await Promise.all([r, p].map(async s => (await call(`admin/events.csv?session_id=${s.session.sessionId}`, secret)).text()))).join('');
  assert.ok(sessions.startsWith(csv(sessionColumns, []).slice(1)));
  assert.ok(sessions.includes('"00427","reactive","false","2"'), 'incomplete attempt exported with its call count');
  assert.ok(events.includes('guidance_considered'));
  assert.ok(!events.includes('ai_call_reserved') && !events.includes('tutor_wait') && !events.includes('evaluation_result'));
  assert.ok(events.includes("'=HYPERLINK")); assert.ok(events.includes('""bad""')); assert.ok(events.includes('\nsecond line'));
  assert.equal((sessions + events).includes(r.token), false); assert.equal(events.includes('PRIVATE_DIAGNOSTIC'), false);
  const records = await blobStorage(options).list<any>('events');
  assert.equal(new Set(records.map(e => e.event_id)).size, records.length);
});

test('pre- and post-test answers are saved as distinct events within the authenticated activity session', async () => {
  const storage = memoryStorage();
  const call = await fixture(storage);
  await call('admin/import', secret, { participants: mapping });
  const session = await (await call('session', '', { key: '00427' })).json();
  const summary = async () => (await (await call('admin/sessions', secret)).json())[0];
  assert.equal((await summary()).completed, false);
  assert.equal((await call(`admin/assessment?session_id=${session.session.sessionId}&phase=pretest`, secret)).status, 409);
  const pretestAnswers = [
    'Arrow placed from (200, 150) to (280, 150)',
    'Final answer: 1.0\nCalculation: Coulomb formula',
    'The spinning sphere curves.',
    'Density, speed, area, spin',
    '100',
    '0.5x',
  ];
  await call('record', session.token, { stage: 'pretest' });
  const firstAnswer = { event_id: randomUUID(), event_type: 'assessment_answer', target: 'task_1', value: pretestAnswers[0] };
  assert.deepEqual(await (await call('event', session.token, firstAnswer)).json(), { saved: true, duplicate: false });
  const beforeSubmission = await (await call('admin/events?session_id=00427', secret)).json();
  const confirmed = beforeSubmission.find((row: any) => row.event_type === 'assessment_answer');
  assert.equal(confirmed.value, pretestAnswers[0]);
  assert.equal((await call('event', session.token, { ...firstAnswer, event_id: randomUUID(), target: 'task_2', value: 'incomplete working' })).status, 200);
  assert.equal((await call('assessment', '', { phase: 'pretest', answers: pretestAnswers })).status, 401);
  assert.equal((await call('assessment', session.token, { phase: 'pretest', answers: pretestAnswers.slice(1) })).status, 400);
  assert.deepEqual(await (await call('assessment', session.token, { phase: 'pretest', answers: pretestAnswers })).json(), { saved: true, phase: 'pretest' });
  assert.deepEqual(await (await call('assessment', session.token, { phase: 'pretest', answers: pretestAnswers })).json(), { saved: true, phase: 'pretest' }, 'a retry of the same completed assessment is idempotent');
  const ungraded = (await (await call('admin/sessions.csv', secret)).text()).split('\r\n')[1].split(',');
  assert.ok(ungraded.slice(4, 16).every(cell => cell === '""'));
  assert.equal((await call('admin/assessment', '', { session_id: session.session.sessionId, phase: 'pretest', scores: [2, 2, 3, 4, 2, 3] })).status, 401);
  assert.equal((await call('admin/assessment', secret, { session_id: session.session.sessionId, phase: 'pretest', scores: [2, 2, 3, 4, 2, 4] })).status, 400, 'scores cannot exceed a question maximum');
  assert.deepEqual(await (await call('admin/assessment', secret, { session_id: session.session.sessionId, phase: 'pretest', scores: [2, 2, 3, 4, 2, 3] })).json(),
    { saved: true, phase: 'pretest', total: 16, maximum: 16 });
  assert.deepEqual(await (await call('admin/assessment', secret, { session_id: session.session.sessionId, phase: 'pretest', scores: [1, 2, 3, 4, 2, 3] })).json(),
    { saved: true, phase: 'pretest', total: 15, maximum: 16 }, 'a researcher can revise a saved grade');
  const pretestGrade = await (await call(`admin/assessment?session_id=${session.session.sessionId}&phase=pretest`, secret)).json();
  assert.deepEqual(pretestGrade.answers, pretestAnswers);
  assert.deepEqual(pretestGrade.scores, [1, 2, 3, 4, 2, 3]);
  assert.equal(typeof pretestGrade.gradedAt, 'string');
  const participantSession = await (await call('session', session.token)).json();
  assert.equal(JSON.stringify(participantSession).includes('assessmentGrades'), false, 'scores are not exposed through the participant session API');

  for (const stage of ['treadmill', 'introduction', 'formula', 'posttest']) {
    assert.equal((await call('record', session.token, { stage })).status, 200);
  }
  assert.equal((await summary()).completed, false, 'entering post-test is not completion');
  const posttestAnswers = pretestAnswers.map((answer, index) => `Post-test ${index + 1}: ${answer}`);
  assert.deepEqual(await (await call('assessment', session.token, { phase: 'posttest', answers: posttestAnswers })).json(), { saved: true, phase: 'posttest' });
  assert.equal((await summary()).completed, true);
  assert.equal((await summary()).pretest_submitted, true);
  assert.equal((await summary()).posttest_submitted, true);
  assert.deepEqual(await (await call('admin/assessment', secret, { session_id: session.session.sessionId, phase: 'posttest', scores: [0, 1, 2, 3, 1, 2] })).json(),
    { saved: true, phase: 'posttest', total: 9, maximum: 16 });
  assert.equal((await call('session', '', { key: '00427' })).status, 409);
  assert.equal((await call('session', session.token)).status, 200, 'completed participation remains readable on reload');

  const ratings = [1, 2, 3, 4, 5, 6, 7, 1];
  const comments = ['I had heard of it.', 'The ball trajectory.', 'It helped me look at the spin.', 'I mostly used speed.', 'I liked the simulations.', ''];
  const questionnaire = { answers: ratings, qualitativeAnswers: comments };
  assert.equal((await call('record', session.token, { stage: 'evaluation' })).status, 200);
  assert.equal((await call('evaluation', session.token, { ...questionnaire, answers: ratings.slice(1) })).status, 400);
  assert.equal((await call('evaluation', session.token, { answers: ratings })).status, 400);
  assert.equal((await call('evaluation', session.token, { ...questionnaire, qualitativeAnswers: ['  ', ...comments.slice(1)] })).status, 400);
  assert.equal((await call('evaluation', session.token, questionnaire)).status, 200);
  assert.equal((await call('evaluation', session.token, questionnaire)).status, 200);
  assert.equal((await call('evaluation', session.token, { ...questionnaire, qualitativeAnswers: [...comments.slice(0, 5), 'Different comment'] })).status, 409);

  const records = await storage.list<any>('events', `${session.session.sessionId}/`);
  const answerRecords = records.filter(record => record.event_type === 'assessment_answer');
  const ratingsRecords = records.filter(record => record.event_type === 'evaluation_answer');
  const qualitativeRecords = records.filter(record => record.event_type === 'qualitative_answer');
  assert.equal(qualitativeRecords.length, 5);
  assert.equal(qualitativeRecords.find(record => record.target === 'q3').text, comments[2]);
  assert.ok(qualitativeRecords.every(record => record.stage === 'evaluation' && record.condition === 'reactive'));
  assert.equal(ratingsRecords.length, 8);
  assert.equal(ratingsRecords.find(record => record.target === 'item_7').text, '7');
  assert.ok(ratingsRecords.every(record => record.stage === 'evaluation' && record.condition === 'reactive'));
  assert.equal(answerRecords.length, 12);
  assert.deepEqual(new Set(answerRecords.map(record => record.stage)), new Set(['pretest', 'posttest']));
  const firstRecord = answerRecords.find(record => record.stage === 'pretest' && record.target === 'task_1');
  assert.equal(firstRecord.value, pretestAnswers[0]);
  assert.equal(firstRecord.server_time, confirmed.server_time, 'final submission preserves confirmation time');
  assert.equal(answerRecords.find(record => record.stage === 'pretest' && record.target === 'task_2').value, pretestAnswers[1]);
  assert.equal(answerRecords.find(record => record.stage === 'posttest' && record.target === 'task_6').value, posttestAnswers[5]);
  assert.ok(answerRecords.every(record => record.participant_key === session.session.participantKey
    && record.session_id === session.session.sessionId && record.condition === 'reactive'));
  const exported = await (await call(`admin/events.csv?session_id=${session.session.sessionId}`, secret)).text();
  assert.ok(exported.includes('assessment_answer'));
  assert.equal(exported.match(/"assessment_answer"/g)?.length, 12);
  assert.ok(!exported.includes('assessment_task_submitted'));
  assert.ok(exported.includes('"pretest","task_1"'));
  assert.ok(exported.includes('"posttest","task_6"'));
  assert.ok(!exported.includes('assessment_score'));
  assert.equal(records.filter(record => record.event_type === 'session_ended').length, 1);
  assert.ok(exported.includes('qualitative_answer') && exported.includes(comments[2]));
  assert.ok(exported.includes(session.session.participantKey));
  assert.ok(exported.includes(session.session.sessionId));

  const proactive = await (await call('session', '', { key: '93165' })).json();
  assert.equal((await call('assessment', proactive.token, { phase: 'pretest', answers: pretestAnswers })).status, 200);
  assert.equal((await call('record', proactive.token, { stage: 'posttest' })).status, 200);
  assert.equal((await call('assessment', proactive.token, { phase: 'posttest', answers: posttestAnswers })).status, 200);
  assert.equal((await call('record', proactive.token, { stage: 'evaluation' })).status, 200);
  const optionalComment = 'No additional comments.';
  assert.equal((await call('evaluation', proactive.token, { ...questionnaire, qualitativeAnswers: [...comments.slice(0, 5), optionalComment] })).status, 200);
  const proactiveRecords = await storage.list<any>('events', `${proactive.session.sessionId}/`);
  const optionalRecord = proactiveRecords.find(record => record.event_type === 'qualitative_answer' && record.target === 'q6');
  assert.equal(optionalRecord?.text, optionalComment);
  assert.equal(optionalRecord?.condition, 'proactive');
  const summaryCsv = (await (await call('admin/sessions.csv', secret)).text()).split('\r\n');
  assert.equal(summaryCsv.filter(Boolean).length, 3);
  const reactiveRow = summaryCsv[1].split(',').map(cell => cell.slice(1, -1));
  assert.deepEqual(reactiveRow.slice(0, 16), ['00427', 'reactive', 'true', '0', '1', '2', '3', '4', '2', '3', '0', '1', '2', '3', '1', '2']);
  assert.deepEqual(reactiveRow.slice(16, 24), ratings.map(String));
  assert.deepEqual(reactiveRow.slice(-6), comments);
  assert.ok(summaryCsv[2].endsWith(`"${optionalComment}"`));
});

test('interaction events are authenticated, validated, idempotent, and included in chronological research exports', async () => {
  const storage = memoryStorage();
  const providers: Providers = {
    ...mock(),
    tutor: () => ({ async assess(context) { return { decision: 'help', target: context.target, message: 'Compare two settings.' }; } }),
  };
  const call = await fixture(storage, providers);
  await call('admin/import', secret, { participants: mapping });
  const session = await (await call('session', '', { key: '00427' })).json();
  const focusEvents = ['tab_focus_lost', 'tab_focus_gained'].map(event_type => ({ event_id: randomUUID(), event_type, target: 'tab' }));
  assert.equal((await call('event', session.token, { events: focusEvents })).status, 200);
  await call('record', session.token, { stage: 'treadmill' });
  await call('record', session.token, { stage: 'treadmill' });

  const guidanceId = randomUUID();
  const guidanceContext = {
    ...snapshot, stage: 'treadmill', phase: 'exploration', target: 'treadmill-direction',
    parameters: { cl: 0.3, rho: 1.2, v: 8, area: 0.03 },
    treadmill: { controls: { beltSpeed: 8, direction: 1 }, observedRun: { beltSpeed: 8, direction: 1 } },
  };
  assert.equal((await call('tutor', session.token, { requested: true, guidance_id: guidanceId, context: guidanceContext })).status, 200);
  const prediction = { event_id: randomUUID(), event_type: 'prediction_selected', target: 'prediction', value: 'Right' };
  assert.equal((await call('event', '', prediction)).status, 401);
  assert.deepEqual(await (await call('event', session.token, prediction)).json(), { saved: true, duplicate: false });
  assert.deepEqual(await (await call('event', session.token, prediction)).json(), { saved: true, duplicate: true });
  assert.equal((await call('event', session.token, { ...prediction, value: 'Left' })).status, 409, 'an event ID cannot be reused for a different action');
  assert.equal((await call('event', session.token, { ...prediction, event_id: randomUUID(), value: 'Maybe' })).status, 400);
  assert.equal((await call('event', session.token, {
    event_id: randomUUID(), event_type: 'slider_released', target: 'treadmill-speed', value: '6.3',
  })).status, 400);

  const run = { event_id: randomUUID(), event_type: 'treadmill_run', target: 'drop-ball', result: 'initial', value: JSON.stringify({ belt_speed: 8, direction: 1 }) };
  assert.deepEqual(await (await call('event', session.token, run)).json(), { saved: true, duplicate: false });
  const controls = [
    ...['left', 'left'].map(value => ({ event_id: randomUUID(), event_type: 'exploration_change', target: 'treadmill-direction', value })),
    { ...run, event_id: randomUUID(), target: 'run-again', result: 'repeat' },
    { event_id: randomUUID(), event_type: 'slider_released', target: 'treadmill-speed', value: '8.5' },
  ];
  assert.equal((await call('event', session.token, { events: controls })).status, 200);
  assert.equal((await call('event', session.token, { events: controls })).status, 200);
  const shown = { event_id: randomUUID(), event_type: 'guidance_displayed', target: 'treadmill-speed', value: guidanceId };
  assert.deepEqual(await (await call('event', session.token, shown)).json(), { saved: true, duplicate: false });
  const dismissed = { event_id: randomUUID(), event_type: 'guidance_dismissed', target: 'treadmill-speed', value: guidanceId, result: 'participant_dismissed', duration_ms: 1_200 };
  assert.deepEqual(await (await call('event', session.token, dismissed)).json(), { saved: true, duplicate: false });
  const secondGuidance = randomUUID();
  assert.equal((await call('event', session.token, { events: [
    { ...shown, event_id: randomUUID(), value: secondGuidance },
    { ...dismissed, event_id: randomUUID(), value: secondGuidance, duration_ms: 1_201 },
    { event_id: randomUUID(), event_type: 'task_timing', target: 'prediction', result: 'completed', duration_ms: 3365 },
    { event_id: randomUUID(), event_type: 'task_timing', target: 'explanation', result: 'completed', duration_ms: 5028 },
  ] })).status, 200);
  await call('record', session.token, { stage: 'formula' });
  const discovered = { event_id: randomUUID(), event_type: 'learning_outcome', target: 'cl', result: 'discovered', duration_ms: 42_500 };
  assert.deepEqual(await (await call('event', session.token, discovered)).json(), { saved: true, duplicate: false });
  const revealed = { event_id: randomUUID(), event_type: 'example_revealed', target: 'rho', result: 'timed_example', duration_ms: 180_000 };
  assert.deepEqual(await (await call('event', session.token, revealed)).json(), { saved: true, duplicate: false });
  const timing = { event_id: randomUUID(), event_type: 'task_timing', target: 'formula', result: 'checkpoint', duration_ms: 30_000 };
  assert.deepEqual(await (await call('event', session.token, timing)).json(), { saved: true, duplicate: false });
  assert.equal((await call('event', session.token, { ...timing, event_id: randomUUID(), result: 'completed', duration_ms: 36_420 })).status, 200);
  assert.equal((await call('event', session.token, {
    ...discovered, event_id: randomUUID(), duration_ms: -1,
  })).status, 400);

  const rows = await storage.list<any>('events', `${session.session.sessionId}/`);
  const interactions = rows.filter(row => ['prediction_selected', 'treadmill_run', 'learning_outcome'].includes(row.event_type));
  assert.equal(interactions.length, 4);
  assert.equal(interactions.find(row => row.event_type === 'learning_outcome').duration_ms, 42_500);
  const guidanceEvents = rows.filter(row => ['guidance_displayed', 'guidance_dismissed'].includes(row.event_type));
  assert.equal(guidanceEvents.length, 4);
  assert.equal(guidanceEvents.filter(row => row.value === guidanceId).length, 2);
  assert.ok(rows.some(row => row.event_type === 'tutor_help' && row.details.includes(`guidance_id=${guidanceId}`)));
  assert.ok(interactions.every(row => row.participant_key === '00427' && row.session_id === session.session.sessionId));
  const exported = await (await call(`admin/events.csv?session_id=${session.session.sessionId}`, secret)).text();
  assert.ok(exported.startsWith(csv(eventColumns, []).slice(1)));
  assert.ok(exported.includes('"treadmill_run","treadmill","drop-ball","{""belt_speed"":8,""direction"":1}"'));
  assert.ok(exported.includes('"slider_released","treadmill","treadmill-speed","8.5"'));
  const exportedRows = await (await call(`admin/events?session_id=${session.session.sessionId}`, secret)).json();
  assert.deepEqual(exportedRows.slice(0, 4).map((row: any) => [row.event_type, row.stage]),
    [['session_started', ''], ['tab_focus_lost', ''], ['tab_focus_gained', ''], ['stage_entered', 'treadmill']]);
  assert.equal(exportedRows.filter((row: any) => row.event_type === 'stage_entered').length, 2);
  assert.deepEqual(JSON.parse(exportedRows.find((row: any) => row.event_type === 'guidance_dismissed').value),
    { guidance_id: guidanceId, reason: 'participant_dismissed', duration_ms: 1200 });
  const summary = (await (await call('admin/sessions.csv', secret)).text()).split('\r\n')[1].split(',');
  assert.equal(summary[sessionColumns.indexOf('simulation_control_interactions')], '"4"');
  assert.equal(summary[sessionColumns.indexOf('mean_guidance_display_ms')], '"1201"');
  assert.equal(summary[sessionColumns.indexOf('prediction_time_ms')], '"3365"');
  assert.equal(summary[sessionColumns.indexOf('explanation_time_ms')], '"5028"');
  assert.equal(summary[sessionColumns.indexOf('formula_time_ms')], '"36420"');
  assert.deepEqual(await (await call('admin/session-research', secret)).json(), ['00427']);
  const researchRow = await (await call('admin/session-research?session_id=00427', secret)).json();
  assert.equal(researchRow.simulation_control_interactions, 4);
  assert.equal(researchRow.mean_guidance_display_ms, 1201);
  assert.equal(researchRow.formula_time_ms, 36_420);
});

test('research event persistence failures are reported without stopping participation', async () => {
  const backing = memoryStorage();
  const storage: Storage = {
    get: (namespace, key) => backing.get(namespace, key),
    put: (namespace, key, value) => backing.put(namespace, key, value),
    async create(namespace, key, value) {
      if (namespace === 'events' && value && typeof value === 'object' && 'event_type' in value
        && value.event_type === 'prediction_selected') throw new Error('test storage failure');
      return backing.create(namespace, key, value);
    },
    list: (namespace, prefix) => backing.list(namespace, prefix),
  };
  const call = await fixture(storage);
  await call('admin/import', secret, { participants: mapping });
  const session = await (await call('session', '', { key: '00427' })).json();
  await call('record', session.token, { stage: 'treadmill' });

  const response = await call('event', session.token, {
    event_id: randomUUID(), event_type: 'prediction_selected', target: 'prediction', value: 'Right',
  });
  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /Research event could not be saved/);
  assert.equal((await backing.get<any>('sessions', session.session.sessionId)).ended, false);
  assert.equal((await call('record', session.token, { stage: 'treadmill' })).status, 200);
});

test('reservation, last allowance, failed provider and no replay across fresh handlers', async () => {
  const storage = memoryStorage(); let attempts = 0;
  const providers: Providers = { ...mock(), evaluator: () => ({ async evaluate() {
    attempts++;
    const sessions = await storage.list<any>('sessions');
    assert.equal(sessions[0].calls, 1); assert.equal(sessions[0].limitReached, true); assert.ok(sessions[0].limitReachedAt);
    throw new Error('private provider details');
  } }) };
  const call = await fixture(storage, providers, 1);
  await call('admin/import', secret, { participants: mapping });
  const session = await (await call('session', '', { key: '00427' })).json();
  const response = await call('evaluate', session.token, { field: 'rho', text: 'air', revision: 1 });
  assert.equal(response.status, 503); assert.equal((await response.text()).includes('private provider'), false);
  assert.equal((await call('evaluate', session.token, { field: 'rho', text: 'air', revision: 1 })).status, 409);
  assert.equal(attempts, 1);
  const events = await storage.list<any>('events');
  assert.ok(events.some(e => e.event_type === 'technical_error')); assert.equal(events.some(e => e.event_type === 'evaluation_result'), false);
  assert.equal(events.filter(e => e.event_type === 'session_ended' && e.result === 'technical_interruption').length, 1);
});

test('failed reservation prevents provider invocation and ends attempt instead of memory fallback', async () => {
  const base = memoryStorage(); let fail = false, attempts = 0;
  const storage: Storage = { ...base, async put(n, k, value) { if (fail && n === 'sessions' && (value as any).calls === 1) throw new Error('storage unavailable'); await base.put(n, k, value); } };
  const call = await fixture(storage, { ...mock(), evaluator: () => ({ async evaluate() { attempts++; return { accepted: true, diagnostics: [] }; } }) });
  await call('admin/import', secret, { participants: mapping });
  const session = await (await call('session', '', { key: '00427' })).json(); fail = true;
  assert.equal((await call('evaluate', session.token, { field: 'rho', text: 'air', revision: 1 })).status, 503);
  assert.equal(attempts, 0);
  assert.equal((await call('evaluate', session.token, { field: 'rho', text: 'air', revision: 1 })).status, 409);
});

test('tab queue serializes all writers, permits other tabs and stops already queued work after ambiguity', async () => {
  const queue = requestQueue(), otherTab = requestQueue(); const order: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const first = queue.run(async () => { order.push('evaluate'); await gate; queue.stop('attempt ended'); throw new Error('timeout'); });
  const second = queue.run(async () => { order.push('tutor'); });
  const third = queue.run(async () => { order.push('record'); });
  const results = Promise.allSettled([first, second, third]);
  await otherTab.run(async () => { order.push('other participant'); });
  assert.deepEqual(order, ['evaluate', 'other participant']); release();
  assert.ok((await results).every(r => r.status === 'rejected'));
  assert.deepEqual(order, ['evaluate', 'other participant']);
});

test('successful queued checks and tutor mutations retain independent histories across handlers', async () => {
  const storage = memoryStorage(), queue = requestQueue();
  const providers: Providers = { ...mock(), tutor: () => ({ async assess(context) { return { decision: 'help', target: context.target, message: 'What do you observe?' }; } }) };
  const call = await fixture(storage, providers, 10);
  await call('admin/import', secret, { participants: mapping });
  const session = await (await call('session', '', { key: '00427' })).json();
  const responses = await Promise.all([
    queue.run(() => call('evaluate', session.token, { field: 'cl', text: 'rotation', revision: 1 })),
    queue.run(() => call('record', session.token, { stage: 'formula' })),
    queue.run(() => call('tutor', session.token, { requested: true, context: { ...snapshot, target: 'slider-cl', exploredControls: ['slider-cl'] } })),
    queue.run(() => call('evaluate', session.token, { field: 'rho', text: 'density', revision: 1 })),
  ]);
  assert.ok(responses.every(response => response.status === 200));
  const saved = await storage.get<any>('sessions', session.session.sessionId);
  assert.deepEqual(saved.checks.map((check: any) => check.field), ['cl', 'rho']);
  assert.equal(saved.guidance.length, 1); assert.equal(saved.calls, 3); assert.equal(saved.stage, 'formula');
});

test('failed result persistence withholds success and prevents another provider call', async () => {
  const base = memoryStorage(); let attempts = 0;
  const storage: Storage = { ...base, async put(n, k, value) {
    if (n === 'events' && (value as any).event_type === 'evaluation_result') throw new Error('failed result write');
    await base.put(n, k, value);
  } };
  const call = await fixture(storage, { ...mock(), evaluator: () => ({ async evaluate() { attempts++; return { accepted: true, diagnostics: [] }; } }) });
  await call('admin/import', secret, { participants: mapping });
  const session = await (await call('session', '', { key: '00427' })).json();
  const answer = { field: 'rho', text: 'density', revision: 1 };
  assert.equal((await call('evaluate', session.token, answer)).status, 503);
  assert.equal((await call('evaluate', session.token, answer)).status, 409);
  assert.equal(attempts, 1);
  assert.equal((await storage.get<any>('sessions', session.session.sessionId)).calls, 1);
});

test('CSV escapes quotes/newlines and neutralizes disguised learner formulas', () => {
  const value = csv(['text'], ['=1+1', '  @SUM(1)', '\t+1', '-1', 'a,"b"\nc'].map(text => ({ text })));
  assert.ok(value.includes("'=1+1")); assert.ok(value.includes("'  @SUM")); assert.ok(value.includes("'\t+1")); assert.ok(value.includes('a,""b""\nc'));
});

test('overlapping starts consume each key once, and reimport never unlocks used keys', async () => {
  const storage = memoryStorage();
  const call = await fixture(storage);
  await call('admin/import', secret, { participants: mapping });
  for (const { key, condition } of mapping) {
    const responses = await Promise.all(Array.from({ length: 8 }, () => call('session', '', { key })));
    assert.equal(responses.filter(r => r.status === 200).length, 1);
    assert.equal(responses.filter(r => r.status === 409).length, 7);
    const blocked = await responses.find(r => r.status === 409)!.json();
    assert.equal(blocked.code, 'request_error', 'a used key is an entry rejection, not a technical failure');
    assert.equal(blocked.message, "This key has already been used. Please contact the researcher if you couldn't complete the experiment.");
    const started = await responses.find(r => r.status === 200)!.json();
    assert.equal(started.session.participantKey, key);
    assert.equal(started.session.condition, condition);
    assert.equal((await call('session', started.token)).status, 200);
    await call('admin/import', secret, { participants: mapping });
    assert.equal((await call('session', '', { key })).status, 409);
  }
  const sessions = await (await call('admin/sessions', secret)).json();
  assert.equal(sessions.length, 2);
  assert.ok(sessions.every((s: any) => s.completed === false));
});

test('failed start after key reservation leaves one incomplete participation and cannot restart', async () => {
  const base = memoryStorage();
  const storage: Storage = { ...base, async put(n, k, value) {
    if (n === 'events' && (value as any).event_type === 'session_started') throw new Error('failed start event');
    await base.put(n, k, value);
  } };
  const call = await fixture(storage);
  await call('admin/import', secret, { participants: mapping });
  assert.equal((await call('session', '', { key: '00427' })).status, 503);
  assert.equal((await call('session', '', { key: '00427' })).status, 409);
  const sessions = await (await call('admin/sessions', secret)).json();
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].participant_key, '00427');
  assert.equal(sessions[0].completed, false);
  assert.equal(sessions[0].attempt_ended, true);
});
