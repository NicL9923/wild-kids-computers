import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Ban,
  Bot,
  Brain,
  Compass,
  CookingPot,
  CornerUpLeft,
  CornerUpRight,
  EyeOff,
  Frown,
  Grab,
  Hand,
  Handshake,
  Landmark,
  MapPin,
  MoveHorizontal,
  Pause,
  Scale,
  ScrollText,
  ShoppingBag,
  Stethoscope,
  Telescope,
  TrendingDown,
  TrendingUp,
  Vote,
  Wallet,
  Bandage,
} from 'lucide-react';
import type { ReactNode } from 'react';
import dogFoodBowl from '../../../assets/art/field-guide/dog-food-bowl.svg';
import dogLeash from '../../../assets/art/field-guide/dog-leash.svg';
import worldMap from '../../../assets/art/field-guide/world-map.svg';
import worldMapEquator from '../../../assets/art/field-guide/world-map-equator.svg';
import worldMapOceans from '../../../assets/art/field-guide/world-map-oceans.svg';
import worldMapPoles from '../../../assets/art/field-guide/world-map-poles.svg';
import { Emoji } from '../../components/ui/Emoji.tsx';
import { isEmojiId, type CatalogIconId, type FieldGuideGlyphId } from '../../core/curriculum/catalog/icons.ts';

const DIGIT_PIPS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  '1': [[32, 48]],
  '2': [
    [26, 48],
    [38, 48],
  ],
  '3': [
    [22, 48],
    [32, 48],
    [42, 48],
  ],
  '4': [
    [25, 44],
    [39, 44],
    [25, 52],
    [39, 52],
  ],
  '5': [
    [22, 44],
    [32, 44],
    [42, 44],
    [27, 52],
    [37, 52],
  ],
  '6': [
    [22, 44],
    [32, 44],
    [42, 44],
    [22, 52],
    [32, 52],
    [42, 52],
  ],
};

function DigitGlyph({ value, className }: { value: string; className?: string | undefined }) {
  const pips = DIGIT_PIPS[value];
  return (
    <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
      <rect
        x='6'
        y='6'
        width='52'
        height='52'
        rx='12'
        fill='var(--wk-color-selected)'
        stroke='var(--wk-color-primary-base)'
        strokeWidth='4'
      />
      <text
        x='32'
        y={pips ? '36' : '43'}
        textAnchor='middle'
        fontSize={pips ? '28' : '34'}
        fontWeight='700'
        fill='var(--wk-color-primary-base)'
      >
        {value}
      </text>
      {pips?.map(([cx, cy], index) => (
        <circle key={index} data-pip='' cx={cx} cy={cy} r='2.5' fill='var(--wk-color-primary-base)' />
      ))}
    </svg>
  );
}

const CLOCK_TICKS = [0, 90, 180, 270] as const;
const CLOCK_NUMBERS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

function ClockGlyph({ hour, minute, className }: { hour: number; minute: number; className?: string | undefined }) {
  const minuteAngle = minute * 6;
  const hourAngle = (hour % 12) * 30 + minute * 0.5;
  return (
    <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
      <circle
        cx='32'
        cy='32'
        r='28'
        fill='var(--wk-color-surface)'
        stroke='var(--wk-color-primary-base)'
        strokeWidth='3.5'
      />
      {CLOCK_TICKS.map((angle) => (
        <line
          key={angle}
          data-tick={angle}
          x1='32'
          y1='5.5'
          x2='32'
          y2='9'
          stroke='var(--wk-color-text)'
          strokeWidth='2'
          strokeLinecap='round'
          transform={`rotate(${angle} 32 32)`}
        />
      ))}
      {CLOCK_NUMBERS.map((num, index) => {
        const angle = (index * Math.PI) / 6;
        const x = 32 + 19.5 * Math.sin(angle);
        const y = 32 - 19.5 * Math.cos(angle);
        return (
          <text
            key={num}
            x={x}
            y={y}
            textAnchor='middle'
            dominantBaseline='central'
            fontSize='7.5'
            fontWeight='700'
            fill='var(--wk-color-text)'
          >
            {num}
          </text>
        );
      })}
      <line
        x1='32'
        y1='32'
        x2='32'
        y2='21'
        stroke='var(--wk-color-primary-base)'
        strokeWidth='4.2'
        strokeLinecap='round'
        transform={`rotate(${hourAngle} 32 32)`}
      />
      <line
        x1='32'
        y1='32'
        x2='32'
        y2='16.5'
        stroke='var(--wk-color-danger)'
        strokeWidth='2.6'
        strokeLinecap='round'
        transform={`rotate(${minuteAngle} 32 32)`}
      />
      <circle cx='32' cy='32' r='2.8' fill='var(--wk-color-text)' />
    </svg>
  );
}

