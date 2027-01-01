import { Navigate, useNavigate, useParams } from '@tanstack/react-router';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { namespacesForActivity, ScopedLocale, useLocale, usePlaceLocale, useT } from '../app/i18n/LocaleProvider.tsx';
import { IN_ENGLISH_SPOKEN_ES } from '../app/i18n/spanishMarks.ts';
import { strings as i18nStrings } from '../app/i18n/strings.ts';
import { useActiveProfile, useBand, useProgress, useSessionStatus, useSettings } from '../app/session/sessionHooks.ts';
import { useAudio } from '../audio/AudioProvider.tsx';
import {
  isArea,
  isAreaForBand,
  type ActivityDefinition,
  type ActivityGroup,
  type AreaId,
} from '../core/activityKit/defineActivity.ts';
import { filterFirstShelf } from '../core/activityKit/firstShelf.ts';
import { somethingNewFor } from '../core/activityKit/somethingNew.ts';
import { visibleActivitiesFor } from '../core/activityKit/visibility.ts';
import { isBandAtLeast } from '../core/bands.ts';
import { resolveActivityLocale } from '../core/strings/localeSupport.ts';
import { LOCALE_TAGS } from '../core/strings/locale.ts';
import { Screen } from '../components/ui/Screen.tsx';
import { Tile } from '../components/ui/Tile.tsx';
import { allActivityModules } from '../registry/activities.ts';
import { resolvedVisibilityFor } from '../registry/activityVisibility.ts';
import { activityIconUrl } from './activityIcon.ts';
import { groupActivities, groupIndexFor, groupPicture, type ActivityGroupBucket } from './areaGroups.ts';
import { lastTile, rememberTile } from './lastTile.ts';
import './activityShell.css';
import './place.css';
import { HOME_PATH, START_PATH } from '../app/paths.ts';
import { placeInArea, rememberPlaceInArea } from './areaMemory.ts';
import { ChoicePages, type EdgeLink } from './ChoicePages.tsx';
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
  const band = useBand();
  const areaId = params.areaId;
  if (status === 'loading') return null;
  if (status !== 'ready') return <Navigate to={START_PATH} replace />;
  if (!isArea(areaId) || !isAreaForBand(areaId, band)) return <Navigate to={HOME_PATH} replace />;
  return <AreaScoped area={areaId} band={band} />;
}

function AreaScoped({ area, band }: { area: AreaId; band: ReturnType<typeof useBand> }) {
  const areaLocale = usePlaceLocale(area, band);
  return (
    <ScopedLocale locale={areaLocale}>
      <Area key={`${area}-${areaLocale}`} area={area} />
    </ScopedLocale>
  );
}

/** More activities than this, and the child's last ones get a row of their own. */
const FEW_ACTIVITIES = 3;

