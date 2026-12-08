import { useEffect, useRef, type ComponentProps } from 'react';

const adjustmentKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
type SliderProps = Omit<ComponentProps<'input'>, 'type' | 'onChange'> & {
  onChange(value: number): void;
  onCommit(value: number): void;
};

export function Slider({ onChange, onCommit, ...props }: SliderProps) {
  const pointer = useRef<number | null>(null);
  const keys = useRef(new Set<string>());
  const pendingValue = useRef<number | undefined>(undefined);
  const commit = useRef(onCommit);
  commit.current = onCommit;

  function finish() {
    const value = pendingValue.current;
    pendingValue.current = undefined;
    if (value !== undefined) commit.current(value);
  }

  useEffect(() => {
    const releasePointer = (event: PointerEvent) => {
      if (pointer.current !== event.pointerId) return;
      pointer.current = null;
      if (event.type === 'pointercancel') pendingValue.current = undefined;
      else if (keys.current.size === 0) finish();
    };
    window.addEventListener('pointerup', releasePointer, true);
    window.addEventListener('pointercancel', releasePointer, true);
    return () => {
      window.removeEventListener('pointerup', releasePointer, true);
      window.removeEventListener('pointercancel', releasePointer, true);
    };
  }, []);

  return <input {...props} type="range"
    onPointerDown={event => { if (event.isPrimary && event.button === 0) pointer.current = event.pointerId; }}
    onKeyDown={event => { if (adjustmentKeys.has(event.key)) keys.current.add(event.key); }}
    onKeyUp={event => {
      if (keys.current.delete(event.key) && keys.current.size === 0 && pointer.current === null) finish();
    }}
    onBlur={() => {
      keys.current.clear();
      if (pointer.current === null) finish();
    }}
    onChange={event => {
      const value = event.currentTarget.valueAsNumber;
      onChange(value);
      pendingValue.current = value;
      if (pointer.current === null && keys.current.size === 0) finish();
    }} />;
}