/** Shared cap shape so "losing the hat" and "finding the hat" depict the exact same hat. */
function CapDrawing() {
  return (
    <g stroke='var(--wk-color-text)' strokeWidth='2.5' strokeLinejoin='round' strokeLinecap='round'>
      <path d='M10 34C10 19 20 12 31 12C41 12 48 19 48 34Z' fill='var(--wk-color-danger)' />
      <path d='M25 13C24 21 24 28 24 34' fill='none' stroke='var(--wk-color-surface)' strokeWidth='1.8' />
      <path d='M10 34H50C54 34 57 36 56 39C55 41 49 41 41 40L10 39Z' fill='var(--wk-color-primary-base)' />
      <circle cx='29' cy='11' r='2.5' fill='var(--wk-color-accent)' />
    </g>
  );
}

const DOLLAR_LABEL = '$1';
const PRICE_499_LABEL = '$4.99';
const PRICE_2_LABEL = '$2';

function renderGlyph(id: FieldGuideGlyphId, className?: string): ReactNode {
  switch (id) {
    case 'digit-1':
    case 'digit-2':
    case 'digit-3':
    case 'digit-4':
    case 'digit-5':
    case 'digit-6':
    case 'digit-7':
    case 'digit-8':
    case 'digit-9':
      return <DigitGlyph value={id.slice(-1)} className={className} />;
    case 'shape-circle':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <circle
            cx='32'
            cy='32'
            r='22'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3'
          />
        </svg>
      );
    case 'shape-triangle':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <polygon
            points='32,10 56,52 8,52'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'clock-2-30':
      return <ClockGlyph hour={2} minute={30} className={className} />;
    case 'clock-3-00':
      return <ClockGlyph hour={3} minute={0} className={className} />;
    case 'clock-3-30':
      return <ClockGlyph hour={3} minute={30} className={className} />;
    case 'clock-4-15':
      return <ClockGlyph hour={4} minute={15} className={className} />;
    case 'organ-ribs':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <g fill='none' stroke='var(--wk-color-text)' strokeWidth='7.5' strokeLinecap='round'>
            <path d='M32 14C17 13 10 19 14 25C17 28 24 27 29 22' />
            <path d='M32 14C47 13 54 19 50 25C47 28 40 27 35 22' />
            <path d='M32 25C16 24 10 31 15 37C19 40 25 38 29 33' />
            <path d='M32 25C48 24 54 31 49 37C45 40 39 38 35 33' />
            <path d='M32 36C18 35 13 42 18 47C21 49 26 48 29 44' />
            <path d='M32 36C46 35 51 42 46 47C43 49 38 48 35 44' />
          </g>
          <g fill='none' stroke='var(--wk-color-surface)' strokeWidth='3.2' strokeLinecap='round'>
            <path d='M32 14C17 13 10 19 14 25C17 28 24 27 29 22' />
            <path d='M32 14C47 13 54 19 50 25C47 28 40 27 35 22' />
            <path d='M32 25C16 24 10 31 15 37C19 40 25 38 29 33' />
            <path d='M32 25C48 24 54 31 49 37C45 40 39 38 35 33' />
            <path d='M32 36C18 35 13 42 18 47C21 49 26 48 29 44' />
            <path d='M32 36C46 35 51 42 46 47C43 49 38 48 35 44' />
          </g>
          <rect
            x='28.5'
            y='10'
            width='7'
            height='35'
            rx='3.5'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <path d='M32 45v8' stroke='var(--wk-color-text)' strokeWidth='6' strokeLinecap='round' />
          <path d='M32 45v8' stroke='var(--wk-color-surface)' strokeWidth='2.5' strokeLinecap='round' />
        </svg>
      );
    case 'organ-skull':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <path
            d='M14 31C14 16 22 9 32 9C42 9 50 16 50 31C50 39 46 44 42 46V52C42 54 40 55 38 55H26C24 55 22 54 22 52V46C18 44 14 39 14 31Z'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
            strokeLinejoin='round'
          />
          <circle cx='24' cy='31' r='5' fill='var(--wk-color-border)' />
          <circle cx='40' cy='31' r='5' fill='var(--wk-color-border)' />
          <path d='M32 37L29.5 42H34.5Z' fill='var(--wk-color-border)' />
          <path d='M26 48H38M29 48V53M35 48V53' stroke='var(--wk-color-text)' strokeWidth='2' strokeLinecap='round' />
        </svg>
      );
    case 'sock-pair':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          {[0, 26].map((offset) => (
            <g
              key={offset}
              transform={`translate(${offset} 0)`}
              stroke='var(--wk-color-text)'
              strokeWidth='2.5'
              strokeLinejoin='round'
            >
              <path
                d='M10 10H23V35L30 43C33 47 30 54 24 54C20 54 16 51 11 45C9 42 10 38 10 35Z'
                fill='var(--wk-profile-sky)'
              />
              <path d='M10 10H23V17H10Z' fill='var(--wk-color-accent)' />
              <path d='M10 22H23V27H10Z' fill='var(--wk-color-surface)' />
              <path d='M10 31H23V35H10Z' fill='var(--wk-color-accent)' />
              <path d='M25 40C29 42 32 47 28 52C26 54 23 54 21 53L20 46Z' fill='var(--wk-color-accent)' />
            </g>
          ))}
        </svg>
      );
    case 'pot-on-tray':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <path
            d='M32 23C32 15 27 10 21 11C21 17 26 22 32 23ZM32 23C32 15 37 10 43 11C43 17 38 22 32 23Z'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-text)'
            strokeWidth='2'
            strokeLinejoin='round'
          />
          <rect
            x='17'
            y='23'
            width='30'
            height='6'
            rx='2'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <polygon
            points='19,29 45,29 41,47 23,47'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
            strokeLinejoin='round'
          />
          <path
            d='M11 47H53L49 56H15Z'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
            strokeLinejoin='round'
          />
          <path d='M16 51H48' stroke='var(--wk-color-surface)' strokeWidth='2.2' strokeLinecap='round' />
        </svg>
      );
    case 'hat-lost':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <g transform='translate(-2 6) rotate(-18 32 28)'>
            <CapDrawing />
          </g>
          <path
            d='M45 11C45 7 53 7 53 12C53 15 49 16 49 19'
            fill='none'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3.5'
            strokeLinecap='round'
          />
          <circle cx='49' cy='25' r='2.2' fill='var(--wk-color-primary-base)' />
          <path
            d='M10 53H54'
            stroke='var(--wk-color-border)'
            strokeWidth='3'
            strokeLinecap='round'
            strokeDasharray='5 5'
          />
        </svg>
      );
    case 'hat-found':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <path
            d='M10 8V55M10 30H54M54 30V55'
            fill='none'
            stroke='var(--wk-color-text-muted)'
            strokeWidth='4.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
          <g transform='translate(14 31) scale(0.62)'>
            <CapDrawing />
          </g>
          <circle cx='48' cy='15' r='9' fill='var(--wk-color-success)' />
          <path
            d='M43.5 15L46.8 18.2L52.8 12'
            fill='none'
            stroke='var(--wk-color-on-success)'
            strokeWidth='2.8'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'icon-river':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='4'
            y='10'
            width='56'
            height='44'
            rx='10'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <path
            d='M26 10C22 20 38 22 34 32C30 42 18 44 16 54H39C42 44 50 40 46 30C42 20 36 18 36 10Z'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='2'
            strokeLinejoin='round'
          />
          <path
            d='M31 15C31 20 39 24 38 31M36 37C33 43 27 46 27 51'
            fill='none'
            stroke='var(--wk-color-surface)'
            strokeWidth='2.5'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'organ-lungs':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <path
            d='M32 10v16M32 22l-8 8M32 22l8 8'
            stroke='var(--wk-color-text)'
            strokeWidth='4'
            strokeLinecap='round'
          />
          <path
            d='M26 26C14 26 8 38 10 52c2 4 14 2 16-6V26ZM38 26c12 0 18 12 16 26-2 4-14 2-16-6V26Z'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'icon-spool':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='14'
            y='10'
            width='36'
            height='8'
            rx='3'
            fill='var(--wk-color-border)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <rect
            x='14'
            y='46'
            width='36'
            height='8'
            rx='3'
            fill='var(--wk-color-border)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <rect
            x='19'
            y='18'
            width='26'
            height='28'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <path d='M19 26h26M19 34h26M19 42h26' stroke='var(--wk-color-surface)' strokeWidth='2.5' />
        </svg>
      );
    case 'icon-hole':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <ellipse cx='32' cy='36' rx='22' ry='14' fill='var(--wk-color-text)' />
          <ellipse cx='32' cy='38' rx='14' ry='8' fill='var(--wk-color-primary-base)' opacity='0.35' />
        </svg>
      );
    case 'icon-bridge':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect x='4' y='44' width='56' height='12' rx='4' fill='var(--wk-profile-sky)' />
          <path
            d='M4 34h56M10 44c6-18 38-18 44 0M10 34v10M24 23v11M40 23v11M54 34v10'
            fill='none'
            stroke='var(--wk-color-text)'
            strokeWidth='4'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'book-wide':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='6'
            y='14'
            width='52'
            height='36'
            rx='5'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <line x1='32' y1='14' x2='32' y2='50' stroke='var(--wk-color-text)' strokeWidth='3' />
          <path
            d='M13 24h12M13 32h12M39 24h12M39 32h12'
            stroke='var(--wk-color-surface)'
            strokeWidth='3'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'book-narrow':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='22'
            y='12'
            width='20'
            height='40'
            rx='4'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <path d='M26 22h12M26 30h12' stroke='var(--wk-color-surface)' strokeWidth='3' strokeLinecap='round' />
        </svg>
      );
    case 'dog-food-bowl':
      return <img src={dogFoodBowl} alt='' aria-hidden='true' className={className} />;
    case 'dog-leash':
      return <img src={dogLeash} alt='' aria-hidden='true' className={className} />;
    case 'world-map':
      return <img src={worldMap} alt='' aria-hidden='true' className={className} />;
    case 'world-map-equator':
      return <img src={worldMapEquator} alt='' aria-hidden='true' className={className} />;
    case 'world-map-poles':
      return <img src={worldMapPoles} alt='' aria-hidden='true' className={className} />;
    case 'world-map-oceans':
      return <img src={worldMapOceans} alt='' aria-hidden='true' className={className} />;
    case 'line-thick':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <line
            x1='8'
            y1='32'
            x2='56'
            y2='32'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='16'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'line-thin':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <line
            x1='8'
            y1='32'
            x2='56'
            y2='32'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'line-wavy':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <path
            d='M8 32C16 14 24 14 32 32C40 50 48 50 56 32'
            fill='none'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='6'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'tree-near':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <line
            x1='4'
            y1='52'
            x2='60'
            y2='52'
            stroke='var(--wk-color-border)'
            strokeWidth='2.5'
            strokeLinecap='round'
          />
          <rect
            x='25'
            y='34'
            width='14'
            height='22'
            rx='2'
            fill='var(--wk-profile-marigold)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <circle
            cx='32'
            cy='24'
            r='19'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
        </svg>
      );
    case 'tree-far':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <line
            x1='4'
            y1='42'
            x2='60'
            y2='42'
            stroke='var(--wk-color-border)'
            strokeWidth='2.5'
            strokeLinecap='round'
          />
          <rect
            x='29.5'
            y='33'
            width='5'
            height='9'
            rx='1'
            fill='var(--wk-profile-marigold)'
            stroke='var(--wk-color-text)'
            strokeWidth='2'
          />
          <circle
            cx='32'
            cy='28'
            r='8'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-text)'
            strokeWidth='2'
          />
        </svg>
      );
    case 'arrow-up':
      return <ArrowUp className={className} aria-hidden='true' />;
    case 'arrow-down':
      return <ArrowDown className={className} aria-hidden='true' />;
    case 'arrow-right':
      return <ArrowRight className={className} aria-hidden='true' />;
    case 'sock-stripe':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <g stroke='var(--wk-color-text)' strokeWidth='2.5' strokeLinejoin='round'>
            <path
              d='M21 8H37V34L45 43C48 47 45 55 38 55C33 55 28 52 22 45C20 42 21 38 21 34Z'
              fill='var(--wk-profile-sky)'
            />
            <path d='M21 8H37V16H21Z' fill='var(--wk-color-accent)' />
            <path d='M21 21H37V26H21Z' fill='var(--wk-color-surface)' />
            <path d='M21 31H37V35H21Z' fill='var(--wk-color-accent)' />
            <path d='M39 40C44 43 47 48 42 53C40 55 37 55 35 54L34 46Z' fill='var(--wk-color-accent)' />
          </g>
        </svg>
      );
    case 'sock-dot':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <g stroke='var(--wk-color-text)' strokeWidth='2.5' strokeLinejoin='round'>
            <path
              d='M21 8H37V34L45 43C48 47 45 55 38 55C33 55 28 52 22 45C20 42 21 38 21 34Z'
              fill='var(--wk-profile-poppy)'
            />
            <path d='M21 8H37V15H21Z' fill='var(--wk-color-surface)' />
            <path d='M39 40C44 43 47 48 42 53C40 55 37 55 35 54L34 46Z' fill='var(--wk-color-surface)' />
          </g>
          <circle cx='26' cy='23' r='2.8' fill='var(--wk-color-surface)' />
          <circle cx='33' cy='29' r='2.8' fill='var(--wk-color-surface)' />
          <circle cx='27' cy='38' r='2.8' fill='var(--wk-color-surface)' />
          <circle cx='32' cy='46' r='2.8' fill='var(--wk-color-surface)' />
        </svg>
      );
    case 'sock-heart':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <g stroke='var(--wk-color-text)' strokeWidth='2.5' strokeLinejoin='round'>
            <path
              d='M21 8H37V34L45 43C48 47 45 55 38 55C33 55 28 52 22 45C20 42 21 38 21 34Z'
              fill='var(--wk-color-meadow-grass)'
            />
            <path d='M21 8H37V15H21Z' fill='var(--wk-color-primary-base)' />
            <path d='M39 40C44 43 47 48 42 53C40 55 37 55 35 54L34 46Z' fill='var(--wk-color-primary-base)' />
          </g>
          <path
            d='M29 33C29 33 23.5 29.3 23.5 25.8C23.5 23.8 25 22.5 26.8 22.5C27.9 22.5 28.6 23.1 29 23.9C29.4 23.1 30.1 22.5 31.2 22.5C33 22.5 34.5 23.8 34.5 25.8C34.5 29.3 29 33 29 33Z'
            fill='var(--wk-color-danger)'
            stroke='var(--wk-color-surface)'
            strokeWidth='1.2'
          />
        </svg>
      );
    case 'cup-picnic':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <path
            d='M35 20L41 8H47'
            fill='none'
            stroke='var(--wk-color-danger)'
            strokeWidth='3.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
          <polygon
            points='18,22 46,22 42,54 22,54'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.8'
            strokeLinejoin='round'
          />
          <rect
            x='15'
            y='18'
            width='34'
            height='6'
            rx='3'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <path d='M21 34H43' stroke='var(--wk-color-primary-base)' strokeWidth='3.5' strokeLinecap='round' />
        </svg>
      );
    case 'desk-laptop':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='18'
            y='12'
            width='28'
            height='18'
            rx='3'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <path d='M13 33H51' stroke='var(--wk-color-text)' strokeWidth='4' strokeLinecap='round' />
          <rect
            x='8'
            y='35'
            width='48'
            height='7'
            rx='2'
            fill='var(--wk-profile-marigold)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <path d='M14 42V55M50 42V55' stroke='var(--wk-color-text)' strokeWidth='4' strokeLinecap='round' />
        </svg>
      );
    case 'table-snack':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <ellipse
            cx='32'
            cy='30'
            rx='16'
            ry='5'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <circle cx='28' cy='24' r='5' fill='var(--wk-color-danger)' stroke='var(--wk-color-text)' strokeWidth='2' />
          <rect
            x='36'
            y='18'
            width='8'
            height='12'
            rx='2'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='2'
          />
          <rect
            x='8'
            y='35'
            width='48'
            height='7'
            rx='2'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
          />
          <path d='M14 42V55M50 42V55' stroke='var(--wk-color-text)' strokeWidth='4' strokeLinecap='round' />
        </svg>
      );
    case 'zone-sky':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='6'
            y='10'
            width='52'
            height='44'
            rx='10'
            fill='var(--wk-color-meadow-sky)'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='2.5'
            strokeDasharray='5 4'
          />
          <circle cx='22' cy='26' r='6' fill='var(--wk-color-accent)' opacity='0.65' />
          <path
            d='M30 34C30 30 34 27 38 28C40 25 46 25 48 29C51 30 52 34 49 36H31C29 36 29 34 30 34Z'
            fill='var(--wk-color-surface)'
            opacity='0.85'
          />
        </svg>
      );
    case 'zone-grass':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='6'
            y='10'
            width='52'
            height='44'
            rx='10'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-success)'
            strokeWidth='2.5'
            strokeDasharray='5 4'
          />
          <path
            d='M18 44V34M18 39L13 35M32 44V31M32 37L38 33M46 44V35M46 40L41 36'
            fill='none'
            stroke='var(--wk-color-success)'
            strokeWidth='2.5'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'layer-front':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='26'
            y='10'
            width='30'
            height='30'
            rx='5'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text-muted)'
            strokeWidth='2.5'
            strokeDasharray='4 3'
          />
          <circle cx='26' cy='37' r='19' fill='var(--wk-color-primary)' stroke='var(--wk-color-text)' strokeWidth='3' />
        </svg>
      );
    case 'layer-behind':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='26'
            y='10'
            width='30'
            height='30'
            rx='5'
            fill='var(--wk-color-primary)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <circle
            cx='26'
            cy='37'
            r='19'
            fill='var(--wk-color-surface)'
            fillOpacity='0.78'
            stroke='var(--wk-color-text-muted)'
            strokeWidth='2.5'
            strokeDasharray='4 3'
          />
        </svg>
      );
    case 'towel-hand':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <path d='M8 14H56' stroke='var(--wk-color-text-muted)' strokeWidth='4.5' strokeLinecap='round' />
          <path
            d='M17 12H47V46H17V12Z'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
            strokeLinejoin='round'
          />
          <path
            d='M15 12H49V36H15V12Z'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.5'
            strokeLinejoin='round'
          />
          <path d='M15 28H49' stroke='var(--wk-color-surface)' strokeWidth='3.5' />
          <path d='M17 41H47' stroke='var(--wk-color-surface)' strokeWidth='2.5' />
          <path
            d='M20 46V52M26 46V52M32 46V52M38 46V52M44 46V52'
            stroke='var(--wk-color-text)'
            strokeWidth='2.2'
            strokeLinecap='round'
          />
        </svg>
      );
    case 'dollar-bill':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='6'
            y='16'
            width='52'
            height='32'
            rx='6'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-success)'
            strokeWidth='3'
          />
          <rect
            x='11'
            y='21'
            width='42'
            height='22'
            rx='3'
            fill='none'
            stroke='var(--wk-color-success)'
            strokeWidth='1.8'
          />
          <circle
            cx='32'
            cy='32'
            r='9'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-success)'
            strokeWidth='2'
          />
          <text x='32' y='36' textAnchor='middle' fontSize='13' fontWeight='800' fill='var(--wk-color-success)'>
            {DOLLAR_LABEL}
          </text>
        </svg>
      );
    case 'button-play':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='6'
            y='16'
            width='52'
            height='32'
            rx='12'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-success)'
            strokeWidth='3'
          />
          <polygon
            points='26,23 43,32 26,41'
            fill='var(--wk-color-success)'
            stroke='var(--wk-color-success)'
            strokeWidth='2'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'button-next':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='6'
            y='16'
            width='52'
            height='32'
            rx='12'
            fill='var(--wk-profile-sky)'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3'
          />
          <path
            d='M20 32H44M36 24L44 32L36 40'
            fill='none'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='4'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      );
    case 'button-price':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='4'
            y='16'
            width='56'
            height='32'
            rx='12'
            fill='var(--wk-color-accent)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <text x='32' y='38' textAnchor='middle' fontSize='17' fontWeight='800' fill='var(--wk-color-on-accent)'>
            {PRICE_499_LABEL}
          </text>
        </svg>
      );
    case 'button-buy':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='4'
            y='16'
            width='56'
            height='32'
            rx='12'
            fill='var(--wk-color-danger)'
            stroke='var(--wk-color-text)'
            strokeWidth='3'
          />
          <text x='32' y='38' textAnchor='middle' fontSize='20' fontWeight='800' fill='var(--wk-color-on-primary)'>
            {PRICE_2_LABEL}
          </text>
        </svg>
      );
    case 'bee-down-flower-right':
      return (
        <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
          <rect
            x='4'
            y='6'
            width='56'
            height='52'
            rx='10'
            fill='var(--wk-color-page)'
            stroke='var(--wk-color-border)'
            strokeWidth='2.5'
          />
          <ellipse
            cx='19'
            cy='15'
            rx='5'
            ry='3.2'
            transform='rotate(-20 19 15)'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text)'
            strokeWidth='1.6'
          />
          <ellipse
            cx='25'
            cy='15'
            rx='5'
            ry='3.2'
            transform='rotate(20 25 15)'
            fill='var(--wk-color-surface)'
            stroke='var(--wk-color-text)'
            strokeWidth='1.6'
          />
          <ellipse
            cx='22'
            cy='23'
            rx='8.5'
            ry='6.2'
            fill='var(--wk-color-accent)'
            stroke='var(--wk-color-text)'
            strokeWidth='2.2'
          />
          <path d='M18 18V28M23 17V29' stroke='var(--wk-color-text)' strokeWidth='2.2' />
          <circle cx='27.5' cy='22' r='1.3' fill='var(--wk-color-text)' />
          <path
            d='M22 33V49M16 43L22 49L28 43'
            fill='none'
            stroke='var(--wk-color-primary-base)'
            strokeWidth='3.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
          <path d='M46 28V44' stroke='var(--wk-color-success)' strokeWidth='3' strokeLinecap='round' />
          <ellipse
            cx='41.5'
            cy='39'
            rx='4.5'
            ry='2.4'
            transform='rotate(-25 41.5 39)'
            fill='var(--wk-color-meadow-grass)'
            stroke='var(--wk-color-success)'
            strokeWidth='1.4'
          />
          <circle
            cx='46'
            cy='16.5'
            r='4.3'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='1.5'
          />
          <circle
            cx='51.5'
            cy='20.5'
            r='4.3'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='1.5'
          />
          <circle
            cx='49.5'
            cy='27'
            r='4.3'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='1.5'
          />
          <circle
            cx='42.5'
            cy='27'
            r='4.3'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='1.5'
          />
          <circle
            cx='40.5'
            cy='20.5'
            r='4.3'
            fill='var(--wk-profile-poppy)'
            stroke='var(--wk-color-text)'
            strokeWidth='1.5'
          />
          <circle
            cx='46'
            cy='22.5'
            r='4'
            fill='var(--wk-color-accent)'
            stroke='var(--wk-color-text)'
            strokeWidth='1.5'
          />
        </svg>
      );
    case 'arrow-left-right':
      return <MoveHorizontal className={className} aria-hidden='true' />;
    case 'turn-right':
      return <CornerUpRight className={className} aria-hidden='true' />;
    case 'turn-left':
      return <CornerUpLeft className={className} aria-hidden='true' />;
    case 'icon-pause':
      return <Pause className={className} aria-hidden='true' />;
    case 'trend-up':
      return <TrendingUp className={className} aria-hidden='true' />;
    case 'trend-down':
      return <TrendingDown className={className} aria-hidden='true' />;
    case 'organ-brain':
      return <Brain className={className} aria-hidden='true' />;
    case 'icon-bot':
      return <Bot className={className} aria-hidden='true' />;
    case 'icon-landmark':
      return <Landmark className={className} aria-hidden='true' />;
    case 'icon-wallet':
      return <Wallet className={className} aria-hidden='true' />;
    case 'icon-stethoscope':
      return <Stethoscope className={className} aria-hidden='true' />;
    case 'icon-compass':
      return <Compass className={className} aria-hidden='true' />;
    case 'icon-bandage':
      return <Bandage className={className} aria-hidden='true' />;
    case 'icon-telescope':
      return <Telescope className={className} aria-hidden='true' />;
    case 'icon-vote':
      return <Vote className={className} aria-hidden='true' />;
    case 'icon-scale':
      return <Scale className={className} aria-hidden='true' />;
    case 'icon-scroll':
      return <ScrollText className={className} aria-hidden='true' />;
    case 'icon-ban':
      return <Ban className={className} aria-hidden='true' />;
    case 'icon-cooking-pot':
      return <CookingPot className={className} aria-hidden='true' />;
    case 'icon-map-pin':
      return <MapPin className={className} aria-hidden='true' />;
    case 'icon-fist':
      return <Grab className={className} aria-hidden='true' />;
    case 'icon-sad-face':
      return <Frown className={className} aria-hidden='true' />;
    case 'icon-eye-off':
      return <EyeOff className={className} aria-hidden='true' />;
    case 'icon-raised-hand':
      return <Hand className={className} aria-hidden='true' />;
    case 'icon-shopping-bag':
      return <ShoppingBag className={className} aria-hidden='true' />;
    case 'icon-handshake':
      return <Handshake className={className} aria-hidden='true' />;
    default: {
      const unhandled: never = id;
      throw new Error(`Unknown field guide glyph "${String(unhandled)}".`);
    }
  }
}

const MAP_ICONS = new Set<CatalogIconId>(['world-map', 'world-map-equator', 'world-map-poles', 'world-map-oceans']);

export function CatalogIcon({ id, className }: { readonly id: CatalogIconId; readonly className?: string }) {
  const mapClass = MAP_ICONS.has(id) ? 'fg-icon-map' : '';
  const combined = ['fg-icon', mapClass, className ?? ''].filter(Boolean).join(' ');
  if (isEmojiId(id)) return <Emoji id={id} decorative className={combined} />;
  return renderGlyph(id, combined);
}
