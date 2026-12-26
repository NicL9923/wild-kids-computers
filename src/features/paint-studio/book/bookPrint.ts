import type { BookDraft } from './bookModel.ts';

/**
 * Splits a book into printable panels (cover + pages, or picture pages only for ages 3 to 5),
 * grouped into 2x2 sheets so printing goes through the existing `output.printPicture` path with
 * crisp, readable pages.
 */
export type PrintPanel =
  | { readonly kind: 'cover'; readonly title: string; readonly author: string; readonly pictureAsset: string | null }
  | {
      readonly kind: 'page';
      readonly number: number;
      readonly part: number;
      readonly totalParts: number;
      readonly pictureAsset: string | null;
      readonly lines: readonly string[];
    };

const PANELS_PER_SHEET = 4;
const SHEET_W = 1600;
const SHEET_H = 1200;
const MARGIN = 48;
const GAP = 36;
const PANEL_PAD = 28;
const NUM_AREA_H = 34;
const PIC_TEXT_FONT = '24px Andika, sans-serif';
const PIC_TEXT_LINE_H = 31;
const FULL_TEXT_FONT = '26px Andika, sans-serif';
const FULL_TEXT_LINE_H = 34;
const GRAPHEME_SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function buildPrintPanels(
  book: BookDraft,
  includeCover: boolean,
  fullTextPages?: ReadonlySet<string>,
  includeText = includeCover,
): PrintPanel[] {
  const panels: PrintPanel[] = [];
  if (includeCover) {
    const firstPicture = book.pages.find((page) => page.pictureAsset !== null)?.pictureAsset ?? null;
    panels.push({
      kind: 'cover',
      title: book.title.trim(),
      author: book.author.trim(),
      pictureAsset: firstPicture,
    });
  }
  book.pages.forEach((page, index) => {
    const isFullText = includeText && fullTextPages?.has(page.id) === true;
    const text = includeText ? page.text.trim() : '';
    panels.push({
      kind: 'page',
      number: index + 1,
      part: 1,
      totalParts: 1,
      pictureAsset: isFullText ? null : page.pictureAsset,
      lines: text === '' ? [] : [text],
    });
  });
  return panels;
}

export function chunkPanels<T>(panels: readonly T[], perSheet = PANELS_PER_SHEET): T[][] {
  const size = Math.max(1, perSheet);
  const sheets: T[][] = [];
  for (let i = 0; i < panels.length; i += size) {
    sheets.push(panels.slice(i, i + size));
  }
  return sheets;
}

/** Word-wraps plain text for canvas printing, breaking overly long words safely. Pass Infinity to keep every line. */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measure: (line: string) => number,
  maxLines = Number.POSITIVE_INFINITY,
): string[] {
  const lines: string[] = [];
  const paragraphs = text.replaceAll('\r\n', '\n').split('\n');
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter((word) => word.length > 0);
    if (words.length === 0) {
      if (lines.length < maxLines) lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current === '' ? word : `${current} ${word}`;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
      } else {
        if (current !== '') {
          lines.push(current);
          if (lines.length >= maxLines) return lines;
        }
        // Break a single word wider than maxWidth so nothing clips off the sheet.
        if (measure(word) <= maxWidth) {
          current = word;
        } else {
          let chunk = '';
          for (const { segment: grapheme } of GRAPHEME_SEGMENTER.segment(word)) {
            if (measure(chunk + grapheme) > maxWidth && chunk !== '') {
              lines.push(chunk);
              if (lines.length >= maxLines) return lines;
              chunk = grapheme;
            } else {
              chunk += grapheme;
            }
          }
          current = chunk;
        }
      }
    }
    if (current !== '') {
      lines.push(current);
      if (lines.length >= maxLines) return lines;
    }
  }
  return lines;
}

