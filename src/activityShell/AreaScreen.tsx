import { Navigate, useNavigate, useParams } from '@tanstack/react-router';
import { useEffect, useMemo } from 'react';
import { useBand, useSessionStatus } from '../app/session/sessionHooks.ts';
import { useAudio } from '../audio/AudioProvider.tsx';
import { isArea, type ActivityDefinition, type AreaId } from '../core/activityKit/defineActivity.ts';
import { t } from '../core/strings/defineStrings.ts';
import { Screen } from '../components/ui/Screen.tsx';
import { Tile } from '../components/ui/Tile.tsx';
import { activitiesFor } from '../registry/activities.ts';
import { activityIconUrl } from './activityIcon.ts';
import { lastTile, rememberTile } from './lastTile.ts';
import './activityShell.css';
import { HOME_PATH, START_PATH } from '../app/paths.ts';
import { ACTIVITY_PATH } from './paths.ts';
import { ExitControl, InstructionControl, MuteControl } from './ShellControls.tsx';
import { strings } from './strings.ts';
import { useSpokenLabel } from './useSpokenLabel.ts';
import { ScreenHeading } from '../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../core/strings/shared/controls.ts';

/**
 * `/area/$areaId`: the activities of one area that serve the active profile's band, as big
 * picture tiles. It is the only step between the home map and an activity, so every activity is
 * two clicks from the map.
 */
export default function AreaScreen() {
  const params: Record<string, unknown> = useParams({ strict: false });
  const status = useSessionStatus();
  const areaId = params.areaId;
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to={START_PATH} replace />;
  if (!isArea(areaId)) return <Navigate to={HOME_PATH} replace />;
  return <Area key={areaId} area={areaId} />;
}

function Area({ area }: { area: AreaId }) {
  const audio = useAudio();
  const band = useBand();
  const activities = useMemo(() => activitiesFor(area, band), [area, band]);
  const prompt = useMemo(
    () => [strings[area], activities.length === 0 ? strings.nothingHereYet : strings.pickAGame],
    [area, activities],
  );

  // Spoken on arrival; the replay control repeats it.
  useEffect(() => {
    void audio.speakSequence(prompt);
    return () => audio.cancelSpeech();
  }, [audio, prompt]);

  return (
    <div className='wk-area-screen' data-area={area}>
      <Screen
        exit={<ExitControl to={HOME_PATH} label={controls.backToMeadow} />}
        // The heading already shows the area's name, so the line shows only what to do.
        instruction={
          <InstructionControl instruction={prompt.slice(1)} onReplay={() => void audio.speakSequence(prompt)} />
        }
        end={<MuteControl />}
      >
        <ScreenHeading className='wk-area-title wk-reading-text'>{t(strings[area])}</ScreenHeading>
        {activities.length > 0 && (
          <ul className='wk-choice-grid'>
            {activities.map((activity) => (
              <li key={activity.id}>
                <ActivityTile area={area} activity={activity} />
              </li>
            ))}
          </ul>
        )}
      </Screen>
    </div>
  );
}

// Runs after the heading takes focus, being later on the screen.
function focusTile(tile: HTMLButtonElement | null): void {
  tile?.focus();
}

function ActivityTile({ area, activity }: { area: AreaId; activity: ActivityDefinition }) {
  const navigate = useNavigate();
  const spoken = useSpokenLabel(activity.title);
  return (
    <Tile
      picture={activityIconUrl(activity.icon)}
      label={t(activity.title)}
      data-activity-tile={activity.id}
      ref={lastTile(area) === activity.id ? focusTile : undefined}
      onClick={() => {
        rememberTile(area, activity.id);
        void navigate({ to: ACTIVITY_PATH(activity.id) });
      }}
      {...spoken}
    />
  );
}
