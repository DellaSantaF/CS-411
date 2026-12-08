import { memoryStorage } from './storage.ts';
import type { Storage } from './storage.ts';
import { questionnaireColumns, researchEventRows, importParticipants, isAdmin, tokenHash, validateParticipants } from './records.ts';
import { csv, eventColumns, sessionColumns, scoreColumns, learningTimeColumns } from '../src/shared/research-csv.ts';
import type { Participant, Event } from './records.ts';

import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

import { controlTargets, fields, helpTargets, learningTasks, liveProactiveGuidanceIntervalMs, targetField } from '../src/shared/contracts.ts';
import { assessmentMaxPoints, assessmentTotalPoints, isAssessmentPhase } from '../src/shared/assessment-rubric.ts';
import { qualitativeMaxLength, qualitativeQuestions, requiredQualitativeCount } from '../src/shared/questionnaire.ts';
import { parameters as parameterDefinitions } from '../src/physics/formula.ts';
import type { AssessmentPhase, DeveloperSettings, EvaluationRequest, LearnerContext, ResearchEventInput, SessionInfo, Stage } from '../src/shared/contracts.ts';
import type { CheckedAnswer, GuidanceContext } from './ai/contracts.ts';
import { protectGuidance } from './ai/guidance.ts';
import { providersFromEnvironment } from './ai/providers.ts';
import type { Providers } from './ai/providers.ts';

type Session = { info: SessionInfo; settings: DeveloperSettings; checks: CheckedAnswer[]; guidance: { target: string; message: string }[]; assessments?: Partial<Record<AssessmentPhase, string>>; assessmentGrades?: Partial<Record<AssessmentPhase, { scores: number[]; gradedAt: string }>>; evaluation?: string; calls: number; pending: number; authKey: string; startedAt: string; stage: Stage; stageEntered?: boolean; eventSequence?: number; callLimit: number; limitReached: boolean; limitReachedAt: string; ended: boolean; technicalError: string; lastProactive: number };
class HttpError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
const defaults = (): DeveloperSettings => ({ skipSeconds: 240, thinkingTime: 'balanced', evaluator: 'auto', tutor: 'auto' });

