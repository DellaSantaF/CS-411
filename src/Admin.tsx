import { useState } from 'react';
import { assessmentRubric, assessmentTotalPoints } from './shared/assessment-rubric.ts';
import type { AssessmentPhase } from './shared/contracts.ts';
import { csv, eventColumns, sessionColumns } from './shared/research-csv.ts';
import type { ResearchEventRow } from './shared/research-csv.ts';

type Summary = { participant_key: string; session_id: string; condition: string; started_at: string; stage: string; pretest_submitted: boolean; posttest_submitted: boolean; ai_calls_used: number; ai_call_limit: number; ai_limit_reached: boolean; completed: boolean; attempt_ended: boolean };
type AssessmentRecord = { phase: AssessmentPhase; answers: string[]; scores: number[] | null; gradedAt: string | null };
export function Admin() {
  // Password lives only in component memory. Never persisted, logged or put in a URL.
  const [secret, setSecret] = useState(''), [sessions, setSessions] = useState<Summary[]>([]);
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [selectedPhase, setSelectedPhase] = useState<AssessmentPhase>('pretest');
  const [assessment, setAssessment] = useState<AssessmentRecord | null>(null);
  const [scores, setScores] = useState<string[]>(Array(assessmentRubric.length).fill(''));
  async function request(path: string, data?: unknown) {
    const response = await fetch('/api/admin/' + path, { method: data === undefined ? 'GET' : 'POST',
      headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
    if (!response.ok) throw new Error((await response.json()).message ?? 'Request failed.');
    return response;
  }
  async function run(action: () => Promise<void>) {
    setBusy(true); setMessage('');
    try { await action(); } catch (error) { setMessage((error as Error).message); } finally { setBusy(false); }
  }
  async function download(name: 'events.csv' | 'sessions.csv') {
    let content: string;
    if (name === 'events.csv') {
      const records: Summary[] = await (await request('sessions')).json();
      const events: ResearchEventRow[] = [];
      for (const record of records) {
        const rows: ResearchEventRow[] = await (await request(`events?session_id=${encodeURIComponent(record.session_id)}`)).json();
        events.push(...rows);
      }
      events.sort((a, b) => a.server_time.localeCompare(b.server_time));
      content = csv(eventColumns, events);
    } else {
      const ids: string[] = await (await request('session-research')).json();
      const rows: Record<string, unknown>[] = [];
      for (const id of ids) {
        rows.push(await (await request(`session-research?session_id=${encodeURIComponent(id)}`)).json());
      }
      content = csv(sessionColumns, rows);
    }
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob), anchor = document.createElement('a');
    anchor.href = url; anchor.download = name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function loadAssessment() {
    const query = `assessment?session_id=${encodeURIComponent(selectedSessionId)}&phase=${selectedPhase}`;
    const result: AssessmentRecord = await (await request(query)).json();
    setAssessment(result);
    setScores(result.scores?.map(String) ?? Array(assessmentRubric.length).fill(''));
    setMessage(result.gradedAt ? `Previously scored ${result.gradedAt}.` : 'Assessment loaded. Enter a score for every question.');
  }
  async function saveAssessment() {
    const numericScores = scores.map(Number);
    const result: { total: number; maximum: number } = await (await request('assessment', {
      session_id: selectedSessionId, phase: selectedPhase, scores: numericScores,
    })).json();
    setAssessment(current => current ? { ...current, scores: numericScores, gradedAt: new Date().toISOString() } : current);
    setMessage(`Saved score: ${result.total}/${result.maximum}.`);
  }
  const scoresValid = scores.length === assessmentRubric.length && scores.every((score, index) =>
    score !== '' && Number.isInteger(Number(score)) && Number(score) >= 0 && Number(score) <= assessmentRubric[index].maxPoints);
  return <main><h1>Researcher administration</h1><p>Use the researcher password configured in Netlify. Reloading this page forgets it. Import the JSON key/condition mapping, never the handout CSV.</p>
    <label>Researcher password<input type="password" autoComplete="off" value={secret} onChange={e => setSecret(e.target.value)} /></label>
    <fieldset disabled={!secret || busy}><legend>Participants and records</legend>
      <label>Import participant mapping<input type="file" accept=".json,application/json" onChange={e => {
        const file = e.target.files?.[0]; if (!file) return;
        void run(async () => { if (file.size > 500_000) throw new Error('Mapping is too large.'); const result = await (await request('import', { participants: JSON.parse(await file.text()) })).json(); setMessage(`Imported/confirmed ${result.imported} participants: ${result.reactive} reactive, ${result.proactive} proactive.`); });
        e.target.value = '';
      }} /></label>
      <button onClick={() => void run(async () => setSessions(await (await request('sessions')).json()))}>Refresh sessions</button>{' '}
      <button onClick={() => void run(() => download('sessions.csv'))}>Download sessions.csv</button>{' '}
      <button onClick={() => void run(() => download('events.csv'))}>Download events.csv</button>
    </fieldset>
    <fieldset disabled={!secret || busy}><legend>Manual pre-/post-test scoring (out of {assessmentTotalPoints})</legend>
      <label>Participant session<select value={selectedSessionId} onChange={event => { setSelectedSessionId(event.target.value); setAssessment(null); }}>
        <option value="">Choose a session</option>{sessions.map(session => <option key={session.session_id} value={session.session_id}>
          {session.participant_key} — {session.condition} — {session.started_at}
        </option>)}
      </select></label>{' '}
      <label>Assessment<select value={selectedPhase} onChange={event => { setSelectedPhase(event.target.value as AssessmentPhase); setAssessment(null); }}>
        <option value="pretest">Pre-test</option><option value="posttest">Post-test</option>
      </select></label>{' '}
      <button disabled={!selectedSessionId} onClick={() => void run(loadAssessment)}>Load submitted answers</button>
      {assessment && <>
        <p role="status" style={{ border: '1px solid #999', padding: '0.75rem', background: '#f5f5f5' }}>
          {assessment.gradedAt
            ? <><strong>Already graded</strong> on {new Date(assessment.gradedAt).toLocaleString()}. Existing scores are loaded below; saving again will replace them.</>
            : <><strong>Not graded yet.</strong> Enter scores below, then save them.</>}
        </p>
        <p>Use the rubric below to award whole-number points. Scores are saved for researchers and do not appear in the participant experience.</p>
        {assessmentRubric.map((question, index) => <section key={question.title} style={{ borderTop: '1px solid #ccc', padding: '1rem 0' }}>
          <h3>{index + 1}. {question.title} <small>(0–{question.maxPoints} points)</small></h3>
          <p style={{ whiteSpace: 'pre-wrap' }}><strong>Participant answer:</strong> {assessment.answers[index]}</p>
          <ul>{question.criteria.map(criterion => <li key={criterion}>{criterion}</li>)}</ul>
          <label htmlFor={`assessment-score-${index}`}>Points awarded</label>{' '}
          <input id={`assessment-score-${index}`} type="number" min="0" max={question.maxPoints} step="1"
            value={scores[index]} onChange={event => setScores(current => current.map((score, scoreIndex) => scoreIndex === index ? event.target.value : score))} />
        </section>)}
        <p><strong>Current total: {scores.reduce((sum, score) => sum + (score === '' ? 0 : Number(score)), 0)} / {assessmentTotalPoints}</strong></p>
        <button disabled={!scoresValid} onClick={() => void run(saveAssessment)}>Save scores</button>
      </>}
    </fieldset>
    <p role="status">{busy ? 'Working…' : message}</p>
    <p>Includes incomplete attempts. Completed means the post-test was successfully submitted. Refresh after ongoing requests finish before excluding an interrupted attempt.</p>
    <div style={{ overflowX: 'auto' }}><table><thead><tr>{['Participant key', 'Session ID', 'Condition', 'Started (UTC)', 'Last stage', 'Pre-test submitted', 'Post-test submitted', 'Completed', 'AI calls', 'At limit', 'Interrupted/pending'].map(s => <th key={s}>{s}</th>)}</tr></thead>
      <tbody>{sessions.map(s => <tr key={s.session_id}><td>{s.participant_key}</td><td>{s.session_id}</td><td>{s.condition}</td><td>{s.started_at}</td><td>{s.stage}</td><td>{String(s.pretest_submitted)}</td><td>{String(s.posttest_submitted)}</td><td>{String(s.completed)}</td><td>{s.ai_calls_used}/{s.ai_call_limit}</td><td>{String(s.ai_limit_reached)}</td><td>{String(s.attempt_ended)}</td></tr>)}</tbody></table></div>
  </main>;
}
