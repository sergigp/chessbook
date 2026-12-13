import { routes } from '../routes';

export type OpeningsSection = 'overview' | 'build' | 'practice' | 'tree' | 'settings' | 'import';

/** Where picking repertoire `id` in the switcher goes from `section`. */
export function switchRepertoireTarget(section: OpeningsSection, id: string): string {
  switch (section) {
    case 'build':
      return routes.build(id);
    case 'practice':
      return routes.practice(id);
    case 'tree':
      return routes.tree(id);
    case 'overview':
    case 'settings':
    case 'import':
      return routes.repertoire(id);
    default: {
      const never: never = section;
      return never;
    }
  }
}
