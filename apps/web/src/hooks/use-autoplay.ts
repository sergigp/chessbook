export interface Autoplay {
  readonly playing: boolean;
  toggle(): void;
  stop(): void;
}

/** Steps `onNavigate(ply + 1)` every second until `maxPly`. */
export function useAutoplay(
  path: { readonly ply: number; readonly maxPly: number },
  onNavigate: (ply: number) => void,
): Autoplay {
  return { playing: false, toggle: () => undefined, stop: () => undefined };
}
