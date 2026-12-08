import { useEffect, useRef, useState } from 'react';
import type { FormEvent, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react';
import type { AssessmentPhase, AssessmentProgress, VectorCoordinates } from '../shared/contracts.ts';
import './assessment.css';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends Record<'mn' | 'mo' | 'mrow' | 'mfrac' | 'msub' | 'msup', HTMLAttributes<MathMLElement>> {
      math: HTMLAttributes<MathMLElement> & { display?: 'block' | 'inline' };
      mi: HTMLAttributes<MathMLElement> & { mathvariant?: 'normal' };
      mspace: HTMLAttributes<MathMLElement> & { width: string };
    }
  }
}

const taskCount = 6;

interface AssessmentProps {
  phase: AssessmentPhase;
  progress: AssessmentProgress;
  onProgressChange: (progress: AssessmentProgress) => void;
  onConfirm: (task: number, answer: string) => void;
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

function CalculationResponse({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return <>
    <label className="assessment-field-label" htmlFor={id}>SHOW YOUR CALCULATION (OPTIONAL)</label>
    <textarea className="assessment-answer-area" id={id} maxLength={5000} rows={3} value={value}
      onChange={event => onChange(event.target.value)} placeholder="Write the formula and how you used the given values..." />
  </>;
}

function ForceResponse({ id, value, onChange, actions }: { id: string; value: string; onChange: (value: string) => void; actions: ReactNode }) {
  return <>
    <label className="assessment-field-label" htmlFor={id}>YOUR CALCULATED FORCE</label>
    <div className="assessment-force-response">
      <div className="assessment-force-value">
        <input className="assessment-text-input" id={id} type="number" step="any" inputMode="decimal"
          aria-describedby={`${id}-unit`} value={value} onChange={event => onChange(event.target.value)} />
        <span id={`${id}-unit`} className="assessment-unit">newtons (N)</span>
      </div>
      {actions}
    </div>
  </>;
}

function SphereScene({ spinning = false }: { spinning?: boolean }) {
  return <div className="assessment-sphere-scene" aria-hidden="true">
    <div className="assessment-airflow">
      {Array.from({ length: 40 }, (_, index) => <span key={index}>←</span>)}
    </div>
    {spinning
      ? <span className="assessment-sphere assessment-sphere-spinning"><span>↺</span></span>
      : <span className="assessment-sphere assessment-sphere-still" />}
    <span className="assessment-motion-arrow">→</span>
  </div>;
}

function QuestionContent({ task, draft, calculation, vector, onDraftChange, onCalculationChange, canvasRef, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, actions }: {
  task: number; draft: string; calculation: string; vector: VectorCoordinates | null;
  onDraftChange: (value: string) => void; onCalculationChange: (value: string) => void;
  actions: ReactNode;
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
    <div className="assessment-formula">
      <math display="block">
        <mi>F</mi><mo>=</mo><mi>k</mi><mo>⋅</mo>
        <mfrac>
          <mrow><mo>|</mo><msub><mi>q</mi><mn>1</mn></msub><mo>⋅</mo><msub><mi>q</mi><mn>2</mn></msub><mo>|</mo></mrow>
          <msup><mi>r</mi><mn>2</mn></msup>
        </mfrac>
      </math>
    </div>
    <div className="assessment-data-grid">
      <math>
        <mi>k</mi><mo>=</mo><mn>9</mn><mo>×</mo><msup><mn>10</mn><mn>9</mn></msup>
        <mspace width="0.45em" />
        <mfrac className="assessment-math-unit">
          <mrow><mi mathvariant="normal">N</mi><mo>⋅</mo><msup><mi mathvariant="normal">m</mi><mn>2</mn></msup></mrow>
          <msup><mi mathvariant="normal">C</mi><mn>2</mn></msup>
        </mfrac>
      </math>
      <math>
        <msub><mi>q</mi><mn>1</mn></msub><mo>=</mo><mn>2</mn><mo>×</mo>
        <msup><mn>10</mn><mrow><mo>−</mo><mn>6</mn></mrow></msup>
        <mspace width="0.45em" /><mi mathvariant="normal" className="assessment-math-unit">C</mi>
      </math>
      <math>
        <msub><mi>q</mi><mn>2</mn></msub><mo>=</mo><mn>3</mn><mo>×</mo>
        <msup><mn>10</mn><mrow><mo>−</mo><mn>6</mn></mrow></msup>
        <mspace width="0.45em" /><mi mathvariant="normal" className="assessment-math-unit">C</mi>
      </math>
      <math>
        <mi>r</mi><mo>=</mo><mn>0.5</mn>
        <mspace width="0.45em" /><mi mathvariant="normal" className="assessment-math-unit">m</mi>
      </math>
    </div>
    <ForceResponse id="coulomb-answer" value={draft} onChange={onDraftChange} actions={actions} />
    <CalculationResponse id="coulomb-work" value={calculation} onChange={onCalculationChange} />
  </>;
  if (task === 2) return <>
    <div className="assessment-sphere-comparison" role="img" aria-label="Two spheres moving from left to right with relative airflow pointing left. Sphere A is not spinning. Sphere B is spinning counterclockwise.">
      <div className="assessment-sphere-card">
        <div className="assessment-sphere-card-label">SPHERE A (no spin)</div>
        <SphereScene />
        <div className="assessment-sphere-caption">Moving left to right</div>
      </div>
      <div className="assessment-sphere-card assessment-sphere-card-accent">
        <div className="assessment-sphere-card-label">SPHERE B (counterclockwise spin)</div>
        <SphereScene spinning />
        <div className="assessment-sphere-caption">Moving left to right + spinning</div>
      </div>
    </div>
    <TextResponse value={draft} onChange={onDraftChange} />
  </>;
  if (task === 3) return <TextResponse value={draft} onChange={onDraftChange} />;
  if (task === 4) return <>
    <ul className="assessment-parameter-list" role="list">
      <li><i>m</i> = 4 kg</li>
      <li><i>ρ</i> = 1.2 kg/m<sup>3</sup></li>
      <li><i>ω</i> = 180 rad/s</li>
      <li><i>A</i> = 0.9 m<sup>2</sup></li>
      <li><i>T</i> = 20 °C</li>
      <li><i>v</i> = 23 m/s</li>
      <li><i>r</i> = 0.25 m</li>
      <li><i>C</i><sub>D</sub> = 0.4</li>
      <li><i>C</i><sub>L</sub> = 0.3</li>
      <li><i>g</i> = 9.81 m/s<sup>2</sup></li>
    </ul>
    <ForceResponse id="force-answer" value={draft} onChange={onDraftChange} actions={actions} />
    <CalculationResponse id="force-work" value={calculation} onChange={onCalculationChange} />
  </>;
  return <TextResponse value={draft} onChange={onDraftChange} />;
}

export function PretestIntro({ onStart }: { onStart: () => void }) {
  return <section className="assessment-app" aria-label="Before the pre-test">
    <div className="assessment-interstitial">
      <p>Before starting the learning experience, you will take a little test to evaluate your <strong>current understanding</strong>.</p>
      <p>You are <strong>not supposed to know all the answers</strong> to these questions. If you know an answer or have a intuitive guess, it's perfect. If you don't know one at all, you can just say so. Don't spend too much time on the test, it is not the interesting part.</p>
      <button className="assessment-interstitial-action" onClick={onStart}>Start Pretest</button>
    </div>
  </section>;
}

export function AssessmentCompletion({ message, detail, action, onContinue }: { message: string; detail?: string; action: string; onContinue: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  return <section className="assessment-app" aria-labelledby="assessment-completion-title">
    <div className="assessment-interstitial">
      <div className="assessment-completion-mark" aria-hidden="true">✓</div>
      <h2 id="assessment-completion-title" ref={heading} tabIndex={-1}>Thank you.</h2>
      <p>{message}</p>
      {detail && <p>{detail}</p>}
      <button className="assessment-interstitial-action" onClick={onContinue}>{action}</button>
    </div>
  </section>;
}

export function Assessment({ phase, progress, onProgressChange, onConfirm, onComplete }: AssessmentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const [preview, setPreview] = useState<VectorCoordinates | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const questionRef = useRef<HTMLDivElement>(null);
  const task = progress.currentTask;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas && task === 0) drawVectorScene(canvas, progress.vector, preview);
  }, [task, progress.vector, preview]);

  useEffect(() => {
    if (task > 0 && task < taskCount) {
      window.scrollTo(0, 0);
      questionRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')?.focus({ preventScroll: true });
    }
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
      : task === 1 || task === 4
        ? `Final answer: ${progress.draft.trim()}\nCalculation: ${progress.calculation.trim()}`
        : progress.draft.trim();
    if (task === 0 ? !answer : !progress.draft.trim()) {
      setError(task === 0 ? 'Drag on the figure to place a force vector before confirming.' : task === 4 || task === 1
        ? 'Enter your calculated force before confirming.'
        : task === 3 ? 'List at least one variable before confirming.' : 'Write an answer before confirming.');
      return;
    }
    onConfirm(task, answer);
    const answers = [...progress.answers, answer];
    if (task < taskCount - 1) {
      onProgressChange({ ...progress, currentTask: task + 1, answers, draft: '', calculation: '', vector: null });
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
    'What affects the force on a spinning sphere?',
    'Calculate the force due to spin.',
    'Keep the force constant.',
  ][task];
  const description = [
    'A car has just crossed the line in front of a traffic light and is accelerating to the right. Place an arrow on the car to show the direction of the acceleration force.',
    'Two point charges interact in air. Use Coulomb’s law and the provided values to calculate the magnitude of the electric force. Enter a number; an estimate is okay. Show your setup for partial credit.',
    'Imagine two identical spheres moving from left to right through still air at the same speed. Sphere A does not spin. Sphere B spins counterclockwise when viewed from the front. How does sphere B behave differently, and why?',
    'Which variables or parameters do you think affect the force acting on a spinning sphere moving through air? Use words, symbols, or both.',
    'A ball moves through air. Use the values below to calculate the magnitude of the force acting on it due to its spin. Some of the values may not be needed. Show your setup for partial credit.',
    'An experiment measures a force on an object moving through a fluid. In Trial B, the fluid density is four times that in Trial A. The object is unchanged, and speed is the only other factor that changes. By what factor must the speed in Trial B be multiplied to keep the measured force the same? Explain your reasoning. If you think there is not enough information, say what is missing.',
  ][task];
  const isForceTask = task === 1 || task === 4;
  const answerButton = <button type="submit" disabled={submitting}>
    {submitting ? 'Submitting…' : task === taskCount - 1 ? 'Finish test' : 'Confirm answer'}
  </button>;
  return <div className="assessment-app">
    <section className="assessment-intro">
      <h2>{phase === 'posttest' ? 'What do you know now?' : 'What do you already know?'}</h2>
      <p>Answer these six questions based on your current understanding.</p>
    </section>
    <section className="assessment-panel card" aria-labelledby="assessment-question-title">
      <form onSubmit={event => void confirm(event)} noValidate>
        <div ref={questionRef}>
          <div className="assessment-question-heading">
            <h3 id="assessment-question-title">{title}</h3>
            <span>Task {task + 1} / {taskCount}</span>
          </div>
          <p className="assessment-question-description">{description}</p>
          <QuestionContent task={task} draft={progress.draft} calculation={progress.calculation} vector={progress.vector} actions={isForceTask ? answerButton : null}
            onDraftChange={draft => onProgressChange({ ...progress, draft })}
            onCalculationChange={calculation => onProgressChange({ ...progress, calculation })}
            canvasRef={canvasRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
            onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} />
        </div>
        {error && <p className="assessment-error" role="alert">{error}</p>}
        {!isForceTask && <div className="assessment-actions">{answerButton}</div>}
      </form>
    </section>
  </div>;
}