export async function createActivityHandler({ developerEnabled = process.env.DEVELOPER_TOOLS !== '0', providers: suppliedProviders, storage = memoryStorage(), adminSecret = process.env.ADMIN_SECRET, maxLiveCalls = Number(process.env.OPENAI_MAX_CALLS_PER_SESSION || 200) }: { developerEnabled?: boolean; providers?: Providers; storage?: Storage; adminSecret?: string; maxLiveCalls?: number } = {}) {
  const providers = suppliedProviders ?? await providersFromEnvironment();
  if (!Number.isInteger(maxLiveCalls) || maxLiveCalls < 1 || maxLiveCalls > 1000) throw new Error('OPENAI_MAX_CALLS_PER_SESSION must be an integer from 1 to 1000.');
  async function invoke<T>(session: Session, action: () => Promise<T>): Promise<T> {
    if (providers.mode === 'live') {
      if (session.calls >= session.callLimit) {
        await event(session, 'ai_limit_blocked');
        throw new HttpError(429, 'You have used all AI calls available for this attempt. Checks and AI help are now unavailable. Your work is saved; please contact the researcher.');
      }
      session.calls++;
      if (session.calls === session.callLimit) {
        session.limitReached = true; session.limitReachedAt = new Date().toISOString();
      }
      // Durable reservation before any billable side effect. Never retry this call.
      await save(session);
      await event(session, 'ai_call_reserved', { result: String(session.calls) });
    }
    try { return await action(); }
    catch (error) {
      if (providers.mode === 'live') console.warn('OpenAI request failed', { status: (error as { status?: number }).status ?? 'unavailable' });
      if (providers.mode === 'development') throw new HttpError(503, 'The development provider could not respond.');
      throw error;
    }
  }
  async function save(session: Session) { await storage.put('sessions', session.info.sessionId, session); }
  async function latestParticipantSessions() {
    const sessions = await storage.list<Session>('sessions');
    sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.info.sessionId.localeCompare(a.info.sessionId));
    const byParticipant = new Map<string, Session>();
    for (const session of sessions) {
      if (!byParticipant.has(session.info.participantKey)) byParticipant.set(session.info.participantKey, session);
    }
    return [...byParticipant.values()].sort((a, b) => a.info.participantKey.localeCompare(b.info.participantKey));
  }
  async function sessionResearchRow(session: Session) {
    const events = await storage.list<Event>('events', `${session.info.sessionId}/`);
    let simulationInteractions = 0;
    const guidance = new Map<string, number>();
    const taskTimes = new Map<string, number>();
    for (const event of events) {
      if (event.event_type === 'slider_released'
        || event.event_type === 'exploration_change' && event.target === 'treadmill-direction'
        || event.event_type === 'treadmill_run' && event.result === 'repeat') simulationInteractions++;
      if (event.event_type === 'guidance_dismissed' && event.value && event.duration_ms !== undefined) {
        guidance.set(event.value, event.duration_ms);
      }
      if (event.event_type === 'task_timing' && event.target && event.duration_ms !== undefined) {
        taskTimes.set(event.target, Math.max(taskTimes.get(event.target) ?? 0, event.duration_ms));
      }
    }
    const durations = [...guidance.values()];
    return {
      participant_key: session.info.participantKey,
      condition: session.info.condition,
      completed: !!session.assessments?.posttest,
      ai_calls_used: session.calls,
      ...Object.fromEntries((['pretest', 'posttest'] as const).flatMap(phase => scoreColumns[phase]
        .map((column, task) => [column, session.assessmentGrades?.[phase]?.scores[task]]))),
      ...questionnaireColumns(events),
      simulation_control_interactions: simulationInteractions,
      mean_guidance_display_ms: durations.length ? Math.round(durations.reduce((sum, duration) => sum + duration, 0) / durations.length) : '',
      ...Object.fromEntries(learningTimeColumns.map((column, index) => [column, taskTimes.get(learningTasks[index])])),
    };
  }
  async function sessionResearchRows() {
    const participants = await latestParticipantSessions();
    const rows = [];
    for (let index = 0; index < participants.length; index += 4) {
      const batch = participants.slice(index, index + 4);
      rows.push(...await Promise.all(batch.map(sessionResearchRow)));
    }
    return rows;
  }
  function eventRecord(session: Session, event_type: string, values: Partial<Event>): Event {
    session.eventSequence = (session.eventSequence ?? 0) + 1;
    const record: Event = { event_id: randomUUID(), participant_key: session.info.participantKey, session_id: session.info.sessionId,
      condition: session.info.condition, server_time: new Date().toISOString(), sequence: session.eventSequence,
      event_type, stage: session.stage, ...values };
    return record;
  }
  async function event(session: Session, event_type: string, values: Partial<Event> = {}) {
    const record = eventRecord(session, event_type, values);
    await storage.put('events', `${record.session_id}/${record.event_id}`, record);
  }
  async function recordSessionEnd(session: Session, reason: 'questionnaire_submitted' | 'technical_interruption') {
    const record = eventRecord(session, 'session_ended', {
      event_id: 'session_ended', stage: session.stageEntered === false ? '' : session.stage, result: reason,
    });
    await storage.create('events', `${record.session_id}/${record.event_id}`, record);
  }
  async function saveAssessmentAnswer(session: Session, phase: AssessmentPhase, target: string, value: string) {
    const eventId = `assessment_${phase}_${target}`;
    const record = eventRecord(session, 'assessment_answer', { event_id: eventId, stage: phase, target, value });
    const key = `${record.session_id}/${eventId}`;
    const existing = await storage.get<Event>('events', key);
    if (existing?.value === value) return true;
    await storage.put('events', key, record);
    return false;
  }
  async function saveResearchEvent(session: Session, input: ResearchEventInput) {
    if (input.event_type === 'assessment_answer' && isAssessmentPhase(session.stage) && input.value !== undefined) {
      try {
        const duplicate = await saveAssessmentAnswer(session, session.stage, input.target, input.value);
        return { saved: true, duplicate };
      } catch { throw new HttpError(503, 'Research event could not be saved.'); }
    }
    const key = `${session.info.sessionId}/${input.event_id}`;
    const record = eventRecord(session, input.event_type, {
      event_id: input.event_id, target: input.target, value: input.value,
      result: input.result, duration_ms: input.duration_ms, text: input.text,
      stage: session.stageEntered === false ? '' : session.stage,
    });
    let created: boolean;
    try { created = await storage.create('events', key, record); }
    catch { throw new HttpError(503, 'Research event could not be saved.'); }
    if (created) return { saved: true, duplicate: false };
    let existing: Event | null;
    try { existing = await storage.get<Event>('events', key); }
    catch { throw new HttpError(503, 'Research event could not be verified.'); }
    if (!existing || existing.event_type !== record.event_type || existing.target !== record.target
      || existing.value !== record.value || existing.result !== record.result || existing.duration_ms !== record.duration_ms
      || existing.text !== record.text) return null;
    return { saved: true, duplicate: true };
  }
  function validateResearchEvent(data: Record<string, unknown>, session: Session): ResearchEventInput {
    const allowedKeys = ['event_id', 'event_type', 'target', 'value', 'result', 'duration_ms', 'text'];
    if (Object.keys(data).some(key => !allowedKeys.includes(key))
      || typeof data.event_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.event_id)
      || typeof data.event_type !== 'string' || typeof data.target !== 'string'
      || data.target.length > 50
      || data.value !== undefined && (typeof data.value !== 'string' || data.value.length > 5000)
      || data.text !== undefined && (typeof data.text !== 'string' || data.text.length > 5000)
      || data.result !== undefined && (typeof data.result !== 'string' || data.result.length > 80)
      || data.duration_ms !== undefined && (!Number.isInteger(data.duration_ms) || Number(data.duration_ms) < 0 || Number(data.duration_ms) > 43_200_000)) {
      throw new HttpError(400, 'Invalid research event.');
    }

    const input = data as unknown as ResearchEventInput;
    const isParameter = (target: string) => ['cl', 'rho', 'v', 'area'].includes(target);
    const hasDuration = input.duration_ms !== undefined;
    const treadmill = session.stage === 'treadmill';
    const formula = session.stage === 'formula';
    let valid = false;
    switch (input.event_type) {
      case 'tab_focus_lost':
      case 'tab_focus_gained':
        valid = input.target === 'tab';
        break;
      case 'button_clicked':
        valid = /^[a-z0-9_-]+(?::[a-z0-9_-]+)?$/.test(input.target);
        break;
      case 'assessment_answer':
        valid = isAssessmentPhase(session.stage) && !session.assessments?.[session.stage]
          && /^task_[1-6]$/.test(input.target) && !!input.value?.trim();
        break;
      case 'evaluator_feedback':
        valid = (treadmill && input.target === 'explanation' || formula && isParameter(input.target)) && !!input.value;
        break;
      case 'prediction_selected':
        valid = treadmill && input.target === 'prediction' && ['Left', 'Straight', 'Right'].includes(input.value ?? '');
        break;
      case 'exploration_change':
        valid = treadmill && input.target === 'treadmill-direction' && ['left', 'right'].includes(input.value ?? '');
        break;
      case 'slider_released':
        if (treadmill && input.target === 'treadmill-speed') {
          const speed = Number(input.value);
          valid = Number.isFinite(speed) && speed >= 6 && speed <= 10 && Number.isInteger(speed * 2);
        } else if (formula && input.target.startsWith('slider-')) {
          const id = input.target.slice(7) as keyof typeof parameterDefinitions;
          const value = Number(input.value);
          valid = Object.hasOwn(parameterDefinitions, id) && Number.isFinite(value)
            && value >= parameterDefinitions[id].min && value <= parameterDefinitions[id].max;
        }
        break;
      case 'treadmill_run':
        if (treadmill && ['drop-ball', 'run-again'].includes(input.target) && input.value) {
          if (input.target === 'drop-ball' && input.result !== 'initial'
            || input.target === 'run-again' && input.result !== 'repeat') break;
          try {
            const settings = JSON.parse(input.value) as { belt_speed?: unknown; direction?: unknown };
            valid = Number.isFinite(settings.belt_speed) && Number(settings.belt_speed) >= 6 && Number(settings.belt_speed) <= 10
              && Number.isInteger(Number(settings.belt_speed) * 2) && (settings.direction === -1 || settings.direction === 1);
          } catch { valid = false; }
        }
        break;
      case 'learning_outcome':
        valid = treadmill && input.target === 'explanation' && input.result === 'accepted' && hasDuration
          || formula && isParameter(input.target) && input.result === 'discovered' && hasDuration;
        break;
      case 'example_revealed':
        valid = treadmill && input.target === 'explanation' && input.result === 'timed_example' && hasDuration
          || formula && isParameter(input.target) && input.result === 'timed_example' && hasDuration;
        break;
      case 'guidance_displayed':
        valid = (treadmill || formula) && helpTargets.includes(input.target as typeof helpTargets[number])
          && typeof input.value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.value);
        break;
      case 'guidance_dismissed':
        valid = (treadmill || formula) && helpTargets.includes(input.target as typeof helpTargets[number])
          && typeof input.value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.value)
          && ['participant_dismissed', 'answer_accepted', 'example_revealed', 'stage_change', 'closed'].includes(input.result ?? '')
          && hasDuration;
        break;
      case 'task_timing':
        valid = (treadmill && ['prediction', 'explanation'].includes(input.target)
          || formula && input.target === 'formula')
          && ['checkpoint', 'completed', 'left'].includes(input.result ?? '') && hasDuration;
        break;
    }
    if (!valid) throw new HttpError(400, 'Research event is not valid for the current stage or target.');
    return input;
  }
  const demoParticipants: Participant[] = developerEnabled ? [
    { key: 'DEMO-R7K2', condition: 'reactive' }, { key: 'DEMO-P9M4', condition: 'proactive' },
  ] : [];
  async function authenticated(request: Request) {
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
    const id = token.split('.')[0];
    const session = /^(?:[0-9]{5}|[a-f0-9-]{36})$/.test(id) ? await storage.get<Session>('sessions', id) : null;
    if (!session || !timingSafeEqual(Buffer.from(session.authKey), Buffer.from(tokenHash(token)))) throw new HttpError(401, 'Enter your participant key to begin.');
    return session;
  }
  const json = (status: number, value: unknown) => Response.json(value, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  async function body(request: Request, limit = 32_768): Promise<Record<string, unknown>> {
    const reader = request.body?.getReader();
    if (!reader) throw new HttpError(400, 'Invalid request.');
    const chunks: Uint8Array[] = []; let size = 0;
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new HttpError(413, 'Request too large.'); }
      chunks.push(value);
    }
    try { const data = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(); return data; }
    catch { throw new HttpError(400, 'Invalid request.'); }
  }
  function context(data: Record<string, unknown>, session: Session): GuidanceContext {
    const value = data.context as LearnerContext | undefined;
    if (!value || !['pretest', 'treadmill', 'introduction', 'formula', 'posttest'].includes(value.stage)
      || !helpTargets.includes(value.target) || !['setup', 'prediction', 'exploration'].includes(value.phase)) throw new HttpError(400, 'Invalid context.');
    const drafts: LearnerContext['drafts'] = {};
    const outcomes: LearnerContext['outcomes'] = {};
    for (const field of fields) {
      if (!(value.stage === 'formula' ? ['cl', 'rho', 'v', 'area'] : value.phase === 'prediction' ? ['prediction'] : ['explanation']).includes(field)) continue;
      drafts[field] = typeof value.drafts?.[field] === 'string' ? value.drafts[field]!.slice(0, 2000) : '';
      const status = value.outcomes?.[field];
      outcomes[field] = status && ['editable', 'checking', 'accepted', 'revealed'].includes(status) ? status : 'editable';
    }
    const recentInteractions = Array.isArray(value.recentInteractions) ? value.recentInteractions.slice(-8).map(event => ({
      kind: String(event.kind).slice(0, 30), target: String(event.target).slice(0, 40), value: String(event.value).slice(0, 80), at: Number(event.at) || 0,
    })) : [];
    const parameters = Object.fromEntries((['cl', 'rho', 'v', 'area'] as const).map(id => [id, Number(value.parameters?.[id]) || 0])) as LearnerContext['parameters'];
    const relevant = value.stage === 'formula' ? ['cl', 'rho', 'v', 'area', 'formula-scene', ...controlTargets.filter(id => id.startsWith('slider-'))]
      : value.phase === 'prediction' ? ['prediction', 'treadmill-scene'] : ['explanation', 'treadmill-scene', 'treadmill-direction', 'treadmill-speed'];
    if (!relevant.includes(value.target)) throw new HttpError(400, 'Control is unavailable at this stage.');
    const belt = (settings: { beltSpeed: number; direction: number } | undefined) => ({
      beltSpeed: Math.min(10, Math.max(6, Number(settings?.beltSpeed) || 8)), direction: settings?.direction === -1 ? -1 : 1,
    });
    const treadmill = value.stage === 'treadmill' ? { controls: belt(value.treadmill?.controls), observedRun: belt(value.treadmill?.observedRun) } : undefined;
    const field = targetField(value.target);
    // Canonical control metadata is derived here, rather than trusting client descriptions.
    let interactiveControl: LearnerContext['interactiveControl'];
    if (value.target === 'treadmill-direction') interactiveControl = { id: value.target, label: 'Treadmill direction', value: treadmill!.controls.direction === -1 ? 'left' : 'right' };
    if (value.target === 'treadmill-speed') interactiveControl = { id: value.target, label: 'Treadmill speed', value: treadmill!.controls.beltSpeed, unit: 'm/s' };
    if (value.target.startsWith('slider-')) {
      const id = field as keyof typeof parameterDefinitions;
      interactiveControl = { id: value.target as NonNullable<LearnerContext['interactiveControl']>['id'], label: `Parameter ${parameterDefinitions[id].number}`, value: parameters[id], ...(['accepted', 'revealed'].includes(outcomes[id] ?? '') ? { label: parameterDefinitions[id].name, unit: parameterDefinitions[id].unit } : {}) };
    }
    return { stage: value.stage as Stage, phase: value.phase, target: value.target, drafts, outcomes, parameters, treadmill, interactiveControl, exploredControls: Array.isArray(value.exploredControls) ? value.exploredControls.filter(id => controlTargets.includes(id as typeof controlTargets[number])).slice(0, 6) : [], recentInteractions,
      elapsedMs: Math.max(0, Number(value.elapsedMs) || 0), timeWithoutProgressMs: Math.max(0, Number(value.timeWithoutProgressMs) || 0),
      priorGuidance: session.guidance.filter(m => relevant.includes(m.target)).slice(-3).map(m => ({ target: m.target as GuidanceContext['target'], message: m.message })),
      checkedAnswers: session.checks.filter(check => relevant.includes(check.field) && (check.field === field || value.target.endsWith('scene'))).slice(-4)
        .map(check => ({ ...check, text: check.text.slice(0, 1000), diagnostics: check.diagnostics.slice(0, 3) })),
      condition: session.info.condition, thinkingTime: session.settings.thinkingTime };
  }
  return async (request: Request): Promise<Response> => {
    let active: Session | undefined; let mutating = false;
    const reply = async (status: number, value: unknown) => {
      if (active && mutating) { active.pending = 0; await save(active); }
      return json(status, value);
    };

    try {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/admin/')) {
        if (!isAdmin(request.headers.get('authorization'), adminSecret)) throw new HttpError(401, 'Researcher password required.');
        if (url.pathname === '/api/admin/assessment') {
          const data = request.method === 'POST' ? await body(request) : null;
          const sessionId = typeof data?.session_id === 'string' ? data.session_id : url.searchParams.get('session_id') ?? '';
          const phaseValue = data ? data.phase : url.searchParams.get('phase');
          if (!/^(?:[0-9]{5}|[a-f0-9-]{36})$/.test(sessionId)) throw new HttpError(400, 'Choose a valid session.');
          if (!isAssessmentPhase(phaseValue)) throw new HttpError(400, 'Choose pretest or posttest.');
          const session = await storage.get<Session>('sessions', sessionId);
          if (!session) throw new HttpError(404, 'Session not found.');
          if (request.method === 'GET') {
            if (!session.assessments?.[phaseValue]) throw new HttpError(409, 'That assessment has not been submitted yet.');
            const records = await storage.list<Event>('events', `${sessionId}/`);
            const answers = assessmentMaxPoints.map((_, index) => {
              const answer = records.find(record => record.event_type === 'assessment_answer'
                && record.stage === phaseValue && record.target === `task_${index + 1}`);
              return answer?.value ?? answer?.text;
            });
            if (answers.some(answer => typeof answer !== 'string')) throw new Error('Submitted assessment answers are incomplete in storage.');
            return json(200, {
              phase: phaseValue,
              answers,
              scores: session.assessmentGrades?.[phaseValue]?.scores ?? null,
              gradedAt: session.assessmentGrades?.[phaseValue]?.gradedAt ?? null,
            });
          }
          if (request.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
          if (!data) throw new HttpError(400, 'Invalid request.');
          if (data.phase !== phaseValue || data.session_id !== sessionId) throw new HttpError(400, 'Assessment details do not match the request.');
          if (!session.assessments?.[phaseValue]) throw new HttpError(409, 'That assessment has not been submitted yet.');
          if (!Array.isArray(data.scores) || data.scores.length !== assessmentMaxPoints.length
            || !data.scores.every((score, index) => Number.isInteger(score) && score >= 0 && score <= assessmentMaxPoints[index])) {
            throw new HttpError(400, 'Enter a whole-number score within the maximum for every question.');
          }
          const scores = data.scores as number[];
          session.assessmentGrades ??= {};
          session.assessmentGrades[phaseValue] = { scores, gradedAt: new Date().toISOString() };
          await save(session);
          return json(200, { saved: true, phase: phaseValue, total: scores.reduce((sum, score) => sum + score, 0), maximum: assessmentTotalPoints });
        }
        if (url.pathname === '/api/admin/import' && request.method === 'POST') {
          const data = await body(request, 512_000);
          let mapping: Participant[];
          try { mapping = validateParticipants(data.participants); }
          catch (error) { throw new HttpError(400, (error as Error).message); }
          try { return json(200, await importParticipants(storage, mapping)); }
          catch (error) { if ((error as Error).message.includes('mapping') || (error as Error).message.includes('cannot be changed')) throw new HttpError(409, (error as Error).message); throw error; }
        }
        if (request.method !== 'GET') throw new HttpError(405, 'Method not allowed.');
        const summaries = async () => (await storage.list<Session>('sessions')).map(s => ({
          participant_key: s.info.participantKey, session_id: s.info.sessionId, condition: s.info.condition,
          started_at: s.startedAt, stage: s.stage, ai_calls_used: s.calls, ai_call_limit: s.callLimit,
          pretest_submitted: !!s.assessments?.pretest, posttest_submitted: !!s.assessments?.posttest,
          completed: !!s.assessments?.posttest,
          ai_limit_reached: s.limitReached, ai_limit_reached_at: s.limitReachedAt,
          attempt_ended: s.ended || !!s.pending, technical_error: s.technicalError || (s.pending ? 'Unfinished request; may still be running.' : ''),
        }));
        if (url.pathname === '/api/admin/sessions') return json(200, await summaries());
        const name = url.pathname.slice('/api/admin/'.length);
        if (name === 'session-research') {
          const sessionId = url.searchParams.get('session_id');
          if (sessionId === null) return json(200, (await latestParticipantSessions()).map(session => session.info.sessionId));
          if (!/^(?:[0-9]{5}|[a-f0-9-]{36})$/.test(sessionId)) throw new HttpError(400, 'Choose a valid session.');
          const record = await storage.get<Session>('sessions', sessionId);
          if (!record) throw new HttpError(404, 'Session not found.');
          return json(200, await sessionResearchRow(record));
        }
        if (name === 'sessions.csv' || name === 'events.csv' || name === 'events') {
          const sessionId = url.searchParams.get('session_id');
          if (name !== 'sessions.csv' && (!sessionId || !/^(?:[0-9]{5}|[a-f0-9-]{36})$/.test(sessionId))) throw new HttpError(400, 'Choose a session_id or use the admin download button to export all sessions.');
          const events = name === 'sessions.csv' ? [] : researchEventRows(await storage.list<Event>('events', `${sessionId}/`));
          if (name === 'events') return json(200, events);
          const content = name === 'sessions.csv'
            ? csv(sessionColumns, await sessionResearchRows())
            : csv(eventColumns, events);
          return new Response(content, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="${name}"` } });
        }
        throw new HttpError(404, 'Not found.');
      }
      if (url.pathname === '/api/session' && request.method === 'POST') {
        const data = await body(request);
        const key = typeof data.key === 'string' ? data.key.trim().toUpperCase() : '';
        const demo = demoParticipants.find(p => p.key === key);
        const participant = demo ?? (/^[0-9]{5}$/.test(key) ? await storage.get<Participant>('participants', key) : null);
        if (!participant) throw new HttpError(400, 'This key was not recognized. Check the key provided for your session.');
        const settings = defaults();
        const info: SessionInfo = { sessionId: demo ? randomUUID() : participant.key, participantKey: participant.key, condition: participant.condition,
          skipSeconds: settings.skipSeconds, thinkingTime: settings.thinkingTime, aiMode: providers.mode, developerEnabled };
        const token = `${info.sessionId}.${randomBytes(32).toString('hex')}`;
        const candidate: Session = { info, settings, checks: [], guidance: [], assessments: {}, calls: 0, pending: 0, lastProactive: 0, authKey: tokenHash(token), startedAt: new Date().toISOString(), stage: 'pretest', stageEntered: false, callLimit: maxLiveCalls, limitReached: false, limitReachedAt: '', ended: false, technicalError: '' };
        // The participation itself consumes the key atomically, including across function instances.
        if (!await storage.create('sessions', info.sessionId, candidate)) throw new HttpError(409, "This key has already been used. Please contact the researcher if you couldn't complete the experiment.");
        active = candidate;
        mutating = true;
        await event(active, 'session_started', { stage: '' });
        return await reply(200, { token, session: info });
      }
      if (url.pathname.startsWith('/api/')) {
        const session = await authenticated(request); active = session;
        if (url.pathname === '/api/session/ended' && request.method === 'POST') {
          if (!session.evaluation) await recordSessionEnd(session, 'technical_interruption');
          return json(200, { saved: true });
        }
        mutating = request.method !== 'GET';
        if (mutating) {
          if (session.ended || session.pending) throw new HttpError(409, 'This attempt has stopped after a technical interruption. Please contact the researcher.');
          session.pending = 1; await save(session);
        }
        if (url.pathname === '/api/session' && request.method === 'GET') {
          return await reply(200, { ...session.info, developerEnabled, skipSeconds: session.settings.skipSeconds, thinkingTime: session.settings.thinkingTime, attemptEnded: session.ended || !!session.pending });
        }
        if (url.pathname === '/api/event' && request.method === 'POST') {
          const data = await body(request, 640_000);
          const batch = data.events;
          if (batch === undefined) {
            const outcome = await saveResearchEvent(session, validateResearchEvent(data, session));
            return outcome ? await reply(200, outcome) : await reply(409, { error: 'This event ID was already used for a different event.' });
          }
          if (Object.keys(data).length !== 1 || !Array.isArray(batch) || batch.length < 1 || batch.length > 40
            || !batch.every(input => input && typeof input === 'object' && !Array.isArray(input))) throw new HttpError(400, 'Invalid research event batch.');
          const inputs = batch.map(input => validateResearchEvent(input, session));
          if (new Set(inputs.map(input => input.event_id)).size !== inputs.length) throw new HttpError(400, 'Duplicate event ID in batch.');
          const answerTargets = inputs.filter(input => input.event_type === 'assessment_answer').map(input => input.target);
          if (new Set(answerTargets).size !== answerTargets.length) throw new HttpError(400, 'Duplicate assessment answer in batch.');
          const outcomes = await Promise.allSettled(inputs.map(input => saveResearchEvent(session, input)));
          if (outcomes.some(outcome => outcome.status === 'rejected')) throw new HttpError(503, 'Research event could not be saved.');
          if (outcomes.some(outcome => outcome.status === 'fulfilled' && !outcome.value)) return await reply(409, { error: 'This event ID was already used for a different event.' });
          return await reply(200, { saved: true });
        }
        if (url.pathname === '/api/assessment' && request.method === 'POST') {
          const data = await body(request);
          if (!['pretest', 'posttest'].includes(String(data.phase))) throw new HttpError(400, 'Invalid assessment phase.');
          if (!Array.isArray(data.answers) || data.answers.length !== 6
            || !data.answers.every(answer => typeof answer === 'string' && answer.trim().length > 0 && answer.length <= 5000)) {
            throw new HttpError(400, 'Submit all six non-empty assessment answers.');
          }
          const phase = data.phase as AssessmentPhase;
          const answers = data.answers as string[];
          const digest = createHash('sha256').update(JSON.stringify(answers)).digest('hex');
          const previous = session.assessments?.[phase];
          if (previous) {
            if (previous !== digest) throw new HttpError(409, 'This assessment has already been submitted.');
            return await reply(200, { saved: true, phase });
          }
          if (session.stage !== phase) throw new HttpError(409, 'This assessment is not the current activity stage.');
          if (phase === 'posttest' && !session.assessments?.pretest) throw new HttpError(409, 'The pre-test must be submitted before the post-test.');
          session.stage = phase;
          for (const [index, answer] of answers.entries()) {
            await saveAssessmentAnswer(session, phase, `task_${index + 1}`, answer);
          }
          await event(session, 'assessment_submitted', { target: phase, result: String(answers.length) });
          session.assessments ??= {};
          session.assessments[phase] = digest;
          return await reply(200, { saved: true, phase });
        }
        if (url.pathname === '/api/evaluation' && request.method === 'POST') {
          const data = await body(request, 6 * qualitativeMaxLength * qualitativeQuestions.length + 1024);
          if (!Array.isArray(data.answers) || data.answers.length !== 8 || !data.answers.every(n => Number.isInteger(n) && n >= 1 && n <= 7)) throw new HttpError(400, 'Submit all eight questionnaire answers.');
          // A previously saved UEQ-S-only submission can still be retried by an older client.
          if (data.qualitativeAnswers === undefined && session.evaluation === createHash('sha256').update(JSON.stringify(data.answers)).digest('hex')) {
            return await reply(200, { saved: true });
          }
          if (!Array.isArray(data.qualitativeAnswers) || data.qualitativeAnswers.length !== qualitativeQuestions.length
            || !data.qualitativeAnswers.every((answer, index) => typeof answer === 'string' && answer.length <= qualitativeMaxLength
              && (index >= requiredQualitativeCount || answer.trim().length > 0))) {
            throw new HttpError(400, 'Answer the five mandatory qualitative questions.');
          }
          const qualitativeAnswers = (data.qualitativeAnswers as string[]).map(answer => answer.trim());
          const digest = createHash('sha256').update(JSON.stringify([data.answers, qualitativeAnswers])).digest('hex');
          if (session.evaluation) {
            if (session.evaluation !== digest) throw new HttpError(409, 'This questionnaire has already been submitted.');
            return await reply(200, { saved: true });
          }
          if (!session.assessments?.posttest || session.stage !== 'evaluation') throw new HttpError(409, 'Complete the post-test before the questionnaire.');
          for (const [index, answer] of data.answers.entries()) await event(session, 'evaluation_answer', { target: `item_${index + 1}`, text: String(answer) });
          for (const [index, answer] of qualitativeAnswers.entries()) {
            if (answer) await event(session, 'qualitative_answer', { target: `q${index + 1}`, text: answer });
          }
          await event(session, 'evaluation_submitted', { target: 'questionnaire',
            value: JSON.stringify({ ueq_s: data.answers, qualitative: qualitativeAnswers }) });
          await recordSessionEnd(session, 'questionnaire_submitted');
          session.evaluation = digest;
          return await reply(200, { saved: true });
        }
        if (url.pathname === '/api/record' && request.method === 'POST') {
          const data = await body(request);
          if (!['pretest', 'treadmill', 'introduction', 'formula', 'posttest', 'evaluation'].includes(String(data.stage))) throw new HttpError(400, 'Invalid stage.');
          if (session.stageEntered !== true || session.stage !== data.stage) {
            session.stage = data.stage as Stage;
            session.stageEntered = true;
            await event(session, 'stage_entered');
          }
          return await reply(200, { saved: true });
        }
        if (url.pathname === '/api/evaluate' && request.method === 'POST') {
          const data = await body(request);
          if (!fields.includes(data.field as EvaluationRequest['field']) || typeof data.text !== 'string' || data.text.length > 2000 || !Number.isInteger(data.revision)) throw new HttpError(400, 'Invalid answer.');
          const submitted: EvaluationRequest = { field: data.field as EvaluationRequest['field'], text: data.text, revision: data.revision as number };
          session.stage = ['prediction', 'explanation'].includes(submitted.field) ? 'treadmill' : 'formula';
          await event(session, 'evaluation_submitted', { target: submitted.field, text: submitted.text });
          // Only this Check endpoint invokes the evaluator. Diagnostics remain server-side.
          const previous = providers.mode === 'live' ? session.checks.findLast(check => check.field === submitted.field && check.text === submitted.text) : undefined;
          const result = previous ? { accepted: previous.accepted, diagnostics: previous.diagnostics, feedback: previous.feedback } : await invoke(session, () => providers.evaluator(() => session.settings).evaluate(submitted));
          session.checks.push({ ...submitted, ...result, at: Date.now() });
          session.checks = session.checks.slice(-24);
          await event(session, 'evaluation_result', { target: submitted.field, text: submitted.text, result: result.accepted ? 'accepted' : 'not_accepted', details: previous ? 'cached' : providers.mode });
          return await reply(200, { accepted: result.accepted, feedback: result.feedback || '', revision: submitted.revision, mode: providers.mode });
        }
        if (url.pathname === '/api/tutor' && request.method === 'POST') {
          const data = await body(request);
          if (data.guidance_id !== undefined
            && (typeof data.guidance_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.guidance_id))) {
            throw new HttpError(400, 'Invalid guidance ID.');
          }
          const requested = data.requested === true;
          if (requested && session.info.condition !== 'reactive') throw new HttpError(403, 'Learner-requested guidance is unavailable in this condition.');
          if (!requested && session.info.condition !== 'proactive') throw new HttpError(403, 'Automatic guidance is unavailable in this condition.');
          const snapshot = context(data, session);
          session.stage = snapshot.stage;
          if (!requested) await event(session, 'guidance_considered', { target: snapshot.target });
          if (!requested && providers.mode === 'live' && snapshot.stage === 'treadmill' && snapshot.phase === 'prediction') {
            await event(session, 'tutor_wait', { target: snapshot.target, details: 'prediction_guidance_disabled' });
            return await reply(200, { decision: 'wait', target: snapshot.target, message: '' });
          }
          const liveExplanationHelp = providers.mode === 'live' && snapshot.stage === 'treadmill'
            && snapshot.phase === 'exploration' && snapshot.target === 'explanation';
          if (requested && !controlTargets.includes(snapshot.target as typeof controlTargets[number]) && !liveExplanationHelp) {
            throw new HttpError(400, 'Choose an interactive control or the current written explanation for guidance.');
          }
          if (providers.mode === 'live' && !requested) {
            if (Date.now() - session.lastProactive < liveProactiveGuidanceIntervalMs) { await event(session, 'tutor_wait', { target: snapshot.target, details: 'local_throttle' }); return await reply(200, { decision: 'wait', target: snapshot.target, message: '' }); }
            session.lastProactive = Date.now();
          }
          const result = protectGuidance(await invoke(session, () => providers.tutor(() => session.settings).assess(snapshot, requested)), snapshot);
          if (result.decision === 'help') { session.guidance.push({ target: result.target, message: result.message }); session.guidance = session.guidance.slice(-4); }
          const guidanceDetails = [providers.mode,
            result.decision === 'help' && typeof data.guidance_id === 'string' ? `guidance_id=${data.guidance_id}` : ''].filter(Boolean).join('; ');
          await event(session, `tutor_${result.decision}`, { target: result.target, text: result.message, details: guidanceDetails });
          return await reply(200, result);
        }
        if (url.pathname === '/api/developer') {
          if (!developerEnabled) throw new HttpError(404, 'Not found.');
          if (request.method === 'PATCH') {
            const data = await body(request);
            if (typeof data.skipSeconds !== 'number' || data.skipSeconds < 1 || data.skipSeconds > 3600
              || !['short', 'balanced', 'extended'].includes(String(data.thinkingTime))
              || !['auto', 'accept', 'reject', 'technical-error'].includes(String(data.evaluator))
              || !['auto', 'help', 'wait', 'technical-error'].includes(String(data.tutor))) throw new HttpError(400, 'Invalid development settings.');
            if (providers.mode === 'live' && (data.evaluator !== 'auto' || data.tutor !== 'auto')) throw new HttpError(400, 'Simulated outcomes require AI_MODE=development and a server restart.');
            session.settings = data as unknown as DeveloperSettings;
          }
          return await reply(200, { settings: session.settings, session: session.info, checks: session.checks, guidance: session.guidance, aiRequests: { used: session.calls, limit: maxLiveCalls } });
        }
        throw new HttpError(404, 'Not found.');
      }
      throw new HttpError(404, 'Not found.');
    } catch (error) {
      const known = error instanceof HttpError;
      const fatal = !known || (error as HttpError).status === 409 && !!active;
      if (active && mutating) {
        const endedNow = fatal && !active.ended;
        if (fatal) { active.ended = true; active.technicalError = 'Technical interruption; review attempt.'; }
        active.pending = 0;
        try {
          await event(active, fatal || known && error.status >= 500 ? 'technical_error' : 'request_blocked', { result: known ? String(error.status) : 'service_failure' });
          if (endedNow && !active.evaluation) await recordSessionEnd(active, 'technical_interruption');
          await save(active);
        } catch { console.error('Activity persistence failed', { sessionId: active.info.sessionId }); }
      }
      if (!known) console.error('Activity request failed', { sessionId: active?.info.sessionId, type: error instanceof Error ? error.name : 'unknown' });
      return json(known ? error.status : 503, { message: known ? error.message : 'A technical error stopped this attempt. Your draft is saved in this tab. Please contact the researcher.', code: fatal ? 'attempt_ended' : error.status === 429 ? 'ai_limit' : 'request_error' });
    }
  };
}
