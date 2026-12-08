import type { Answer, AssessmentPhase, AssessmentProgress, FieldId, Interaction, LearningTask, ParameterId, SessionInfo, Stage, TreadmillPhase, TutorMessage } from './shared/contracts.ts';
import { fields } from './shared/contracts.ts';
import { initialParameters } from './physics/formula.ts';
import { qualitativeMaxLength, qualitativeQuestions, type QuestionnaireProgress } from './shared/questionnaire.ts';
export const activityStorage = 'magnus.activity.v1';
export const tokenStorage = 'magnus.session.token';
export interface ActivityState {
  sessionId: string; stage: Stage; phase: TreadmillPhase;
  answers: Record<FieldId, Answer>; parameters: Record<ParameterId, number>;
  assessments: Record<AssessmentPhase, AssessmentProgress>;
  pretestIntroPending: boolean;
  posttestIntroPending: boolean;
  formulaExploring: boolean;
  evaluation: QuestionnaireProgress;
  belt: { beltSpeed: number; direction: number }; lastRun: { beltSpeed: number; direction: number };
  previousRun: { beltSpeed: number; direction: number } | null;
  timers: Record<LearningTask, number>;
  progressAt: Record<LearningTask, number>;
  formulaIntroduced: boolean; exploredControls: string[]; interactions: Interaction[]; bubble: TutorMessage | null;
}
export function initialAssessmentProgress(): AssessmentProgress {
  return { currentTask: 0, answers: [], draft: '', calculation: '', vector: null, submitted: false };
}
function restoreAssessmentProgress(saved: unknown): AssessmentProgress {
  const fresh = initialAssessmentProgress();
  if (!saved || typeof saved !== 'object') return fresh;
  const candidate = saved as Partial<AssessmentProgress>;
  const savedAnswers = Array.isArray(candidate.answers) && candidate.answers.length <= 6
    && candidate.answers.every(answer => typeof answer === 'string' && answer.length <= 5000)
    ? candidate.answers : [];
  const submitted = candidate.submitted === true && savedAnswers.length === 6;
  const answers = submitted ? savedAnswers : savedAnswers.slice(0, 5);
  const currentTask = submitted ? 6 : answers.length;
  const vector = candidate.vector && typeof candidate.vector === 'object'
    && ['startX', 'startY', 'endX', 'endY'].every(key => Number.isFinite(candidate.vector?.[key as keyof typeof candidate.vector]))
    ? candidate.vector : null;
  return {
    currentTask,
    answers,
    draft: typeof candidate.draft === 'string' && candidate.draft.length <= 5000 ? candidate.draft : '',
    calculation: typeof candidate.calculation === 'string' && candidate.calculation.length <= 5000 ? candidate.calculation : '',
    vector,
    submitted,
  };
}
export function restoreAssessments(saved: unknown): ActivityState['assessments'] {
  const values = saved && typeof saved === 'object' ? saved as Partial<Record<AssessmentPhase, unknown>> : {};
  return { pretest: restoreAssessmentProgress(values.pretest), posttest: restoreAssessmentProgress(values.posttest) };
}
export function initialState(session: SessionInfo): ActivityState {
  return { sessionId: session.sessionId, stage: 'pretest', phase: 'setup',
    answers: Object.fromEntries(fields.map(id => [id, { text: '', status: 'editable', feedback: '', revision: 0, checks: 0 }])) as Record<FieldId, Answer>,
    assessments: restoreAssessments(null),
    pretestIntroPending: true,
    posttestIntroPending: false,
    formulaExploring: false,
    evaluation: { page: 'instructions', answers: Array(8).fill(null), qualitativeAnswers: qualitativeQuestions.map(() => '') },
    parameters: initialParameters(), belt: { beltSpeed: 8, direction: 1 }, lastRun: { beltSpeed: 8, direction: 1 }, previousRun: null,
    timers: { prediction: 0, explanation: 0, formula: 0 }, progressAt: { prediction: 0, explanation: 0, formula: 0 }, formulaIntroduced: false, exploredControls: [], interactions: [], bubble: null };
}
export function restoredState(session: SessionInfo): ActivityState {
  const fresh = initialState(session);
  try {
    const value = JSON.parse(sessionStorage.getItem(activityStorage) ?? 'null') as ActivityState | null;
    if (!value || value.sessionId !== session.sessionId || !['pretest', 'treadmill', 'introduction', 'formula', 'posttest', 'evaluation'].includes(value.stage)) return fresh;
    value.formulaExploring = value.formulaExploring === true;
    value.assessments = restoreAssessments(value.assessments);
    value.pretestIntroPending = value.pretestIntroPending === true && value.stage === 'pretest' && value.assessments.pretest.currentTask === 0;
    value.posttestIntroPending = value.posttestIntroPending === true && value.stage === 'posttest' && value.assessments.posttest.currentTask === 0;
    if (!value.evaluation || !['instructions', 'questions', 'qualitative', 'done'].includes(value.evaluation.page) || !Array.isArray(value.evaluation.answers) || value.evaluation.answers.length !== 8 || !value.evaluation.answers.every(n => n === null || Number.isInteger(n) && n >= 1 && n <= 7)) value.evaluation = fresh.evaluation;
    if (value.evaluation.page === 'qualitative' && value.evaluation.answers.includes(null)) value.evaluation.page = 'questions';
    if (!Array.isArray(value.evaluation.qualitativeAnswers) || value.evaluation.qualitativeAnswers.length !== qualitativeQuestions.length
      || !value.evaluation.qualitativeAnswers.every(answer => typeof answer === 'string' && answer.length <= qualitativeMaxLength)) {
      value.evaluation.qualitativeAnswers = fresh.evaluation.qualitativeAnswers;
    }
    for (const field of fields) {
      const answer = value.answers[field];
      if (!answer || typeof answer.text !== 'string') return fresh;
      if (answer.status === 'checking') { answer.status = 'editable'; answer.feedback = 'Please check your response again.'; }
    }
    value.previousRun ??= null; value.formulaIntroduced ??= false; value.exploredControls ??= [];
    // Existing development sessions may contain the earlier free-text prediction.
    if (!['Left', 'Straight', 'Right'].includes(value.answers.prediction.text) && value.phase === 'prediction') value.answers.prediction = fresh.answers.prediction;
    if (value.bubble) {
      const target = value.bubble.target;
      if (['cl', 'rho', 'v', 'area'].includes(target)) value.bubble.target = `slider-${target}` as TutorMessage['target'];
      else if (target === 'explanation' || target === 'treadmill-scene') value.bubble.target = 'treadmill-direction';
      else if (target === 'formula-scene') value.bubble.target = 'slider-cl';
    }
    return value;
  } catch { return fresh; }
}
export function taskKey(state: ActivityState): keyof ActivityState['timers'] | null {
  if (state.stage === 'formula') return 'formula';
  if (state.stage === 'treadmill' && state.phase === 'exploration') return 'explanation';
  if (state.stage === 'treadmill' && state.phase === 'prediction') return 'prediction';
  return null;
}
export function addInteraction(state: ActivityState, kind: string, target: string, value: string): ActivityState {
  return { ...state, exploredControls: kind === 'slider' ? [...new Set([...state.exploredControls, target])] : state.exploredControls, interactions: [...state.interactions, { kind, target, value, at: Date.now() }].slice(-8) };
}
export const taskRevealSeconds = (baseSeconds: number, task: string) => task === 'explanation' ? baseSeconds * 1.5 : baseSeconds;
export const resolved = (answer: Answer) => answer.status === 'accepted' || answer.status === 'revealed';
export const explanationExample = 'The ball curves in the opposite direction to the treadmill because it is spinning. Its spin produces a deflecting force as it moves through air.';
