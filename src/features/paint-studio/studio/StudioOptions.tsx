import { useMemo } from 'react';
import { Button } from '../../../components/ui/Button.tsx';
import { TextField } from '../../../components/ui/TextField.tsx';
import type { Color } from '../../../core/paint/color.ts';
import type { BrushTip, PaintEffect, ShapeSettings } from '../../../core/paint/types.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { strings } from '../strings.ts';
import { EmojiPicture, Glyph, SizeDot, StudioButton } from './controls.tsx';
import type { ColorPanel } from './Palette.tsx';
import { effectPreview, effectUsesColor, fillPreview, sampleScene, shapePreview, tipPreview } from './previews.ts';
import { brushTips } from '../../../registry/paint.ts';
import {
  FILL_STYLE_IDS,
  FILL_STYLE_NAMES,
  SIZE_NAMES,
  STAMP_TURN,
  YOUNGEST_TIP_IDS,
  effectName,
  fillStyle,
  tipName,
  type FillStyleId,
  type SizeChoice,
  type StudioToolId,
} from './studioOptions.ts';
import { SurfaceImage } from './SurfaceImage.tsx';
import type { TextTool } from './useTextTool.ts';
import type { StampChoice } from './useToolDriver.ts';

/** A panel that opens over the paper or beside the colors. */
export type Panel = 'stamps' | 'effects' | 'pages' | 'tips' | 'shapes' | 'ideas' | 'paint-lab' | ColorPanel;

interface StudioOptionsProps {
  readonly tool: StudioToolId;
  readonly youngest: boolean;
  readonly color: Color;
  readonly panel: Panel | null;
  readonly onPanelChange: (panel: Panel | null) => void;
  readonly say: (handle: SpokenHandle) => void;
  readonly sizes: readonly SizeChoice[];
  readonly sizeIndex: number;
  readonly onSizeChange: (index: number) => void;
  readonly tip: BrushTip | undefined;
  readonly onTipChange: (id: string) => void;
  readonly shape: ShapeSettings;
  readonly onShapeChange: (shape: ShapeSettings) => void;
  readonly fillStyleId: FillStyleId;
  readonly onFillStyleChange: (id: FillStyleId) => void;
  readonly stamp: StampChoice;
  readonly onStampChange: (stamp: StampChoice) => void;
  readonly effect: PaintEffect | undefined;
  readonly textTool: TextTool;
  readonly mirror: boolean;
  readonly onMirrorChange: (mirror: boolean) => void;
}

