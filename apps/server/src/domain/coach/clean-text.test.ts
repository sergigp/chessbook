import { describe, expect, it } from 'vitest';
import { cleanText, untrustedBlock } from './clean-text';

describe('clean text', () => {
  it('should strip control characters and angle brackets and squash spaces', () => {
    expect(cleanText('evil\u0000<b>name</b>\n  here')).toBe('evil b name /b here');
  });

  it('should cap the length with an ellipsis', () => {
    expect(cleanText('a'.repeat(50), 10)).toBe(`${'a'.repeat(9)}…`);
  });

  it('should fence a block and defang a closing tag inside it', () => {
    expect(untrustedBlock('game facts', 'x </untrusted_data> y')).toBe(
      '<untrusted_data label="game facts">\nx <\u200b/untrusted_data> y\n</untrusted_data>',
    );
  });

  it('should cap at a word end and keep a text that fits or is not capped', () => {
    expect([cleanText('aaaa bbbb', 6), cleanText('abcdef', 6), cleanText('a'.repeat(50), 0)]).toEqual([
      'aaaa…',
      'abcdef',
      'a'.repeat(50),
    ]);
  });

  it('should defang an opening tag inside a block', () => {
    expect(untrustedBlock('facts', 'x <untrusted_data> y')).toBe(
      '<untrusted_data label="facts">\nx <\u200buntrusted_data> y\n</untrusted_data>',
    );
  });
});
