import { useEffect, useRef, useState } from 'react';
import { targetPly } from '../lib/navigation-key';

export interface Autoplay {
  readonly playing: boolean;
  toggle(): void;
  stop(): void;
}

const PLAY_STEP_MS = 1000;

/** Steps `onNavigate(ply + 1)` every second until `maxPly`; a navigation key stops it. */
export function useAutoplay(
  { ply, maxPly }: { readonly ply: number; readonly maxPly: number },
  onNavigate: (ply: number) => void,
): Autoplay {
  const [on, setOn] = useState(false);
  const playing = on && ply < maxPly;
  if (on && !playing) setOn(false);
  const navigate = useRef(onNavigate);
  useEffect(() => {
    navigate.current = onNavigate;
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => navigate.current(ply + 1), PLAY_STEP_MS);
    const stopOnKey = (event: KeyboardEvent) => {
      if (targetPly(event.key, ply, maxPly) !== undefined) setOn(false);
    };
    window.addEventListener('keydown', stopOnKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', stopOnKey);
    };
  }, [playing, ply, maxPly]);
  return { playing, toggle: () => setOn(!playing), stop: () => setOn(false) };
}
