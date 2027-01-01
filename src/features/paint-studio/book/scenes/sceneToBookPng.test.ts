import { describe, expect, it } from 'vitest';
import { rgba } from '../../../../core/paint/color.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../../core/paint/document.ts';
import { emptyRobotWork, freeKey } from '../../../robot-painter/savedWork.ts';
import { PAINT_BOOK_PATH } from '../../paths.ts';
import { clearPendingBookPage, openBookWithPage, peekPendingBookPage } from './pendingBookPage.ts';
import { extractRobotDrawing } from './sceneToBookPng.ts';

describe('pendingBookPage', () => {
  it('stages a pixel or line picture for Make a book and clears only the matching instance', () => {
    const pic = {
      kind: 'lines' as const,
      width: DOCUMENT_WIDTH,
      height: DOCUMENT_HEIGHT,
      lines: [{ from: { x: 100, y: 100 }, to: { x: 300, y: 100 }, color: rgba(37, 84, 199), width: 16 }],
    };
    expect(openBookWithPage(pic)).toBe(PAINT_BOOK_PATH);
    expect(peekPendingBookPage()).toBe(pic);

    const other = { ...pic };
    clearPendingBookPage(other);
    expect(peekPendingBookPage()).toBe(pic);

    clearPendingBookPage(pic);
    expect(peekPendingBookPage()).toBeNull();
  });
});

describe('extractRobotDrawing', () => {
  it('returns null when the child has no saved robot drawing', () => {
    expect(extractRobotDrawing(emptyRobotWork(), 'band-3-5')).toBeNull();
    expect(extractRobotDrawing(emptyRobotWork(), 'band-6-8')).toBeNull();
  });

  it('extracts lines from a band-3-5 direct walk', () => {
    const work = {
      ...emptyRobotWork(),
      walks: {
        [freeKey('band-3-5')]: {
          robot: { x: 5, y: 2, heading: 0, penDown: true, color: 'blue' as const },
          drawing: [{ from: { x: 4, y: 2 }, to: { x: 5, y: 2 }, color: 'blue' as const }],
        },
      },
    };
    const drawing = extractRobotDrawing(work, 'band-3-5');
    expect(drawing).not.toBeNull();
    expect(drawing?.kind).toBe('lines');
    expect(drawing?.lines.length).toBe(1);
  });

  it('extracts lines by running a band-6-8 saved robot program', () => {
    const work = {
      ...emptyRobotWork(),
      programs: {
        [freeKey('band-6-8')]: {
          blocks: [
            { id: 'b1', kind: 'move' as const, direction: 'right' as const },
            { id: 'b2', kind: 'move' as const, direction: 'up' as const },
          ],
          definitions: [],
        },
      },
    };
    const drawing = extractRobotDrawing(work, 'band-6-8');
    expect(drawing).not.toBeNull();
    expect(drawing?.kind).toBe('lines');
    expect(drawing?.lines.length).toBe(2);
  });
});
