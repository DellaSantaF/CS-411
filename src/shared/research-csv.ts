import { assessmentMaxPoints } from './assessment-rubric.ts';
import { qualitativeQuestions } from './questionnaire.ts';
import { learningTasks } from './contracts.ts';

export const eventColumns = ['participant_key', 'condition', 'server_time', 'event_type', 'stage', 'target', 'value'] as const;
export const scoreColumns = {
  pretest: assessmentMaxPoints.map((_, index) => `pretest_task_${index + 1}_score`),
  posttest: assessmentMaxPoints.map((_, index) => `posttest_task_${index + 1}_score`),
};
export const ueqColumns = Array.from({ length: 8 }, (_, index) => `ueq_s_item_${index + 1}`);
export const qualitativeColumns = qualitativeQuestions.map((_, index) => `qualitative_q${index + 1}`);
export const learningTimeColumns = learningTasks.map(task => `${task}_time_ms`);
export const sessionColumns = ['participant_key', 'condition', 'completed', 'ai_calls_used',
  ...scoreColumns.pretest, ...scoreColumns.posttest, ...ueqColumns, 'simulation_control_interactions',
  'mean_guidance_display_ms', ...learningTimeColumns, ...qualitativeColumns];

export type ResearchEventRow = Record<typeof eventColumns[number], string>;

export function csv(columns: readonly string[], rows: Record<string, unknown>[]) {
  const cell = (value: unknown) => {
    let text = String(value ?? '');
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + [columns.map(cell).join(','), ...rows.map(row => columns.map(c => cell(row[c])).join(','))].join('\r\n') + '\r\n';
}
