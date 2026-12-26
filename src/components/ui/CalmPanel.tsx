import type { ReactNode } from 'react';
import closingPicture from '../../../assets/art/pictures/closing.svg';
import finishPicture from '../../../assets/art/pictures/finish.svg';
import { ScreenHeading } from './ScreenHeading.tsx';

const PICTURES = { finish: finishPicture, closing: closingPicture } as const;

export interface CalmPanelProps {
  /** `finish` after a set of rounds; `closing` when the session time is up. */
  picture: keyof typeof PICTURES;
  /** A short line under the picture. The caller also speaks it. */
  heading?: string;
  /** BCP 47 language tag for `heading` when it may differ from the surrounding screen. */
  headingLang?: string;
  /** Optional calm detail below the heading, such as the activity icon and what the child did. */
  detail?: ReactNode;
  /** Up to two equal choices, such as play again and go back. Leave out for the closing screen. */
  actions?: ReactNode;
}

/**
 * A quiet full-screen panel. It shows no score, count, or clock. With two actions, give them the
 * same variant so neither looks like the one the child should pick.
 */
export function CalmPanel({ picture, heading, headingLang, detail, actions }: CalmPanelProps) {
  return (
    <main className='wk-calm-panel'>
      <div className='wk-calm-panel-body'>
        <img className='wk-calm-panel-picture' src={PICTURES[picture]} alt='' draggable={false} />
        {(heading !== undefined || detail !== undefined) && (
          <div className='wk-calm-panel-words'>
            {heading !== undefined && (
              <ScreenHeading className='wk-calm-panel-heading' lang={headingLang}>
                {heading}
              </ScreenHeading>
            )}
            {detail}
          </div>
        )}
        {actions !== undefined && <div className='wk-calm-panel-actions'>{actions}</div>}
      </div>
    </main>
  );
}