function Area({ area }: { area: AreaId }) {
  const audio = useAudio();
  const { locale } = useLocale();
  const tr = useT();
  const band = useBand();
  const navigate = useNavigate();
  const profileId = useActiveProfile()?.id ?? '';
  const { progress } = useProgress();
  const { settings, updateSettings } = useSettings();
  const panelId = useId();
  const [showAll, setShowAll] = useState(false);
  const allDefinitions = useMemo(() => allActivityModules.map((module) => module.definition), []);
  const allVisible = useMemo(
    () => visibleActivitiesFor(allDefinitions, area, resolvedVisibilityFor(band, settings)),
    [allDefinitions, area, band, settings],
  );
  const shelf = useMemo(
    () =>
      filterFirstShelf(allVisible, {
        band,
        firstShelf: settings.firstShelf && !showAll,
        progress,
        shownActivities: settings.shownActivities,
        foundActivities: settings.foundActivities,
      }),
    [allVisible, band, progress, settings.firstShelf, settings.foundActivities, settings.shownActivities, showAll],
  );
  const activities = shelf.shown;
  const groups = useMemo(() => groupActivities(area, activities), [area, activities]);
  const showTabs = groups.length > 1;
  const [anchor, setAnchor] = useState(() => placeInArea(profileId, area));
  const activeIndex = showTabs ? groupIndexFor(groups, anchor) : 0;
  const activeGroup = showTabs ? groups[activeIndex] : undefined;
  const shownActivities = activeGroup === undefined ? activities : activeGroup.activities;
  const somethingNew = useMemo(
    () =>
      somethingNewFor(allDefinitions, {
        area,
        groups: activeGroup?.includedGroups,
        band,
        settings,
        progress,
      }),
    [activeGroup, allDefinitions, area, band, progress, settings],
  );
  const spokenSeeAll = useSpokenLabel(strings.seeAll);
  const areaLabel =
    area === 'early-learning' && isBandAtLeast(band, 'band-9-12') ? strings['early-learning-older'] : strings[area];
  const lately = useMemo(() => {
    if (allVisible.length <= FEW_ACTIVITIES) return [];
    const byId = new Map(allVisible.map((activity) => [activity.id, activity]));
    return playedLately([...byId.keys()], progress.activities).flatMap((id) => byId.get(id) ?? []);
  }, [allVisible, progress]);
  const choosePrompt = useMemo(() => {
    const choose = isBandAtLeast(band, 'band-9-12') ? strings.chooseActivity : strings.pickAGame;
    return activities.length === 0 ? strings.nothingHereYet : choose;
  }, [activities, band]);
  const prompt = useMemo(() => [areaLabel, choosePrompt] as const, [areaLabel, choosePrompt]);

  const initialGroupRef = useRef(activeGroup?.id);

  // Spoken on arrival; the replay control repeats it. The heading shows the area's name already.
  useEffect(() => {
    if (activities.length === 0) return;
    const spoken =
      initialGroupRef.current === undefined
        ? prompt
        : [areaLabel, strings[`group-${initialGroupRef.current}`], choosePrompt];
    void audio.speakSequence(spoken, { caption: [choosePrompt], locale });
    return () => audio.cancelSpeech();
  }, [activities.length, areaLabel, audio, choosePrompt, locale, prompt]);

  if (settings.hiddenModules.places.includes(area) || allVisible.length === 0)
    return <Navigate to={HOME_PATH} replace />;

  const remember = (activityId: string) => {
    rememberPlaceInArea(profileId, area, activityId);
    setAnchor(activityId);
  };
  const open = (activityId: string) => {
    remember(activityId);
    rememberTile(area, activityId);
    void navigate({ to: ACTIVITY_PATH(activityId) });
  };
  const openSomethingNew = (activityId: string) => {
    updateSettings((current) => ({
      ...current,
      foundActivities: [...new Set([...current.foundActivities, activityId])].toSorted(),
    }));
    open(activityId);
  };

  const selectGroup = (group: ActivityGroupBucket, target: 'start' | 'end' = 'start') => {
    const destination = target === 'end' ? group.activities.at(-1) : group.activities[0];
    if (destination === undefined) return;
    remember(destination.id);
    audio.cancelSpeech();
    void audio.speakLabel(strings[`group-${group.id}`], { locale });
  };

  const prevGroup = showTabs ? groups[activeIndex - 1] : undefined;
  const nextGroup = showTabs ? groups[activeIndex + 1] : undefined;
  const backEdge: EdgeLink | undefined =
    prevGroup === undefined
      ? undefined
      : { label: strings[`group-${prevGroup.id}`], onTurn: () => selectGroup(prevGroup, 'end') };
  const nextEdge: EdgeLink | undefined =
    nextGroup === undefined
      ? undefined
      : { label: strings[`group-${nextGroup.id}`], onTurn: () => selectGroup(nextGroup, 'start') };

  return (
    <div className='wk-area-screen wk-place' data-area={area}>
      <Screen
        exit={<ExitControl to={HOME_PATH} label={controls.backToMeadow} />}
        // The heading already shows the area's name, so the line shows only what to do.
        instruction={
          <InstructionControl
            instruction={[choosePrompt]}
            onReplay={() => {
              const spoken =
                activeGroup === undefined ? prompt : [areaLabel, strings[`group-${activeGroup.id}`], choosePrompt];
              void audio.speakSequence(spoken, { caption: [choosePrompt], locale });
            }}
          />
        }
        end={<MuteControl />}
      >
        <div className='wk-area'>
          <ScreenHeading className='wk-area-title wk-reading-text'>{tr(areaLabel)}</ScreenHeading>
          {showTabs && activeGroup !== undefined ? (
            <div className='wk-area-controls'>
              <GroupTabs
                groups={groups}
                active={activeGroup.id}
                panelId={panelId}
                label={tr(areaLabel)}
                onSelect={(group) => selectGroup(group, 'start')}
              />
              {lately.length > 0 && (
                <ul className='wk-lately' aria-label={tr(strings.playedLately)}>
                  {lately.map((activity) => (
                    <li key={activity.id}>
                      <ActivityTile area={area} activity={activity} onOpen={open} variant='recent' />
                    </li>
                  ))}
                </ul>
              )}
              {shelf.hasMore && (
                <button
                  type='button'
                  className='wk-see-all'
                  data-see-all='true'
                  onClick={() => setShowAll(true)}
                  {...spokenSeeAll}
                >
                  {tr(strings.seeAll)}
                </button>
              )}
            </div>
          ) : (
            (lately.length > 0 || shelf.hasMore) && (
              <div className='wk-area-controls'>
                {lately.length > 0 && (
                  <ul className='wk-lately' aria-label={tr(strings.playedLately)}>
                    {lately.map((activity) => (
                      <li key={activity.id}>
                        <ActivityTile area={area} activity={activity} onOpen={open} variant='recent' />
                      </li>
                    ))}
                  </ul>
                )}
                {shelf.hasMore && (
                  <button
                    type='button'
                    className='wk-see-all'
                    data-see-all='true'
                    onClick={() => setShowAll(true)}
                    {...spokenSeeAll}
                  >
                    {tr(strings.seeAll)}
                  </button>
                )}
              </div>
            )
          )}
          {(shownActivities.length > 0 || somethingNew !== null) && (
            <div
              className='wk-area-panel'
              id={showTabs ? panelId : undefined}
              role={showTabs ? 'tabpanel' : undefined}
              aria-label={activeGroup === undefined ? undefined : tr(strings[`group-${activeGroup.id}`])}
            >
              <ChoicePages
                key={activeGroup?.id ?? area}
                anchor={anchor}
                onAnchorChange={remember}
                reserveArrows={showTabs}
                backEdge={backEdge}
                nextEdge={nextEdge}
                items={[
                  ...shownActivities.map((activity) => ({
                    key: activity.id,
                    content: <ActivityTile area={area} activity={activity} onOpen={open} />,
                  })),
                  ...(somethingNew === null
                    ? []
                    : [
                        {
                          key: `something-new:${somethingNew.id}`,
                          content: <SomethingNewTile activity={somethingNew} onOpen={openSomethingNew} />,
                        },
                      ]),
                ]}
              />
            </div>
          )}
        </div>
      </Screen>
    </div>
  );
}

