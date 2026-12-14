/** The lines the collapsed summary shows (its CSS clamp). */
const PREVIEW_LINES = 4;
/** About what fits on a line of the narrowest panel, kept low: a needless "Show more" beats a hidden text. */
const LINE_CHARACTERS = 45;

/** A run of text, bold or not. */
export interface CoachSpan {
  readonly text: string;
  readonly bold: boolean;
}

/** A paragraph or a bullet list (one item per line). */
export type CoachBlock =
  | { readonly kind: 'paragraph'; readonly spans: readonly CoachSpan[] }
  | { readonly kind: 'list'; readonly items: readonly (readonly CoachSpan[])[] };

export interface CoachPreview {
  readonly blocks: readonly CoachBlock[];
  /** there is more than the preview shows */
  readonly truncated: boolean;
}

/**
 * The coach's light Markdown as blocks: paragraphs (blank-line separated, lines joined), `- `/`* ` bullet lists and
 * `**bold**` spans. Anything else, HTML included, stays plain text.
 */
export function coachBlocks(text: string): CoachBlock[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block.split('\n');
      return lines.every((line) => BULLET.test(line))
        ? { kind: 'list', items: lines.map((line) => spans(line.replace(BULLET, ''))) }
        : { kind: 'paragraph', spans: spans(lines.join(' ')) };
    });
}

/** The collapsed summary: its first block; truncated when there are more blocks or the first may not fit its lines. */
export function coachPreview(text: string): CoachPreview {
  const [first, ...rest] = coachBlocks(text);
  if (!first) return { blocks: [], truncated: false };
  return { blocks: [first], truncated: rest.length > 0 || blockLines(first) > PREVIEW_LINES };
}

/** The lines a block may take: a paragraph wraps as one text, each list item starts a line. */
function blockLines(block: CoachBlock): number {
  const texts = block.kind === 'list' ? block.items : [block.spans];
  return texts.reduce((lines, spans) => lines + Math.max(1, Math.ceil(spansLength(spans) / LINE_CHARACTERS)), 0);
}

function spansLength(spans: readonly CoachSpan[]): number {
  return spans.reduce((length, span) => length + span.text.length, 0);
}

const BULLET = /^\s*[-*] /;

function spans(text: string): CoachSpan[] {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4
        ? { text: part.slice(2, -2), bold: true }
        : { text: part, bold: false },
    );
}
