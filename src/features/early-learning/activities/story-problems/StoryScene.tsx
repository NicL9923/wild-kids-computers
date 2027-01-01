import type { CSSProperties } from 'react';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import type { StoryLevel } from './level.ts';
import {
  ChildAvatarArt,
  GhostSpotArt,
  HidingPropArt,
  SettingBackdropFill,
  SettingStageProps,
  TenBundleArt,
} from './SceneArt.tsx';
import { buildSceneLayout, SCENE_HEIGHT, SCENE_WIDTH, type SceneItem } from './sceneModel.ts';
import { strings } from './strings.ts';

function pctX(value: number): string {
  return `${((value / SCENE_WIDTH) * 100).toFixed(3)}%`;
}

function pctY(value: number): string {
  return `${((value / SCENE_HEIGHT) * 100).toFixed(3)}%`;
}

function itemStyle(item: SceneItem, animate: boolean): CSSProperties {
  const base: CSSProperties & Record<string, string> = {
    left: pctX(item.x),
    top: pctY(item.y),
    width: pctX(item.width),
    height: pctY(item.height),
  };
  if (animate && (item.fromDx !== undefined || item.fromDy !== undefined)) {
    base['--stp-dx'] = `${(((item.fromDx ?? 0) / item.width) * 100).toFixed(1)}%`;
    base['--stp-dy'] = `${(((item.fromDy ?? 0) / item.height) * 100).toFixed(1)}%`;
    base['--stp-delay'] = `${String(Math.min(item.step ?? 0, 6) * 28)}ms`;
  }
  return base;
}

/**
 * Full-stage illustrated story scene: draws the setting and places every story object directly
 * inside the picture where the story puts it, with short one-shot motion that replays with the
 * instruction and settles immediately when reduced motion is on.
 */
