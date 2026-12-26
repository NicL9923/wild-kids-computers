import { IconButton } from '../../../components/ui/IconButton.tsx';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import { DOCUMENT_HEIGHT, DOCUMENT_WIDTH } from '../../../core/paint/document.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { GuideShape, ShapeGuide } from '../ideas/shapeGuides.ts';
import { strings } from '../ideas/strings.ts';
import { Glyph, StudioButton } from './controls.tsx';

function renderShape(shape: GuideShape, key: number) {
  switch (shape.kind) {
    case 'circle':
      return <circle key={key} cx={shape.cx} cy={shape.cy} r={shape.r} />;
    case 'ellipse':
      return <ellipse key={key} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} />;
    case 'rect':
      return <rect key={key} x={shape.x} y={shape.y} width={shape.width} height={shape.height} rx={shape.rx} />;
    case 'polygon':
      return <polygon key={key} points={shape.points} />;
    case 'path':
      return <path key={key} d={shape.d} />;
  }
}

/** Small finished preview of a shape guide for picker buttons that lack a matching emoji. */
export function ShapeGuideThumb({ guide }: { guide: ShapeGuide }) {
  return (
    <svg className='wk-paint-guide-thumb' viewBox='380 40 840 920' aria-hidden='true' focusable='false'>
      {guide.steps.flatMap((step, stepIdx) =>
        step.shapes.map((shape, shapeIdx) => renderShape(shape, stepIdx * 100 + shapeIdx)),
      )}
    </svg>
  );
}

/** Faint guide shapes rendered over the picture inside the zoomable overlay, never saved. */
export function ShapeGuideOverlay({ guide, stepIndex }: { guide: ShapeGuide; stepIndex: number }) {
  const clamped = Math.max(0, Math.min(guide.steps.length - 1, stepIndex));
  return (
    <svg
      className='wk-paint-shape-guide'
      viewBox={`0 0 ${DOCUMENT_WIDTH} ${DOCUMENT_HEIGHT}`}
      aria-hidden='true'
      focusable='false'
    >
      {guide.steps.slice(0, clamped + 1).map((step, idx) => (
        <g key={idx} className={idx === clamped ? 'wk-paint-guide-current' : 'wk-paint-guide-past'}>
          {step.shapes.map((shape, shapeIdx) => renderShape(shape, shapeIdx))}
        </g>
      ))}
    </svg>
  );
}

/** Compact step bar floating above the paper while a shape guide is open. */
export function ShapeGuideBar({
  guide,
  stepIndex,
  onStepChange,
  onDone,
  say,
}: {
  guide: ShapeGuide;
  stepIndex: number;
  onStepChange: (next: number) => void;
  onDone: () => void;
  say: (handle: SpokenHandle) => void;
}) {
  const clamped = Math.max(0, Math.min(guide.steps.length - 1, stepIndex));
  const step = guide.steps[clamped];
  const canPrev = clamped > 0;
  const canNext = clamped < guide.steps.length - 1;

  const move = (delta: -1 | 1): void => {
    const next = clamped + delta;
    const target = guide.steps[next];
    if (target === undefined) return;
    onStepChange(next);
    say(target.prompt);
  };

  return (
    <section className='wk-paint-guide-bar' aria-label={t(guide.title)}>
      <IconButton
        label={t(strings.previousStep)}
        icon={<InterfaceIcon name='page-back' />}
        aria-disabled={!canPrev}
        onClick={() => {
          if (canPrev) move(-1);
        }}
      />
      <button
        type='button'
        className='wk-paint-guide-prompt'
        aria-label={step === undefined ? t(guide.title) : t(step.prompt)}
        onClick={() => {
          if (step !== undefined) say(step.prompt);
        }}
      >
        <span className='wk-reading-text'>{step === undefined ? t(guide.title) : t(step.prompt)}</span>
        <span className='wk-paint-guide-dots' aria-hidden='true'>
          {guide.steps.map((_, idx) => (
            <span key={idx} data-current={idx === clamped} />
          ))}
        </span>
      </button>
      <IconButton
        label={t(strings.nextStep)}
        icon={<InterfaceIcon name='page-next' />}
        aria-disabled={!canNext}
        onClick={() => {
          if (canNext) move(1);
        }}
      />
      <StudioButton
        className='wk-paint-guide-done'
        label={t(strings.doneGuide)}
        picture={<Glyph name='check' />}
        onClick={onDone}
      />
    </section>
  );
}
