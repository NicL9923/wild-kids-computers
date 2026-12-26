import meadowUrl from '../../../../assets/art/scenes/meadow.svg';
import pondUrl from '../../../../assets/art/scenes/pond.svg';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH, PAPER } from '../../../core/paint/document.ts';
import type { SceneBackgroundPreset } from '../../../core/storage/works.ts';
import { emojiUrl } from '../../../registry/emoji.ts';
import { BASE_STICKER_RATIO, isEmojiId, type StickerSceneDraft } from './sceneModel.ts';

export const PRESET_BACKGROUND_URLS: Readonly<Record<SceneBackgroundPreset, string>> = {
  meadow: meadowUrl,
  pond: pondUrl,
};

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.addEventListener('load', () => resolve(img), { once: true });
    img.addEventListener('error', () => reject(new Error(`Could not load image ${url}`)), { once: true });
    img.src = url;
  });
}

async function drawSceneToCanvas(
  scene: StickerSceneDraft,
  backgroundBytes: Uint8Array | null,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Canvas unavailable for sticker scene.');

  ctx.fillStyle = `rgb(${PAPER.r} ${PAPER.g} ${PAPER.b})`;
  ctx.fillRect(0, 0, width, height);

  // Background layer
  let tempUrl: string | null = null;
  try {
    if (scene.background.kind === 'picture' && backgroundBytes !== null) {
      tempUrl = URL.createObjectURL(new Blob([new Uint8Array(backgroundBytes)], { type: 'image/png' }));
      const img = await loadHtmlImage(tempUrl);
      const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
    } else if (scene.background.kind === 'preset') {
      const bg = await loadHtmlImage(PRESET_BACKGROUND_URLS[scene.background.id]);
      ctx.drawImage(bg, 0, 0, width, height);
    }
  } finally {
    if (tempUrl !== null) URL.revokeObjectURL(tempUrl);
  }

  // Stickers in back-to-front order
  const cache = new Map<string, HTMLImageElement>();
  for (const sticker of scene.stickers) {
    if (!isEmojiId(sticker.emoji)) continue;
    let img = cache.get(sticker.emoji);
    if (img === undefined) {
      try {
        img = await loadHtmlImage(emojiUrl(sticker.emoji));
        cache.set(sticker.emoji, img);
      } catch {
        continue;
      }
    }
    const drawSize = width * BASE_STICKER_RATIO * sticker.size;
    const cx = sticker.x * width;
    const cy = sticker.y * height;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((sticker.rotation * Math.PI) / 180);
    ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  }

  return canvas;
}

/** Renders the scene thumbnail PNG for the library and Parent corner. */
export async function renderSceneThumbnail(
  scene: StickerSceneDraft,
  backgroundBytes: Uint8Array | null,
): Promise<Uint8Array> {
  const canvas = await drawSceneToCanvas(scene, backgroundBytes, 192, 120);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result !== null) resolve(result);
      else reject(new Error('Could not encode scene thumbnail.'));
    }, 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

/** Flattens the scene to straight RGBA pixels matching the paint studio document size for "Paint it". */
export async function renderScenePixels(
  scene: StickerSceneDraft,
  backgroundBytes: Uint8Array | null,
): Promise<{ width: number; height: number; data: Uint8ClampedArray }> {
  const canvas = await drawSceneToCanvas(scene, backgroundBytes, DOCUMENT_WIDTH, DOCUMENT_HEIGHT);
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Canvas unavailable for sticker scene pixels.');
  const imageData = ctx.getImageData(0, 0, DOCUMENT_WIDTH, DOCUMENT_HEIGHT);
  return {
    width: DOCUMENT_WIDTH,
    height: DOCUMENT_HEIGHT,
    data: new Uint8ClampedArray(imageData.data),
  };
}
