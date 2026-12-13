/** A run of text, bold or not. */
export interface CoachSpan {
  readonly text: string;
  readonly bold: boolean;
}

/** A paragraph or a bullet list (one item per line). */
export type CoachBlock =
  | { readonly kind: 'paragraph'; readonly spans: readonly CoachSpan[] }
  | { readonly kind: 'list'; readonly items: readonly (readonly CoachSpan[])[] };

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
