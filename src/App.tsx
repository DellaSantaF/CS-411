import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { api, ApiError, flushResearchEvents, recordResearchEvent } from './api.ts';
import { fields, liveProactiveGuidanceIntervalMs, targetField } from './shared/contracts.ts';
import type { Answer, AssessmentPhase, AssessmentProgress, EvaluationReply, FieldId, HelpTarget, LearnerContext, ResearchEventInput, SessionInfo, Stage, TutorMessage } from './shared/contracts.ts';
import { Evaluation } from './components/Evaluation.tsx';
import { activityStorage, addInteraction, explanationExample, initialState, resolved, restoredState, taskKey, taskRevealSeconds, tokenStorage } from './state.ts';
import type { ActivityState } from './state.ts';
import { parameters, parameterOrder, normalized, magnusForce } from './physics/formula.ts';
import { Treadmill } from './components/Treadmill.tsx';
import type { TreadmillPlayer } from './components/Treadmill.tsx';
import { FormulaScene } from './components/FormulaScene.tsx';
import { ParameterSymbol } from './components/ParameterSymbol.tsx';
import { Introduction } from './components/Introduction.tsx';
import { AnswerCard } from './components/AnswerCard.tsx';
import { ContextHelp } from './components/ContextHelp.tsx';
import { GuidanceDialog } from './components/GuidanceDialog.tsx';
import { Slider } from './components/Slider.tsx';
import { Assessment, AssessmentCompletion, PretestIntro } from './components/Assessment.tsx';
import { Developer } from './Developer.tsx';

function recordAnswer(state: ActivityState, id: FieldId, answer: Answer): ActivityState {
  return { ...state, answers: { ...state.answers, [id]: answer } };
}

