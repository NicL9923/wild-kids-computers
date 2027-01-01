import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../../core/paint/document.ts';
import { PAINT_BOOK_PATH } from '../../paths.ts';
import { checkStartingPicture, paintLines, type StartingPicture } from '../../startingPicture.ts';
import { encodePng, fitOnPaper } from '../../studio/browserPixels.ts';

let pending: StartingPicture | null = null;

/**
 * Stages a flattened sticker scene or robot drawing to open directly as a book page without
 * routing through the paint studio. Navigate to the returned path right after calling this.
 */
export function openBookWithPage(picture: StartingPicture): string {
  checkStartingPicture(picture);
  pending = picture;
  return PAINT_BOOK_PATH;
}

/** The picture waiting for Make a book, if any. */
export function peekPendingBookPage(): StartingPicture | null {
  return pending;
}

/** Clears the staged picture if it is still this one. */
export function clearPendingBookPage(picture: StartingPicture): void {
  if (pending === picture) pending = null;
}

/** Encodes a StartingPicture (pixels from a sticker scene or lines from the robot) to a PNG page. */
export async function encodeStartingPicturePng(picture: StartingPicture): Promise<Uint8Array> {
  checkStartingPicture(picture);
  if (picture.kind === 'lines') {
    const surface = paintLines(picture);
    return encodePng(surface);
  }
  const source = { width: picture.width, height: picture.height, data: picture.data };
  const fitted =
    source.width === DOCUMENT_WIDTH && source.height === DOCUMENT_HEIGHT
      ? source
      : fitOnPaper(source, DOCUMENT_WIDTH, DOCUMENT_HEIGHT);
  return encodePng(fitted);
}
