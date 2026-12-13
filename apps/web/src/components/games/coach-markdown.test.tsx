import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CoachMarkdown } from './coach-markdown';

function html(text: string): string {
  return render(<CoachMarkdown text={text} />).container.innerHTML;
}

describe('CoachMarkdown', () => {
  it('should render paragraphs with bold moves', () => {
    expect(html('You played **12.Nxe5** well.\nThen it slipped.\n\nNext time, **slow down**.')).toBe(
      '<div><p>You played <strong>12.Nxe5</strong> well. Then it slipped.</p><p>Next time, <strong>slow down</strong>.</p></div>',
    );
  });

  it('should render a bullet list', () => {
    expect(html('Takeaways:\n\n- check captures\n- **count** attackers')).toBe(
      '<div><p>Takeaways:</p><ul><li>check captures</li><li><strong>count</strong> attackers</li></ul></div>',
    );
  });

  it('should show HTML as text', () => {
    expect(html('<script>alert(1)</script> <b>bold</b>')).toBe(
      '<div><p>&lt;script&gt;alert(1)&lt;/script&gt; &lt;b&gt;bold&lt;/b&gt;</p></div>',
    );
  });
});
