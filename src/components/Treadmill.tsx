import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { buildRun, configuration, sample } from '../physics/treadmill.js';
import type { BallState, Run } from '../physics/treadmill.js';
import type { TreadmillPhase } from '../shared/contracts.ts';
import { Slider } from './Slider.tsx';

type Belt = { beltSpeed: number; direction: number };
export interface TreadmillPlayer { drop(): void; reveal(): void }
interface Props {
  initialPhase: TreadmillPhase; lastRun: Belt; previousRun: Belt | null; belt: Belt; sceneHelp: ReactNode; directionHelp: ReactNode; speedHelp: ReactNode;
  onBelt(value: Belt, control: 'treadmill-direction' | 'treadmill-speed'): void;
  onSpeedCommit(speed: number): void;
  onRun(value: Belt, repeated: boolean): void;
  onReady(): void;
  onPrediction(): void; onFinished(): void;
}
const display = { originX: 380, beltY: 430, pixelsPerMetre: 76, horizontalGain: 2.5,
  ballRadius: 12, playbackRate: 0.55, beltPixelsPerMetre: 22, maximumCompression: 0.04 };
const sceneTop = 60, sceneHeight = 430;
const releaseBallBottom = display.beltY - (configuration.releaseHeight - configuration.radius) * display.pixelsPerMetre;

