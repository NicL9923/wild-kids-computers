import { Emoji } from '../../../../components/ui/Emoji.tsx';
import type { Scene, ScenePlace } from './level.ts';

/**
 * Draws a simple side-view scene card with an animal positioned on, in, under, or next to a prop
 * (bed, box, van, tent, or chair). Each prop splits into a back layer and optional front layer so
 * "in" clearly tucks the animal inside the blanket, box, van window, or tent doorway.
 */
export function SceneCard({ scene }: { scene: Scene }) {
  const { animal, prep, place, size } = scene;
  const isFrontLayered = prep === 'in' && (place === 'bed' || place === 'box' || place === 'van' || place === 'tent');

  return (
    <span
      className='rfp-scene'
      data-animal={animal}
      data-prep={prep}
      data-place={place}
      data-size={size}
      aria-hidden='true'
    >
      <svg className='rfp-ground' viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
        <rect x='0' y='88' width='100' height='12' fill='#dcead2' />
        <line x1='0' y1='88' x2='100' y2='88' stroke='#9ab88a' strokeWidth='1.5' />
      </svg>
      <span className='rfp-prop rfp-prop-back'>
        <PropBack place={place} prep={prep} />
      </span>
      <span className='rfp-animal'>
        <Emoji id={animal} decorative />
      </span>
      {isFrontLayered && (
        <span className='rfp-prop rfp-prop-front'>
          <PropFront place={place} />
        </span>
      )}
    </span>
  );
}

function PropBack({ place, prep }: { place: ScenePlace; prep: Scene['prep'] }) {
  switch (place) {
    case 'bed':
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          {/* Bed legs lifted high enough that "under" is unmistakably clear */}
          <rect x='14' y='52' width='6' height='36' rx='2' fill='#7c4d2b' />
          <rect x='80' y='58' width='6' height='30' rx='2' fill='#7c4d2b' />
          {/* Headboard & footboard */}
          <rect x='12' y='30' width='8' height='30' rx='3' fill='#8f5b34' />
          <rect x='80' y='40' width='8' height='20' rx='3' fill='#8f5b34' />
          {/* Mattress */}
          <rect x='18' y='46' width='64' height='14' rx='3' fill='#f8f4ec' stroke='#b9afa0' strokeWidth='1.5' />
          {/* Pillow */}
          <ellipse cx='30' cy='45' rx='9' ry='5' fill='#ffffff' stroke='#b9afa0' strokeWidth='1.2' />
          {/* Flat bedframe bar */}
          <rect x='14' y='56' width='72' height='5' rx='2' fill='#8f5b34' />
          {/* Blanket rests lower when animal sits ON top of the bed */}
          {prep !== 'in' && <rect x='40' y='46' width='41' height='12' rx='3' fill='#5b8fd9' />}
        </svg>
      );
    case 'box':
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          {prep === 'next-to' ? (
            <g transform='translate(-18, 0)'>
              <rect x='26' y='50' width='48' height='38' rx='2' fill='#c9935b' stroke='#7a4f26' strokeWidth='2' />
              <line x1='26' y1='61' x2='74' y2='61' stroke='#7a4f26' strokeWidth='1.8' />
              <rect x='44' y='50' width='12' height='38' fill='#e3b886' opacity='0.55' />
            </g>
          ) : (
            <g>
              {/* Open top flaps when "in", closed lid when "on" */}
              {prep === 'in' ? (
                <>
                  <polygon points='26,52 16,40 44,40 50,52' fill='#b67e47' stroke='#7a4f26' strokeWidth='1.8' />
                  <polygon points='74,52 84,40 56,40 50,52' fill='#b67e47' stroke='#7a4f26' strokeWidth='1.8' />
                  <rect x='26' y='52' width='48' height='36' fill='#7a4f26' />
                </>
              ) : (
                <>
                  <rect x='26' y='50' width='48' height='38' rx='2' fill='#c9935b' stroke='#7a4f26' strokeWidth='2' />
                  <line x1='26' y1='61' x2='74' y2='61' stroke='#7a4f26' strokeWidth='1.8' />
                  <rect x='44' y='50' width='12' height='38' fill='#e3b886' opacity='0.55' />
                </>
              )}
            </g>
          )}
        </svg>
      );
    case 'van': {
      // Shift the van higher in "under" rounds so there is clear space between the body and ground.
      const shiftY = prep === 'under' ? -20 : 0;
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          <g transform={`translate(0, ${String(shiftY)})`}>
            <path
              d='M12,72 L12,44 Q12,38 18,38 L66,38 Q71,38 74,43 L84,54 Q88,57 88,63 L88,72 Z'
              fill='#4b86c9'
              stroke='#244b78'
              strokeWidth='2'
              strokeLinejoin='round'
            />
            {/* Big clear window opening */}
            <rect x='20' y='44' width='34' height='18' rx='3' fill='#d7ecff' stroke='#244b78' strokeWidth='1.6' />
            <path d='M59,44 L69,44 L78,55 L59,55 Z' fill='#d7ecff' stroke='#244b78' strokeWidth='1.6' />
            {/* Wheels */}
            <circle cx='28' cy='76' r='9' fill='#2d3b45' />
            <circle cx='28' cy='76' r='4' fill='#cbd5e1' />
            <circle cx='72' cy='76' r='9' fill='#2d3b45' />
            <circle cx='72' cy='76' r='4' fill='#cbd5e1' />
          </g>
        </svg>
      );
    }
    case 'tent':
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          <g transform={prep === 'next-to' ? 'translate(-18, 0)' : undefined}>
            <polygon
              points='50,36 16,88 84,88'
              fill='#e06d53'
              stroke='#8e3322'
              strokeWidth='2'
              strokeLinejoin='round'
            />
            <polygon points='50,52 35,88 65,88' fill='#3b2722' />
            {prep !== 'in' && <polygon points='50,52 39,88 61,88' fill='#f6c85f' opacity='0.85' />}
          </g>
        </svg>
      );
    case 'chair':
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          <g transform={prep === 'next-to' ? 'translate(-18, 0)' : undefined}>
            {/* Chair back */}
            <rect x='28' y='20' width='7' height='36' rx='2' fill='#9a6437' />
            <rect x='30' y='24' width='38' height='8' rx='2' fill='#b67c49' stroke='#6e4320' strokeWidth='1.2' />
            {/* Seat */}
            <rect x='26' y='50' width='48' height='7' rx='2' fill='#b67c49' stroke='#6e4320' strokeWidth='1.5' />
            {/* Legs */}
            <rect x='29' y='57' width='6' height='31' rx='1.5' fill='#85532c' />
            <rect x='65' y='57' width='6' height='31' rx='1.5' fill='#85532c' />
          </g>
        </svg>
      );
  }
}