export function StoryScene({
  level,
  showLabels,
  compareNames,
  answered,
  hinted,
  reducedMotion,
  motionRun,
}: {
  readonly level: StoryLevel;
  readonly showLabels: boolean;
  readonly compareNames: readonly [StringHandle, StringHandle];
  readonly answered: boolean;
  readonly hinted: boolean;
  readonly reducedMotion: boolean;
  readonly motionRun: number;
}) {
  const layout = buildSceneLayout(level, answered);
  const animate = !reducedMotion;
  const highlightCompare = hinted || answered;
  // A group of ten draws as one tray that says "10". When ten is the answer, the tray stays plain
  // until the child has answered, so they count it.
  const traysNumbered = answered || level.answer !== 10;
  const [nameA, nameB] = compareNames;

  return (
    <section
      className='stp-picture'
      aria-label={t(strings.sceneLabel)}
      data-setting={level.setting}
      data-mode={level.mode}
      data-motion-run={motionRun}
      data-main-count={layout.summary.mainCount}
      data-arriving-count={layout.summary.arrivingCount}
      data-ghost-count={layout.summary.ghostCount}
      data-departed-count={layout.summary.departedCount}
      data-hidden-cover={layout.summary.hasHiddenCover ? 'true' : 'false'}
      data-compare-top={layout.summary.compareTopCount}
      data-compare-bottom={layout.summary.compareBottomCount}
    >
      <SettingBackdropFill setting={level.setting} />

      <div className='stp-scene-stage'>
        <SettingStageProps setting={level.setting} mode={level.mode} />

        {/* Subtle scene overlays: ten-frame guides for big compare, starting zone frame, motion arcs */}
        {(layout.compareFrames.length > 0 || layout.startZone !== null || layout.arcs.length > 0) && (
          <svg
            className='stp-overlay-svg'
            viewBox={`0 0 ${String(SCENE_WIDTH)} ${String(SCENE_HEIGHT)}`}
            preserveAspectRatio='xMidYMid meet'
            aria-hidden='true'
            focusable='false'
          >
            {layout.compareFrames.map((frame) => (
              <rect
                key={frame.id}
                x={frame.x}
                y={frame.y}
                width={frame.width}
                height={frame.height}
                rx='14'
                fill='#ffffff'
                fillOpacity={frame.full ? 0.56 : 0.34}
                stroke={frame.full ? '#2c5fae' : '#6c8276'}
                strokeWidth={frame.full ? '3' : '2'}
                strokeDasharray={frame.full ? undefined : '8 6'}
              />
            ))}

            {layout.startZone !== null && (
              <rect
                x={layout.startZone.x}
                y={layout.startZone.y}
                width={layout.startZone.width}
                height={layout.startZone.height}
                rx='24'
                fill='none'
                stroke='#2c5fae'
                strokeWidth='3.5'
                strokeDasharray='12 8'
                opacity={answered ? 0.25 : 0.72}
              />
            )}

            {layout.arcs.map((arc) => {
              const midX = (arc.x1 + arc.x2) / 2;
              const midY = Math.min(arc.y1, arc.y2) - 24;
              const dir = arc.x2 >= arc.x1 ? 1 : -1;
              return (
                <g key={arc.id} className='stp-arc' opacity='0.78'>
                  <path
                    d={`M${String(arc.x1)} ${String(arc.y1)} Q${String(midX)} ${String(midY)} ${String(arc.x2)} ${String(arc.y2)}`}
                    fill='none'
                    stroke='#2c5fae'
                    strokeWidth='4'
                    strokeLinecap='round'
                    strokeDasharray='8 7'
                  />
                  <path
                    d={`M${String(arc.x2 - dir * 11)} ${String(arc.y2 - 8)} L${String(arc.x2)} ${String(arc.y2)} L${String(arc.x2 - dir * 11)} ${String(arc.y2 + 8)}`}
                    fill='none'
                    stroke='#2c5fae'
                    strokeWidth='4'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  />
                </g>
              );
            })}
          </svg>
        )}

        {/* Two friendly children on the left in Compare stories */}
        {layout.compareChildren !== null && (
          <div className='stp-compare-kids'>
            {layout.compareChildren.map((slot) => {
              const label = slot.row === 'top' ? nameA : nameB;
              return (
                <div
                  key={slot.row}
                  className='stp-compare-kid'
                  data-row={slot.row}
                  style={{ left: pctX(slot.x), top: pctY(slot.y) }}
                >
                  <ChildAvatarArt variant={slot.row === 'top' ? 'a' : 'b'} />
                  {showLabels && <span className='stp-kid-name'>{t(label)}</span>}
                </div>
              );
            })}
          </div>
        )}

        {/* Story items positioned directly inside the setting */}
        <div key={motionRun} className='stp-items-layer'>
          {layout.items.map((item) => {
            const isMoving =
              animate &&
              (item.role === 'arriving' ||
                item.role === 'departed' ||
                item.role === 'revealed' ||
                item.role === 'compare-top' ||
                item.role === 'compare-bottom');
            const isExtraLit = highlightCompare && item.extra === true;

            return (
              <span
                key={item.id}
                className={isMoving ? 'stp-item stp-item-move' : 'stp-item'}
                data-role={item.role}
                data-value={item.value}
                data-extra={isExtraLit ? 'true' : undefined}
                style={itemStyle(item, animate)}
              >
                {item.role === 'ghost' ? (
                  item.value === 10 ? (
                    <TenBundleArt kind={level.kind} faded numbered={traysNumbered} />
                  ) : (
                    <GhostSpotArt kind={level.kind} />
                  )
                ) : item.value === 10 ? (
                  <TenBundleArt kind={level.kind} numbered={traysNumbered} />
                ) : (
                  <Emoji id={level.kind} decorative className='stp-item-emoji' />
                )}
              </span>
            );
          })}
        </div>

        {/* Hiding prop (bush, reeds, cloth, towel, napkin, bough) with '?' for unknown start or large missing part */}
        {layout.hidingProp !== null && !layout.hidingProp.open && (
          <div
            className='stp-hiding-prop'
            data-kind={layout.hidingProp.kind}
            style={{
              left: pctX(layout.hidingProp.x),
              top: pctY(layout.hidingProp.y),
              width: pctX(layout.hidingProp.width),
              height: pctY(layout.hidingProp.height),
            }}
          >
            <HidingPropArt setting={level.setting} compact={layout.hidingProp.kind === 'peek'} />
          </div>
        )}
      </div>
    </section>
  );
}
