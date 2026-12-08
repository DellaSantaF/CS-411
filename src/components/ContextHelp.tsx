import { useRef } from 'react';
import { controlTargets } from '../shared/contracts.ts';
import { GuidanceDialog } from './GuidanceDialog.tsx';
import type { Condition, ControlTarget, HelpTarget, TutorMessage } from '../shared/contracts.ts';
export function ContextHelp({ target, label, condition, bubble, busy, error, request, dismiss, allowInputHelp = false, disabled = false }: {
  target: HelpTarget; label: string; condition: Condition; bubble: TutorMessage | null; busy: HelpTarget | null;
  allowInputHelp?: boolean; disabled?: boolean; error: HelpTarget | null; request(target: HelpTarget): void; dismiss(): void;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  return <div ref={anchor} className={`help-anchor ${condition}${busy === target ? ' preparing' : ''}`} data-help-target={target}>
    {busy === target && <span className="guidance-status" role="status">{condition === 'proactive' ? 'Considering whether guidance would help…' : 'Preparing guidance…'}</span>}
    {condition === 'reactive' && (controlTargets.includes(target as ControlTarget) || allowInputHelp && target === 'explanation') && <button className={`help${busy === target ? ' preparing' : ''}`} data-research-button={`help:${target}`} aria-label={`AI Help: ${label}`} title={`Help with ${label}`} disabled={disabled || busy !== null || bubble !== null} onClick={() => request(target)}>?</button>}
    {error === target && <span className="guidance-status" role="status">Guidance could not be loaded. Please try again later.</span>}
    {bubble?.target === target && <GuidanceDialog label={`Guidance: ${label}`} close={dismiss} anchor={anchor.current?.closest<HTMLElement>('.parameter-control, .treadmill-control, .answer-card, .guidance-heading') ?? anchor.current}><span className="bubble-label">Guidance · {label}</span><p>{bubble.message}</p></GuidanceDialog>}
  </div>;
}
