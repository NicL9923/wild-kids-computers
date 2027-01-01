import type { ProfileWorks } from '../../../../app/session/sessionStore.ts';
import { BANDS, visualBand, type Band } from '../../../../core/bands.ts';
import { activityStateDocument } from '../../../../core/storage/schemas.ts';
import { parseWorkData } from '../../../../core/storage/works.ts';
import { toPaintPicture } from '../../../robot-painter/engine/drawing.ts';
import { FREE_MODES } from '../../../robot-painter/engine/freeMode.ts';
import { runProgram } from '../../../robot-painter/engine/interpreter.ts';
import { validateProgram } from '../../../robot-painter/engine/validate.ts';
import { emptyRobotWork, freeKey, robotWorkSchema, type RobotWork } from '../../../robot-painter/savedWork.ts';
import type { StartingPicture } from '../../startingPicture.ts';
import { renderScenePixels } from '../../stickers/sceneRender.ts';
import { encodeStartingPicturePng } from './pendingBookPage.ts';

export const robotFreeDrawDocument = activityStateDocument({
  version: 1,
  schema: robotWorkSchema,
  defaults: emptyRobotWork,
});

/** Loads one saved sticker scene and renders it to a book-page PNG without opening the paint studio. */
export async function renderSavedSceneToPng(works: ProfileWorks, sceneId: string): Promise<Uint8Array | null> {
  const loaded = await works.readData('sticker-scene', sceneId);
  if (!loaded.ok) return null;
  const parsed = parseWorkData('sticker-scene', loaded.value);
  if (!parsed.ok) return null;
  let bgBytes: Uint8Array | null = null;
  if (parsed.value.background.kind === 'picture') {
    const asset = await works.readAsset('sticker-scene', sceneId, parsed.value.background.assetId);
    bgBytes = asset.ok ? asset.value : null;
  }
  const pixels = await renderScenePixels(
    {
      background: parsed.value.background,
      stickers: [...parsed.value.stickers],
    },
    bgBytes,
  );
  return encodeStartingPicturePng({ kind: 'pixels', ...pixels });
}

/**
 * Extracts the active child's latest non-empty robot drawing (walk or block program) as a
 * line-based StartingPicture so it can drop straight onto a book page.
 */
export function extractRobotDrawing(work: RobotWork, band: Band): Extract<StartingPicture, { kind: 'lines' }> | null {
  const candidateBands: Band[] = [band, ...BANDS.filter((other) => other !== band)];
  for (const candidate of candidateBands) {
    const key = freeKey(candidate);
    const mode = FREE_MODES[visualBand(candidate)];
    const walk = work.walks[key];
    if (walk !== undefined && walk.drawing.length > 0) {
      return { kind: 'lines', ...toPaintPicture(walk.drawing, mode.world.canvas) };
    }
    const program = work.programs[key];
    if (program !== undefined) {
      const checked = validateProgram(program);
      if (checked.ok) {
        const result = runProgram(checked.program, mode.world);
        if (result.segments.length > 0) {
          return { kind: 'lines', ...toPaintPicture(result.segments, mode.world.canvas) };
        }
      }
    }
  }
  return null;
}
