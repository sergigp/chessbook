/** Engine score from the side to move's point of view. */
export type SideScore = { readonly cp: number } | { readonly mate: number };

export interface EngineLine {
  readonly score: SideScore;
  /** principal variation as the engine prints it (UCI) */
  readonly pv: readonly string[];
}

export interface EngineAnalysis {
  readonly depth: number;
  /** best first */
  readonly lines: readonly EngineLine[];
}