function parameterValue(id: keyof typeof parameters, value: number) {
  const unit = parameters[id].unit;
  const digits = id === 'area' ? 4 : id === 'v' ? 2 : 3;
  return [value.toFixed(digits), unit].filter(Boolean).join('\u00a0');
}
export function App() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [state, setState] = useState<ActivityState | null>(null);
  const [loading, setLoading] = useState(true), [key, setKey] = useState(''), [entryError, setEntryError] = useState('');
  const [entering, setEntering] = useState(false), [ready, setReady] = useState(false), [motionBusy, setMotionBusy] = useState(false);
  const [tutorBusy, setTutorBusy] = useState<HelpTarget | null>(null), [tutorError, setTutorError] = useState<HelpTarget | null>(null);
  const [serviceError, setServiceError] = useState('');
  const [paletteTransition, setPaletteTransition] = useState<'pretest' | 'treadmill' | 'posttest' | null>(null);

  const player = useRef<TreadmillPlayer>(null), latest = useRef(state); latest.current = state;
  const tutorPending = useRef(false), lastAssessment = useRef(Date.now()), lastFingerprint = useRef('');
  const lastTyping = useRef(0), composing = useRef(false);
  const tutorFocus = useRef<HTMLElement | null>(null);
  const checking = useRef(new Set<FieldId>());
  const timingTask = useRef<ReturnType<typeof taskKey>>(null);
  const runningClock = useRef<{ task: NonNullable<ReturnType<typeof taskKey>>; startedAt: number } | null>(null);
  const lastTiming = useRef<Record<string, number>>({});
  const guidanceTelemetry = useRef<{ id: string; target: HelpTarget; shownAt: number } | null>(null);
  const guidanceCloseReason = useRef('closed');
  const developer = location.pathname === '/developer';
  const developerNavigation = import.meta.env.DEV && session?.developerEnabled === true;
  const activeTask = state ? taskKey(state) : null;
  function recordActivityEvent(event: Omit<ResearchEventInput, 'event_id'>) {
    if (!session || developer) return;
    recordResearchEvent(event);
  }
  function recordStage(stage: Stage) {
    if (!developer) void api('record', { stage }).catch(error => setServiceError((error as Error).message));
  }
  function recordTaskTiming(target: NonNullable<typeof activeTask>, result: 'checkpoint' | 'completed' | 'left') {
    const clock = runningClock.current;
    const pending = clock?.task === target ? performance.now() - clock.startedAt : 0;
    const elapsed = Math.round((latest.current?.timers[target] ?? 0) + pending);
    if (result === 'checkpoint' && elapsed === lastTiming.current[target]) return;
    lastTiming.current[target] = elapsed;
    recordActivityEvent({ event_type: 'task_timing', target, result, duration_ms: elapsed });
  }
  function taskCompletionResult(target: NonNullable<typeof activeTask>) {
    const current = latest.current;
    if (!current) return 'left' as const;
    if (target === 'prediction') return resolved(current.answers.prediction) ? 'completed' as const : 'left' as const;
    if (target === 'explanation') return resolved(current.answers.explanation) ? 'completed' as const : 'left' as const;
    return parameterOrder.every(id => resolved(current.answers[id])) ? 'completed' as const : 'left' as const;
  }
  function recordGuidanceDismissal() {
    const guidance = guidanceTelemetry.current;
    if (!guidance) return;
    recordActivityEvent({
      event_type: 'guidance_dismissed', target: guidance.target, value: guidance.id,
      result: guidanceCloseReason.current, duration_ms: Math.round(Math.max(0, performance.now() - guidance.shownAt)),
    });
    guidanceTelemetry.current = null;
    guidanceCloseReason.current = 'closed';
  }
  useEffect(() => {
    const typing = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.matches('input:not([type=range]), textarea, [contenteditable=true]')) lastTyping.current = Date.now();
    };
    const start = (event: Event) => { composing.current = true; typing(event); };
    const end = (event: Event) => { composing.current = false; typing(event); };
    document.addEventListener('input', typing, true);
    document.addEventListener('keydown', typing, true);
    document.addEventListener('compositionstart', start, true);
    document.addEventListener('compositionend', end, true);
    return () => {
      document.removeEventListener('input', typing, true);
      document.removeEventListener('keydown', typing, true);
      document.removeEventListener('compositionstart', start, true);
      document.removeEventListener('compositionend', end, true);
    };
  }, []);
  useEffect(() => {
    if (!sessionStorage.getItem(tokenStorage)) { setLoading(false); return; }
    void api<SessionInfo>('session').then(info => { setSession(info); setState(restoredState(info)); }).catch(error => {
      if (error instanceof ApiError && error.status === 401) { sessionStorage.removeItem(tokenStorage); sessionStorage.removeItem(activityStorage); }
      setEntryError('Your saved attempt could not be opened. Reload to try loading it again, or contact the researcher.');
    }).finally(() => setLoading(false));
  }, []);
  useEffect(() => { if (state) sessionStorage.setItem(activityStorage, JSON.stringify(state)); }, [state]);
  useEffect(() => {
    const previous = timingTask.current;
    if (previous && previous !== activeTask) recordTaskTiming(previous, taskCompletionResult(previous));
    timingTask.current = activeTask;
  }, [activeTask]);
  useEffect(() => {
    if (!activeTask) return;
    const interval = setInterval(() => recordTaskTiming(activeTask, 'checkpoint'), 30_000);
    return () => clearInterval(interval);
  }, [activeTask]);
  useEffect(() => {
    const bubble = state?.bubble;
    const current = guidanceTelemetry.current;
    if (bubble && bubble.guidanceId && current?.id !== bubble.guidanceId) {
      const shownAt = performance.now();
      guidanceTelemetry.current = { id: bubble.guidanceId, target: bubble.target, shownAt };
      guidanceCloseReason.current = 'closed';
      recordActivityEvent({ event_type: 'guidance_displayed', target: bubble.target, value: bubble.guidanceId, text: bubble.message });
    } else if (!bubble && current) {
      recordGuidanceDismissal();
    }
  }, [state?.bubble]);
  useEffect(() => {
    const onError = (event: Event) => setServiceError((event as CustomEvent<string>).detail);
    window.addEventListener('activity-error', onError);
    return () => window.removeEventListener('activity-error', onError);
  }, []);
  const participationDone = state?.evaluation.page === 'done';
  useEffect(() => {
    if (!session || developer || participationDone) return;
    let focused = !document.hidden && document.hasFocus();
    const update = () => {
      const next = !document.hidden && document.hasFocus();
      if (next === focused) return;
      focused = next;
      if (!next && timingTask.current) recordTaskTiming(timingTask.current, 'checkpoint');
      recordActivityEvent({ event_type: next ? 'tab_focus_gained' : 'tab_focus_lost', target: 'tab' });
      flushResearchEvents();
    };
    const pageHide = () => {
      if (timingTask.current) recordTaskTiming(timingTask.current, 'checkpoint');
      flushResearchEvents();
    };
    window.addEventListener('focus', update);
    window.addEventListener('blur', update);
    window.addEventListener('pagehide', pageHide);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.removeEventListener('focus', update);
      window.removeEventListener('blur', update);
      window.removeEventListener('pagehide', pageHide);
      document.removeEventListener('visibilitychange', update);
    };
  }, [session, developer, participationDone]);
  useEffect(() => {
    if (state?.stage === 'treadmill' && state.phase === 'prediction' && !motionBusy) {
      document.querySelector<HTMLButtonElement>('.prediction-choices button:not(:disabled)')?.focus({ preventScroll: true });
      document.querySelector('#task-window')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }, [state?.phase, motionBusy, state?.stage]);
  useEffect(() => {
    if (state?.posttestIntroPending) return;
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [state?.stage, state?.pretestIntroPending, state?.posttestIntroPending]);
  useEffect(() => {
    if (developer || !activeTask || state?.stage === 'formula' && !state.formulaIntroduced) return;
    let previous = performance.now(), visible = !document.hidden;
    if (visible) runningClock.current = { task: activeTask, startedAt: previous };
    const tick = () => {
      const now = performance.now(), delta = visible ? now - previous : 0; previous = now; visible = !document.hidden;
      runningClock.current = visible ? { task: activeTask, startedAt: now } : null;
      if (delta <= 0) return;
      setState(current => { const task = current && taskKey(current); return current && task === activeTask ? { ...current, timers: { ...current.timers, [task]: current.timers[task] + delta } } : current; });
    };
    const interval = setInterval(tick, 500); document.addEventListener('visibilitychange', tick);
    return () => {
      runningClock.current = null;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [developer, activeTask, state?.formulaIntroduced]);

  function snapshot(current: ActivityState, target: HelpTarget): LearnerContext {
    const task = taskKey(current), elapsed = task ? current.timers[task] : 0;
    const relevant: FieldId[] = current.stage === 'formula' ? parameterOrder : current.phase === 'prediction' ? ['prediction'] : ['explanation'];
    return { stage: current.stage, phase: current.phase, target,
      drafts: Object.fromEntries(relevant.map(id => [id, current.answers[id].text.slice(0, 1200)])),
      outcomes: Object.fromEntries(relevant.map(id => [id, current.answers[id].status])),
      exploredControls: current.exploredControls, parameters: current.parameters, treadmill: current.stage === 'treadmill' ? { controls: current.belt, observedRun: current.lastRun } : undefined, recentInteractions: current.interactions.slice(-8),
      elapsedMs: elapsed, timeWithoutProgressMs: task ? elapsed - current.progressAt[task] : 0, priorGuidance: [] };
  }
  async function ask(target: HelpTarget, requested: boolean) {
    const current = latest.current;
    if (!current || current.bubble || tutorPending.current || current.stage === 'formula' && !current.formulaIntroduced) return;
    if (!requested && (composing.current || checking.current.size > 0 || Date.now() - lastTyping.current < 2000)) return;
    if (current.stage !== 'formula' && !(current.stage === 'treadmill' && current.phase !== 'setup')) return;
    tutorFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    tutorPending.current = true; setTutorBusy(target); setTutorError(null); lastAssessment.current = Date.now();
    const stage = current.stage, phase = current.phase;
    const guidanceId = crypto.randomUUID();
    try {
      const response = await api<TutorMessage>('tutor', { requested, context: snapshot(current, target), guidance_id: guidanceId });
      const result = { ...response, guidanceId };
      setState(value => {
        if (!value || value.stage !== stage || value.phase !== phase || value.bubble || result.decision !== 'help') return value;
        if (JSON.stringify(value.parameters) !== JSON.stringify(current.parameters) || JSON.stringify(value.belt) !== JSON.stringify(current.belt) || JSON.stringify(value.lastRun) !== JSON.stringify(current.lastRun)) return value;
        const field = targetField(result.target);
        if (field && resolved(value.answers[field]) && (!requested || result.target.startsWith('slider-'))) return value;
        return { ...value, bubble: result };
      });
    } catch { setTutorError(target); }
    finally {
      tutorPending.current = false; setTutorBusy(null);
      requestAnimationFrame(() => {
        if (!latest.current?.bubble && tutorFocus.current?.isConnected) tutorFocus.current.focus({ preventScroll: true });
      });
    }
  }
  useEffect(() => {
    if (developer || session?.condition !== 'proactive') return;
    const assess = () => {
      const current = latest.current;
      const interval = session?.aiMode === 'live' ? liveProactiveGuidanceIntervalMs : 45_000;
      if (document.hidden || !current || current.bubble || tutorPending.current || composing.current || Date.now() - lastTyping.current < 2000 || Date.now() - lastAssessment.current < interval) return;
      if (!(current.stage === 'formula' || current.stage === 'treadmill' && current.phase !== 'setup'
        && !(session?.aiMode === 'live' && current.phase === 'prediction'))) return;
      const target: HelpTarget = current.stage === 'formula' ? 'formula-scene' : current.phase === 'prediction' ? 'prediction' : 'explanation';
      if (target !== 'formula-scene' && resolved(current.answers[target as FieldId])) return;
      if (current.stage === 'formula' && parameterOrder.every(id => resolved(current.answers[id]))) return;
      const context = snapshot(current, target);
      const fingerprint = JSON.stringify([context.drafts, context.outcomes, context.recentInteractions, Math.floor(context.timeWithoutProgressMs / interval)]);
      if (fingerprint === lastFingerprint.current) return;
      lastFingerprint.current = fingerprint; void ask(target, false);
    };
    const interval = setInterval(assess, 5000); return () => clearInterval(interval);
  }, [developer, session?.condition, session?.aiMode]);
  useEffect(() => {
    if (developer || !state || session?.condition !== 'proactive' || sessionStorage.getItem('magnus.dev.assess') !== '1'
      || session?.aiMode === 'live' && state.stage === 'treadmill' && state.phase === 'prediction') return;
    sessionStorage.removeItem('magnus.dev.assess');
    void ask(state.stage === 'formula' ? 'formula-scene' : state.phase === 'prediction' ? 'prediction' : 'explanation', false);
  }, [developer, session?.condition, state?.sessionId]);

  async function enter() {
    if (!key.trim() || entering) return;
    setEntering(true); setEntryError('');
    try {
      const result = await api<{ token: string; session: SessionInfo }>('session', { key });
      sessionStorage.setItem(tokenStorage, result.token); setSession(result.session); setState(initialState(result.session)); setServiceError('');
      if (!developer) setPaletteTransition('pretest');
    } catch (error) { setEntryError((error as Error).message); }
    finally { setEntering(false); }
  }
  const updateAnswer = (id: FieldId, change: Partial<Answer>) => setState(current => current ? { ...current, answers: { ...current.answers, [id]: { ...current.answers[id], ...change } } } : current);
  async function check(id: FieldId) {
    const current = latest.current, answer = current?.answers[id];
    if (!current || !answer?.text.trim() || resolved(answer) || checking.current.has(id)) return;
    checking.current.add(id); updateAnswer(id, { status: 'checking', feedback: '' });
    try {
      const result = await api<EvaluationReply>('evaluate', { field: id, text: answer.text, revision: answer.revision });
      const latestState = latest.current;
      if (latestState?.stage !== current.stage || latestState.answers[id].revision !== result.revision) return;
      const feedback = result.accepted ? '' : result.feedback || 'Describe what you observed a little more precisely.';
      recordActivityEvent({
        event_type: 'evaluator_feedback', target: id,
        value: result.accepted ? (id === 'explanation' ? 'Completed' : 'Discovered') : feedback,
      });
      if (result.accepted) {
        const task = taskKey(latestState);
        if (id === 'explanation' || parameterOrder.includes(id as typeof parameterOrder[number])) {
          recordActivityEvent({
            event_type: 'learning_outcome', target: id,
            result: id === 'explanation' ? 'accepted' : 'discovered',
            duration_ms: Math.round(task ? latestState.timers[task] : 0),
            text: id === 'explanation' ? undefined : parameters[id as keyof typeof parameters].example,
          });
        }
        if (latestState.bubble?.target === id) guidanceCloseReason.current = 'answer_accepted';
      }
      setState(value => {
        if (!value || value.stage !== current.stage || value.answers[id].revision !== result.revision) return value;
        const task = taskKey(value);
        const changed = addInteraction(value, 'check', id, result.accepted ? 'accepted' : 'not accepted');
        return recordAnswer({
          ...changed, bubble: result.accepted && changed.bubble?.target === id ? null : changed.bubble,
          progressAt: result.accepted && task ? { ...value.progressAt, [task]: value.timers[task] } : value.progressAt,
        }, id, {
          ...value.answers[id], status: result.accepted ? 'accepted' : 'editable', checks: value.answers[id].checks + 1,
          feedback,
        });
      });
    } catch (error) {
      const feedback = (error as Error).message;
      if (latest.current?.stage === current.stage) {
        recordActivityEvent({ event_type: 'evaluator_feedback', target: id, value: feedback });
        updateAnswer(id, { status: 'editable', feedback });
      }
    }
    finally { checking.current.delete(id); }
  }
  function reveal(id: FieldId) {
    const current = latest.current;
    if (!current || !session || current.answers[id].status !== 'editable') return;
    const task = taskKey(current);
    if (!task || task === 'prediction' || current.timers[task] < taskRevealSeconds(session.skipSeconds, task) * 1000) return;
    const example = id === 'explanation' ? explanationExample : parameters[id as keyof typeof parameters].example;
    recordActivityEvent({ event_type: 'example_revealed', target: id, result: 'timed_example', duration_ms: Math.round(current.timers[task]), text: example });
    if (current.bubble?.target === id) guidanceCloseReason.current = 'example_revealed';
    setState(current => {
      if (!current || !session || current.answers[id].status !== 'editable') return current;
      return recordAnswer({
        ...addInteraction(current, 'reveal', id, 'example'), bubble: current.bubble?.target === id ? null : current.bubble,
      }, id, { ...current.answers[id], status: 'revealed', example, feedback: '' });
    });
  }
  function go(stage: Stage, animatePalette = false) {
    if (latest.current?.bubble) {
      guidanceCloseReason.current = 'stage_change';
      recordGuidanceDismissal();
    }
    const task = timingTask.current;
    if (task) {
      recordTaskTiming(task, taskCompletionResult(task));
      timingTask.current = null;
    }
    const posttestCover = stage === 'posttest' && animatePalette && latest.current?.assessments.posttest.currentTask === 0;
    if (!posttestCover) recordStage(stage);
    setPaletteTransition(animatePalette && (stage === 'treadmill' || stage === 'posttest') ? stage : null);
    setState(current => current ? {
      ...addInteraction(current, 'stage', stage, 'entered'), stage, bubble: null,
      pretestIntroPending: false,
      posttestIntroPending: stage === 'posttest' && animatePalette && current.assessments.posttest.currentTask === 0,
    } : current);
    setTutorError(null);
  }
  function developerStep(direction: -1 | 1) {
    if (!developerNavigation || !state) return;
    const stage = stages[stages.indexOf(state.stage) + direction];
    if (!stage) return;
    setMotionBusy(false); setReady(false);
    go(stage);
  }
  async function completeAssessment(phase: AssessmentPhase, answers: string[]) {
    await api('assessment', { phase, answers });
    setState(current => {
      if (!current) return current;
      const progress = { ...current.assessments[phase], answers, currentTask: answers.length, draft: '', calculation: '', vector: null, submitted: true };
      return { ...current, assessments: { ...current.assessments, [phase]: progress } };
    });
    setTutorError(null);
  }
  function updateAssessment(phase: AssessmentPhase, progress: AssessmentProgress) {
    setState(current => current ? { ...current, assessments: { ...current.assessments, [phase]: progress } } : current);
  }
  function dismiss() {
    guidanceCloseReason.current = 'participant_dismissed';
    setState(current => current ? { ...addInteraction(current, 'guidance', current.bubble?.target ?? '', 'dismissed'), bubble: null } : current);
    lastAssessment.current = Date.now();
    requestAnimationFrame(() => tutorFocus.current?.isConnected && tutorFocus.current.focus({ preventScroll: true }));
  }
  function help(target: HelpTarget) {
    if (!session || !state) return null;
    if (fields.includes(target as FieldId) && resolved(state.answers[target as FieldId]) && tutorBusy !== target && state.bubble?.target !== target) return null;
    const parameter = target.startsWith('slider-') ? target.slice(7) as keyof typeof parameters : null;
    const label = parameter ? resolved(state.answers[parameter]) ? parameters[parameter].name : `Parameter ${parameters[parameter].number}` : target === 'explanation' ? 'your written explanation' : target.replace('treadmill-', 'treadmill ');
    return <ContextHelp target={target} label={label} condition={session.condition} allowInputHelp={session.aiMode === 'live'} disabled={!!parameter && resolved(state.answers[parameter])} bubble={state.bubble} busy={tutorBusy} error={tutorError} request={target => void ask(target, true)} dismiss={dismiss} />;
  }
  function answer(id: FieldId, label: string, allowReveal = false) {
    return <AnswerCard id={id} label={label} answer={state!.answers[id]} help={help(id)} allowReveal={allowReveal}
      onText={text => { const value = latest.current!.answers[id]; updateAnswer(id, { text, revision: value.revision + 1, feedback: '' }); }}
      onCheck={() => void check(id)} onReveal={() => reveal(id)} />;
  }
  const stageLabel = !state ? 'Participant entry' : ({ pretest: 'Pre-test', treadmill: 'Treadmill', introduction: 'Introduction', formula: 'Formula exploration', posttest: 'Post-test', evaluation: 'Evaluation' })[state.stage];
  const stages: Stage[] = ['pretest', 'treadmill', 'introduction', 'formula', 'posttest', 'evaluation'];
  const count = state ? parameterOrder.filter(id => resolved(state.answers[id])).length : 0;
  const allParametersResolved = count === parameterOrder.length;
  const formulaComplete = allParametersResolved && state?.formulaExploring;
  const densityTerm = state && resolved(state.answers.rho) ? 'ρ' : '?';
  function parameterControls() {
    if (!state) return null;
    return <div className="parameter-controls">{parameterOrder.map(id => {
      const p = parameters[id], known = resolved(state.answers[id]);
      const valueAt = (position: number) => p.min + position / 100 * (p.max - p.min);
      return <div className={formulaComplete ? "parameter-control review-control" : "parameter-control discovery-control"} key={id} style={{ '--parameter': p.color } as CSSProperties}>
        <div className="parameter-heading"><label htmlFor={`slider-${id}`}>{known ? p.name : `Parameter ${p.number}`}</label>{!known && help(`slider-${id}`)}</div>
        <Slider id={`slider-${id}`} min="0" max="100" step="1" value={Math.round(normalized(id, state.parameters[id]) * 100)} aria-describedby={formulaComplete ? `meaning-${id}` : undefined} aria-valuetext={known ? parameterValue(id, state.parameters[id]) : undefined}
          onCommit={position => recordActivityEvent({ event_type: 'slider_released', target: `slider-${id}`, value: String(Number(valueAt(position).toFixed(4))) })}
          onChange={position => {
            const next = valueAt(position);
            setState(value => value ? { ...addInteraction(value, 'slider', `slider-${id}`, next.toFixed(3)), parameters: { ...value.parameters, [id]: next } } : value);
          }} />
        <output htmlFor={`slider-${id}`}>{known && <><ParameterSymbol id={id} /> = {formulaComplete ? parameterValue(id, state.parameters[id]) : `${state.parameters[id].toFixed(id === 'area' ? 3 : 2)} ${p.unit}`}</>}</output>
        {formulaComplete && <p id={`meaning-${id}`} className="parameter-description">{p.example}</p>}
      </div>;
    })}</div>;
  }
  const assessmentPhase = state?.stage === 'pretest' || state?.stage === 'posttest' ? state.stage : null;
  const assessmentProgress = assessmentPhase && state ? state.assessments[assessmentPhase] : null;
  let progress = 0;
  if (assessmentProgress) {
    progress = (assessmentPhase === 'pretest' ? 0 : 88) + assessmentProgress.answers.length * 2;
  } else if (state?.stage === 'treadmill') {
    progress = state.phase === 'setup' ? 12 : state.phase === 'prediction' ? 23 : 36;
  } else if (state?.stage === 'introduction') {
    progress = 48;
  } else if (state?.stage === 'formula') {
    progress = 60 + count * 6;
  } else if (state?.stage === 'evaluation') {
    progress = 100;
  }
  const eligible = !!state && !!session && (state.stage === 'formula' ? state.timers.formula : state.timers.explanation) >= taskRevealSeconds(session.skipSeconds, state.stage === 'treadmill' ? 'explanation' : 'formula') * 1000;
  return <>
    {paletteTransition && state?.stage === paletteTransition && <div className={`palette-transition to-${paletteTransition}`} aria-hidden="true" onAnimationEnd={() => setPaletteTransition(null)} />}
    <div className="progress" role="progressbar" aria-label="Activity progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>
    {tutorBusy && <span className="simulation-announcement" role="status">{session?.condition === 'proactive' ? 'Considering whether guidance would help.' : 'Preparing guidance. Please wait.'}</span>}
    <main onClickCapture={event => {
      if (!(event.target instanceof Element)) return;
      const target = event.target.closest<HTMLButtonElement>('button[data-research-button]:enabled')?.dataset.researchButton;
      if (target) recordActivityEvent({ event_type: 'button_clicked', target });
    }} className={assessmentPhase && !developer ? 'assessment-page' : undefined} inert={tutorBusy !== null} aria-busy={tutorBusy !== null}>
      {session && state && !developer && <header className="activity-header"><h1 tabIndex={-1}>{state.stage === 'treadmill' ? 'Treadmill exploration' : state.stage === 'formula' ? 'Magnus Force Formula' : stageLabel}</h1>{developerNavigation && <nav className="developer-navigation" aria-label="Developer page navigation"><button className="quiet" disabled={state.stage === stages[0]} onClick={() => developerStep(-1)}>Previous</button><button className="quiet" disabled={state.stage === stages[stages.length - 1]} onClick={() => developerStep(1)}>Next</button></nav>}</header>}
      {serviceError && <p className="feedback" role="alert">{serviceError}</p>}
      {loading ? <p role="status">Loading session…</p> : developer ? <Developer session={session} /> : !session || !state ? <section className="entry card"><h1>Enter your key</h1><form onSubmit={event => { event.preventDefault(); void enter(); }}><p>This is the same 5-digit key you entered in the Google form before.</p><label htmlFor="participant-key">Participant key</label><input id="participant-key" value={key} autoComplete="off" autoCapitalize="off" aria-invalid={!!entryError} aria-describedby={entryError ? "entry-error" : undefined} onChange={event => setKey(event.target.value)} disabled={entering} /><button disabled={!key.trim() || entering}>{entering ? 'Opening session…' : 'Start experiment'}</button>{entryError && <p id="entry-error" className="feedback entry-error" role="alert">{entryError}</p>}</form></section> : <>
        {state.stage === 'pretest' && (state.assessments.pretest.submitted
          ? <AssessmentCompletion message="Your pre-test responses have been recorded." action="Start the learning experience" onContinue={() => go('treadmill', true)} />
          : state.pretestIntroPending
            ? <PretestIntro onStart={() => {
              recordStage('pretest');
              setState(current => current ? { ...current, pretestIntroPending: false } : current);
            }} />
            : <Assessment phase="pretest" progress={state.assessments.pretest}
              onProgressChange={progress => updateAssessment('pretest', progress)}
              onConfirm={(task, value) => recordActivityEvent({ event_type: 'assessment_answer', target: `task_${task + 1}`, value })}
              onComplete={answers => completeAssessment('pretest', answers)} />)}
        {state.stage === 'treadmill' && <div className="layout"><Treadmill ref={player} initialPhase={state.phase} belt={state.belt} lastRun={state.lastRun} previousRun={state.previousRun} sceneHelp={help('treadmill-scene')} directionHelp={help('treadmill-direction')} speedHelp={help('treadmill-speed')}
          onBelt={(belt, target) => {
            const value = target === 'treadmill-direction' ? (belt.direction === -1 ? 'left' : 'right') : String(belt.beltSpeed);
            if (target === 'treadmill-direction') recordActivityEvent({ event_type: 'exploration_change', target, value });
            setState(existing => {
              if (!existing || existing.belt.direction === belt.direction && existing.belt.beltSpeed === belt.beltSpeed) return existing;
              return { ...addInteraction(existing, 'slider', target, value), belt };
            });
          }}
          onSpeedCommit={speed => recordActivityEvent({ event_type: 'slider_released', target: 'treadmill-speed', value: String(speed) })}
          onRun={(lastRun, repeated) => {
            recordActivityEvent({ event_type: 'treadmill_run', target: repeated ? 'run-again' : 'drop-ball',
              value: JSON.stringify({ belt_speed: lastRun.beltSpeed, direction: lastRun.direction }), result: repeated ? 'repeat' : 'initial' });
            setMotionBusy(true);
            setState(value => value ? { ...addInteraction(value, 'run', 'treadmill', `${lastRun.direction}:${lastRun.beltSpeed}`), previousRun: value.phase === 'exploration' ? value.lastRun : value.previousRun, lastRun } : value);
          }}
          onReady={() => { setReady(true); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("#drop-ball")?.focus({ preventScroll: true })); }} onPrediction={() => { setMotionBusy(false); setState(value => value ? { ...value, phase: 'prediction' } : value); }}
          onFinished={() => {
            if (timingTask.current === 'prediction') {
              recordTaskTiming('prediction', taskCompletionResult('prediction'));
              timingTask.current = null;
            }
            setMotionBusy(false);
            setState(value => value ? { ...value, phase: 'exploration' } : value);
          }} />
          <section id="task-window" className={`task card ${state.phase !== 'setup' && !motionBusy ? 'is-current' : ''}`} aria-label="Current task">
            {state.phase === 'setup' && !motionBusy ? <><h2>Before starting</h2><p>{ready ? 'Select Drop ball to begin.' : 'Confirm both descriptions in the scene, then drop the ball.'}</p><button id="drop-ball" disabled={!ready} onClick={() => player.current?.drop()}>Drop ball</button></> : state.phase !== 'exploration' && motionBusy ? <><h2>Observe the motion</h2><p>The simulation shows the drop, contact, and rising path.</p></> : state.phase === 'prediction' ? <><div className="guidance-heading"><h2 className="task-number">Task 1</h2>{session.aiMode === 'live' ? null : help('prediction')}</div><p className="task-prompt">Which way will the ball’s path bend as it rises?</p><div className="prediction-choices" role="group" aria-label="Your prediction">{(['Left', 'Straight', 'Right'] as const).map((choice, index) => <button key={choice} aria-pressed={state.answers.prediction.text === choice} onClick={() => {
              recordActivityEvent({ event_type: 'prediction_selected', target: 'prediction', value: choice });
              setState(value => value ? { ...addInteraction(value, 'prediction', 'prediction', choice), bubble: null, answers: { ...value.answers, prediction: { ...value.answers.prediction, text: choice, status: 'accepted', revision: value.answers.prediction.revision + 1 } } } : value);
            }}><span aria-hidden="true">{['↖', '↑', '↗'][index]}</span>{choice}</button>)}</div>{resolved(state.answers.prediction) && <p className="feedback" role="status">Prediction selected. You can change it before revealing.</p>}<button className="flow-action reveal-action" disabled={!resolved(state.answers.prediction)} data-research-button="reveal-trajectory" onClick={() => { setMotionBusy(true); player.current?.reveal(); }}>Reveal what happens</button></> : <><p className="exploration-invitation">Explore the Treadmill Controls below the simulation. Change the direction or speed, then select Run again to compare the paths.</p><h2 className="task-number">Task 2</h2><p className="task-prompt">Why does the ball’s path bend opposite to the treadmill’s direction? What influences how much it bends?</p><p className="task-guidance">Focus on the path’s direction, not the direction the ball spins. Keep your answer brief (one or two sentences). You can revise and check as often as needed; there is no per-question attempt limit.</p>{answer('explanation', 'Your explanation', eligible)}<button className="flow-action continue-action" disabled={!resolved(state.answers.explanation)} data-research-button="continue-to-introduction" onClick={() => go('introduction')}>Continue</button></>}
          </section></div>}
        {state.stage === 'introduction' && <Introduction onContinue={() => go('formula')} />}
        {state.stage === 'formula' && <>{!state.formulaIntroduced && <GuidanceDialog label="About this simulation" close={() => {
          recordActivityEvent({ event_type: 'button_clicked', target: 'close-formula-description' });
          setState(value => value ? { ...value, formulaIntroduced: true } : value);
        }}><h2>About this simulation</h2><p>This is a spinning ball moving through air.</p><p>The view follows the ball, so its centre stays still while the surrounding air moves past it.</p></GuidanceDialog>}<div className={`formula-layout ${formulaComplete ? 'formula-complete' : ''}`}><section className="formula-simulation" aria-label="Formula simulation and controls"><div className="scene"><FormulaScene values={state.parameters} /></div>
          {!formulaComplete && parameterControls()}

          {formulaComplete ? <div className="formula formula-calculation" aria-label="Magnus force formula">
            <span className="force-symbol">F<sub>Magnus</sub></span><span className="formula-equals">=</span>
            <div className="formula-expression">
              <span>½</span>
              {(['rho', 'cl', 'area', 'v'] as const).map(id => <span className="formula-factor" key={id}>· <span className="formula-term" style={{ '--parameter': parameters[id].color } as CSSProperties}><ParameterSymbol id={id} />{id === 'v' && <sup>2</sup>}</span></span>)}
            </div>
            <span className="formula-equals">=</span>
            <div className="formula-expression formula-values">
              <span>½</span>
              {(['rho', 'cl', 'area', 'v'] as const).map(id => <span className="formula-factor" key={id}>· <span className="formula-term" style={{ '--parameter': parameters[id].color } as CSSProperties}>{id === 'v' ? <>({parameterValue(id, state.parameters[id])})<sup>2</sup></> : parameterValue(id, state.parameters[id])}</span></span>)}
            </div>
            <span className="formula-equals">≈</span><span className="formula-result">{magnusForce(state.parameters).toFixed(3)} N</span>
          </div> : <div className="formula" aria-label="Magnus force formula"><div><span className="force-symbol">F<sub>Magnus</sub></span> = <span className={`formula-term ${resolved(state.answers.cl) ? '' : 'masked'}`} style={{ '--parameter': parameters.cl.color } as CSSProperties}>{resolved(state.answers.cl) ? <>C<sub>L</sub></> : '?'}</span></div><div>· ½ · <span className={`formula-term ${resolved(state.answers.rho) ? '' : 'masked'}`} style={{ '--parameter': parameters.rho.color } as CSSProperties}>{densityTerm}</span></div><div>· <span className={`formula-term ${resolved(state.answers.v) ? '' : 'masked'}`} style={{ '--parameter': parameters.v.color } as CSSProperties}>{resolved(state.answers.v) ? <>v<sup>2</sup></> : '?'}</span></div><div>· <span className={`formula-term ${resolved(state.answers.area) ? '' : 'masked'}`} style={{ '--parameter': parameters.area.color } as CSSProperties}>{resolved(state.answers.area) ? 'A' : '?'}</span></div><div className="formula-result">= {magnusForce(state.parameters).toFixed(3)} N</div></div>}
          {!formulaComplete && resolved(state.answers.cl) && <p className="mapping-note">Spin is an illustrative cue for lift coefficient.</p>}
        </section>{formulaComplete ? <section className="formula-review" aria-label="Explore the discovered parameters"><div className="formula-explore"><h2>Explore again</h2><p>Play with the sliders again to see how each parameter affects the simulation and Magnus force. Finish when you feel you understand them.</p></div>{parameterControls()}</section> : <section className="formula-task task card is-current" aria-label="Parameter discovery responses"><h2>Describe each parameter</h2><p>Experiment with the sliders, then identify the physical property each controls. You can revise and check each response as often as needed; there is no per-question attempt limit.</p>{parameterOrder.map(id => <div className="parameter-answer" key={id} style={{ '--parameter': parameters[id].color } as CSSProperties}>{answer(id, `Parameter ${parameters[id].number}:`, eligible)}</div>)}{eligible && count < 4 && <p className="fallback-note">Example descriptions are now available for unresolved responses.</p>}</section>}</div>
        <div className="formula-footer"><p role="status">{parameterOrder.filter(id => state.answers[id].status === 'accepted').length}/4 discovered{parameterOrder.some(id => state.answers[id].status === 'revealed') && ` · ${parameterOrder.filter(id => state.answers[id].status === 'revealed').length} revealed`}</p>{formulaComplete
          ? <button className="flow-action" data-research-button="finish-learning" onClick={() => go('posttest', true)}>Finish learning experience</button>
          : <button className="flow-action" disabled={!allParametersResolved} data-research-button="explore-discovered-parameters" onClick={() => {
            setState(current => current ? { ...current, formulaExploring: true } : current);
            window.scrollTo(0, 0);
          }}>Next</button>}</div></>}
        {state.stage === 'posttest' && (state.assessments.posttest.submitted
          ? <AssessmentCompletion message="Your responses have been recorded." detail="What remains is a little questionnaire for you to fill out." action="Go to evaluation" onContinue={() => go('evaluation')} />
          : state.posttestIntroPending
            ? <AssessmentCompletion message="You’ve completed the learning experience." action="Continue to the post-test" onContinue={() => {
                recordStage('posttest');
                setState(current => current ? { ...current, posttestIntroPending: false } : current);
              }} />
            : <Assessment phase="posttest" progress={state.assessments.posttest}
              onProgressChange={progress => updateAssessment('posttest', progress)}
              onConfirm={(task, value) => recordActivityEvent({ event_type: 'assessment_answer', target: `task_${task + 1}`, value })}
              onComplete={answers => completeAssessment('posttest', answers)} />)}
        {state.stage === 'evaluation' && <Evaluation progress={state.evaluation} onChange={evaluation => setState(value => value ? { ...value, evaluation } : value)} onSubmit={async submission => { await api('evaluation', submission); setState(value => value ? { ...value, evaluation: { ...value.evaluation, page: 'done' } } : value); window.scrollTo(0, 0); }} />}
      </>}
    </main>
  </>;
}


