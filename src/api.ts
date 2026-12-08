import { tokenStorage } from './state.ts';
import { requestQueue } from './request-queue.ts';
import type { ResearchEventInput } from './shared/contracts.ts';
const queue = requestQueue();
const endedKey = 'magnus.attempt-ended';
const interrupted = 'A technical interruption stopped this attempt. Your draft is saved in this tab. Please contact the researcher.';
let researchEvents: ResearchEventInput[] = [];
let researchTimer: number | undefined;

export function recordResearchEvent(event: Omit<ResearchEventInput, 'event_id'>) {
  if (sessionStorage.getItem(endedKey)) return;
  researchEvents.push({ ...event, event_id: crypto.randomUUID() });
  if (researchEvents.length >= 40) flushResearchEvents();
  else researchTimer ??= window.setTimeout(flushResearchEvents, 75);
}

export function flushResearchEvents() {
  window.clearTimeout(researchTimer);
  researchTimer = undefined;
  if (!researchEvents.length) return;
  const events = researchEvents;
  researchEvents = [];
  void api('event', { events }, 'POST', { stopOnFailure: false }).catch(() => {
    if (sessionStorage.getItem(endedKey)) return;
    window.dispatchEvent(new CustomEvent('activity-error', {
      detail: 'Some research interaction data could not be saved. If this continues, contact the researcher.',
    }));
  });
}
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
function stop(message: string) {
  const token = sessionStorage.getItem(tokenStorage);
  if (token && !sessionStorage.getItem(endedKey)) {
    void fetch('/api/session/ended', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, keepalive: true })
      .catch(() => {});
  }
  queue.stop(message); sessionStorage.setItem(endedKey, message);
  window.dispatchEvent(new CustomEvent('activity-error', { detail: message }));
}
export function api<T>(path: string, data?: unknown, method = 'POST', options: { stopOnFailure?: boolean } = {}): Promise<T> {
  if (data !== undefined && path !== 'event') flushResearchEvents();
  const creating = path === 'session' && data !== undefined;
  const stopOnFailure = options.stopOnFailure !== false;
  if (creating) { queue.reset(); sessionStorage.removeItem(endedKey); }
  const action = async () => {
    const mutating = data !== undefined;
    const ended = sessionStorage.getItem(endedKey);
    if (mutating && ended) throw new Error(ended);
    const token = sessionStorage.getItem(tokenStorage);
    try {
      const body = mutating ? JSON.stringify(data) : undefined;
      const response = await fetch('/api/' + path, { method: mutating ? method : 'GET', signal: AbortSignal.timeout(45_000),
        keepalive: path === 'event' && body !== undefined && new TextEncoder().encode(body).byteLength < 60_000,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body });
      const result = await response.json();
      if (result.attemptEnded || result.code === 'attempt_ended' || stopOnFailure && mutating && response.status >= 500) stop(result.message ?? interrupted);
      if (result.code === 'ai_limit') window.dispatchEvent(new CustomEvent('activity-error', { detail: result.message }));
      if (!response.ok) throw new ApiError(result.message ?? interrupted, response.status);
      return result as T;
    } catch (error) {
      if (!(error instanceof ApiError) && mutating && stopOnFailure) stop(interrupted);
      throw error;
    }
  };
  return data === undefined ? action() : queue.run(action);
}
