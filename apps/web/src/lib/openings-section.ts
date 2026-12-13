export type OpeningsSection = 'overview' | 'build' | 'practice' | 'tree' | 'settings' | 'import';

/** Where picking repertoire `id` in the switcher goes from `section`. */
export function switchRepertoireTarget(section: OpeningsSection, id: string): string {
  return '/';
}
