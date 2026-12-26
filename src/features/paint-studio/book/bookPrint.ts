import type { BookDraft, BookPage } from './bookModel.ts';

/**
 * Splits a book into printable panels (cover + pages, or picture pages only for ages 3 to 5),
 * grouped into 2x2 sheets so printing goes through the existing `output.printPicture` path with
 * crisp, readable pages.
 */
export type PrintPanel =
  | { readonly kind: 'cover'; readonly title: string; readonly author: string; readonly pictureAsset: string | null }
  | { readonly kind: 'page'; readonly number: number; readonly page: BookPage };

const PANELS_PER_SHEET = 4;
const SHEET_W = 1600;
const SHEET_H = 1200;
const MARGIN = 48;
const GAP = 36;

export function buildPrintPanels(book: BookDraft, includeCover: boolean): PrintPanel[] {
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
    panels.push({ kind: 'page', number: index + 1, page });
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

/** Word-wraps plain text for canvas printing, breaking overly long words safely. */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measure: (line: string) => number,
  maxLines: number,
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
          for (const ch of word) {
            if (measure(chunk + ch) > maxWidth && chunk !== '') {
              lines.push(chunk);
              if (lines.length >= maxLines) return lines;
              chunk = ch;
            } else {
              chunk += ch;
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
): Promise<Uint8Array[]> {
  const panels = buildPrintPanels(book, includeCover);
  const sheets = chunkPanels(panels, PANELS_PER_SHEET);
  const bitmaps = new Map<string, ImageBitmap>();

  try {
    for (const [id, bytes] of assets) {
      const bitmap = await decodeBytes(bytes);
      if (bitmap !== null) bitmaps.set(id, bitmap);
    }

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
        const pad = 28;
        const innerW = cellW - pad * 2;
        const innerH = cellH - pad * 2;

        ctx.strokeStyle = '#6f8873';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, cellW, cellH);

        if (panel.kind === 'cover') {
          const pic = panel.pictureAsset === null ? undefined : bitmaps.get(panel.pictureAsset);
          let cursorY = y + pad + 44;
          ctx.fillStyle = '#1d3124';
          ctx.textAlign = 'center';
          ctx.font = 'bold 42px Andika, sans-serif';
          const titleLines = wrapTextLines(panel.title || 'My book', innerW, (s) => ctx.measureText(s).width, 2);
          for (const line of titleLines) {
            ctx.fillText(line, x + cellW / 2, cursorY);
            cursorY += 50;
          }
          if (panel.author !== '') {
            ctx.font = '28px Andika, sans-serif';
            ctx.fillStyle = '#4a5d4f';
            ctx.fillText(`${byPrefix} ${panel.author}`, x + cellW / 2, cursorY + 8);
            cursorY += 46;
          }
          if (pic !== undefined) {
            const availH = Math.max(80, y + cellH - pad - cursorY - 12);
            drawFittedImage(ctx, pic, x + pad, cursorY + 10, innerW, availH);
          }
        } else {
          const pic = panel.page.pictureAsset === null ? undefined : bitmaps.get(panel.page.pictureAsset);
          const text = panel.page.text.trim();
          const numH = 34;
          if (pic !== undefined && text === '') {
            drawFittedImage(ctx, pic, x + pad, y + pad, innerW, innerH - numH);
          } else if (pic !== undefined) {
            const picH = Math.floor((innerH - numH) * 0.62);
            drawFittedImage(ctx, pic, x + pad, y + pad, innerW, picH);
            ctx.fillStyle = '#1d3124';
            ctx.textAlign = 'left';
            ctx.font = '24px Andika, sans-serif';
            const textLines = wrapTextLines(text, innerW, (s) => ctx.measureText(s).width, 5);
            let ty = y + pad + picH + 34;
            for (const line of textLines) {
              ctx.fillText(line, x + pad, ty);
              ty += 31;
            }
          } else if (text !== '') {
            ctx.fillStyle = '#1d3124';
            ctx.textAlign = 'left';
            ctx.font = '26px Andika, sans-serif';
            const textLines = wrapTextLines(text, innerW, (s) => ctx.measureText(s).width, 13);
            let ty = y + pad + 34;
            for (const line of textLines) {
              ctx.fillText(line, x + pad, ty);
              ty += 34;
            }
          }
          ctx.fillStyle = '#4a5d4f';
          ctx.textAlign = 'center';
          ctx.font = '22px Andika, sans-serif';
          ctx.fillText(String(panel.number), x + cellW / 2, y + cellH - 18);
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
