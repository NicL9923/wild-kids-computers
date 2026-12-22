import {
  ArrowDown,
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

function DigitGlyph({ value, className }: { value: string; className?: string }) {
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

function ClockGlyph({ hour, minute, className }: { hour: number; minute: number; className?: string }) {
  const minuteAngle = minute * 6;
  const hourAngle = (hour % 12) * 30 + minute * 0.5;
  return (
    <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
      <circle
        cx='32'
        cy='32'
        r='27'
        fill='var(--wk-color-surface)'
        stroke='var(--wk-color-primary-base)'
        strokeWidth='4'
      />
      {CLOCK_TICKS.map((angle) => (
        <line
          key={angle}
          data-tick={angle}
          x1='32'
          y1='7'
          x2='32'
          y2='12'
          stroke='var(--wk-color-text)'
          strokeWidth='2.5'
          strokeLinecap='round'
          transform={`rotate(${angle} 32 32)`}
        />
      ))}
      <line
        x1='32'
        y1='32'
        x2='32'
        y2='18'
        stroke='var(--wk-color-primary-base)'
        strokeWidth='5'
        strokeLinecap='round'
        transform={`rotate(${hourAngle} 32 32)`}
      />
      <line
        x1='32'
        y1='32'
        x2='32'
        y2='11'
        stroke='var(--wk-color-danger)'
        strokeWidth='3'
        strokeLinecap='round'
        transform={`rotate(${minuteAngle} 32 32)`}
      />
      <circle cx='32' cy='32' r='3' fill='var(--wk-color-text)' />
    </svg>
  );
}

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
    case 'arrow-up':
      return <ArrowUp className={className} aria-hidden='true' />;
    case 'arrow-down':
      return <ArrowDown className={className} aria-hidden='true' />;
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

export function CatalogIcon({ id, className }: { readonly id: CatalogIconId; readonly className?: string }) {
  const combined = className ? `fg-icon ${className}` : 'fg-icon';
  if (isEmojiId(id)) return <Emoji id={id} decorative className={combined} />;
  return renderGlyph(id, combined);
}
