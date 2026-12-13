import { coachBlocks, type CoachSpan } from '../../lib/coach-markdown';

/**
 * The coach's light Markdown as React elements: paragraphs, bullet lists and bold spans (see `coachBlocks`).
 * Anything else, HTML included, is shown as plain text.
 */
export function CoachMarkdown({ text, className }: { readonly text: string; readonly className?: string }) {
  return (
    <div className={className}>
      {coachBlocks(text).map((block, index) =>
        block.kind === 'list' ? (
          <ul key={index}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <Spans spans={item} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={index}>
            <Spans spans={block.spans} />
          </p>
        ),
      )}
    </div>
  );
}

function Spans({ spans }: { readonly spans: readonly CoachSpan[] }) {
  return spans.map((span, index) => (span.bold ? <strong key={index}>{span.text}</strong> : span.text));
}
