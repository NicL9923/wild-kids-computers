import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings } from '../strings.ts';
import { Glyph, StudioButton } from './controls.tsx';
import { MAX_ZOOM } from './viewZoom.ts';

/** Looking closer and back, and, once closer, moving around the paper. */
export function ZoomControls({
  scale,
  moving,
  onZoom,
  onMovingChange,
  say,
}: {
  scale: number;
  moving: boolean;
  onZoom: (direction: 1 | -1) => void;
  onMovingChange: (moving: boolean) => void;
  say: (handle: SpokenHandle) => void;
}) {
  const zoom = (direction: 1 | -1, name: SpokenHandle): void => {
    onZoom(direction);
    say(name);
  };
  return (
    <div className='wk-paint-zoom'>
      <StudioButton
        label={t(strings.zoomOut)}
        picture={<Glyph name='zoomOut' />}
        disabled={scale <= 1}
        onClick={() => zoom(-1, strings.zoomOut)}
      />
      <StudioButton
        label={t(strings.zoomIn)}
        picture={<Glyph name='zoomIn' />}
        disabled={scale >= MAX_ZOOM}
        onClick={() => zoom(1, strings.zoomIn)}
      />
      {scale > 1 && (
        <StudioButton
          label={t(strings.moveAround)}
          picture={<Glyph name='move' />}
          pressed={moving}
          onClick={() => {
            onMovingChange(!moving);
            say(strings.moveAround);
          }}
        />
      )}
    </div>
  );
}
