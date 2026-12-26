import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { AudioEngine } from '../../../audio/audioEngine.ts';
import { withDeadline } from '../../../core/activityKit/deadline.ts';
import { systemScheduler } from '../../../core/activityKit/scheduler.ts';
import type { Color } from '../../../core/paint/color.ts';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../core/paint/document.ts';
import { caretPosition, type CaretPosition, type GlyphTable } from '../../../core/paint/glyphs.ts';
import type { ToolPoint } from '../../../core/paint/types.ts';
import { paintFonts } from '../../../registry/paint.ts';
import { defaultTip, toolById } from './paintPieces.ts';
import type { StudioCanvasHandle } from './StudioCanvas.tsx';
import type { StudioDocument } from './studioDocument.ts';

/** How long the text tool's letters may take to load. They are a small file in the app. */
const FONT_DEADLINE_MS = 10_000;

export interface TextEntry {
  readonly at: ToolPoint;
  readonly content: string;
  readonly caret: number;
}

interface TextToolOptions {
  /** False for the youngest band, which has no text tool and never loads its letters. */
  readonly enabled: boolean;
  readonly color: Color;
  /** The height of the letters in document pixels. */
  readonly size: number;
  readonly studioRef: RefObject<StudioDocument>;
  readonly canvasRef: RefObject<StudioCanvasHandle | null>;
  readonly audio: AudioEngine;
}

/** The letters being typed: where they go, their preview on the picture, and putting them on. */
export function useTextTool({ enabled, color, size, studioRef, canvasRef, audio }: TextToolOptions) {
  const [text, setText] = useState<TextEntry | null>(null);
  const [font, setFont] = useState<GlyphTable | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // The letters load on first need.
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    const load = paintFonts.get('meadow-sans');
    void (async () => {
      if (load === undefined) return;
      // Letters that never load leave the text tool quiet, as a missing font file does.
      const table = await withDeadline(load(), FONT_DEADLINE_MS, systemScheduler(), 'Loading the letters').catch(
        () => null,
      );
      if (live && table !== null) setFont(table);
    })();
    return () => {
      live = false;
    };
  }, [enabled]);

  // Letters follow the typing as a preview, and land when the child puts them on.
  useEffect(() => {
    if (text === null || font === null) return;
    const target = studioRef.current;
    target.cancel();
    if (text.content.trim() === '') return;
    target.begin(
      toolById('text'),
      { color, size, tip: defaultTip(), seed: 0, text: { content: text.content, font } },
      text.at,
    );
  }, [text, font, color, size, studioRef]);

  // Typing starts at once when the child picks where the letters go.
  const open = text !== null;
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  /** The child chose a spot: start typing there, or move the letters being typed. */
  const startAt = useCallback(
    (at: ToolPoint): void => {
      if (font === null) return;
      setText((current) => {
        if (current !== null) return { ...current, at };
        studioRef.current.end();
        return { at, content: '', caret: 0 };
      });
    },
    [font, studioRef],
  );
  const type = useCallback((content: string, caret: number | null = content.length): void => {
    setText((current) => (current === null ? null : { ...current, content, caret: caret ?? content.length }));
  }, []);
  const moveCaret = useCallback((caret: number | null): void => {
    if (caret === null) return;
    setText((current) => (current === null || current.caret === caret ? current : { ...current, caret }));
  }, []);
  const getCaretPosition = useCallback(
    (letterSize: number): CaretPosition | null => {
      if (text === null) return null;
      if (font === null) return { x: text.at.x, y: text.at.y, height: letterSize };
      return caretPosition(
        font,
        text.content,
        letterSize,
        text.at.x,
        text.at.y,
        DOCUMENT_WIDTH,
        DOCUMENT_HEIGHT,
        text.caret,
      );
    },
    [font, text],
  );
  /** Forgets the entry. Whatever preview is on the picture is the caller's to end. */
  const close = useCallback(() => setText(null), []);

  const place = (): void => {
    if (text === null || text.content.trim() === '') return;
    studioRef.current.end();
    setText(null);
    audio.play('put-down');
    canvasRef.current?.focus();
  };
  const cancel = (): void => {
    studioRef.current.cancel();
    setText(null);
    canvasRef.current?.focus();
  };

  return { text, inputRef, startAt, type, moveCaret, getCaretPosition, close, place, cancel };
}

export type TextTool = ReturnType<typeof useTextTool>;