function paginateMeasuredPanels(
  book: BookDraft,
  bitmaps: ReadonlyMap<string, ImageBitmap>,
  includeCover: boolean,
  fullTextPages: ReadonlySet<string> | undefined,
  includeText: boolean,
  ctx: CanvasRenderingContext2D,
): PrintPanel[] {
  // Always lay out against the standard 2x2 cell geometry so pagination is deterministic across sheets.
  const cellW = (SHEET_W - MARGIN * 2 - GAP) / 2;
  const cellH = (SHEET_H - MARGIN * 2 - GAP) / 2;
  const innerW = cellW - PANEL_PAD * 2;
  const innerH = cellH - PANEL_PAD * 2;
  const picH = Math.floor((innerH - NUM_AREA_H) * 0.62);
  const firstPicTextLines = Math.max(1, Math.floor((innerH - NUM_AREA_H - picH - 12) / PIC_TEXT_LINE_H));
  const fullTextLines = Math.max(1, Math.floor((innerH - NUM_AREA_H - 12) / FULL_TEXT_LINE_H));

  const panels: PrintPanel[] = [];
  if (includeCover) {
    const firstPicture = book.pages.find((page) => page.pictureAsset !== null)?.pictureAsset ?? null;
    panels.push({
      kind: 'cover',
      title: book.title.trim(),
      author: book.author.trim(),
      pictureAsset: firstPicture,
    });
  }

  book.pages.forEach((page, index) => {
    const number = index + 1;
    const isFullText = includeText && fullTextPages?.has(page.id) === true;
    const picAsset = isFullText ? null : page.pictureAsset;
    const hasPic = picAsset !== null && bitmaps.has(picAsset);
    const text = includeText ? page.text.trim() : '';

    if (text === '') {
      panels.push({ kind: 'page', number, part: 1, totalParts: 1, pictureAsset: hasPic ? picAsset : null, lines: [] });
      return;
    }

    ctx.font = hasPic ? PIC_TEXT_FONT : FULL_TEXT_FONT;
    const allLines = wrapTextLines(text, innerW, (s) => ctx.measureText(s).width);
    const pageChunks: Array<{ readonly pictureAsset: string | null; readonly lines: readonly string[] }> = [];

    if (hasPic) {
      const firstSlice = allLines.slice(0, firstPicTextLines);
      pageChunks.push({ pictureAsset: picAsset, lines: firstSlice });
      let offset = firstSlice.length;
      if (offset < allLines.length) {
        // Continuation panels hold text only at the full-text font metrics.
        ctx.font = FULL_TEXT_FONT;
        const remainingText = allLines.slice(offset).join('\n');
        const contLines = wrapTextLines(remainingText, innerW, (s) => ctx.measureText(s).width);
        for (let i = 0; i < contLines.length; i += fullTextLines) {
          pageChunks.push({ pictureAsset: null, lines: contLines.slice(i, i + fullTextLines) });
        }
      }
    } else {
      for (let i = 0; i < allLines.length; i += fullTextLines) {
        pageChunks.push({ pictureAsset: null, lines: allLines.slice(i, i + fullTextLines) });
      }
    }

    const totalParts = pageChunks.length;
    pageChunks.forEach((chunk, partIndex) => {
      panels.push({
        kind: 'page',
        number,
        part: partIndex + 1,
        totalParts,
        pictureAsset: chunk.pictureAsset,
        lines: chunk.lines,
      });
    });
  });

  return panels;
}

async function decodeBytes(bytes: Uint8Array): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
  } catch {
    return null;
  }
}