interface GroupTabsProps {
  groups: readonly ActivityGroupBucket[];
  active: ActivityGroup;
  panelId: string;
  label: string;
  onSelect: (group: ActivityGroupBucket) => void;
}

function GroupTabs({ groups, active, panelId, label, onSelect }: GroupTabsProps) {
  const tabRefs = useRef(new Map<ActivityGroup, HTMLButtonElement | null>());

  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = groups.length;
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    else return;
    event.preventDefault();
    const target = groups[nextIndex];
    if (target === undefined) return;
    onSelect(target);
    tabRefs.current.get(target.id)?.focus();
  };

  return (
    <div className='wk-area-tabs' role='tablist' aria-label={label}>
      {groups.map((group, index) => (
        <GroupTab
          key={group.id}
          group={group}
          selected={group.id === active}
          panelId={panelId}
          tabRef={(node) => {
            tabRefs.current.set(group.id, node);
          }}
          onSelect={() => onSelect(group)}
          onKeyDown={(event) => moveFocus(event, index)}
        />
      ))}
    </div>
  );
}

interface GroupTabProps {
  group: ActivityGroupBucket;
  selected: boolean;
  panelId: string;
  tabRef: (node: HTMLButtonElement | null) => void;
  onSelect: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function GroupTab({ group, selected, panelId, tabRef, onSelect, onKeyDown }: GroupTabProps) {
  const tr = useT();
  const label = strings[`group-${group.id}`];
  const spoken = useSpokenLabel(label);
  return (
    <button
      ref={tabRef}
      type='button'
      role='tab'
      className='wk-area-tab'
      data-group-tab={group.id}
      aria-selected={selected}
      aria-controls={panelId}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      {...spoken}
    >
      <img src={groupPicture(group.id)} alt='' draggable={false} />
      <span className='wk-reading-text'>{tr(label)}</span>
    </button>
  );
}

interface TileProps {
  area: AreaId;
  activity: ActivityDefinition;
  onOpen: (activityId: string) => void;
  variant?: 'tile' | 'recent';
}

// Runs after the heading takes focus, being later on the screen.
function focusTile(tile: HTMLButtonElement | null): void {
  tile?.focus();
}

function ActivityTile({ area, activity, onOpen, variant = 'tile' }: TileProps) {
  const { locale, translatedNamespaces } = useLocale();
  const tr = useT();
  const labelId = useId();
  const badgeId = useId();
  const isEnglishOnly =
    locale === 'es' && resolveActivityLocale(locale, namespacesForActivity(activity), translatedNamespaces) === 'en';
  const label = tr(activity.title);
  const badge = isEnglishOnly ? tr(i18nStrings.inEnglish) : undefined;
  const labelLang = isEnglishOnly ? LOCALE_TAGS.en : undefined;
  const badgeLang = isEnglishOnly ? LOCALE_TAGS[locale] : undefined;
  const spokenLabel = useMemo(
    () => (isEnglishOnly ? [activity.title, IN_ENGLISH_SPOKEN_ES] : activity.title),
    [activity.title, isEnglishOnly],
  );
  const spoken = useSpokenLabel(spokenLabel);
  if (variant === 'recent') {
    return (
      <>
        <button
          type='button'
          className='wk-lately-tile'
          aria-labelledby={badge !== undefined ? `${labelId} ${badgeId}` : labelId}
          data-recent-tile={activity.id}
          onClick={() => onOpen(activity.id)}
          {...spoken}
        >
          <img src={activityIconUrl(activity.icon)} alt='' draggable={false} />
          {badge !== undefined && (
            <span id={badgeId} className='wk-lang-badge' lang={badgeLang}>
              {badge}
            </span>
          )}
        </button>
        <span id={labelId} className='wk-visually-hidden' lang={labelLang}>
          {label}
        </span>
      </>
    );
  }
  return (
    <Tile
      picture={activityIconUrl(activity.icon)}
      label={label}
      labelLang={labelLang}
      badge={badge}
      badgeLang={badgeLang}
      data-activity-tile={activity.id}
      ref={lastTile(area) === activity.id ? focusTile : undefined}
      onClick={() => onOpen(activity.id)}
      {...spoken}
    />
  );
}

/**
 * Quiet tile offering one game the child is ready for, one band up at most.
 * Silent on arrival; speaks only when pointed at, focused, or chosen. No badge, glow, or count.
 */
function SomethingNewTile({
  activity,
  onOpen,
}: {
  activity: ActivityDefinition;
  onOpen: (activityId: string) => void;
}) {
  const tr = useT();
  const label = tr(activity.title);
  const spokenLabel = useMemo(() => [strings.somethingNewOffer, activity.title] as const, [activity.title]);
  const spoken = useSpokenLabel(spokenLabel);
  return (
    <Tile
      picture={activityIconUrl(activity.icon)}
      label={label}
      data-something-new={activity.id}
      onClick={() => onOpen(activity.id)}
      {...spoken}
    />
  );
}
