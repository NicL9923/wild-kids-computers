import { useMemo } from 'react';
import { SegmentedChoice } from '../../components/ui/SegmentedChoice.tsx';
import { Switch } from '../../components/ui/Switch.tsx';
import { AREAS } from '../../core/activityKit/defineActivity.ts';
import { supportsOneButtonPlay } from '../../core/activityKit/inputAccess.ts';
import { ONE_BUTTON_SPEEDS, type Settings } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { strings as home } from '../home/strings.ts';
import { strings } from './strings.ts';

/**
 * One-button play settings for one child, with the list of covered games computed directly from
 * the activity definitions so it never drifts from the code.
 */
export function OneButtonSection({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (update: Partial<Settings>) => void;
}) {
  const byArea = useMemo(() => {
    const supported = allActivityModules
      .map((module) => module.definition)
      .filter((definition) => supportsOneButtonPlay(definition))
      .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    return AREAS.map((area) => ({
      area,
      games: supported.filter((definition) => definition.area === area),
    })).filter((group) => group.games.length > 0);
  }, []);

  return (
    <div className='wk-parent-group' data-one-button-settings>
      <h3>{t(strings.oneButtonPlay)}</h3>
      <Switch
        label={t(strings.oneButtonPlay)}
        description={t(strings.oneButtonPlayAbout)}
        checked={settings.oneButtonPlay}
        onCheckedChange={(oneButtonPlay) => onChange({ oneButtonPlay })}
      />
      {settings.oneButtonPlay && (
        <SegmentedChoice
          label={t(strings.oneButtonSpeed)}
          options={ONE_BUTTON_SPEEDS.map((value) => ({ value, label: t(strings[`one-button-speed-${value}`]) }))}
          value={settings.oneButtonSpeed}
          onValueChange={(oneButtonSpeed) => onChange({ oneButtonSpeed })}
        />
      )}
      <details className='wk-parent-details' data-one-button-games>
        <summary className='wk-parent-summary'>{t(strings.oneButtonGames)}</summary>
        <p className='wk-parent-about'>{t(strings.oneButtonGamesAbout)}</p>
        <p className='wk-parent-about'>{t(strings.oneButtonGamesExcluded)}</p>
        {byArea.map(({ area, games }) => (
          <div key={area} className='wk-parent-one-button-area' data-one-button-area={area}>
            <h4>{t(home[`place-${area}`])}</h4>
            <ul className='wk-parent-one-button-list'>
              {games.map((game) => (
                <li key={game.id}>{t(game.title)}</li>
              ))}
            </ul>
          </div>
        ))}
      </details>
    </div>
  );
}