function drawFittedImage(
  ctx: CanvasRenderingContext2D,
  img: ImageBitmap,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const scale = Math.min(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** Renders the book into one or more crisp PNG sheets ready for `output.printPicture`. */
export async function renderBookPrintSheets(
  book: BookDraft,
  assets: ReadonlyMap<string, Uint8Array>,
  includeCover: boolean,
  byPrefix: string,
  fullTextPages?: ReadonlySet<string>,
  includeText = includeCover,
): Promise<Uint8Array[]> {
  const bitmaps = new Map<string, ImageBitmap>();

  try {
    for (const [id, bytes] of assets) {
      const bitmap = await decodeBytes(bytes);
      if (bitmap !== null) bitmaps.set(id, bitmap);
    }

    const measureCanvas = document.createElement('canvas');
    measureCanvas.width = SHEET_W;
    measureCanvas.height = SHEET_H;
    const measureCtx = measureCanvas.getContext('2d');
    if (measureCtx === null) throw new Error('Canvas unavailable for printing.');

    const panels = paginateMeasuredPanels(book, bitmaps, includeCover, fullTextPages, includeText, measureCtx);
    const sheets = chunkPanels(panels, PANELS_PER_SHEET);

    const out: Uint8Array[] = [];
    for (const sheet of sheets) {
      const canvas = document.createElement('canvas');
      canvas.width = SHEET_W;
      canvas.height = SHEET_H;
      const ctx = canvas.getContext('2d');
      if (ctx === null) throw new Error('Canvas unavailable for printing.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, SHEET_W, SHEET_H);

      const cols = sheet.length === 1 ? 1 : 2;
      const rows = sheet.length <= 2 ? 1 : 2;
      const cellW = (SHEET_W - MARGIN * 2 - GAP * (cols - 1)) / cols;
      const cellH = (SHEET_H - MARGIN * 2 - GAP * (rows - 1)) / rows;

      sheet.forEach((panel, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = MARGIN + col * (cellW + GAP);
        const y = MARGIN + row * (cellH + GAP);
        const innerW = cellW - PANEL_PAD * 2;
        const innerH = cellH - PANEL_PAD * 2;

        ctx.strokeStyle = '#6f8873';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, cellW, cellH);

        if (panel.kind === 'cover') {
          const pic = panel.pictureAsset === null ? undefined : bitmaps.get(panel.pictureAsset);
          const minPicH = pic === undefined ? 0 : 120;
          const scales = [1, 0.85, 0.72, 0.62, 0.54, 0.46, 0.38];
          let chosenScale = scales[scales.length - 1] ?? 0.38;
          let titleLines: string[] = [];
          let authorLines: string[] = [];
          let titleFontPx = 42;
          let titleLineH = 50;
          let authorFontPx = 28;
          let authorLineH = 38;

          for (const scale of scales) {
            chosenScale = scale;
            titleFontPx = Math.round(42 * scale);
            titleLineH = Math.round(50 * scale);
            authorFontPx = Math.round(28 * scale);
            authorLineH = Math.round(38 * scale);
            ctx.font = `bold ${String(titleFontPx)}px Andika, sans-serif`;
            titleLines = wrapTextLines(panel.title || 'My book', innerW, (s) => ctx.measureText(s).width);
            if (panel.author !== '') {
              ctx.font = `${String(authorFontPx)}px Andika, sans-serif`;
              authorLines = wrapTextLines(`${byPrefix} ${panel.author}`, innerW, (s) => ctx.measureText(s).width);
            } else {
              authorLines = [];
            }
            const textH =
              titleLines.length * titleLineH + (authorLines.length > 0 ? 8 + authorLines.length * authorLineH : 0);
            const neededPic = pic === undefined ? 0 : minPicH + 16;
            if (textH + neededPic <= innerH) break;
          }

          let cursorY = y + PANEL_PAD + Math.round(titleFontPx * 1.05);
          ctx.fillStyle = '#1d3124';
          ctx.textAlign = 'center';
          ctx.font = `bold ${String(titleFontPx)}px Andika, sans-serif`;
          for (const line of titleLines) {
            ctx.fillText(line, x + cellW / 2, cursorY);
            cursorY += titleLineH;
          }
          if (authorLines.length > 0) {
            ctx.font = `${String(authorFontPx)}px Andika, sans-serif`;
            ctx.fillStyle = '#4a5d4f';
            cursorY += Math.round(8 * chosenScale);
            for (const line of authorLines) {
              ctx.fillText(line, x + cellW / 2, cursorY);
              cursorY += authorLineH;
            }
          }
          if (pic !== undefined) {
            const imgTop = cursorY + 6;
            const availH = y + cellH - PANEL_PAD - imgTop;
            if (availH > 0) drawFittedImage(ctx, pic, x + PANEL_PAD, imgTop, innerW, availH);
          }
        } else {
          const pic = panel.pictureAsset === null ? undefined : bitmaps.get(panel.pictureAsset);
          if (pic !== undefined && panel.lines.length === 0) {
            drawFittedImage(ctx, pic, x + PANEL_PAD, y + PANEL_PAD, innerW, innerH - NUM_AREA_H);
          } else if (pic !== undefined) {
            const picH = Math.floor((innerH - NUM_AREA_H) * 0.62);
            drawFittedImage(ctx, pic, x + PANEL_PAD, y + PANEL_PAD, innerW, picH);
            ctx.fillStyle = '#1d3124';
            ctx.textAlign = 'left';
            ctx.font = PIC_TEXT_FONT;
            let ty = y + PANEL_PAD + picH + 34;
            for (const line of panel.lines) {
              ctx.fillText(line, x + PANEL_PAD, ty);
              ty += PIC_TEXT_LINE_H;
            }
          } else if (panel.lines.length > 0) {
            ctx.fillStyle = '#1d3124';
            ctx.textAlign = 'left';
            ctx.font = FULL_TEXT_FONT;
            let ty = y + PANEL_PAD + 34;
            for (const line of panel.lines) {
              ctx.fillText(line, x + PANEL_PAD, ty);
              ty += FULL_TEXT_LINE_H;
            }
          }
          ctx.fillStyle = '#4a5d4f';
          ctx.textAlign = 'center';
          ctx.font = '22px Andika, sans-serif';
          const pageLabel =
            panel.totalParts > 1
              ? `${String(panel.number)} (${String(panel.part)}/${String(panel.totalParts)})`
              : String(panel.number);
          ctx.fillText(pageLabel, x + cellW / 2, y + cellH - 18);
        }
      });

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result !== null) resolve(result);
          else reject(new Error('Could not encode print page.'));
        }, 'image/png');
      });
      out.push(new Uint8Array(await blob.arrayBuffer()));
    }
    return out;
  } finally {
    for (const bitmap of bitmaps.values()) bitmap.close();
  }
}

