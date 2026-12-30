import { Check } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

export interface TileProps extends Omit<ComponentProps<'button'>, 'type' | 'children'> {
  /** The picture. A URL of an art file, or an element such as an Avatar. */
  picture: string | ReactNode;
  /** The name of the choice. The youngest band does not see it; screen readers always read it. */
  label: string;
  /** For a choice that stays chosen, such as an avatar. Adds a check, so color is not the only sign. */
  selected?: boolean;
  /** For a picture that already shows the name, such as a step's number. Screen readers still read it. */
  labelHidden?: boolean;
  /** Small visible mark shown when the tile stays in another language (e.g. "En inglés"). */
  badge?: string | undefined;
  /** BCP 47 language tag for `label` when it differs from the surrounding screen. */
  labelLang?: string | undefined;
  /** BCP 47 language tag for `badge` when it differs from the surrounding screen. */
  badgeLang?: string | undefined;
}

/** A big picture choice for area pickers, activity pickers, and profile choices. */
export function Tile({
  picture,
  label,
  selected,
  labelHidden,
  badge,
  labelLang,
  badgeLang,
  className,
  ...props
}: TileProps) {
  return (
    <button
      {...props}
      type='button'
      aria-pressed={selected}
      className={['wk-tile', className].filter(Boolean).join(' ')}
    >
      {typeof picture === 'string' ? (
        <img className='wk-tile-picture' src={picture} alt='' draggable={false} />
      ) : (
        picture
      )}
      <span className={labelHidden === true ? 'wk-visually-hidden' : 'wk-reading-text'} lang={labelLang}>
        {label}
      </span>
      {badge !== undefined && (
        <span className='wk-lang-badge' lang={badgeLang}>
          {badge}
        </span>
      )}
      {selected === true && (
        <span className='wk-tile-check' aria-hidden='true'>
          <Check strokeWidth={3.5} />
        </span>
      )}
    </button>
  );
}
