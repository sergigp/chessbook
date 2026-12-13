import { Fragment } from 'react';
import { coachBlocks, coachPreview, type CoachSpan } from '../../lib/coach-markdown';
import { coachPiecesParts } from '../../lib/coach-moves';
import { CoachMoveParts, type CoachMoves } from './coach-move-text';

/**
 * The coach's light Markdown as React elements: paragraphs, bullet lists and bold spans (see `coachBlocks`).
 * Anything else, HTML included, is shown as plain text. Numbered moves are interactive (see `CoachMoveText`).
 */
export function CoachMarkdown({
  text,
  className,
  preview,
  moves,
}: {
  readonly text: string;
  readonly className?: string | undefined;
  /** only what the collapsed summary shows */
  readonly preview?: boolean;
  /** without them the moves stay plain text */
  readonly moves?: CoachMoves;
}) {
  const blocks = preview ? coachPreview(text).blocks : coachBlocks(text);
  return (
    <div className={className}>
      {blocks.map((block, index) =>
        block.kind === 'list' ? (
          <ul key={index}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <Spans spans={item} moves={moves} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={index}>
            <Spans spans={block.spans} moves={moves} />
          </p>
        ),
      )}
    </div>
  );
}

function Spans({ spans, moves }: { readonly spans: readonly CoachSpan[]; readonly moves?: CoachMoves | undefined }) {
  // a run of moves may go on across bold markers: the moves are read over all the spans
  const parts =
    moves &&
    coachPiecesParts(
      spans.map((span) => span.text),
      moves.game,
    );
  return spans.map((span, index) => {
    const text = moves ? <CoachMoveParts parts={parts?.[index] ?? []} moves={moves} /> : span.text;
    return span.bold ? <strong key={index}>{text}</strong> : <Fragment key={index}>{text}</Fragment>;
  });
}
