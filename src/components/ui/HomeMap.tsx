import meadow from '../../../assets/art/home/meadow.svg';
import { HOME_PLACES, type HomePlaceId } from './homePlaces.ts';

export interface HomeMapPlace {
  readonly id: HomePlaceId;
  /** The area's name, from the string catalog. Older bands see it; screen readers always read it. */
  readonly label: string;
  /** Overrides the place's default picture, such as for the oldest band. */
  readonly picture?: string;
  /** Small visible mark shown when the place stays in another language (e.g. "En inglés"). */
  readonly badge?: string;
  readonly onSelect: () => void;
}

export interface HomeMapProps {
  /** Filtered list of places to show on the meadow, in tab order. */
  readonly places: readonly HomeMapPlace[];
  /** Names the map for screen readers, such as "The meadow". */
  readonly label: string;
}

/**
 * The home screen picture: one meadow with a button for each area. The picture fills any window
 * shape, and the places sit in its 16:10 layout area, so no place is ever cut off. Each place is
 * a real button, reached with Tab and pressed with Enter or Space.
 */
export function HomeMap({ places, label }: HomeMapProps) {
  return (
    <nav className='wk-home-map' aria-label={label}>
      <img className='wk-home-map-art' src={meadow} alt='' draggable={false} />
      <div className='wk-home-map-layout'>
        {places.map((item) => {
          const { picture, left, top } = HOME_PLACES[item.id];
          return (
            <button
              key={item.id}
              type='button'
              className='wk-home-place'
              data-place={item.id}
              style={{ left: `${left * 100}%`, top: `${top * 100}%` }}
              onClick={item.onSelect}
            >
              <img className='wk-home-place-picture' src={item.picture ?? picture} alt='' draggable={false} />
              <span className='wk-home-place-label wk-reading-text'>{item.label}</span>
              {item.badge !== undefined && <span className='wk-lang-badge'>{item.badge}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
