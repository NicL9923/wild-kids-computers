import { Navigate, useNavigate, useParams } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { useActiveProfile, useBand, useProgress, useSessionStatus, useSettings } from '../app/session/sessionHooks.ts';
import { useAudio } from '../audio/AudioProvider.tsx';
import { isArea, type ActivityDefinition, type AreaId } from '../core/activityKit/defineActivity.ts';
import { visibleActivitiesFor } from '../core/activityKit/visibility.ts';
import { t } from '../core/strings/defineStrings.ts';
import { Screen } from '../components/ui/Screen.tsx';
import { Tile } from '../components/ui/Tile.tsx';
import { allActivityModules } from '../registry/activities.ts';
import { activityIconUrl } from './activityIcon.ts';
import { lastTile, rememberTile } from './lastTile.ts';
import './activityShell.css';
import './place.css';
import { HOME_PATH, START_PATH } from '../app/paths.ts';
import { placeInArea, rememberPlaceInArea } from './areaMemory.ts';
import { ChoicePages } from './ChoicePages.tsx';
import { ACTIVITY_PATH } from './paths.ts';
import { playedLately } from './playedLately.ts';
import { ExitControl, InstructionControl, MuteControl } from './ShellControls.tsx';
import { strings } from './strings.ts';
import { useSpokenLabel } from './useSpokenLabel.ts';
import { ScreenHeading } from '../components/ui/ScreenHeading.tsx';
import { strings as controls } from '../core/strings/shared/controls.ts';

/**
 * `/area/$areaId`: the activities of one area that serve the active profile's band, as big
 * picture tiles in pages that need no scrolling. It is the only step between the home map and an
 * activity, so every activity is two clicks from the map.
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

/** More activities than this, and the child's last ones get a row of their own. */
const FEW_ACTIVITIES = 3;

function Area({ area }: { area: AreaId }) {
  const audio = useAudio();
  const band = useBand();
  const navigate = useNavigate();
  const profileId = useActiveProfile()?.id ?? '';
  const { progress } = useProgress();
  const { settings } = useSettings();
  const activities = useMemo(
    () =>
      visibleActivitiesFor(
        allActivityModules.map((module) => module.definition),
        area,
        band,
        settings,
      ),
    [area, band, settings],
  );
  const [anchor, setAnchor] = useState(() => placeInArea(profileId, area));
  const lately = useMemo(() => {
    if (activities.length <= FEW_ACTIVITIES) return [];
    const byId = new Map(activities.map((activity) => [activity.id, activity]));
    return playedLately([...byId.keys()], progress.activities).flatMap((id) => byId.get(id) ?? []);
  }, [activities, progress]);
  const prompt = useMemo(() => {
    const choose = band === 'band-9-12' ? strings.chooseActivity : strings.pickAGame;
    return [strings[area], activities.length === 0 ? strings.nothingHereYet : choose];
  }, [area, activities, band]);

  // Spoken on arrival; the replay control repeats it. The heading shows the area's name already.
  useEffect(() => {
    void audio.speakSequence(prompt, { caption: prompt.slice(1) });
    return () => audio.cancelSpeech();
  }, [audio, prompt]);

  const remember = (activityId: string) => {
    rememberPlaceInArea(profileId, area, activityId);
    setAnchor(activityId);
  };
  const open = (activityId: string) => {
    remember(activityId);
    rememberTile(area, activityId);
    void navigate({ to: ACTIVITY_PATH(activityId) });
  };

  return (
    <div className='wk-area-screen wk-place' data-area={area}>
      <Screen
        exit={<ExitControl to={HOME_PATH} label={controls.backToMeadow} />}
        // The heading already shows the area's name, so the line shows only what to do.
        instruction={
          <InstructionControl
            instruction={prompt.slice(1)}
            onReplay={() => void audio.speakSequence(prompt, { caption: prompt.slice(1) })}
          />
        }
        end={<MuteControl />}
      >
        <div className='wk-area'>
          <ScreenHeading className='wk-area-title wk-reading-text'>{t(strings[area])}</ScreenHeading>
          {lately.length > 0 && (
            <ul className='wk-lately' aria-label={t(strings.playedLately)}>
              {lately.map((activity) => (
                <li key={activity.id}>
                  <RecentTile activity={activity} onOpen={open} />
                </li>
              ))}
            </ul>
          )}
          {activities.length > 0 && (
            <ChoicePages
              anchor={anchor}
              onAnchorChange={remember}
              items={activities.map((activity) => ({
                key: activity.id,
                content: <ActivityTile area={area} activity={activity} onOpen={open} />,
              }))}
            />
          )}
        </div>
      </Screen>
    </div>
  );
}

interface TileProps {
  activity: ActivityDefinition;
  onOpen: (activityId: string) => void;
}

// Runs after the heading takes focus, being later on the screen.
function focusTile(tile: HTMLButtonElement | null): void {
  tile?.focus();
}

function ActivityTile({ area, activity, onOpen }: TileProps & { area: AreaId }) {
  const spoken = useSpokenLabel(activity.title);
  return (
    <Tile
      picture={activityIconUrl(activity.icon)}
      label={t(activity.title)}
      data-activity-tile={activity.id}
      ref={lastTile(area) === activity.id ? focusTile : undefined}
      onClick={() => onOpen(activity.id)}
      {...spoken}
    />
  );
}

/** A game played lately: its picture alone, so there is nothing to read or count. */
function RecentTile({ activity, onOpen }: TileProps) {
  const spoken = useSpokenLabel(activity.title);
  return (
    <button
      type='button'
      className='wk-lately-tile'
      aria-label={t(activity.title)}
      data-recent-tile={activity.id}
      onClick={() => onOpen(activity.id)}
      {...spoken}
    >
      <img src={activityIconUrl(activity.icon)} alt='' draggable={false} />
    </button>
  );
}
