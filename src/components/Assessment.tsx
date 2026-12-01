import { useEffect, useRef, useState } from 'react';
import type { FormEvent, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react';
import type { AssessmentPhase, AssessmentProgress, VectorCoordinates } from '../shared/contracts.ts';
import './assessment.css';

const taskCount = 6;

interface AssessmentProps {
  phase: AssessmentPhase;
  progress: AssessmentProgress;
  onProgressChange: (progress: AssessmentProgress) => void;
  onComplete: (answers: string[]) => Promise<void>;
}

function drawArrow(ctx: CanvasRenderingContext2D, startX: number, startY: number, endX: number, endY: number, preview = false) {
  const angle = Math.atan2(endY - startY, endX - startX);
  ctx.strokeStyle = preview ? '#67736e' : '#172321';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - 15 * Math.cos(angle - Math.PI / 6), endY - 15 * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(endX - 15 * Math.cos(angle + Math.PI / 6), endY - 15 * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
}

function drawVectorScene(canvas: HTMLCanvasElement, vector: VectorCoordinates | null, preview: VectorCoordinates | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.clientWidth) return;
  const scale = canvas.clientWidth / canvas.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#e5e3d8';
  ctx.fillRect(0, 208, canvas.width, 62);
  ctx.strokeStyle = '#b7b6aa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 208);
  ctx.lineTo(canvas.width, 208);
  ctx.stroke();
  ctx.fillStyle = '#ef7854';
  ctx.fillRect(185, 157, 145, 44);
  ctx.fillStyle = '#172321';
  ctx.fillRect(205, 132, 82, 29);
  ctx.fillStyle = '#f2efe8';
  ctx.fillRect(214, 137, 29, 19);
  ctx.fillRect(251, 137, 29, 19);
  ctx.fillStyle = '#172321';
  ctx.beginPath();
  ctx.arc(218, 202, 13, 0, Math.PI * 2);
  ctx.arc(298, 202, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2efe8';
  ctx.beginPath();
  ctx.arc(218, 202, 5, 0, Math.PI * 2);
  ctx.arc(298, 202, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#67736e';
  ctx.fillRect(555, 77, 9, 131);
  ctx.fillStyle = '#172321';
  ctx.fillRect(531, 62, 57, 91);
  ['#6f4037', '#77743b', '#77cfc0'].forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(559, 81 + index * 29, 10, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#67736e';
  ctx.font = '12px monospace';
  ctx.fillText('ACCELERATING', 184, 245);
  ctx.fillText('TRAFFIC LIGHT', 518, 229);
  if (vector) drawArrow(ctx, vector.startX, vector.startY, vector.endX, vector.endY);
  if (preview) drawArrow(ctx, preview.startX, preview.startY, preview.endX, preview.endY, true);
}

function TextResponse({ value, onChange, label = 'YOUR RESPONSE' }: { value: string; onChange: (value: string) => void; label?: string }) {
  return <>
    <label className="assessment-field-label" htmlFor="assessment-response">{label}</label>
    <textarea className="assessment-answer-area" id="assessment-response" maxLength={5000} value={value}
      onChange={event => onChange(event.target.value)} placeholder="Type your answer here..." />
  </>;
}

function QuestionContent({ task, draft, vector, onDraftChange, canvasRef, onPointerDown, onPointerMove, onPointerUp, onPointerCancel }: {
  task: number; draft: string; vector: VectorCoordinates | null; onDraftChange: (value: string) => void;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onPointerDown: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
  onPointerCancel: () => void;
}): ReactNode {
  if (task === 0) return <div className="assessment-vector-stage">
    <canvas ref={canvasRef} className="assessment-vector-canvas" width="760" height="270"
      aria-label="A car accelerating to the right beside a traffic light. Drag to draw the force vector."
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} />
    <div className="assessment-vector-instruction"><strong>DRAG YOUR MOUSE TO DRAW YOUR ARROW</strong><span>Direction matters more than length.</span></div>
    <span className="assessment-sr-only">{vector ? 'An arrow has been drawn.' : 'No arrow has been drawn yet.'}</span>
  </div>;
  if (task === 1) return <>
    <div className="assessment-formula">F = k · |q₁ · q₂| / r²</div>
    <div className="assessment-data-table">
      <div><span>k</span><strong>8.99 × 10⁹ N·m²/C²</strong></div>
      <div><span>q₁</span><strong>2 × 10⁻⁶ C</strong></div>
      <div><span>q₂</span><strong>3 × 10⁻⁶ C</strong></div>
      <div><span>r</span><strong>0.5 m</strong></div>
    </div>
    <label className="assessment-field-label" htmlFor="coulomb-answer">YOUR CALCULATED FORCE</label>
    <input className="assessment-text-input" id="coulomb-answer" type="number" step="any" inputMode="decimal" value={draft} onChange={event => onDraftChange(event.target.value)} />
    <span className="assessment-unit">newtons (N)</span>
  </>;
  if (task === 2) return <>
    <div className="assessment-sphere-comparison" role="img" aria-label="Two spheres moving from left to right. Sphere A is not spinning. Sphere B is spinning counterclockwise.">
      <div className="assessment-sphere-card">
        <div className="assessment-sphere-card-label">SPHERE A / NO SPIN</div>
        <div className="assessment-sphere-scene"><span className="assessment-motion-arrow" aria-hidden="true">→ → →</span><span className="assessment-sphere assessment-sphere-still" aria-hidden="true" /></div>
        <div className="assessment-sphere-caption">Moving left to right</div>
      </div>
      <div className="assessment-sphere-card assessment-sphere-card-accent">
        <div className="assessment-sphere-card-label">SPHERE B / COUNTERCLOCKWISE</div>
        <div className="assessment-sphere-scene"><span className="assessment-motion-arrow" aria-hidden="true">→ → →</span><span className="assessment-sphere assessment-sphere-spinning" aria-hidden="true"><span>↺</span></span></div>
        <div className="assessment-sphere-caption">Moving left to right + spinning</div>
      </div>
    </div>
    <TextResponse value={draft} onChange={onDraftChange} />
  </>;
  if (task === 3) return <TextResponse value={draft} onChange={onDraftChange} />;
  if (task === 4) return <>
    <div className="assessment-parameter-list">m=4 kg, ρ=1.2 kg/m³, ω=180 rad/s, A=0.9 m², T=20 °C, v=23 m/s, r=0.25 m, C<sub>D</sub>=0.4, C<sub>L</sub>=0.3, g=9.81 m/s²</div>
    <label className="assessment-field-label" htmlFor="force-answer">YOUR CALCULATED FORCE</label>
    <input className="assessment-text-input" id="force-answer" type="number" step="any" inputMode="decimal" value={draft} onChange={event => onDraftChange(event.target.value)} />
    <span className="assessment-unit">newtons (N)</span>
  </>;
  return <TextResponse value={draft} onChange={onDraftChange} />;
}

export function Assessment({ phase, progress, onProgressChange, onComplete }: AssessmentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const [preview, setPreview] = useState<VectorCoordinates | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const questionRef = useRef<HTMLDivElement>(null);
  const task = progress.currentTask;
  const percent = Math.round((Math.min(task + 1, taskCount) / taskCount) * 100);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas && task === 0) drawVectorScene(canvas, progress.vector, preview);
  }, [task, progress.vector, preview]);

  useEffect(() => {
    if (task > 0 && task < taskCount) questionRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')?.focus();
  }, [task]);

  function point(event: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
  }

  function onPointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;
    const start = point(event);
    dragStart.current = start;
    setPreview({ startX: start.x, startY: start.y, endX: start.x, endY: start.y });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!dragStart.current) return;
    const end = point(event), start = dragStart.current;
    setPreview({ startX: start.x, startY: start.y, endX: end.x, endY: end.y });
  }

  function onPointerUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    const start = dragStart.current;
    if (!start) return;
    const end = point(event);
    if (Math.hypot(end.x - start.x, end.y - start.y) > 15) {
      onProgressChange({ ...progress, vector: { startX: start.x, startY: start.y, endX: end.x, endY: end.y } });
    }
    dragStart.current = null;
    setPreview(null);
  }

  function onPointerCancel() {
    dragStart.current = null;
    setPreview(null);
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const answer = task === 0
      ? progress.vector ? `Arrow placed from (${Math.round(progress.vector.startX)}, ${Math.round(progress.vector.startY)}) to (${Math.round(progress.vector.endX)}, ${Math.round(progress.vector.endY)})` : ''
      : progress.draft.trim();
    if (!answer) {
      setError(task === 0 ? 'Drag on the figure to place a force vector before confirming.' : task === 4 || task === 1
        ? 'Enter your calculated force before confirming.'
        : task === 3 ? 'List at least one variable before confirming.' : 'Write an answer before confirming.');
      return;
    }
    const answers = [...progress.answers, answer];
    if (task < taskCount - 1) {
      onProgressChange({ ...progress, currentTask: task + 1, answers, draft: '', vector: null });
      return;
    }
    setSubmitting(true);
    try {
      await onComplete(answers);
    } catch (submissionError) {
      setError((submissionError as Error).message || 'Your answers could not be saved. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (progress.submitted) return <section className="assessment-app">
    <div className="assessment-completion">
      <div className="assessment-completion-mark" aria-hidden="true">✓</div>
      <h2>Thank you.</h2>
      <p>Your responses have been recorded for this {phase}.</p>
    </div>
  </section>;

  if (task >= taskCount) return null;

  const title = [
    'Where is the force vector?',
    'Calculate the electric force.',
    'What does spin change?',
    'What affects the spinning sphere?',
    'Calculate the force due to spin.',
    'Keep the force constant.',
  ][task];
  const description = [
    'A car has just crossed the line in front of a traffic light and is accelerating to the right. Place an arrow on the car to show the direction of the acceleration force.',
    'Two point charges interact in air. Use Coulomb’s law and the provided values to calculate the magnitude of the electric force. Enter a number; an estimate is okay.',
    'Imagine two identical spheres moving from left to right through still air at the same speed. Sphere A does not spin. Sphere B spins counterclockwise when viewed from the front. How does sphere B behave differently, and why?',
    'List the variables you think could affect the behavior or deflection of a spinning sphere moving through air. Use words, symbols, or both.',
    'A ball moves through air. Use the symbols and values below to calculate the magnitude of the force acting on it due to its spin. Some listed parameters may not be needed.',
    'An experiment measures a force on an object moving through a fluid. In Trial B, the fluid density is four times that in Trial A. The object is unchanged, and speed is the only other factor that changes. By what factor must the speed in Trial B be multiplied to keep the measured force the same? Explain your reasoning. If you think there is not enough information, say what is missing.',
  ][task];
  const kicker = [
    'GENERAL UNDERSTANDING',
    'CALCULATION',
    'INTUITION',
    'VARIABLES',
    'FORCE CALCULATION',
    'FORMULA REASONING',
  ][task];

  return <div className="assessment-app">
    <section className="assessment-intro">
      <div>
        <p className="assessment-eyebrow">{phase === 'pretest' ? 'PRE-TEST / DIAGNOSTIC' : 'POST-TEST / DIAGNOSTIC'}</p>
        <h2>What do you<br /><em>already know?</em></h2>
      </div>
      <p className="assessment-intro-copy">Answer six questions. Work from your current understanding; this is not graded.</p>
    </section>
    <section className="assessment-panel" aria-labelledby="assessment-question-title">
      <div className="assessment-progress-row">
        <span>TASK {task + 1} / {taskCount}</span><span>{percent}% COMPLETE</span>
      </div>
      <div className="assessment-progress-track"><span style={{ width: `${percent}%` }} /></div>
      <form onSubmit={event => void confirm(event)} noValidate>
        <div ref={questionRef}>
          <p className="assessment-question-kicker">TASK {task + 1} / {kicker}</p>
          <h3 className="assessment-question-title" id="assessment-question-title">{title}</h3>
          <p className="assessment-question-description">{description}</p>
          <QuestionContent task={task} draft={progress.draft} vector={progress.vector}
            onDraftChange={draft => onProgressChange({ ...progress, draft })}
            canvasRef={canvasRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
            onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} />
        </div>
        {error && <p className="assessment-error" role="alert">{error}</p>}
        <button className="assessment-button" type="submit" disabled={submitting}>
          <span>{submitting ? 'SUBMITTING...' : task === taskCount - 1 ? 'FINISH TEST' : 'CONFIRM ANSWER'}</span><span aria-hidden="true">→</span>
        </button>
      </form>
    </section>
  </div>;
}
