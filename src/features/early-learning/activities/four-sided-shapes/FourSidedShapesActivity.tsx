import { useEffect } from 'react';
import { FindEveryWayControls, useFindEveryWay } from '../../../../activityShell/deeper/index.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { SHAPE_SPECS, type FourSidedShapesLevel, type ShapeRuleId, type ShapeSpecId } from './level.ts';
import { strings } from './strings.ts';
import './fourSidedShapes.css';

const RULE_PROMPTS: Readonly<Record<ShapeRuleId, SpokenHandle>> = {
  'four-sides': strings['rule-four-sides'],
  'three-sides': strings['rule-three-sides'],
  'more-than-four': strings['rule-more-than-four'],
  curved: strings['rule-curved'],
  'square-corners': strings['rule-square-corners'],
  'all-straight': strings['rule-all-straight'],
};

const SHAPE_NAMES: Readonly<Record<ShapeSpecId, SpokenHandle>> = {
  square: strings['shape-square'],
  rectangle: strings['shape-rectangle'],
  rhombus: strings['shape-rhombus'],
  trapezoid: strings['shape-trapezoid'],
  'kite-shape': strings['shape-kite-shape'],
  parallelogram: strings['shape-parallelogram'],
  'equilateral-triangle': strings['shape-equilateral-triangle'],
  'right-triangle': strings['shape-right-triangle'],
  'wide-triangle': strings['shape-wide-triangle'],
  pentagon: strings['shape-pentagon'],
  hexagon: strings['shape-hexagon'],
  octagon: strings['shape-octagon'],
  circle: strings['shape-circle'],
  oval: strings['shape-oval'],
};

/**
 * All the four-sided shapes: Find every way for geometry rules. The child picks every matching
 * shape (including turned shapes) and decides when they are done.
 */
export default function FourSidedShapesActivity({ level, kit }: ActivityProps<FourSidedShapesLevel>) {
  const prompt = RULE_PROMPTS[level.rule];
  useEffect(() => {
    kit.setInstruction(prompt);
  }, [kit, prompt]);

  const ctrl = useFindEveryWay<ShapeSpecId>(kit, {
    expectedIds: level.matchingIds,
    onFoundSay: (id) => SHAPE_NAMES[id],
    onInvalidSay: (id) => SHAPE_NAMES[id],
  });

  return (
    <div className='fss-stage' data-rule={level.rule}>
      <section className='fss-grid' aria-label={t(strings.shapesLabel)}>
        {level.items.map((item) => {
          const spec = SHAPE_SPECS[item.id];
          const found = ctrl.state.foundIds.includes(item.id);
          const lit = ctrl.state.revealedId === item.id;
          return (
            <button
              key={item.id}
              type='button'
              className='fss-card'
              data-shape={item.id}
              data-found={found}
              data-lit={lit}
              aria-pressed={found}
              aria-label={t(SHAPE_NAMES[item.id])}
              onPointerEnter={() => void kit.speakLabel(SHAPE_NAMES[item.id])}
              onFocus={() => void kit.speakLabel(SHAPE_NAMES[item.id])}
              onClick={(event) => ctrl.submitWay(item.id, event.currentTarget)}
            >
              <svg className='fss-svg' viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
                <g transform={`rotate(${String(item.rotation)} 50 50)`}>
                  {spec.points !== null ? (
                    <polygon className='fss-shape' points={spec.points} />
                  ) : item.id === 'circle' ? (
                    <circle className='fss-shape' cx='50' cy='50' r='36' />
                  ) : (
                    <ellipse className='fss-shape' cx='50' cy='50' rx='40' ry='26' />
                  )}
                </g>
              </svg>
            </button>
          );
        })}
      </section>
      <FindEveryWayControls controller={ctrl} />
    </div>
  );
}