/** The choices that belong to the tool in hand, shown under the paper. */
export function StudioOptions(props: StudioOptionsProps) {
  const { tool, youngest, color, panel, say, sizes, sizeIndex, tip, shape, fillStyleId, stamp, effect } = props;
  const { onPanelChange, onSizeChange, onTipChange, onShapeChange, onFillStyleChange, onStampChange } = props;
  const { text, inputRef, type, moveCaret, place, cancel } = props.textTool;
  const mirrorControl = !youngest && (
    <StudioButton
      label={t(strings.mirrorDrawing)}
      picture={<Glyph name='symmetry' />}
      pressed={props.mirror}
      onClick={() => {
        props.onMirrorChange(!props.mirror);
        say(strings.mirrorDrawing);
      }}
    />
  );
  const toggle = (next: Panel) => onPanelChange(panel === next ? null : next);

  const tipOptionPreview = useMemo(() => (tip === undefined ? null : tipPreview(tip, color)), [tip, color]);
  const youngestTips = useMemo(
    () => (youngest ? YOUNGEST_TIP_IDS.flatMap((id) => brushTips.filter((item) => item.id === id)) : []),
    [youngest],
  );
  const youngestTipPreviews = useMemo(
    () => new Map(youngestTips.map((item) => [item.id, tipPreview(item, color)])),
    [youngestTips, color],
  );
  const shapeOptionPreview = useMemo(
    () => shapePreview(shape.kind, shape.style, color, 48),
    [shape.kind, shape.style, color],
  );
  const shapeStylePreviews = useMemo(
    () => ({
      filled: shapePreview('ellipse', 'filled', color, 40),
      outline: shapePreview('ellipse', 'outline', color, 40),
    }),
    [color],
  );
  const fillOptionPreviews = useMemo(
    () => new Map(FILL_STYLE_IDS.map((id) => [id, fillPreview(fillStyle(id, color), color, 56, 36)])),
    [color],
  );
  const effectOptionBase = useMemo(() => sampleScene(80, 50), []);
  const effectOptionColor = effect !== undefined && effectUsesColor(effect) ? color : undefined;
  const effectOptionPreview = useMemo(
    () => (effect === undefined ? null : effectPreview(effect, effectOptionBase, effectOptionColor)),
    [effect, effectOptionBase, effectOptionColor],
  );

  const sizeControls = (
    <fieldset className='wk-paint-option-group' aria-label={t(strings.size)}>
      {sizes.map((size, index) => (
        <StudioButton
          key={size.id}
          className='wk-paint-size'
          label={t(SIZE_NAMES[size.id])}
          picture={<SizeDot fraction={0.2 + (0.8 * index) / Math.max(1, sizes.length - 1)} />}
          pressed={index === sizeIndex}
          onClick={() => {
            onSizeChange(index);
            say(SIZE_NAMES[size.id]);
          }}
        />
      ))}
    </fieldset>
  );

  switch (tool) {
    case 'brush':
      return (
        <>
          {youngest ? (
            <fieldset className='wk-paint-option-group wk-paint-young-tips' aria-label={t(strings.tips)}>
              {youngestTips.map((item) => {
                const preview = youngestTipPreviews.get(item.id);
                return (
                  <StudioButton
                    key={item.id}
                    className='wk-paint-tip-quick'
                    data-tip={item.id}
                    label={t(tipName(item.id))}
                    picture={preview === undefined ? null : <SurfaceImage surface={preview} />}
                    pressed={item.id === tip?.id}
                    onClick={() => {
                      onTipChange(item.id);
                      say(tipName(item.id));
                    }}
                  />
                );
              })}
            </fieldset>
          ) : (
            tipOptionPreview !== null && (
              <StudioButton
                className='wk-paint-wide'
                label={t(strings.tips)}
                picture={<SurfaceImage surface={tipOptionPreview} />}
                aria-expanded={panel === 'tips'}
                onClick={() => {
                  toggle('tips');
                  say(strings.chooseTip);
                }}
              />
            )
          )}
          {sizeControls}
          {mirrorControl}
        </>
      );
    case 'eraser':
      return (
        <>
          {sizeControls}
          {mirrorControl}
        </>
      );
    case 'line':
      return sizeControls;
    case 'shapes':
      return (
        <>
          <StudioButton
            className='wk-paint-wide'
            label={t(strings.shapes)}
            picture={<SurfaceImage surface={shapeOptionPreview} />}
            aria-expanded={panel === 'shapes'}
            onClick={() => {
              toggle('shapes');
              say(strings.shapes);
            }}
          />
          <fieldset className='wk-paint-option-group' aria-label={t(strings.shapeStyle)}>
            {(['filled', 'outline'] as const).map((style) => (
              <StudioButton
                key={style}
                label={t(strings[style])}
                picture={<SurfaceImage surface={shapeStylePreviews[style]} />}
                pressed={shape.style === style}
                onClick={() => {
                  onShapeChange({ ...shape, style });
                  say(strings[style]);
                }}
              />
            ))}
          </fieldset>
          {shape.style === 'outline' && sizeControls}
        </>
      );
    case 'fill':
      return youngest ? null : (
        <fieldset className='wk-paint-option-group' aria-label={t(strings.fillStyles)}>
          {FILL_STYLE_IDS.map((id) => {
            const preview = fillOptionPreviews.get(id);
            return (
              <StudioButton
                key={id}
                label={t(FILL_STYLE_NAMES[id])}
                picture={preview === undefined ? null : <SurfaceImage surface={preview} />}
                pressed={fillStyleId === id}
                onClick={() => {
                  onFillStyleChange(id);
                  say(FILL_STYLE_NAMES[id]);
                }}
              />
            );
          })}
        </fieldset>
      );
    case 'text':
      return text === null ? (
        <p className='wk-paint-hint'>{t(strings.textHint)}</p>
      ) : (
        <>
          <TextField
            className='wk-paint-text-field'
            label={t(strings.textEntry)}
            value={text.content}
            maxLength={60}
            ref={inputRef}
            onChange={(event) => type(event.currentTarget.value, event.currentTarget.selectionStart)}
            onSelect={(event) => moveCaret(event.currentTarget.selectionStart)}
            onClick={(event) => moveCaret(event.currentTarget.selectionStart)}
            onKeyUp={(event) => moveCaret(event.currentTarget.selectionStart)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') place();
              if (event.key === 'Escape') cancel();
            }}
          />
          <Button variant='primary' onClick={place} disabled={text.content.trim() === ''}>
            {t(strings.placeText)}
          </Button>
          {sizeControls}
        </>
      );
    case 'stamp':
      return (
        <>
          <StudioButton
            className='wk-paint-wide'
            label={t(strings.chooseStamp)}
            picture={<EmojiPicture id={stamp.id} />}
            aria-expanded={panel === 'stamps'}
            onClick={() => {
              toggle('stamps');
              say(strings.chooseStamp);
            }}
          />
          <fieldset className='wk-paint-option-group' aria-label={t(strings.stampOptions)}>
            <StudioButton
              label={t(strings.smaller)}
              picture={<Glyph name='smaller' />}
              disabled={stamp.size === 0}
              onClick={() => {
                onStampChange({ ...stamp, size: Math.max(0, stamp.size - 1) });
                say(strings.smaller);
              }}
            />
            <StudioButton
              label={t(strings.bigger)}
              picture={<Glyph name='bigger' />}
              disabled={stamp.size >= sizes.length - 1}
              onClick={() => {
                onStampChange({ ...stamp, size: Math.min(sizes.length - 1, stamp.size + 1) });
                say(strings.bigger);
              }}
            />
            <StudioButton
              label={t(strings.flip)}
              picture={<Glyph name='flip' />}
              pressed={stamp.flipX}
              onClick={() => {
                onStampChange({ ...stamp, flipX: !stamp.flipX });
                say(strings.flip);
              }}
            />
            {!youngest && (
              <StudioButton
                label={t(strings.turn)}
                picture={<Glyph name='turn' />}
                onClick={() => {
                  onStampChange({ ...stamp, rotation: (stamp.rotation + STAMP_TURN) % 360 });
                  say(strings.turn);
                }}
              />
            )}
          </fieldset>
        </>
      );
    case 'effects':
      return (
        <>
          <StudioButton
            className='wk-paint-wide'
            label={t(strings.chooseEffect)}
            picture={
              effectOptionPreview === null ? (
                <EmojiPicture id='sparkles' />
              ) : (
                <SurfaceImage surface={effectOptionPreview} />
              )
            }
            aria-expanded={panel === 'effects'}
            onClick={() => {
              toggle('effects');
              say(strings.chooseEffect);
            }}
          />
          {effect !== undefined && (
            <span className='wk-paint-effect-name wk-reading-text'>{t(effectName(effect.id))}</span>
          )}
          {effect !== undefined && effect.group !== 'whole-picture' && (
            <>
              {sizeControls}
              {mirrorControl}
            </>
          )}
        </>
      );
  }
}
