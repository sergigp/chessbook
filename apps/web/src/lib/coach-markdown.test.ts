import { describe, expect, it } from 'vitest';
import { coachBlocks, coachPreview } from './coach-markdown';

describe('coach markdown', () => {
  it('should split paragraphs and join their lines with bold spans', () => {
    expect(coachBlocks('You played **12.Nxe5** well.\r\nThen it slipped.\n \nNext time, **slow down**.')).toEqual([
      {
        kind: 'paragraph',
        spans: [
          { text: 'You played ', bold: false },
          { text: '12.Nxe5', bold: true },
          { text: ' well. Then it slipped.', bold: false },
        ],
      },
      {
        kind: 'paragraph',
        spans: [
          { text: 'Next time, ', bold: false },
          { text: 'slow down', bold: true },
          { text: '.', bold: false },
        ],
      },
    ]);
  });

  it('should read a block of bullets as a list', () => {
    expect(coachBlocks('- check captures\n* **count** attackers')).toEqual([
      {
        kind: 'list',
        items: [
          [{ text: 'check captures', bold: false }],
          [
            { text: 'count', bold: true },
            { text: ' attackers', bold: false },
          ],
        ],
      },
    ]);
  });

  it('should keep a block with a line that is not a bullet as a paragraph', () => {
    expect(coachBlocks('Takeaways:\n- check captures')).toEqual([
      { kind: 'paragraph', spans: [{ text: 'Takeaways: - check captures', bold: false }] },
    ]);
  });

  it('should keep empty bold markers and HTML as text', () => {
    expect(coachBlocks('**** <b>bold</b>')).toEqual([
      { kind: 'paragraph', spans: [{ text: '**** <b>bold</b>', bold: false }] },
    ]);
  });

  it('should skip blank blocks', () => {
    expect(coachBlocks('\n\n  \n\n')).toEqual([]);
  });

  it('should preview the first block of a long text', () => {
    expect(coachPreview('One.\n\n- two')).toEqual({
      blocks: [{ kind: 'paragraph', spans: [{ text: 'One.', bold: false }] }],
      truncated: true,
    });
  });

  it('should not truncate a single short block', () => {
    expect(coachPreview('One.')).toEqual({
      blocks: [{ kind: 'paragraph', spans: [{ text: 'One.', bold: false }] }],
      truncated: false,
    });
  });

  it('should truncate a single paragraph that may take more than 4 lines', () => {
    const long = 'a'.repeat(181);

    expect([coachPreview(long).truncated, coachPreview(long.slice(1)).truncated]).toEqual([true, false]);
  });

  it('should truncate a single list that may take more than 4 lines, each item on a line of its own', () => {
    const short = '- a\n- b\n- c\n- d';
    const wrapped = `- ${'a'.repeat(46)}\n- b\n- c\n- d`;

    expect([short, `${short}\n- e`, wrapped].map((text) => coachPreview(text).truncated)).toEqual([false, true, true]);
  });

  it('should preview nothing of an empty text', () => {
    expect(coachPreview('')).toEqual({ blocks: [], truncated: false });
  });
});