export const Treadmill = forwardRef<TreadmillPlayer, Props>(function Treadmill(props, ref) {
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(props); latest.current = props;
  const actions = useRef<TreadmillPlayer>({ drop() {}, reveal() {} });
  const acknowledged = useRef({ ball: props.initialPhase !== 'setup', belt: props.initialPhase !== 'setup' });
  const [confirmations, setConfirmations] = useState(acknowledged.current);
  const [playing, setPlaying] = useState(false);
  const [explored, setExplored] = useState(props.initialPhase === 'exploration');
  const [status, setStatus] = useState(props.initialPhase === 'prediction' ? 'Paused at contact' : props.initialPhase === 'exploration' ? 'Stopped at the highest point' : 'Ready to drop');
  useImperativeHandle(ref, () => ({ drop: () => actions.current.drop(), reveal: () => actions.current.reveal() }), []);
  function confirm(target: 'ball' | 'belt') {
    acknowledged.current = { ...acknowledged.current, [target]: true };
    setConfirmations(acknowledged.current);
    if (acknowledged.current.ball && acknowledged.current.belt) latest.current.onReady();
  }
  useEffect(() => {
    const container = root.current!;
    const element = (id: string) => container.querySelector<SVGElement>(`#${id}`)!;
    const ball = element('ball'), ghost = element('ghost');
    let run: Run = buildRun(latest.current.lastRun);
    let mode: string = latest.current.initialPhase;
    let clock = mode === 'prediction' ? run.pauseTime : mode === 'exploration' ? run.duration : 0;
    let replayClock = 0, beltOffset = 0, lastFrame: number | null = null, repeated = false;
    let frameId = 0;
    const toScreen = (state: { x: number; y: number }) => ({
      x: display.originX + state.x * display.pixelsPerMetre * display.horizontalGain,
      y: display.beltY - display.ballRadius - (state.y - configuration.radius) * display.pixelsPerMetre,
    });
    function drawPrevious(previous: Run | null) {
      const points = previous ? previous.ascent.map(toScreen) : [];
      element('previous-trajectory').setAttribute('d', points.map((point, i) => `${i ? 'L' : 'M'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(''));
      const shadow = element('previous-ball');
      shadow.setAttribute('visibility', previous ? 'visible' : 'hidden');
      if (previous) {
        const end = toScreen(sample(previous, previous.duration));
        shadow.setAttribute('transform', `translate(${end.x} ${end.y})`);
      }
    }
    drawPrevious(latest.current.previousRun ? buildRun(latest.current.previousRun) : null);
    function drawBall(node: SVGElement, state: BallState, showSpinIndicator = false) {
      const point = toScreen(state);
      node.setAttribute('transform', `translate(${point.x} ${point.y})`);
      const revolutions = run.beltSpeed * display.beltPixelsPerMetre / (2 * Math.PI * display.ballRadius);
      const angle = -run.direction * (state.angle / run.omega) * revolutions * 360;
      const compression = state.compression * display.maximumCompression;
      node.querySelector('[data-body]')!.setAttribute('transform', `translate(0 ${display.ballRadius * compression}) scale(${1 + compression} ${1 - compression}) rotate(${angle})`);
      node.querySelector('[data-spin]')!.setAttribute('opacity', String(showSpinIndicator ? 1 : state.spinFraction));
      node.querySelector('[data-spin]')!.setAttribute('transform', `scale(1 ${run.direction})`);
    }
    function drawPath() {
      const release = toScreen(sample(run, 0)), dropped = toScreen(sample(run, Math.min(clock, run.dropTime)));
      element('drop-path').setAttribute('d', `M${release.x} ${release.y}L${dropped.x} ${dropped.y}`);
      const elapsed = clock - run.separationTime;
      if (elapsed < 0) { element('trajectory').setAttribute('d', ''); return; }
      const points = run.ascent.filter(point => point.t < elapsed).map(toScreen);
      points.push(toScreen(sample(run, clock)));
      element('trajectory').setAttribute('d', points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(''));
    }
    function start(again: boolean) {
      if (again) drawPrevious(run);
      run = buildRun(latest.current.belt); repeated = again; mode = 'drop'; clock = 0; replayClock = 0; lastFrame = null;
      setPlaying(true); setStatus('Dropping');
      element('pause-badge').setAttribute('visibility', 'hidden'); ghost.setAttribute('visibility', 'hidden');
      element('trajectory').setAttribute('d', ''); element('drop-path').setAttribute('d', '');
      latest.current.onRun({ beltSpeed: run.beltSpeed, direction: run.direction }, again);
    }
    actions.current = {
      drop() { if (mode === 'setup' && acknowledged.current.ball && acknowledged.current.belt) start(false); },
      reveal() {
        if (mode !== 'prediction') return;
        mode = 'replay'; replayClock = 0; setPlaying(true); setStatus('Replaying the drop and contact');
        element('pause-badge').setAttribute('visibility', 'hidden'); ghost.setAttribute('visibility', 'visible');
        drawBall(ghost, sample(run, 0));
      },
    };
    const repeat = () => { if (mode === 'exploration') start(true); };
    container.addEventListener('repeat-run', repeat);
    element('pause-badge').setAttribute('visibility', mode === 'prediction' ? 'visible' : 'hidden');
    function frame(timestamp: number) {
      const delta = lastFrame === null || document.hidden ? 0 : Math.min(0.05, (timestamp - lastFrame) / 1000);
      lastFrame = document.hidden ? null : timestamp;
      const previousMode = mode, active = ['drop', 'replay', 'ascent'].includes(mode);
      const before = mode === 'replay' ? replayClock : clock;
      if (mode === 'drop') {
        clock += delta * display.playbackRate;
        if (clock >= run.pauseTime) {
          if (repeated) { mode = 'ascent'; setStatus('Completing contact'); }
          else {
            mode = 'prediction'; clock = run.pauseTime; setPlaying(false); setStatus('Paused at contact');
            element('pause-badge').setAttribute('visibility', 'visible'); latest.current.onPrediction();
          }
        }
      } else if (mode === 'replay') {
        replayClock += delta * display.playbackRate;
        if (replayClock >= run.separationTime) { mode = 'ascent'; clock = replayClock; ghost.setAttribute('visibility', 'hidden'); setStatus('Rising'); }
        else drawBall(ghost, sample(run, replayClock));
      } else if (mode === 'ascent') {
        if (clock < run.separationTime && clock + delta * display.playbackRate >= run.separationTime) setStatus('Rising');
        clock += delta * display.playbackRate;
        if (clock >= run.duration) {
          mode = 'exploration'; clock = run.duration; setPlaying(false); setExplored(true); setStatus('Stopped at the highest point'); latest.current.onFinished();
        }
      }
      const after = previousMode === 'replay' ? replayClock : clock;
      beltOffset = (beltOffset + (active ? Math.max(0, after - before) : 0) * display.beltPixelsPerMetre * run.beltSpeed * run.direction) % 48;
      element('belt-texture').setAttribute('transform', `translate(${beltOffset} 0)`);
      drawBall(ball, sample(run, clock), mode === 'prediction'); drawPath();
      frameId = requestAnimationFrame(frame);
    }
    frameId = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(frameId); container.removeEventListener('repeat-run', repeat); };
  }, []);
  return <div ref={root} className="simulation">
    <div className="scene treadmill-scene"><div className="guidance-heading scene-guidance"><h2>Treadmill simulation</h2>{props.sceneHelp}</div><div className="scene-viewport" style={{ '--release-ball-bottom': `${100 * (releaseBallBottom - sceneTop) / sceneHeight}%` } as CSSProperties}>
      {explored && <button className="repeat-run" disabled={playing} onClick={() => root.current?.dispatchEvent(new Event('repeat-run'))}>Run again</button>}
      <svg viewBox={`0 ${sceneTop} 760 ${sceneHeight}`} role="img" aria-label="Ball and treadmill simulation. Motion is exaggerated for teaching.">
        <defs>
          <pattern id="belt-pattern" width="48" height="28" patternUnits="userSpaceOnUse"><path d="M0 1L-8 27M48 1L40 27" stroke="#a3b9ac" strokeWidth="2" /></pattern>
          <clipPath id="belt-clip"><rect x="70" y="430" width="620" height="28" rx="14" /></clipPath>
          <marker id="spin-head" viewBox="0 0 8 8" markerWidth="5" markerHeight="5" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#315f89" /></marker>
          <g id="sphere-shape"><circle r="12" fill="#c5ca74" stroke="#858b48" strokeWidth="1.3" /><path d="M-10-6Q0 6 10-6M-10 6Q0-6 10 6" fill="none" stroke="#f8f8dc" strokeWidth="1.8" /><circle cx="6" cy="-5" r="1.8" fill="#777e3a" /></g>
          <g id="spin-shape" fill="none" stroke="#315f89" strokeWidth="1.8" markerEnd="url(#spin-head)"><path d="M20 0A20 20 0 0 0 0-20" /><path d="M-20 0A20 20 0 0 0 0 20" /></g>
        </defs>
        <rect width="760" height="490" fill="#f7f9f6" />
        <path id="drop-path" fill="none" stroke="#becbc2" strokeWidth="1.5" strokeDasharray="4 6" />
        <path id="previous-trajectory" fill="none" stroke="#667d91" strokeOpacity=".25" strokeWidth="2" strokeDasharray="5 6" />
        <g id="previous-ball" opacity=".18" visibility="hidden"><use href="#sphere-shape" /></g>
        <path id="trajectory" fill="none" stroke="#396f82" strokeOpacity=".38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <g aria-hidden="true"><rect x="60" y="427" width="640" height="40" rx="20" fill="#d4ded5" /><rect x="70" y="430" width="620" height="28" rx="14" fill="#596e62" />
          <g clipPath="url(#belt-clip)"><rect id="belt-texture" x="22" y="430" width="716" height="28" fill="url(#belt-pattern)" /></g>
          <path d="M108 466L102 478M652 466L658 478" stroke="#73877a" strokeWidth="6" strokeLinecap="round" />
          <path id="belt-arrow" d={`M${380 - props.belt.beltSpeed * 4} 444H${380 + props.belt.beltSpeed * 4}M${373 + props.belt.beltSpeed * 4} 439L${380 + props.belt.beltSpeed * 4} 444L${373 + props.belt.beltSpeed * 4} 449`} transform={props.belt.direction === 1 ? undefined : 'translate(760 0) scale(-1 1)'} fill="none" stroke="#f0f5ec" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g id="ball"><g data-body=""><use href="#sphere-shape" /></g><g data-spin=""><use href="#spin-shape" /></g></g>
        <g id="ghost" opacity=".27" visibility="hidden"><g data-body=""><use href="#sphere-shape" /></g><g data-spin=""><use href="#spin-shape" /></g></g>
        <g id="pause-badge" transform="translate(0 60)" visibility="hidden"><rect x="22" y="22" width="191" height="36" rx="7" fill="#eee5d0" /><path d="M38 33V47M44 33V47" stroke="#78633c" strokeWidth="3" /><text x="57" y="45" fill="#655536" fontSize="14">Paused · make prediction</text></g>
      </svg>
      {!confirmations.ball && <div className="scene-callout ball-callout"><p>This is a tennis ball.</p><button data-research-button="close-ball-description" onClick={() => confirm('ball')} aria-label="Close tennis ball description" className="quiet close-popup" title="Close">×</button></div>}
      {!confirmations.belt && <div className="scene-callout belt-callout"><p>This is a running treadmill.</p><button data-research-button="close-treadmill-description" onClick={() => confirm('belt')} aria-label="Close treadmill description" className="quiet close-popup" title="Close">×</button></div>}
    </div><span className="simulation-announcement" role="status">{status}</span>
    {explored && <section className="controls" aria-label="Treadmill Controls"><div className="control-grid">
      <div className="treadmill-control"><div className="control-heading"><span className="control-label" id="direction-label">Treadmill direction</span>{props.directionHelp}</div><div className="direction-toggle" data-direction={props.belt.direction} role="group" aria-labelledby="direction-label"><span className="direction-thumb" aria-hidden="true" /><button disabled={playing} aria-pressed={props.belt.direction === -1} onClick={() => props.onBelt({ ...props.belt, direction: -1 }, 'treadmill-direction')}>← Left</button><button disabled={playing} aria-pressed={props.belt.direction === 1} onClick={() => props.onBelt({ ...props.belt, direction: 1 }, 'treadmill-direction')}>Right →</button></div></div>
      <div className="treadmill-control"><div className="control-heading"><label htmlFor="belt-speed">Treadmill speed</label>{props.speedHelp}</div><output className="belt-speed-output">{props.belt.beltSpeed.toFixed(1)} m/s</output><Slider id="belt-speed" disabled={playing} min="6" max="10" step="0.5" value={props.belt.beltSpeed} aria-valuetext={`${props.belt.beltSpeed} metres per second`} onCommit={props.onSpeedCommit} onChange={beltSpeed => props.onBelt({ ...props.belt, beltSpeed }, 'treadmill-speed')} /><div className="range-labels"><span>6 m/s</span><span>10 m/s</span></div></div>
    </div><p className="next-run-note">Changes apply to the next run.</p></section>}
  </div></div>;
});
