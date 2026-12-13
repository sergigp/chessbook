import { z } from 'zod';
import { CoverageThreshold } from './coverage-threshold';
import { DEFAULT_LINE_DEPTH, LineDepth } from './line-depth';
import { RatingSystem } from './rating-system';
import { TimeControl } from './time-control';
import { AnimationSpeed } from './animation-speed';
import { AutoSyncMinutes } from './auto-sync-minutes';
import { PauseAfterMove } from './pause-after-move';
import { Theme } from './theme';
import { Username } from './username';
import { WinningThreshold } from './winning-threshold';
import { PracticeMode } from '../practice/practice-mode';

export const Settings = z.object({
  rating: z.number().int().min(400).max(3200),
  ratingSystem: RatingSystem,
  timeControl: TimeControl,
  coverageThreshold: CoverageThreshold,
  winningThreshold: WinningThreshold,
  lineDepth: LineDepth,
  practiceMode: PracticeMode,
  dailyGoal: z.number().int().min(1).max(500),
  pauseAfterMove: PauseAfterMove,
  sound: z.boolean(),
  animation: AnimationSpeed,
  theme: Theme,
  lichessUsername: Username.optional(),
  chesscomUsername: Username.optional(),
  onboarded: z.boolean(),
  /** background game sync interval, 0 = off */
  autoSyncMinutes: AutoSyncMinutes,
  /** AI coach (Claude CLI) summaries, explanations and chat */
  aiCoach: z.boolean(),
});
export type Settings = z.infer<typeof Settings>;

export const DEFAULT_SETTINGS: Settings = Settings.parse({
  rating: 1500,
  ratingSystem: 'lichess',
  timeControl: 'blitz',
  coverageThreshold: 1 / 150,
  winningThreshold: 1.5,
  lineDepth: DEFAULT_LINE_DEPTH,
  practiceMode: 'individual',
  dailyGoal: 10,
  pauseAfterMove: 'never',
  sound: true,
  animation: 'normal',
  theme: 'dark',
  onboarded: false,
  autoSyncMinutes: 60,
  aiCoach: true,
});
