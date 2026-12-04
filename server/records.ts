import { createHash, timingSafeEqual } from 'node:crypto';
import type { SessionInfo } from '../src/shared/contracts.ts';
import type { Storage } from './storage.ts';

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
  value?: string; result?: string; duration_ms?: number; details?: string;
};
export const sessionColumns = ['participant_key', 'session_id', 'condition', 'started_at', 'stage', 'pretest_submitted', 'posttest_submitted', 'completed', 'ai_calls_used', 'ai_call_limit', 'ai_limit_reached', 'ai_limit_reached_at', 'attempt_ended', 'technical_error'];
export const eventColumns = ['event_id', 'participant_key', 'session_id', 'condition', 'server_time', 'event_type', 'stage', 'target', 'text', 'value', 'result', 'duration_ms', 'details'];
export function csv(columns: string[], rows: Record<string, unknown>[]) {
  const cell = (value: unknown) => {
    let text = String(value ?? '');
    // Apply to every cell: leading whitespace/control characters cannot disguise formulas.
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + [columns.map(cell).join(','), ...rows.map(row => columns.map(c => cell(row[c])).join(','))].join('\r\n') + '\r\n';
}