function PropFront({ place }: { place: ScenePlace }) {
  switch (place) {
    case 'bed':
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          <rect x='35' y='44' width='47' height='15' rx='4' fill='#5b8fd9' stroke='#2c5fae' strokeWidth='1.5' />
          <line x1='42' y1='49' x2='76' y2='49' stroke='#dce8f8' strokeWidth='2' strokeLinecap='round' />
        </svg>
      );
    case 'box':
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          <rect x='26' y='52' width='48' height='36' rx='2' fill='#c9935b' stroke='#7a4f26' strokeWidth='2' />
          <rect x='44' y='52' width='12' height='36' fill='#e3b886' opacity='0.5' />
        </svg>
      );
    case 'van':
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          {/* Lower door frame overlaps the animal so it sits clearly inside the van window */}
          <rect x='14' y='61' width='46' height='12' fill='#4b86c9' />
          <line x1='19' y1='61' x2='55' y2='61' stroke='#244b78' strokeWidth='2' />
          <circle cx='28' cy='76' r='9' fill='#2d3b45' />
          <circle cx='28' cy='76' r='4' fill='#cbd5e1' />
        </svg>
      );
    case 'tent':
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false'>
          {/* Side tent flaps pulled back to frame the animal inside */}
          <polygon
            points='50,36 16,88 37,88'
            fill='#e06d53'
            stroke='#8e3322'
            strokeWidth='1.8'
            strokeLinejoin='round'
          />
          <polygon
            points='50,36 84,88 63,88'
            fill='#e06d53'
            stroke='#8e3322'
            strokeWidth='1.8'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'chair':
      return null;
  }
}
