import { createHash, timingSafeEqual } from 'node:crypto';
import type { SessionInfo } from '../src/shared/contracts.ts';
import type { Storage } from './storage.ts';
import type { ResearchEventRow } from '../src/shared/research-csv.ts';
import { ueqColumns, qualitativeColumns } from '../src/shared/research-csv.ts';

export type Participant = { key: string; condition: SessionInfo['condition'] };
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
export function isAdmin(header: string | null, secret: string | undefined) {
  return !!secret && timingSafeEqual(Buffer.from(tokenHash(header ?? '')), Buffer.from(tokenHash(`Bearer ${secret}`)));
}
export function validateParticipants(data: unknown): Participant[] {
  if (!Array.isArray(data) || data.length < 1 || data.length > 2000) throw new Error('Upload a mapping array with 1–2000 participants.');
  const keys = new Set();
  for (const p of data) {
    if (!p || typeof p.key !== 'string' || !/^[0-9]{5}$/.test(p.key) || !['reactive', 'proactive'].includes(p.condition)
      || keys.has(p.key) || Object.keys(p).some(k => !['key', 'condition'].includes(k))) {
      throw new Error('Invalid or duplicate participant mapping. Use the key generator’s JSON file with five-digit string keys and conditions.');
    }
    keys.add(p.key);
  }
  return data;
}
export async function importParticipants(storage: Storage, incoming: Participant[]) {
  const existing = await storage.list<Participant>('participants');
  for (const p of incoming) {
    if (existing.some(old => old.key === p.key && old.condition !== p.condition)) throw new Error('Existing participant condition cannot be changed.');
  }
  for (const p of incoming) {
    if (!await storage.create('participants', p.key, p)) {
      const old = await storage.get<Participant>('participants', p.key);
      if (old?.condition !== p.condition) throw new Error('Conflicting mapping.');
    }
  }
  return { imported: incoming.length, reactive: incoming.filter(p => p.condition === 'reactive').length, proactive: incoming.filter(p => p.condition === 'proactive').length };
}

export type Event = {
  event_id: string; participant_key: string; session_id: string; condition: string;
  server_time: string; event_type: string; stage: string; target?: string; text?: string;
  value?: string; result?: string; duration_ms?: number; details?: string; sequence?: number;
};

const researchEventTypes = new Set([
  'session_started', 'session_ended', 'tab_focus_lost', 'tab_focus_gained', 'stage_entered',
  'assessment_answer', 'assessment_submitted', 'button_clicked',
  'prediction_selected', 'exploration_change', 'slider_released', 'treadmill_run', 'learning_outcome', 'example_revealed',
  'evaluator_feedback', 'guidance_considered', 'guidance_displayed', 'guidance_dismissed',
  'evaluation_submitted', 'evaluation_answer', 'qualitative_answer',
]);

export function researchEventRows(events: Event[]): ResearchEventRow[] {
  const legacyGuidance = new Map(events.filter(event => event.event_type === 'tutor_help' && event.details?.includes('guidance_id='))
    .map(event => [event.details!.split('guidance_id=')[1], event.text ?? '']));
  return events.filter(event => researchEventTypes.has(event.event_type)
    && (event.event_type !== 'exploration_change' || event.target === 'treadmill-direction'))
    .sort((a, b) => a.server_time.localeCompare(b.server_time) || (a.sequence ?? 0) - (b.sequence ?? 0))
    .map(event => {
      const { participant_key, condition, server_time, event_type, target = '' } = event;
      let value = event.value ?? event.text ?? event.result ?? '';
      if (event_type === 'guidance_displayed') {
        value = JSON.stringify({ guidance_id: event.value, message: event.text ?? legacyGuidance.get(event.value ?? '') ?? '' });
      } else if (event_type === 'guidance_dismissed') {
        value = JSON.stringify({ guidance_id: event.value, reason: event.result, duration_ms: event.duration_ms });
      } else if (event_type === 'learning_outcome' || event_type === 'example_revealed') {
        value = JSON.stringify({ outcome: event.result, duration_ms: event.duration_ms, message: event.text });
      }
      return { participant_key, condition, server_time, event_type, stage: event_type === 'session_started' ? '' : event.stage, target, value };
    });
}

export function questionnaireColumns(events: Event[]) {
  const answers = new Map(events.filter(event => ['evaluation_answer', 'qualitative_answer'].includes(event.event_type))
    .map(event => [event.target, event.value ?? event.text]));
  return {
    ...Object.fromEntries(ueqColumns.map((column, index) => [column, answers.get(`item_${index + 1}`)])),
    ...Object.fromEntries(qualitativeColumns.map((column, index) => [column, answers.get(`q${index + 1}`)])),
  };
}
