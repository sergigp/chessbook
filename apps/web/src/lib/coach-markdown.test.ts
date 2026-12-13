import { describe, expect, it } from 'vitest';
import { coachBlocks } from './coach-markdown';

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
});
