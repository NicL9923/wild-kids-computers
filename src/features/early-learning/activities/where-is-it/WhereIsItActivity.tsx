import { useEffect, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import { useSortRound } from '../../sorting/useSortRound.ts';
import { spotPercent } from './geometry.ts';
import type { Place, Position, WhereIsItLevel } from './level.ts';
import { strings } from './strings.ts';
import './whereIsIt.css';

const PREP_STRINGS: Readonly<Record<Position, SpokenHandle>> = {
  on: strings['prep-on'],
  in: strings['prep-in'],
  under: strings['prep-under'],
  behind: strings['prep-behind'],
  'next-to': strings['prep-next-to'],
  'in-front-of': strings['prep-in-front-of'],
};

const PLACE_STRINGS: Readonly<Record<Place, SpokenHandle>> = {
  box: strings['place-box'],
  table: strings['place-table'],
  chair: strings['place-chair'],
  bed: strings['place-bed'],
  tent: strings['place-tent'],
};

const SPOT_LABELS: Readonly<Record<Position, SpokenHandle>> = {
  on: strings['spot-on'],
  in: strings['spot-in'],
  under: strings['spot-under'],
  behind: strings['spot-behind'],
  'next-to': strings['spot-next-to'],
  'in-front-of': strings['spot-in-front-of'],
};

const INK = '#2b2420';

function PropArt({ place, open }: { place: Place; open: boolean }) {
  switch (place) {
    case 'box':
      return (
        <svg className='wi-prop-svg' viewBox='0 0 240 180' aria-hidden='true' focusable='false'>
          {open ? (
            <>
              <polygon points='60,56 36,40 108,40 120,56' fill='#b67e47' stroke='#7a4f26' strokeWidth='3' />
              <polygon points='180,56 204,40 132,40 120,56' fill='#b67e47' stroke='#7a4f26' strokeWidth='3' />
              <rect x='60' y='52' width='120' height='54' rx='4' fill='#5c3a1a' stroke='#7a4f26' strokeWidth='3' />
              <rect x='60' y='96' width='120' height='62' rx='5' fill='#c9935b' stroke='#7a4f26' strokeWidth='3.5' />
              <rect x='106' y='96' width='28' height='62' fill='#e3b886' opacity='0.55' />
            </>
          ) : (
            <>
              <rect x='60' y='52' width='120' height='106' rx='5' fill='#c9935b' stroke='#7a4f26' strokeWidth='3.5' />
              <line x1='60' y1='78' x2='180' y2='78' stroke='#7a4f26' strokeWidth='3' />
              <rect x='106' y='52' width='28' height='106' fill='#e3b886' opacity='0.55' />
            </>
          )}
        </svg>
      );
    case 'table':
      return (
        <svg className='wi-prop-svg' viewBox='0 0 240 180' aria-hidden='true' focusable='false'>
          <ellipse cx='120' cy='158' rx='78' ry='7' fill='#9bb986' opacity='0.65' />
          <rect x='48' y='76' width='144' height='14' rx='2' fill='#9a6437' stroke={INK} strokeWidth='2.5' />
          <rect x='50' y='76' width='18' height='84' rx='3' fill='#85532c' stroke={INK} strokeWidth='3' />
          <rect x='172' y='76' width='18' height='84' rx='3' fill='#85532c' stroke={INK} strokeWidth='3' />
          <rect x='38' y='56' width='164' height='20' rx='5' fill='#b67c49' stroke={INK} strokeWidth='3.5' />
        </svg>
      );
    case 'chair':
      return (
        <svg className='wi-prop-svg' viewBox='0 0 240 180' aria-hidden='true' focusable='false'>
          <ellipse cx='120' cy='158' rx='54' ry='7' fill='#9bb986' opacity='0.65' />
          <rect x='72' y='22' width='96' height='54' rx='5' fill='#b67c49' stroke={INK} strokeWidth='3' />
          <rect x='72' y='22' width='14' height='54' rx='3' fill='#9a6437' stroke={INK} strokeWidth='3' />
          <rect x='154' y='22' width='14' height='54' rx='3' fill='#9a6437' stroke={INK} strokeWidth='3' />
          <rect x='66' y='74' width='108' height='18' rx='4' fill='#c58a54' stroke={INK} strokeWidth='3.5' />
          <rect x='74' y='92' width='14' height='68' rx='3' fill='#85532c' stroke={INK} strokeWidth='3' />
          <rect x='152' y='92' width='14' height='68' rx='3' fill='#85532c' stroke={INK} strokeWidth='3' />
        </svg>
      );
    case 'bed':
      return (
        <svg className='wi-prop-svg' viewBox='0 0 240 180' aria-hidden='true' focusable='false'>
          <ellipse cx='120' cy='158' rx='84' ry='7' fill='#9bb986' opacity='0.65' />
          <rect x='34' y='42' width='18' height='118' rx='4' fill='#8f5b34' stroke={INK} strokeWidth='3' />
          <rect x='188' y='64' width='18' height='96' rx='4' fill='#8f5b34' stroke={INK} strokeWidth='3' />
          <rect x='46' y='68' width='148' height='26' rx='5' fill='#f8f4ec' stroke='#b9afa0' strokeWidth='3' />
          <ellipse cx='74' cy='66' rx='20' ry='10' fill='#ffffff' stroke='#b9afa0' strokeWidth='2.5' />
          <rect x='98' y='68' width='94' height='24' rx='5' fill='#5b8fd9' stroke='#2c5fae' strokeWidth='2.5' />
          <rect x='38' y='92' width='164' height='14' rx='3' fill='#8f5b34' stroke={INK} strokeWidth='3' />
        </svg>
      );
    case 'tent':
      return (
        <svg className='wi-prop-svg' viewBox='0 0 240 180' aria-hidden='true' focusable='false'>
          <polygon
            points='120,32 34,158 206,158'
            fill='#e06d53'
            stroke='#8e3322'
            strokeWidth='3.5'
            strokeLinejoin='round'
          />
          <polygon points='120,72 84,158 156,158' fill='#3b2722' />
        </svg>
      );
  }
}

type ItemId = 'critter';
type SpotId = `spot-${Position}`;
const spotId = (position: Position): SpotId => `spot-${position}`;

/**
 * Where is it?: shows a friendly animal in a tray and a prop with distinct drop spots around it
 * (on, in, under, behind, next to, in front of). Carrying or clicking-to-place the animal onto the
 * spoken spot completes the round.
 */
export default function WhereIsItActivity({ level, kit }: ActivityProps<WhereIsItLevel>) {
  const prompt = [strings.putThe, emojiNames[level.critter], PREP_STRINGS[level.prep], PLACE_STRINGS[level.place]];

  useEffect(() => {
    kit.setInstruction([
      strings.putThe,
      emojiNames[level.critter],
      PREP_STRINGS[level.prep],
      PLACE_STRINGS[level.place],
    ]);
  }, [kit, level.critter, level.place, level.prep]);

  const { carry, placed, hint, attachTray } = useSortRound<ItemId, SpotId>(kit, {
    required: ['critter'],
    targets: level.spots.map(spotId),
    fits: (_item, target) => target === spotId(level.prep),
    holds: 'one',
    onPlaced: () => [feedback.thatsIt],
    onDone: () => [...prompt.slice(1), feedback.thatsIt],
    onMiss: () => [emojiNames[level.critter]],
    targetName: (target) => {
      const found = level.spots.find((pos) => spotId(pos) === target);
      return found === undefined ? strings['spot-on'] : SPOT_LABELS[found];
    },
  });

  const placedSpot = placed.get('critter');

  return (
    <div className='wi-stage' data-place={level.place} data-prep={level.prep}>
      <div ref={attachTray} className='wi-tray' aria-label={t(strings.trayLabel)}>
        {placedSpot === undefined && (
          <button
            type='button'
            className='wi-critter'
            data-critter={level.critter}
            data-hint={hint?.item === 'critter'}
            aria-label={t(emojiNames[level.critter])}
            onPointerEnter={() => void kit.speakLabel(emojiNames[level.critter])}
            onFocus={() => void kit.speakLabel(emojiNames[level.critter])}
            {...carry.item('critter')}
          >
            <Emoji id={level.critter} decorative />
          </button>
        )}
      </div>

      <div className='wi-board-area'>
        <section className='wi-scene' aria-label={t(strings.sceneLabel)}>
          <svg
            className='wi-ground'
            viewBox='0 0 1000 560'
            preserveAspectRatio='none'
            aria-hidden='true'
            focusable='false'
          >
            <rect width='1000' height='560' fill='#e6f2fa' />
            <rect y='392' width='1000' height='168' fill='#cfe5bf' />
            <line x1='0' y1='392' x2='1000' y2='392' stroke='#92b67c' strokeWidth='4' />
          </svg>

          <div className='wi-prop'>
            <PropArt place={level.place} open={level.spots.includes('in')} />
          </div>

          <ul className='wi-spots' aria-label={t(strings.sceneLabel)}>
            {level.spots.map((position) => {
              const id = spotId(position);
              const filled = placedSpot === id;
              const { left, top } = spotPercent(level.place, position);
              const spotStyle = { '--wi-x': left, '--wi-y': top } as CSSProperties;
              return (
                <li
                  key={id}
                  className='wi-spot'
                  style={spotStyle}
                  data-position={position}
                  data-filled={filled}
                  data-hint={hint?.target === id}
                  aria-label={t(SPOT_LABELS[position])}
                  {...carry.target(id)}
                >
                  {filled && (
                    <span className='wi-placed' data-placed-at={position}>
                      <Emoji id={level.critter} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