/** Renders a clean 192x120 thumbnail PNG for the saved book library and Parent corner. */
export async function renderBookThumbnail(
  book: BookDraft,
  assets: ReadonlyMap<string, Uint8Array>,
  showTitle: boolean,
): Promise<Uint8Array> {
  const w = 192;
  const h = 120;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Canvas unavailable for thumbnail.');

  ctx.fillStyle = '#eef5e6';
  ctx.fillRect(0, 0, w, h);

  // Subtle book spine & cover rectangle.
  ctx.fillStyle = '#2c5fae';
  ctx.fillRect(8, 6, 14, h - 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(22, 6, w - 30, h - 12);
  ctx.strokeStyle = '#6f8873';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 6, w - 16, h - 12);

  const firstId = book.pages.find((page) => page.pictureAsset !== null)?.pictureAsset ?? null;
  const firstBytes = firstId === null ? undefined : assets.get(firstId);
  const bitmap = firstBytes === undefined ? null : await decodeBytes(firstBytes);
  try {
    if (bitmap !== null) {
      const picY = showTitle && book.title.trim() !== '' ? 32 : 12;
      const picH = h - picY - 12;
      drawFittedImage(ctx, bitmap, 28, picY, w - 42, picH);
    } else {
      ctx.fillStyle = '#dce8f8';
      ctx.fillRect(34, 42, w - 54, 12);
      ctx.fillRect(34, 62, w - 70, 10);
    }
    if (showTitle && book.title.trim() !== '') {
      ctx.fillStyle = '#1d3124';
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px Andika, sans-serif';
      const [line = ''] = wrapTextLines(book.title.trim(), w - 42, (s) => ctx.measureText(s).width, 1);
      ctx.fillText(line, 22 + (w - 30) / 2, 24);
    }
  } finally {
    bitmap?.close();
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result !== null) resolve(result);
      else reject(new Error('Could not encode book thumbnail.'));
    }, 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}
